import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { User } from '../models/User';
import { authenticate } from '../middleware/authenticate';
import { ah, badRequest, notFound, pick, uid } from '../utils/http';
import { rateLimit } from '../utils/rateLimit';
import { GoogleAuthError, verifyGoogleIdToken } from '../services/googleAuth.service';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD = 8;

export function signToken(user: any): string {
  return jwt.sign(
    { id: String(user._id), role: user.role, email: user.email, name: user.name },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn } as jwt.SignOptions
  );
}

export function publicUser(u: any) {
  return { id: String(u._id), name: u.name, email: u.email, role: u.role, phone: u.phone || undefined, authProvider: u.authProvider || 'local', googleLinked: !!u.googleId };
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 15,
  key: (req) => `${req.ip}|${String(req.body?.email || '').toLowerCase()}`,
  message: 'Too many login attempts. Please wait a few minutes and try again.',
});

// POST /api/v1/auth/login
router.post(
  '/auth/login',
  loginLimiter,
  ah(async (req, res) => {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const password = String(req.body?.password || '');
    if (!email || !password) badRequest('Email and password are required');

    const user: any = await User.findOne({ email }).select('+passwordHash');
    // Same message for unknown user / wrong password so accounts can't be enumerated.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'This account has been suspended. Please contact InterioX support.' });
    }
    user.lastLoginAt = new Date();
    await user.save();
    res.json({ success: true, data: { accessToken: signToken(user), user: publicUser(user) } });
  })
);

// POST /api/v1/auth/register  — customers only. Staff are created by admins (POST /users).
router.post(
  '/auth/register',
  rateLimit({ windowMs: 60 * 60_000, max: 20, message: 'Too many sign-ups from this network. Try again later.' }),
  ah(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').toLowerCase().trim();
    const password = String(req.body?.password || '');
    const phone = req.body?.phone ? String(req.body.phone).trim() : undefined;
    if (!name || !email || !password) badRequest('Name, email and password are required');
    if (!EMAIL_RE.test(email)) badRequest('Please enter a valid email address');
    if (password.length < MIN_PASSWORD) badRequest(`Password must be at least ${MIN_PASSWORD} characters`);
    if (await User.exists({ email })) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }
    const user: any = await User.create({
      name,
      email,
      phone,
      passwordHash: await bcrypt.hash(password, 12),
      role: 'customer',
      isActive: true,
    });
    res.status(201).json({ success: true, data: { accessToken: signToken(user), user: publicUser(user) } });
  })
);

// POST /api/v1/auth/google — sign in / sign up with a Google ID token. Customers only.
router.post(
  '/auth/google',
  rateLimit({ windowMs: 15 * 60_000, max: 30, message: 'Too many sign-in attempts. Please wait a few minutes and try again.' }),
  ah(async (req, res) => {
    if (!config.googleClientId) {
      return res.status(503).json({ success: false, message: 'Google sign-in is not configured on this server.' });
    }
    const credential = String(req.body?.credential || '');
    if (!credential) badRequest('Google credential is required');

    let profile;
    try {
      profile = await verifyGoogleIdToken(credential);
    } catch (err) {
      if (err instanceof GoogleAuthError) {
        return res.status(401).json({ success: false, message: 'Google sign-in failed. Please try again.' });
      }
      throw err;
    }

    let user: any = await User.findOne({ googleId: profile.sub });
    if (!user) user = await User.findOne({ email: profile.email });

    if (user) {
      // Staff accounts are created by admins and must use their password.
      if (user.role !== 'customer') {
        return res.status(403).json({ success: false, message: 'Staff accounts must sign in with email and password.' });
      }
      if (!user.isActive) {
        return res.status(403).json({ success: false, message: 'This account has been suspended. Please contact InterioX support.' });
      }
      if (!user.googleId) user.googleId = profile.sub; // link Google to the existing customer account
    } else {
      user = new User({
        name: profile.name,
        email: profile.email,
        // Google-only accounts get an unguessable password nobody knows; they sign in with Google.
        passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10),
        role: 'customer',
        isActive: true,
        authProvider: 'google',
        googleId: profile.sub,
      });
    }
    user.lastLoginAt = new Date();
    await user.save();
    res.json({ success: true, data: { accessToken: signToken(user), user: publicUser(user) } });
  })
);

// GET /api/v1/auth/me
router.get(
  '/auth/me',
  authenticate,
  ah(async (req, res) => {
    const user = await User.findById(uid(req));
    if (!user) notFound('User');
    res.json({ success: true, data: user });
  })
);

// PATCH /api/v1/auth/me — profile + saved house addresses
router.patch(
  '/auth/me',
  authenticate,
  ah(async (req, res) => {
    const body = pick(req.body, ['name', 'phone', 'addresses']);
    if (body.name !== undefined && !String(body.name).trim()) badRequest('Name cannot be empty');
    if (body.addresses !== undefined) {
      if (!Array.isArray(body.addresses) || body.addresses.length > 10) badRequest('addresses must be a list of up to 10 entries');
      body.addresses = body.addresses
        .map((a: any) => pick(a, ['label', 'line1', 'city', 'state', 'pincode']))
        .filter((a: any) => a.line1 && String(a.line1).trim());
    }
    const user = await User.findByIdAndUpdate(uid(req), { $set: body }, { new: true, runValidators: true });
    if (!user) notFound('User');
    res.json({ success: true, data: user });
  })
);

// POST /api/v1/auth/change-password
router.post(
  '/auth/change-password',
  authenticate,
  ah(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) badRequest('currentPassword and newPassword are required');
    if (String(newPassword).length < MIN_PASSWORD) badRequest(`New password must be at least ${MIN_PASSWORD} characters`);
    const user: any = await User.findById(uid(req)).select('+passwordHash');
    if (user?.authProvider === 'google') {
      return res.status(400).json({ success: false, message: 'This account signs in with Google and has no password to change.' });
    }
    if (!user || !(await bcrypt.compare(String(currentPassword), user.passwordHash))) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }
    user.passwordHash = await bcrypt.hash(String(newPassword), 12);
    await user.save();
    res.json({ success: true, message: 'Password updated' });
  })
);

export default router;
