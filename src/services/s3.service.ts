import {
  S3Client,
  ListBucketsCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetBucketVersioningCommand,
  PutBucketVersioningCommand,
  GetBucketLoggingCommand,
  PutBucketLoggingCommand,
  GetObjectLockConfigurationCommand,
  PutObjectLockConfigurationCommand,
  GetObjectRetentionCommand,
  PutObjectRetentionCommand,
  DeleteBucketCommand,
  CreateBucketCommand,
  HeadBucketCommand,
  GetBucketLocationCommand,
  GetBucketAclCommand,
  ListObjectVersionsCommand,
  ListMultipartUploadsCommand,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getPreviewInfo } from '../utils/previewable';

export const RetentionMode = {
  GOVERNANCE: 'GOVERNANCE',
  COMPLIANCE: 'COMPLIANCE',
} as const;

export type RetentionMode = (typeof RetentionMode)[keyof typeof RetentionMode];

export type VersioningStatus = 'Enabled' | 'Suspended' | 'Unversioned';

export interface BucketLeftovers {
  objects: boolean;
  previousVersions: boolean;
  deleteMarkers: boolean;
  multipartUploads: boolean;
}

export class BucketNotEmptyError extends Error {
  constructor(public readonly leftovers: BucketLeftovers) {
    super('Bucket is not empty.');
    this.name = 'BucketNotEmptyError';
  }
}

export interface S3Bucket {
  name: string;
  creationDate: Date;
  region?: string;
}

export interface S3Object {
  key: string;
  size: number;
  lastModified: Date;
  isFolder: boolean;
  versionId?: string;
  isLatest?: boolean;
}

export interface ListObjectsResult {
  objects: S3Object[];
  continuationToken?: string;
  isTruncated: boolean;
}

export interface ListBucketsResult {
  buckets: S3Bucket[];
  continuationToken?: string;
  isTruncated: boolean;
}

export interface ListObjectVersionsResult {
  objects: S3Object[];
  keyMarker?: string;
  versionIdMarker?: string;
  isTruncated: boolean;
}

