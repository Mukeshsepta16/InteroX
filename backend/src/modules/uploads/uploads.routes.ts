import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import { config } from '../../config';
import { ah, badRequest, HttpError } from '../../utils/http';

const router = Router();
const MAX_BYTES = 8 * 1024 * 1024;

/** Detect the real image type from magic bytes — never trust the client-declared type. */
export function sniffImage(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', mime: 'image/png' };
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  return null;
}

/**
 * POST /uploads  { dataUrl: "data:image/jpeg;base64,..." }  or  { base64: "..." }
 * Stores the image on disk and returns a relative URL ("/uploads/..."). Used for room photos on
 * service requests, work-progress photos, portfolio images and review/support attachments.
 * Swap this module for S3/Cloudinary when you outgrow local disk.
 */
router.post(
  '/uploads',
  ah(async (req, res) => {
    const raw: string = String(req.body?.dataUrl || req.body?.base64 || '');
    if (!raw) badRequest('Provide dataUrl (data:image/...;base64,...) or base64');
    const b64 = raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : raw;
    const buf = Buffer.from(b64, 'base64');
    if (buf.length === 0) badRequest('Empty image');
    if (buf.length > MAX_BYTES) throw new HttpError(413, 'Image is too large (max 8 MB)');
    const kind = sniffImage(buf);
    if (!kind) badRequest('Only JPEG, PNG or WebP images are allowed');

    const bucket = new Date().toISOString().slice(0, 7); // YYYY-MM
    const dir = path.join(config.uploadsDir, bucket);
    await fs.promises.mkdir(dir, { recursive: true });
    const name = `${crypto.randomBytes(16).toString('hex')}.${kind.ext}`;
    await fs.promises.writeFile(path.join(dir, name), buf);
    res.status(201).json({ success: true, data: { url: `/uploads/${bucket}/${name}`, bytes: buf.length, mime: kind.mime } });
  })
);

export default router;
