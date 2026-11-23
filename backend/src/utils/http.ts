import crypto from 'crypto';
import mongoose from 'mongoose';
import { NextFunction, Request, RequestHandler, Response } from 'express';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Wrap an async route handler so rejected promises reach the error middleware (Express 4). */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<any>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

/** Copy only whitelisted keys (prevents mass-assignment of status/role/etc.). */
export function pick(src: any, keys: string[]): Record<string, any> {
  const out: Record<string, any> = {};
  if (!src || typeof src !== 'object') return out;
  for (const k of keys) {
    if (src[k] !== undefined) out[k] = src[k];
  }
  return out;
}

export function nextCode(prefix: string, len = 6): string {
  const rnd = crypto
    .randomBytes(12)
    .toString('base64')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, len);
  return `${prefix}-${new Date().getFullYear()}-${rnd}`;
}

export const isId = (v: unknown): v is string => typeof v === 'string' && mongoose.isValidObjectId(v);

export function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function uid(req: Request): string {
  return String((req as any).user?.id || '');
}

export function role(req: Request): string {
  return String((req as any).user?.role || '');
}

export function badRequest(message: string): never {
  throw new HttpError(400, message);
}
export function notFound(what = 'Resource'): never {
  throw new HttpError(404, `${what} not found`);
}
export function forbidden(message = 'You do not have permission to do that'): never {
  throw new HttpError(403, message);
}

export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Case-insensitive match against an allowed list; returns the canonical value or undefined. */
export function canonical(value: unknown, allowed: readonly string[]): string | undefined {
  if (typeof value !== 'string') return undefined;
  const norm = (s: string) => s.toLowerCase().replace(/[\s_-]+/g, '');
  return allowed.find((a) => norm(a) === norm(value));
}
