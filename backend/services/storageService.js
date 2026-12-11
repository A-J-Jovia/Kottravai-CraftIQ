const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

function isS3Configured() {
  const { AWS_S3_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY } = process.env;
  return Boolean(
    AWS_S3_BUCKET &&
      AWS_S3_BUCKET.trim() &&
      AWS_REGION &&
      AWS_REGION.trim() &&
      AWS_ACCESS_KEY_ID &&
      AWS_ACCESS_KEY_ID.trim() &&
      AWS_SECRET_ACCESS_KEY &&
      AWS_SECRET_ACCESS_KEY.trim()
  );
}

function getStorageMode() {
  return isS3Configured() ? 's3' : 'local';
}

function createS3Client() {
  return new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });
}

function sanitizeKey(key) {
  return String(key)
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split('/')
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .join('/');
}

/**
 * Upload a file buffer to AWS S3 when configured, or fall back to local /backend/uploads/.
 * @param {Buffer} buffer
 * @param {string} key
 * @param {string} contentType
 * @returns {Promise<{ url: string, key: string, storage: 's3' | 'local' }>}
 */
async function uploadBuffer(buffer, key, contentType = 'application/octet-stream') {
  const cleanKey = sanitizeKey(key);
  if (!cleanKey) {
    throw new Error('Invalid storage key');
  }

  if (isS3Configured()) {
    const client = createS3Client();
    const bucket = process.env.AWS_S3_BUCKET;

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: cleanKey,
        Body: buffer,
        ContentType: contentType,
      })
    );

    const signedUrl = await getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: cleanKey }),
      { expiresIn: 3600 * 24 }
    );

    return {
      url: signedUrl,
      key: cleanKey,
      storage: 's3',
    };
  }

  const targetPath = path.resolve(UPLOADS_DIR, cleanKey);
  if (!targetPath.startsWith(path.resolve(UPLOADS_DIR))) {
    throw new Error('Invalid local upload path');
  }

  await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.promises.writeFile(targetPath, buffer);

  const port = process.env.PORT || 5000;
  const baseUrl = process.env.PUBLIC_BASE_URL || `http://localhost:${port}`;

  return {
    url: `${baseUrl.replace(/\/$/, '')}/uploads/${cleanKey}`,
    key: cleanKey,
    storage: 'local',
  };
}

/**
 * Generate a fresh signed S3 URL (on demand) for an existing storage key,
 * or return the local /uploads URL when running in local disk mode.
 * @param {string} key
 * @param {string} fallbackUrl
 * @returns {Promise<string>}
 */
async function getFreshUrl(key, fallbackUrl = '') {
  const cleanKey = sanitizeKey(key || '');
  if (!cleanKey) {
    return fallbackUrl || '';
  }

  if (isS3Configured()) {
    const client = createS3Client();
    const bucket = process.env.AWS_S3_BUCKET;
    return getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: cleanKey }),
      { expiresIn: 3600 * 24 }
    );
  }

  const targetPath = path.resolve(UPLOADS_DIR, cleanKey);
  if (targetPath.startsWith(path.resolve(UPLOADS_DIR)) && fs.existsSync(targetPath)) {
    const port = process.env.PORT || 5000;
    const baseUrl = process.env.PUBLIC_BASE_URL || `http://localhost:${port}`;
    return `${baseUrl.replace(/\/$/, '')}/uploads/${cleanKey}`;
  }

  return fallbackUrl || '';
}

module.exports = {
  uploadBuffer,
  getFreshUrl,
  isS3Configured,
  getStorageMode,
  UPLOADS_DIR,
};
