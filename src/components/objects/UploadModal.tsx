import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UploadSimple, X, CheckCircle, Warning } from '@phosphor-icons/react';
import prettyBytes from 'pretty-bytes';
import { S3Client } from '@aws-sdk/client-s3';
import Modal from '../Modal';
import Button from '../Button';
import { s3Service, isAccessDeniedError } from '../../services/s3.service';
import { useS3Client } from '../../hooks/useS3Client';
import notificationsService from '../../services/notifications.service';
import { runWithConcurrency } from '../../utils/runWithConcurrency';

const UPLOAD_CONCURRENCY = 4;

interface FileUploadState {
  file: File;
  relativePath: string;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface FileEntry {
  file: File;
  relativePath: string;
}

// Recursively walks a dropped file/folder entry, resolving to a flat list of
// files with their path relative to the dropped item (so folder structure can
// be preserved as key prefixes on upload).
function traverseEntry(entry: FileSystemEntry, path = ''): Promise<FileEntry[]> {
  return new Promise((resolve) => {
    if (entry.isFile) {
      (entry as FileSystemFileEntry).file((file) => {
        resolve([{ file, relativePath: path + file.name }]);
      });
      return;
    }

    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      const collected: FileSystemEntry[] = [];

      const readBatch = () => {
        reader.readEntries(async (batch) => {
          if (batch.length === 0) {
            const nested = await Promise.all(collected.map((child) => traverseEntry(child, `${path}${entry.name}/`)));
            resolve(nested.flat());
          } else {
            collected.push(...batch);
            readBatch();
          }
        });
      };
      readBatch();
      return;
    }

    resolve([]);
  });
}

async function readDroppedItems(items: DataTransferItemList): Promise<FileEntry[]> {
  const entries = Array.from(items)
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => entry !== null && entry !== undefined);

  if (entries.length === 0) return [];

  const results = await Promise.all(entries.map((entry) => traverseEntry(entry)));
  return results.flat();
}

interface UploadModalProps {
  isOpen: boolean;
  bucket: string;
  prefix: string;
  client?: S3Client | null;
  onClose: () => void;
  onUploaded: () => void;
}

export const UploadModal = ({ isOpen, bucket, prefix, client: clientProp, onClose, onUploaded }: UploadModalProps) => {
  const { t } = useTranslation('subaccount');
  const { client: hookClient } = useS3Client();
  const client = clientProp ?? hookClient;
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [files, setFiles] = useState<FileUploadState[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    addFileEntries(Array.from(incoming).map((file) => ({ file, relativePath: file.name })));
  };

  const addFileEntries = (entries: FileEntry[]) => {
    const newFiles: FileUploadState[] = entries.map(({ file, relativePath }) => ({
      file,
      relativePath,
      progress: 0,
      status: 'pending',
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (isUploading) {
      return;
    }

    const entries = await readDroppedItems(e.dataTransfer.items);
    if (entries.length > 0) {
      addFileEntries(entries);
    } else {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleClose = () => {
    if (!isUploading) {
      setFiles([]);
      onClose();
    }
  };

  const cancelUpload = () => {
    abortRef.current?.abort();
  };

  const uploadAll = async () => {
    if (!client || files.length === 0) return;
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setIsUploading(true);

    let anyError = false;
    await runWithConcurrency(
      files,
      UPLOAD_CONCURRENCY,
      async ({ file, relativePath }, i) => {
        const key = prefix + relativePath;

        setFiles((prev) => prev.map((f, idx) => (idx === i ? { ...f, status: 'uploading' } : f)));

        try {
          await s3Service.uploadObject(
            client,
            bucket,
            key,
            file,
            (progress) => {
              setFiles((prev) => prev.map((f, idx) => (idx === i ? { ...f, progress } : f)));
            },
            signal,
          );
          setFiles((prev) => prev.map((f, idx) => (idx === i ? { ...f, status: 'done', progress: 100 } : f)));
        } catch (err) {
          if (signal.aborted) return;
          anyError = true;
          const message = isAccessDeniedError(err) ? t('uploadModal.accessDenied') : (err as Error).message;
          setFiles((prev) => prev.map((f, idx) => (idx === i ? { ...f, status: 'error', error: message } : f)));
          notificationsService.error({ text: message });
        }
      },
      signal,
    );

    abortRef.current = null;
    setIsUploading(false);

    if (signal.aborted) {
      setFiles((prev) =>
        prev.map((f) => ({
          ...f,
          status: 'pending',
          progress: 0,
          error: undefined,
        })),
      );
      return;
    }

    if (!anyError) {
      notificationsService.success({ text: t('uploadModal.uploaded', { count: files.length }) });
      setFiles([]);
      onUploaded();
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose}>
      <div className="flex flex-col gap-5 w-full min-w-[480px]">
        <p className="text-black text-xl font-semibold">{t('uploadModal.title')}</p>

        {/* Drop zone */}
        {!isUploading && (
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
          >
            <UploadSimple size={32} className="mx-auto text-gray-400 mb-2" />
            <p className="text-sm text-gray-500">
              {t('uploadModal.dropzone')} <span className="text-blue-600 font-medium">{t('uploadModal.browse')}</span>
            </p>
            <input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
          </div>
        )}

        {/* File list */}
        {files.length > 0 && (
          <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
            {files.map((f, i) => (
              <div key={i} className="flex items-center gap-3 text-sm">
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between mb-1">
                    <span className="truncate text-gray-700">{f.relativePath}</span>
                    <span className="text-gray-400 ml-2 shrink-0">{prettyBytes(f.file.size)}</span>
                  </div>
                  {f.status !== 'error' && (
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: f.status === 'done' ? '100%' : `${f.progress}%`,
                          backgroundColor: f.status === 'done' ? '#22c55e' : '#3b82f6',
                        }}
                      />
                    </div>
                  )}
                  {f.status === 'error' && <p className="text-red text-xs">{f.error}</p>}
                </div>
                {f.status === 'done' && <CheckCircle size={18} className="text-green-500 shrink-0" />}
                {f.status === 'error' && <Warning size={18} className="text-red shrink-0" />}
                {f.status === 'pending' && (
                  <button onClick={() => removeFile(i)} className="shrink-0 hover:text-red-500">
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-3 justify-end">
          <Button variant="secondary" className="rounded-md" onClick={isUploading ? cancelUpload : handleClose}>
            {t('actions.cancel')}
          </Button>
          <Button
            className="rounded-md"
            disabled={files.length === 0 || isUploading}
            loading={isUploading}
            onClick={uploadAll}
          >
            {t('uploadModal.upload')} {files.length > 0 ? t('uploadModal.uploadCount', { count: files.length }) : ''}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
