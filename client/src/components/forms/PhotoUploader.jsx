import { useEffect, useId, useRef, useState } from 'react';
import { MAX_PHOTO_BYTES, PHOTO_TYPES, uploadPhoto } from '../../api/uploads';
import { useToast } from '../ui';
import styles from './PhotoUploader.module.css';

let nextTempId = 1;

/**
 * Pick up to `max` photos; each one uploads to S3 right away with a progress overlay.
 *   <PhotoUploader value={photos} onChange={setPhotos} onBusyChange={setUploading} />
 * `value` is the list of uploaded URLs (what the API stores in job.photos).
 */
export default function PhotoUploader({
  value = [],
  onChange,
  onBusyChange,
  max = 6,
  label = 'Photos (optional)',
}) {
  const toast = useToast();
  const labelId = useId();
  const hintId = useId();
  const [pending, setPending] = useState([]); // [{ id, file, previewUrl, progress }]
  const latest = useRef(value);
  latest.current = value;

  useEffect(() => {
    onBusyChange?.(pending.length > 0);
  }, [pending.length, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  function commit(next) {
    latest.current = next;
    onChange(next);
  }

  async function handleFiles(files) {
    const room = max - latest.current.length - pending.length;
    if (room <= 0) {
      toast.info(`You can add up to ${max} photos.`);
      return;
    }
    const valid = files.filter((file) => {
      if (!PHOTO_TYPES.includes(file.type)) {
        toast.error(`${file.name} isn’t a JPEG, PNG or WebP image.`);
        return false;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        toast.error(`${file.name} is over 5 MB. Try a smaller photo.`);
        return false;
      }
      return true;
    });
    if (valid.length > room) {
      toast.info(`Only ${room} more photo${room === 1 ? '' : 's'} fit (max ${max}).`);
    }
    const batch = valid.slice(0, room).map((file) => ({
      id: nextTempId++,
      file,
      previewUrl: URL.createObjectURL(file),
      progress: 0,
    }));
    if (!batch.length) return;
    setPending((p) => [...p, ...batch]);

    const results = await Promise.allSettled(
      batch.map((item) =>
        uploadPhoto(item.file, {
          onProgress: (progress) =>
            setPending((p) => p.map((x) => (x.id === item.id ? { ...x, progress } : x))),
        }),
      ),
    );

    const failed = results.find((r) => r.status === 'rejected');
    if (failed) toast.error(failed.reason?.message || 'Some photos failed to upload.');
    const urls = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    if (urls.length) commit([...latest.current, ...urls].slice(0, max));

    batch.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    const done = new Set(batch.map((item) => item.id));
    setPending((p) => p.filter((x) => !done.has(x.id)));
  }

  const canAdd = value.length + pending.length < max;

  return (
    <div className={styles.uploader}>
      <span id={labelId} className={styles.label}>
        {label}
      </span>
      <ul className={styles.grid} aria-labelledby={labelId}>
        {value.map((url, i) => (
          <li key={url} className={styles.tile}>
            <img src={url} alt={`Job photo ${i + 1}`} className={styles.thumb} />
            <button
              type="button"
              className={styles.remove}
              onClick={() => commit(value.filter((u) => u !== url))}
              aria-label={`Remove photo ${i + 1}`}
            >
              ✕
            </button>
          </li>
        ))}
        {pending.map((item) => (
          <li key={item.id} className={styles.tile}>
            <img src={item.previewUrl} alt="" className={styles.thumb} />
            <span className={styles.progress} role="status">
              <span className="visually-hidden">Uploading </span>
              {item.progress}%
            </span>
          </li>
        ))}
        {canAdd && (
          <li>
            <label className={styles.add}>
              <input
                type="file"
                accept={PHOTO_TYPES.join(',')}
                multiple
                className="visually-hidden"
                aria-describedby={hintId}
                onChange={(e) => {
                  const files = [...e.target.files];
                  e.target.value = '';
                  handleFiles(files);
                }}
              />
              <span className={styles.addIcon} aria-hidden="true">
                +
              </span>
              <span>Add photos</span>
            </label>
          </li>
        )}
      </ul>
      <p id={hintId} className={styles.hint}>
        Photos help helpers size up the job. Up to {max} · JPEG, PNG or WebP · 5 MB max each.
      </p>
    </div>
  );
}