import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../../models/User';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, escapeRegex, forbidden, notFound, pick, role as roleOf, uid, isId } from '../../utils/http';
import { ROLES, STAFF_ROLES } from '../../utils/roles';
import { MIN_PASSWORD } from '../../routes/auth.routes';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Which roles may the acting user assign / manage? */
function assignableRoles(actorRole: string): string[] {
  if (actorRole === 'super_admin') return [...ROLES];
  if (actorRole === 'admin') return ['interior_designer', 'technician', 'customer_support', 'customer'];
  return [];
}

// GET /users?role=&q=
router.get(
  '/users',
  requireRole('super_admin', 'admin', 'customer_support'),
  ah(async (req, res) => {
    const filter: Record<string, any> = {};
    if (typeof req.query.role === 'string' && (ROLES as readonly string[]).includes(req.query.role)) filter.role = req.query.role;
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const users = await User.find(filter).sort({ createdAt: -1 }).limit(500);
    res.json({ success: true, data: users });
  })
);

// POST /users — admins create staff (and customers). Staff can never self-register.
router.post(
  '/users',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').toLowerCase().trim();
    const password = String(req.body?.password || '');
    const newRole = String(req.body?.role || '');
    if (!name || !email || !password || !newRole) badRequest('name, email, password and role are required');
    if (!EMAIL_RE.test(email)) badRequest('Please enter a valid email address');
    if (password.length < MIN_PASSWORD) badRequest(`Password must be at least ${MIN_PASSWORD} characters`);
    if (!assignableRoles(roleOf(req)).includes(newRole)) forbidden(`Your role cannot create "${newRole}" accounts`);
    if (await User.exists({ email })) return res.status(409).json({ success: false, message: 'An account with this email already exists' });

    const user = await User.create({
      name,
      email,
      phone: req.body?.phone ? String(req.body.phone).trim() : undefined,
      role: newRole,
      passwordHash: await bcrypt.hash(password, 12),
      isActive: true,
    });
    res.status(201).json({ success: true, data: user });
  })
);

// PATCH /users/:id
router.patch(
  '/users/:id',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid user id');
    const actorRole = roleOf(req);
    const target: any = await User.findById(req.params.id);
    if (!target) notFound('User');

    // Admins may not touch other admins / super admins.
    if (!assignableRoles(actorRole).includes(target.role) && String(target._id) !== uid(req)) {
      forbidden('You cannot modify this account');
    }

    const body = pick(req.body, ['name', 'phone', 'role', 'isActive']);
    const isSelf = String(target._id) === uid(req);

    if (body.role !== undefined && body.role !== target.role) {
      if (isSelf) forbidden('You cannot change your own role');
      if (!assignableRoles(actorRole).includes(body.role)) forbidden(`Your role cannot assign "${body.role}"`);
    }
    if (body.isActive === false && isSelf) forbidden('You cannot suspend your own account');

    // Never leave the platform without an active super admin.
    const losingSuper =
      target.role === 'super_admin' &&
      ((body.role !== undefined && body.role !== 'super_admin') || body.isActive === false);
    if (losingSuper) {
      const others = await User.countDocuments({ role: 'super_admin', isActive: true, _id: { $ne: target._id } });
      if (others === 0) badRequest('At least one active super admin must remain');
    }

    if (body.name !== undefined) body.name = String(body.name).trim();
    Object.assign(target, body);
    await target.save();
    res.json({ success: true, data: target });
  })
);

// POST /users/:id/reset-password
router.post(
  '/users/:id/reset-password',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid user id');
    const password = String(req.body?.password || '');
    if (password.length < MIN_PASSWORD) badRequest(`Password must be at least ${MIN_PASSWORD} characters`);
    const target: any = await User.findById(req.params.id).select('+passwordHash');
    if (!target) notFound('User');
    if (!assignableRoles(roleOf(req)).includes(target.role) && String(target._id) !== uid(req)) forbidden('You cannot modify this account');
    target.passwordHash = await bcrypt.hash(password, 12);
    await target.save();
    res.json({ success: true, message: 'Password reset' });
  })
);

// GET /staff — lightweight directory for assignment dropdowns
router.get(
  '/staff',
  requireRole('super_admin', 'admin'),
  ah(async (_req, res) => {
    const staff = await User.find({ role: { $in: STAFF_ROLES }, isActive: true }).select('name email role').sort({ name: 1 });
    res.json({ success: true, data: staff });
  })
);

export default router;
