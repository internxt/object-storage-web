import { describe, expect, test, vi } from 'vitest';
import {
  DeleteBucketCommand,
  ListMultipartUploadsCommand,
  ListObjectsV2Command,
  ListObjectVersionsCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { BucketNotEmptyError, s3Service } from './s3.service';

type Responses = Partial<Record<'objects' | 'versions' | 'uploads' | 'delete', unknown>>;

const buildClient = (responses: Responses) => {
  const send = vi.fn(async (command: unknown) => {
    const kind =
      command instanceof ListObjectsV2Command
        ? 'objects'
        : command instanceof ListObjectVersionsCommand
          ? 'versions'
          : command instanceof ListMultipartUploadsCommand
            ? 'uploads'
            : command instanceof DeleteBucketCommand
              ? 'delete'
              : 'unknown';
    const response = responses[kind as keyof Responses];
    if (response instanceof Error) throw response;
    return response ?? {};
  });
  return { client: { send } as unknown as S3Client, send };
};

const deleteCalls = (send: ReturnType<typeof vi.fn>) =>
  send.mock.calls.filter(([command]) => command instanceof DeleteBucketCommand);

describe('s3Service.deleteBucket', () => {
  describe('when the bucket is empty', () => {
    test('then the bucket is deleted', async () => {
      const { client, send } = buildClient({ objects: { KeyCount: 0 } });

      await s3Service.deleteBucket(client, 'my-bucket');

      expect(deleteCalls(send)).toHaveLength(1);
    });
  });

  describe.each([
    ['objects', { objects: { KeyCount: 1 } }, { objects: true }],
    ['previous versions', { versions: { Versions: [{ Key: 'a', IsLatest: false }] } }, { previousVersions: true }],
    ['delete markers', { versions: { DeleteMarkers: [{ Key: 'a', IsLatest: true }] } }, { deleteMarkers: true }],
    ['incomplete multipart uploads', { uploads: { Uploads: [{ Key: 'a' }] } }, { multipartUploads: true }],
  ])('when the bucket still has %s', (_, responses, expected) => {
    test('then it is not deleted and the error names what is left', async () => {
      const { client, send } = buildClient(responses);

      const error = await s3Service.deleteBucket(client, 'my-bucket').catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BucketNotEmptyError);
      expect((error as BucketNotEmptyError).leftovers).toMatchObject(expected);
      expect(deleteCalls(send)).toHaveLength(0);
    });
  });

  describe('when the bucket has several kinds of leftovers', () => {
    test('then the error lists every kind found', async () => {
      const { client } = buildClient({
        objects: { KeyCount: 2 },
        versions: {
          Versions: [{ Key: 'a', IsLatest: false }],
          DeleteMarkers: [{ Key: 'b', IsLatest: true }],
        },
        uploads: { Uploads: [{ Key: 'c' }] },
      });

      const error = await s3Service.deleteBucket(client, 'my-bucket').catch((e: unknown) => e);

      expect((error as BucketNotEmptyError).leftovers).toEqual({
        objects: true,
        previousVersions: true,
        deleteMarkers: true,
        multipartUploads: true,
      });
    });
  });

  describe('when the user cannot list versions or uploads', () => {
    test('then the deletion is attempted anyway', async () => {
      const denied = new Error('Access Denied');
      const { client, send } = buildClient({ objects: { KeyCount: 0 }, versions: denied, uploads: denied });

      await s3Service.deleteBucket(client, 'my-bucket');

      expect(deleteCalls(send)).toHaveLength(1);
    });
  });

  describe('when the provider answers 403 to the deletion', () => {
    test('then it fails with the permission message', async () => {
      const forbidden = Object.assign(new Error('Forbidden'), { $metadata: { httpStatusCode: 403 } });
      const { client } = buildClient({ delete: forbidden });

      await expect(s3Service.deleteBucket(client, 'my-bucket')).rejects.toThrow(
        "You don't have permission to delete this bucket.",
      );
    });
  });
});
