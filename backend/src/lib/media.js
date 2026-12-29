import { randomBytes } from 'node:crypto';
import { config } from './config.js';
import { col } from './db.js';
import { HttpError } from './http.js';

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // Vercel rejects request bodies above 4.5 MB

/** Detects the type from the file's own bytes. SVG is refused on purpose: it can carry scripts. */
const sniff = (b) => {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (/^GIF8[79]a$/.test(b.toString('latin1', 0, 6))) return 'image/gif';
  return null;
};

/** Saves an image and returns its public URL. */
export const saveImage = async (buffer, req, source) => {
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new HttpError(400, 'No image received.');
  if (buffer.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'Image must be under 4 MB.');
  const contentType = sniff(buffer);
  if (!contentType) throw new HttpError(400, 'Only JPG, PNG, WebP or GIF images are allowed.');
  const _id = randomBytes(16).toString('hex');
  await (await col('media')).insertOne({ _id, contentType, data: buffer, size: buffer.length, source, createdAt: new Date() });
  return `${config.apiUrl || `${req.protocol}://${req.get('host')}`}/api/media/${_id}`;
};

export const serveImage = async (req, res) => {
  const m = await (await col('media')).findOne({ _id: String(req.params.id) });
  if (!m) throw new HttpError(404, 'Image not found');
  res.set({ 'Content-Type': m.contentType, 'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable' });
  res.send(m.data);
};
