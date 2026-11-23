import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { User } from '../models/User';

export interface AuthUser {
  id: string;
  _id: string;
  name: string;
  email: string;
  role: string;
}

/**
 * Verifies the bearer token, then re-reads the user so that suspended accounts and
 * role changes take effect immediately instead of living on inside an old token.
 */
export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Unauthorized: No token provided' });
  }
  let decoded: any;
  try {
    decoded = jwt.verify(header.split(' ')[1], config.jwtSecret);
  } catch {
    return res.status(401).json({ success: false, message: 'Unauthorized: Invalid or expired token' });
  }
  try {
    const user: any = await User.findById(decoded.id).select('name email role isActive').lean();
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Unauthorized: account not found or suspended' });
    }
    const id = String(user._id);
    (req as any).user = { id, _id: id, name: user.name, email: user.email, role: user.role } as AuthUser;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const r = (req as any).user?.role;
    if (!r || !roles.includes(r)) {
      return res.status(403).json({ success: false, message: 'Forbidden: your role cannot perform this action' });
    }
    next();
  };
}
