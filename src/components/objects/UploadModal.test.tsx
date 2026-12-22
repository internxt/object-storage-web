import { fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, Mock, test, vi } from 'vitest';
import type { S3Client } from '@aws-sdk/client-s3';
import { UploadModal } from './UploadModal';
import { s3Service } from '../../services/s3.service';
import notificationsService from '../../services/notifications.service';

vi.mock('../../hooks/useS3Client', () => ({ useS3Client: () => ({ client: null }) }));

const client = {} as S3Client;

type PendingUpload = { key: string; resolve: () => void; reject: (error: unknown) => void; signal?: AbortSignal };

let pending: PendingUpload[];
let container: HTMLElement;
let onUploaded: Mock<() => void>;
let onClose: Mock<() => void>;

const renderModal = () => {
  ({ container } = render(
    <UploadModal isOpen bucket="bucket" prefix="docs/" client={client} onClose={onClose} onUploaded={onUploaded} />,
  ));
};

const selectFiles = (names: string[]) => {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: names.map((name) => new File(['x'], name)),
  });
  fireEvent.change(input);
};

const button = (label: string) =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(label))!;

const click = (label: string) => fireEvent.click(button(label));

const pendingKeys = () => pending.map((p) => p.key);

const finish = (key: string, error?: unknown) => {
  const upload = pending.find((p) => p.key === key)!;
  if (error) upload.reject(error);
  else upload.resolve();
};

beforeEach(() => {
  pending = [];
  onUploaded = vi.fn<() => void>();
  onClose = vi.fn<() => void>();
  vi.spyOn(notificationsService, 'success').mockImplementation(() => undefined as never);
  vi.spyOn(notificationsService, 'error').mockImplementation(() => undefined as never);
  vi.spyOn(s3Service, 'uploadObject').mockImplementation(
    (_client, _bucket, key, _file, _onProgress, signal) =>
      new Promise<void>((resolve, reject) => {
        pending.push({ key, resolve, reject, signal });
        signal?.addEventListener('abort', () => reject(new DOMException('Upload aborted', 'AbortError')));
      }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('UploadModal', () => {
  test('when uploading many files, then it runs four at a time and finishes with one success toast', async () => {
    renderModal();
    selectFiles(['a.txt', 'b.txt', 'c.txt', 'd.txt', 'e.txt']);

    click('uploadModal.upload');
    await waitFor(() => expect(pendingKeys()).toEqual(['docs/a.txt', 'docs/b.txt', 'docs/c.txt', 'docs/d.txt']));

    finish('docs/c.txt');
    await waitFor(() => expect(pendingKeys()).toContain('docs/e.txt'));

    for (const key of ['docs/a.txt', 'docs/b.txt', 'docs/d.txt', 'docs/e.txt']) finish(key);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

    expect(notificationsService.success).toHaveBeenCalledTimes(1);
    expect(notificationsService.error).not.toHaveBeenCalled();
    expect(onUploaded).toHaveBeenCalledTimes(1);
  });

  test('when one file fails, then only its row shows the error and the modal stays open', async () => {
    renderModal();
    selectFiles(['a.txt', 'b.txt']);
    click('uploadModal.upload');
    await waitFor(() => expect(pending).toHaveLength(2));

    finish('docs/a.txt', new Error('provider error'));
    finish('docs/b.txt');
    await waitFor(() => expect(notificationsService.error).toHaveBeenCalledWith({ text: 'provider error' }));

    expect(notificationsService.success).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    const errors = container.querySelectorAll('p.text-red');
    expect(errors).toHaveLength(1);
    expect(errors[0].textContent).toBe('provider error');
  });

  test('when the upload is cancelled, then running uploads abort, no new ones start and every row is pending again', async () => {
    renderModal();
    selectFiles(['a.txt', 'b.txt', 'c.txt', 'd.txt', 'e.txt', 'f.txt']);
    click('uploadModal.upload');
    await waitFor(() => expect(pending).toHaveLength(4));
    finish('docs/a.txt');
    await waitFor(() => expect(pending).toHaveLength(5));

    click('actions.cancel');
    await waitFor(() => expect(button('uploadModal.upload').disabled).toBe(false));

    expect(pending.slice(1).every((p) => p.signal?.aborted)).toBe(true);
    expect(pending).toHaveLength(5);
    expect(notificationsService.error).not.toHaveBeenCalled();
    expect(notificationsService.success).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
    expect(container.querySelectorAll('p.text-red')).toHaveLength(0);
    expect(container.querySelectorAll('button.hover\\:text-red-500')).toHaveLength(6);
  });
});
