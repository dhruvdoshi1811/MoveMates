import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createApp } from '../src/app.js';
import { config } from '../src/config/env.js';
import { createUser, authCookie } from './helpers.js';

// Don't talk to AWS in tests.
vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: vi.fn() }));

const app = createApp();
const presign = (user) => request(app).post('/api/uploads/presign').set('Cookie', authCookie(user));

beforeEach(() => {
  config.aws.bucket = 'test-bucket';
  config.aws.region = 'us-east-2';
  getSignedUrl.mockReset();
  getSignedUrl.mockResolvedValue('https://test-bucket.s3.us-east-2.amazonaws.com/signed-put');
});

describe('POST /api/uploads/presign', () => {
  it('returns a presigned PUT URL and the public file URL', async () => {
    const user = await createUser();
    const res = await presign(user).send({ contentType: 'image/png', size: 1024 });

    expect(res.status).toBe(200);
    expect(res.body.uploadUrl).toBe('https://test-bucket.s3.us-east-2.amazonaws.com/signed-put');
    expect(res.body.fileUrl).toMatch(
      new RegExp(
        `^https://test-bucket\\.s3\\.us-east-2\\.amazonaws\\.com/jobs/${user.id}/[0-9a-f-]{36}\\.png$`,
      ),
    );
    const command = getSignedUrl.mock.calls[0][1];
    expect(command.input).toMatchObject({ Bucket: 'test-bucket', ContentType: 'image/png' });
    expect(res.body.fileUrl.endsWith(command.input.Key)).toBe(true);
  });

  it('only allows JPEG, PNG and WebP', async () => {
    const user = await createUser();
    const res = await presign(user).send({ contentType: 'image/gif' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(getSignedUrl).not.toHaveBeenCalled();
  });

  it('rejects files over 5 MB', async () => {
    const user = await createUser();
    const res = await presign(user).send({ contentType: 'image/jpeg', size: 6 * 1024 * 1024 });
    expect(res.status).toBe(400);
  });

  it('returns 503 when S3 is not configured', async () => {
    config.aws.bucket = '';
    const user = await createUser();
    const res = await presign(user).send({ contentType: 'image/jpeg' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('UPLOADS_NOT_CONFIGURED');
  });

  it('requires login', async () => {
    const res = await request(app).post('/api/uploads/presign').send({ contentType: 'image/jpeg' });
    expect(res.status).toBe(401);
  });
});