export const isAccessDeniedError = (err: unknown): boolean =>
  (err as { name?: string })?.name === 'AccessDenied' ||
  (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode === 403;

export const s3ErrorMessage = (err: unknown, fallback: string): string =>
  err instanceof Error && err.message ? err.message : fallback;

export const s3Service = {
  listBuckets: async (
    client: S3Client,
    continuationToken?: string,
    maxBuckets?: number,
    prefix?: string,
    abortSignal?: AbortSignal,
  ): Promise<ListBucketsResult> => {
    // Backend returns a token even when not truncated, so we work around it:
    // overfetch by 1, use the last kept bucket's name as an exclusive token.
    const fetchLimit = maxBuckets !== undefined ? maxBuckets + 1 : undefined;
    const { Buckets = [] } = await client.send(
      new ListBucketsCommand({ ContinuationToken: continuationToken, MaxBuckets: fetchLimit, Prefix: prefix }),
      { abortSignal },
    );
    const hasMore = maxBuckets !== undefined && Buckets.length > maxBuckets;
    const page = hasMore ? Buckets.slice(0, maxBuckets) : Buckets;
    return {
      buckets: page.map((b) => ({ name: b.Name!, creationDate: b.CreationDate!, region: b.BucketRegion })),
      continuationToken: hasMore ? page[page.length - 1].Name : undefined,
      isTruncated: hasMore,
    };
  },

  getBucketLocation: async (client: S3Client, bucket: string, abortSignal?: AbortSignal): Promise<string> => {
    const { LocationConstraint } = await client.send(new GetBucketLocationCommand({ Bucket: bucket }), { abortSignal });
    return LocationConstraint ?? 'us-east-1';
  },

  bucketExists: async (client: S3Client, name: string): Promise<boolean> => {
    try {
      await client.send(new HeadBucketCommand({ Bucket: name }));
      return true;
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404) return false;
      // 403: name taken by another account (S3 hides existence), so it's unavailable.
      if (status === 403) return true;
      throw err;
    }
  },

  createBucket: async (client: S3Client, name: string, region: string, objectLockEnabled?: boolean): Promise<void> => {
    await client.send(
      new CreateBucketCommand({
        Bucket: name,
        ...(region !== 'us-east-1' && {
          CreateBucketConfiguration: { LocationConstraint: region as never },
        }),
        ...(objectLockEnabled && { ObjectLockEnabledForBucket: true }),
      }),
    );
  },

  listObjects: async (
    client: S3Client,
    bucket: string,
    prefix = '',
    continuationToken?: string,
    maxKeys = 100,
  ): Promise<ListObjectsResult> => {
    const folderMarkerOffset = !continuationToken && prefix.endsWith('/') ? 1 : 0;
    const {
      Contents = [],
      CommonPrefixes = [],
      NextContinuationToken,
      IsTruncated,
    } = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        Delimiter: '/',
        ContinuationToken: continuationToken,
        MaxKeys: maxKeys + folderMarkerOffset,
      }),
    );

    const folders: S3Object[] = CommonPrefixes.map((p) => ({
      key: p.Prefix!,
      size: 0,
      lastModified: new Date(0),
      isFolder: true,
    }));

    const files: S3Object[] = Contents.filter((c) => !(c.Key === prefix && prefix.endsWith('/'))).map((c) => ({
      key: c.Key!,
      size: c.Size ?? 0,
      lastModified: c.LastModified ?? new Date(0),
      isFolder: false,
    }));

    return {
      objects: [...folders, ...files],
      continuationToken: NextContinuationToken,
      isTruncated: IsTruncated ?? false,
    };
  },

  listObjectVersions: async (
    client: S3Client,
    bucket: string,
    prefix = '',
    keyMarker?: string,
    versionIdMarker?: string,
    maxKeys = 100,
  ): Promise<ListObjectVersionsResult> => {
    const folderMarkerOffset = !keyMarker && prefix.endsWith('/') ? 1 : 0;
    const {
      Versions = [],
      CommonPrefixes = [],
      NextKeyMarker,
      NextVersionIdMarker,
      IsTruncated,
    } = await client.send(
      new ListObjectVersionsCommand({
        Bucket: bucket,
        Prefix: prefix,
        Delimiter: '/',
        KeyMarker: keyMarker,
        VersionIdMarker: versionIdMarker,
        MaxKeys: maxKeys + folderMarkerOffset,
      }),
    );

    const folders: S3Object[] = CommonPrefixes.map((p) => ({
      key: p.Prefix!,
      size: 0,
      lastModified: new Date(0),
      isFolder: true,
    }));

    const files: S3Object[] = Versions.filter((v) => !(v.Key === prefix && prefix.endsWith('/')))
      .map((v) => ({
        key: v.Key!,
        size: v.Size ?? 0,
        lastModified: v.LastModified ?? new Date(0),
        isFolder: false,
        versionId: v.VersionId,
        isLatest: v.IsLatest,
      }))
      .sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime());

    return {
      objects: [...folders, ...files],
      keyMarker: NextKeyMarker,
      versionIdMarker: NextVersionIdMarker,
      isTruncated: IsTruncated ?? false,
    };
  },

  uploadObject: async (
    client: S3Client,
    bucket: string,
    key: string,
    file: File,
    onProgress?: (percent: number) => void,
    abortSignal?: AbortSignal,
  ): Promise<void> => {
    const upload = new Upload({
      client,
      params: { Bucket: bucket, Key: key, Body: file, ContentType: file.type },
    });

    if (onProgress) {
      upload.on('httpUploadProgress', (progress) => {
        if (progress.loaded && progress.total) {
          onProgress(Math.round((progress.loaded / progress.total) * 100));
        }
      });
    }

    if (abortSignal) {
      if (abortSignal.aborted) {
        await upload.abort();
        throw new DOMException('Upload aborted', 'AbortError');
      }
      abortSignal.addEventListener(
        'abort',
        () => {
          void upload.abort();
        },
        { once: true },
      );
    }

    await upload.done();
  },

  getDownloadUrl: async (client: S3Client, bucket: string, key: string, versionId?: string): Promise<string> => {
    const filename = key.split('/').pop() ?? key;
    return getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        VersionId: versionId,
        ResponseContentDisposition: `attachment; filename="${filename}"`,
      }),
      { expiresIn: 900 },
    );
  },

  getPreviewUrl: async (client: S3Client, bucket: string, key: string, versionId?: string): Promise<string> => {
    const info = getPreviewInfo(key);
    if (!info) throw new Error('Preview is not available for this file type');
    // A presigned URL is signed locally and never fails on its own, so a permission
    // check here (via a real request) is required, otherwise a denied file would
    // silently render its raw S3 error body inline instead of surfacing as an error.
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key, VersionId: versionId }));
    const filename = key.split('/').pop() ?? key;
    return getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        VersionId: versionId,
        ResponseContentDisposition: `inline; filename="${filename}"`,
        ResponseContentType: info.contentType,
      }),
      { expiresIn: 900 },
    );
  },

  deleteObject: async (client: S3Client, bucket: string, key: string, versionId?: string): Promise<void> => {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key, VersionId: versionId }));
  },

  deleteObjects: async (
    client: S3Client,
    bucket: string,
    items: { key: string; versionId?: string }[],
  ): Promise<void> => {
    await client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: items.map(({ key, versionId }) => ({ Key: key, VersionId: versionId })) },
      }),
    );
  },

  getBucketVersioning: async (client: S3Client, bucket: string) => {
    const { Status, MFADelete } = await client.send(new GetBucketVersioningCommand({ Bucket: bucket }));
    const status: VersioningStatus =
      Status === 'Enabled' ? 'Enabled' : Status === 'Suspended' ? 'Suspended' : 'Unversioned';
    return { enabled: Status === 'Enabled', status, mfaDelete: MFADelete === 'Enabled' };
  },

  setBucketVersioning: async (client: S3Client, bucket: string, enabled: boolean): Promise<void> => {
    await client.send(
      new PutBucketVersioningCommand({
        Bucket: bucket,
        VersioningConfiguration: { Status: enabled ? 'Enabled' : 'Suspended' },
      }),
    );
  },

  getBucketLogging: async (client: S3Client, bucket: string) => {
    const { LoggingEnabled } = await client.send(new GetBucketLoggingCommand({ Bucket: bucket }));
    return {
      enabled: !!LoggingEnabled,
      targetBucket: LoggingEnabled?.TargetBucket,
      targetPrefix: LoggingEnabled?.TargetPrefix,
    };
  },

  setBucketLogging: async (
    client: S3Client,
    bucket: string,
    enabled: boolean,
    targetBucket?: string,
    targetPrefix?: string,
  ): Promise<void> => {
    await client.send(
      new PutBucketLoggingCommand({
        Bucket: bucket,
        BucketLoggingStatus:
          enabled && targetBucket
            ? { LoggingEnabled: { TargetBucket: targetBucket, TargetPrefix: targetPrefix ?? '' } }
            : {},
      }),
    );
  },

  getObjectLockConfig: async (client: S3Client, bucket: string) => {
    try {
      const { ObjectLockConfiguration } = await client.send(new GetObjectLockConfigurationCommand({ Bucket: bucket }));
      return {
        lockEnabledAtCreation: ObjectLockConfiguration?.ObjectLockEnabled === 'Enabled',
        enabled: !!ObjectLockConfiguration?.Rule?.DefaultRetention,
        mode: ObjectLockConfiguration?.Rule?.DefaultRetention?.Mode,
        days: ObjectLockConfiguration?.Rule?.DefaultRetention?.Days,
        years: ObjectLockConfiguration?.Rule?.DefaultRetention?.Years,
      };
    } catch {
      return { lockEnabledAtCreation: false, enabled: false };
    }
  },

  setObjectLockConfig: async (
    client: S3Client,
    bucket: string,
    mode: RetentionMode,
    days?: number,
    years?: number,
  ): Promise<void> => {
    await client.send(
      new PutObjectLockConfigurationCommand({
        Bucket: bucket,
        ObjectLockConfiguration: {
          ObjectLockEnabled: 'Enabled',
          Rule: { DefaultRetention: { Mode: mode, Days: days, Years: years } },
        },
      }),
    );
  },

  clearObjectLockConfig: async (client: S3Client, bucket: string): Promise<void> => {
    await client.send(
      new PutObjectLockConfigurationCommand({
        Bucket: bucket,
        ObjectLockConfiguration: { ObjectLockEnabled: 'Enabled' },
      }),
    );
  },

  getObjectRetention: async (client: S3Client, bucket: string, key: string, versionId?: string) => {
    try {
      const { Retention } = await client.send(
        new GetObjectRetentionCommand({ Bucket: bucket, Key: key, VersionId: versionId }),
      );
      return Retention ? { mode: Retention.Mode, retainUntilDate: Retention.RetainUntilDate } : null;
    } catch {
      return null;
    }
  },

  setObjectRetention: async (
    client: S3Client,
    bucket: string,
    key: string,
    mode: RetentionMode,
    retainUntilDate: Date,
    versionId?: string,
  ): Promise<void> => {
    await client.send(
      new PutObjectRetentionCommand({
        Bucket: bucket,
        Key: key,
        VersionId: versionId,
        Retention: { Mode: mode, RetainUntilDate: retainUntilDate },
      }),
    );
  },

  getBucketLeftovers: async (client: S3Client, bucket: string): Promise<BucketLeftovers> => {
    const [objects, versions, uploads] = await Promise.all([
      client.send(new ListObjectsV2Command({ Bucket: bucket, MaxKeys: 1 })).catch(() => undefined),
      client.send(new ListObjectVersionsCommand({ Bucket: bucket, MaxKeys: 1000 })).catch(() => undefined),
      client.send(new ListMultipartUploadsCommand({ Bucket: bucket, MaxUploads: 1 })).catch(() => undefined),
    ]);

    return {
      objects: (objects?.KeyCount ?? 0) > 0,
      previousVersions: (versions?.Versions ?? []).some((version) => !version.IsLatest),
      deleteMarkers: (versions?.DeleteMarkers ?? []).length > 0,
      multipartUploads: (uploads?.Uploads ?? []).length > 0,
    };
  },

  deleteBucket: async (client: S3Client, bucket: string): Promise<void> => {
    const leftovers = await s3Service.getBucketLeftovers(client, bucket);
    if (Object.values(leftovers).some(Boolean)) {
      throw new BucketNotEmptyError(leftovers);
    }

    try {
      await client.send(new DeleteBucketCommand({ Bucket: bucket }));
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 403) {
        throw new Error("You don't have permission to delete this bucket.");
      }
      throw err;
    }
  },

  getBucketVisibility: async (
    client: S3Client,
    bucket: string,
    abortSignal?: AbortSignal,
  ): Promise<'public' | 'private'> => {
    try {
      const { Grants = [] } = await client.send(new GetBucketAclCommand({ Bucket: bucket }), { abortSignal });
      const isPublic = Grants.some(
        (g) => g.Grantee?.URI?.includes('AllUsers') || g.Grantee?.URI?.includes('AuthenticatedUsers'),
      );
      return isPublic ? 'public' : 'private';
    } catch {
      return 'private';
    }
  },
};
