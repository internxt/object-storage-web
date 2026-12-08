import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, Mock, test, vi } from 'vitest';
import type { S3Client } from '@aws-sdk/client-s3';
import { UploadModal } from './UploadModal';
import { s3Service } from '../../services/s3.service';
import notificationsService from '../../services/notifications.service';
import { settle } from '../../testing/render-hook';

vi.mock('../../hooks/useS3Client', () => ({ useS3Client: () => ({ client: null }) }));

const client = {} as S3Client;

type PendingUpload = { key: string; resolve: () => void; reject: (error: unknown) => void; signal?: AbortSignal };

let pending: PendingUpload[];
let root: Root;
let container: HTMLDivElement;
let onUploaded: Mock<() => void>;
let onClose: Mock<() => void>;

const render = async () => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <UploadModal isOpen bucket="bucket" prefix="docs/" client={client} onClose={onClose} onUploaded={onUploaded} />,
    ),
  );
  await settle();
};

const selectFiles = async (names: string[]) => {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: names.map((name) => new File(['x'], name)),
  });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
};

const button = (label: string) =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(label))!;

const click = async (label: string) => {
  await act(async () => {
    button(label).click();
  });
  await settle();
};

const finish = async (key: string, error?: unknown) => {
  const upload = pending.find((p) => p.key === key)!;
  await act(async () => {
    if (error) upload.reject(error);
    else upload.resolve();
  });
  await settle();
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
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe('UploadModal', () => {
  test('when uploading many files, then it runs four at a time and finishes with one success toast', async () => {
    await render();
    await selectFiles(['a.txt', 'b.txt', 'c.txt', 'd.txt', 'e.txt']);

    await click('uploadModal.upload');
    expect(pending.map((p) => p.key)).toEqual(['docs/a.txt', 'docs/b.txt', 'docs/c.txt', 'docs/d.txt']);

    await finish('docs/c.txt');
    expect(pending.map((p) => p.key)).toContain('docs/e.txt');

    for (const key of ['docs/a.txt', 'docs/b.txt', 'docs/d.txt', 'docs/e.txt']) await finish(key);

    expect(notificationsService.success).toHaveBeenCalledTimes(1);
    expect(notificationsService.error).not.toHaveBeenCalled();
    expect(onUploaded).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('when one file fails, then only its row shows the error and the modal stays open', async () => {
    await render();
    await selectFiles(['a.txt', 'b.txt']);
    await click('uploadModal.upload');

    await finish('docs/a.txt', new Error('provider error'));
    await finish('docs/b.txt');

    expect(notificationsService.error).toHaveBeenCalledWith({ text: 'provider error' });
    expect(notificationsService.success).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    const errors = container.querySelectorAll('p.text-red');
    expect(errors).toHaveLength(1);
    expect(errors[0].textContent).toBe('provider error');
  });

  test('when the upload is cancelled, then running uploads abort, no new ones start and every row is pending again', async () => {
    await render();
    await selectFiles(['a.txt', 'b.txt', 'c.txt', 'd.txt', 'e.txt', 'f.txt']);
    await click('uploadModal.upload');
    await finish('docs/a.txt');

    await click('actions.cancel');

    expect(pending.slice(1).every((p) => p.signal?.aborted)).toBe(true);
    expect(pending).toHaveLength(5);
    expect(notificationsService.error).not.toHaveBeenCalled();
    expect(notificationsService.success).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
    expect(button('uploadModal.upload').disabled).toBe(false);
    expect(container.querySelectorAll('p.text-red')).toHaveLength(0);
    expect(container.querySelectorAll('button.hover\\:text-red-500')).toHaveLength(6);
  });
});
