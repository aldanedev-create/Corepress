import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { env } from './env';
import {
  destroyAsset,
  isCloudinaryConfigured,
  type UploadedAsset,
} from './cloudinary';

const NEON_ASSET_PREFIX = 'neon:';

let client: S3Client | undefined;

function getStorageConfig() {
  const { AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION } = env;
  if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY || !AWS_ENDPOINT_URL_S3 || !AWS_REGION) {
    throw new Error('Neon Object Storage is not configured');
  }

  return {
    accessKeyId: AWS_ACCESS_KEY_ID,
    secretAccessKey: AWS_SECRET_ACCESS_KEY,
    endpoint: AWS_ENDPOINT_URL_S3,
    region: AWS_REGION,
    bucket: env.NEON_STORAGE_BUCKET,
  };
}

function getClient(): S3Client {
  const config = getStorageConfig();
  client ??= new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  return client;
}

export function isNeonStorageConfigured(): boolean {
  return Boolean(
    env.AWS_ACCESS_KEY_ID &&
      env.AWS_SECRET_ACCESS_KEY &&
      env.AWS_ENDPOINT_URL_S3 &&
      env.AWS_REGION
  );
}

export function getMediaStorageProvider(): 'cloudinary' | 'neon' | 'disabled' {
  if (isCloudinaryConfigured()) return 'cloudinary';
  if (isNeonStorageConfigured()) return 'neon';
  return 'disabled';
}

export async function uploadToNeonStorage(
  buffer: Buffer,
  mimeType: string
): Promise<UploadedAsset> {
  const config = getStorageConfig();
  const key = `media/${randomUUID()}`;

  await getClient().send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return {
    url: `${config.endpoint.replace(/\/+$/, '')}/${config.bucket}/${key}`,
    publicId: `${NEON_ASSET_PREFIX}${key}`,
    resourceType: 'neon',
    bytes: buffer.length,
  };
}

export async function deleteStoredAsset(publicId: string, resourceType: string): Promise<void> {
  if (publicId.startsWith(NEON_ASSET_PREFIX)) {
    const key = publicId.slice(NEON_ASSET_PREFIX.length);
    if (!key.startsWith('media/')) {
      throw new Error('Invalid Neon Object Storage key');
    }

    await getClient().send(
      new DeleteObjectCommand({
        Bucket: env.NEON_STORAGE_BUCKET,
        Key: key,
      })
    );
    return;
  }

  if (isCloudinaryConfigured()) {
    await destroyAsset(publicId, resourceType);
  }
}
