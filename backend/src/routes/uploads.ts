import crypto from 'crypto';
import { Router } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { config } from '../lib/config';
import { badRequest } from '../lib/errors';
import { requireAuth } from '../middleware/auth';

export const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase() || '.jpg'}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)),
});

export const uploadsRouter = Router();

// Store logos, covers and product photos. Swap for S3 / Cloudinary in production.
uploadsRouter.post('/', requireAuth('SELLER', 'ADMIN'), upload.single('file'), (req, res) => {
  if (!req.file) throw badRequest('Şəkil faylı lazımdır (jpg, png, webp, max 5MB)');
  res.json({ url: `${config.publicUrl}/uploads/${req.file.filename}` });
});
