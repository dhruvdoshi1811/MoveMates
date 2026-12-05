import { api, ApiError } from './client';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Upload one image straight to S3 and return its public URL.
 *   const url = await uploadPhoto(file, { onProgress: (pct) => … });
 */
export async function uploadPhoto(file, { onProgress } = {}) {
  const { uploadUrl, fileUrl } = await api.post('/uploads/presign', {
    contentType: file.type,
    size: file.size,
  });

  // XHR instead of fetch so we can report upload progress.
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new ApiError(xhr.status, 'UPLOAD_FAILED', 'Photo upload failed. Please try again.'));
    xhr.onerror = () =>
      reject(
        new ApiError(0, 'UPLOAD_FAILED', 'Photo upload failed. Check your connection and try again.'),
      );
    xhr.send(file);
  });

  return fileUrl;
}