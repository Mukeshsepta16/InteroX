import { NextFunction, Request, Response } from 'express';

/** Tiny dependency-free in-memory limiter (per process). Good enough for login brute-force protection. */
export function rateLimit(opts: { windowMs: number; max: number; key?: (req: Request) => string; message?: string }) {
  const hits = new Map<string, { count: number; reset: number }>();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }, Math.min(opts.windowMs, 60_000));
  timer.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = opts.key ? opts.key(req) : req.ip || 'anon';
    const now = Date.now();
    let rec = hits.get(key);
    if (!rec || rec.reset <= now) {
      rec = { count: 0, reset: now + opts.windowMs };
      hits.set(key, rec);
    }
    rec.count += 1;
    if (rec.count > opts.max) {
      res.setHeader('Retry-After', String(Math.ceil((rec.reset - now) / 1000)));
      return res.status(429).json({ success: false, message: opts.message || 'Too many attempts. Please try again later.' });
    }
    next();
  };
}
