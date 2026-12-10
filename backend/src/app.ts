import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import fs from 'fs';
import { config } from './config';
import v1 from './routes/v1.extensions';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  const devLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
  app.use(
    cors({
      origin: (origin, cb) => {
        // native mobile apps & curl send no Origin header
        if (!origin || config.webOrigins.includes(origin) || (!config.isProd && devLocal.test(origin))) return cb(null, true);
        cb(null, false);
      },
      credentials: true,
    })
  );
  // Room photos arrive base64-encoded inside JSON.
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'InterioX Backend', timestamp: new Date().toISOString() });
  });

  // Uploaded files (random 128-bit names; images only — verified by magic bytes on upload)
  fs.mkdirSync(config.uploadsDir, { recursive: true });
  app.use('/uploads', express.static(config.uploadsDir, { maxAge: '30d', index: false, dotfiles: 'deny' }));

  // AI-generated images: proxied from the AI engine so phones/emulators only ever need to reach this server.
  app.get('/media/:file', async (req, res, next) => {
    try {
      const file = req.params.file;
      if (!/^[A-Za-z0-9_.-]+\.(jpg|jpeg|png)$/i.test(file) || file.includes('..')) {
        return res.status(400).json({ success: false, message: 'Bad file name' });
      }
      const upstream = await fetch(`${config.aiUrl}/generated/${file}`).catch(() => null);
      if (!upstream || !upstream.ok) return res.status(404).json({ success: false, message: 'Image not found' });
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch (e) {
      next(e);
    }
  });

  app.use('/api/v1', v1);

  app.use((_req, res) => res.status(404).json({ success: false, message: 'Route not found' }));

  // Central error mapping — validation/cast/duplicate problems are the caller's fault (4xx), not a crash.
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    let status = err.status || err.statusCode || 500;
    let message = err.message || 'Internal Server Error';
    if (err.name === 'ValidationError') {
      status = 400;
      message = Object.values<any>(err.errors || {}).map((e) => e.message).join('; ') || message;
    } else if (err.name === 'CastError') {
      status = 400;
      message = `Invalid value for ${err.path}`;
    } else if (err.code === 11000) {
      status = 409;
      message = `Duplicate value for ${Object.keys(err.keyPattern || {}).join(', ') || 'a unique field'}`;
    } else if (err.type === 'entity.parse.failed') {
      status = 400;
      message = 'Malformed JSON body';
    } else if (err.type === 'entity.too.large') {
      status = 413;
      message = 'Request is too large (max 25 MB)';
    }
    if (status >= 500) {
      console.error('[Error]', err);
      if (config.isProd) message = 'Internal Server Error';
    }
    res.status(status).json({ success: false, message });
  });

  return app;
}
