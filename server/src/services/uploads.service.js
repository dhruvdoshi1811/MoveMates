import { randomUUID } from 'node:crypto';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../config/env.js';
import { HttpError } from '../middleware/error.js';

export const PHOTO_CONTENT_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const URL_TTL_SECONDS = 5 * 60;

let s3;
function getS3() {
  if (!s3) {
    const { region, accessKeyId, secretAccessKey } = config.aws;
    s3 = new S3Client({
      region,
      credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
      // Newer SDK versions sign a CRC32 checksum of the (empty) body into presigned URLs,
      // which makes browser uploads fail. Only add checksums when S3 requires them.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }
  return s3;
}

export function publicPhotoUrl(key) {
  const { bucket, region } = config.aws;
  return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
}

/** Presigned PUT URL for one photo. The browser uploads straight to S3, not through our server. */
export async function createPhotoUpload(userId, contentType) {
  const { bucket, region } = config.aws;
  if (!bucket || !region) {
    throw new HttpError(
      503,
      'UPLOADS_NOT_CONFIGURED',
      'Photo uploads are not set up yet. You can still post the job without photos.',
    );
  }
  const key = `jobs/${userId}/${randomUUID()}.${PHOTO_CONTENT_TYPES[contentType]}`;
  const command = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType });
  const uploadUrl = await getSignedUrl(getS3(), command, { expiresIn: URL_TTL_SECONDS });
  return { uploadUrl, fileUrl: publicPhotoUrl(key) };
}