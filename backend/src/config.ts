import path from 'path';
import dotenv from 'dotenv';

// Monorepo root .env first, then an optional backend/.env override.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';

const DEV_SECRET = 'interiox_access_secret_change_in_prod_2026';

export const config = {
  env,
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/interiox',
  jwtSecret: process.env.JWT_ACCESS_SECRET || DEV_SECRET,
  jwtExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '7d',
  aiUrl: (process.env.AI_ENGINE_URL || 'http://localhost:8001').replace(/\/$/, ''),
  aiKey: process.env.AI_INTERNAL_API_KEY || 'interiox_internal_ai_secret_change_me',
  webOrigins: (process.env.WEB_PORTAL_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  uploadsDir: path.resolve(process.env.UPLOADS_DIR || path.join(__dirname, '../uploads')),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  allowDevPaymentBypass: process.env.ALLOW_DEV_PAYMENT_BYPASS === 'true',
};

// ── BuildSense feature flags ──────────────────────────────────────────────────
// Each flag defaults to ON; set env var to 'false' to disable that module.
const features = {
  boq:               process.env.BUILDSENSE_BOQ               !== 'false',
  vendorHub:         process.env.BUILDSENSE_VENDOR_HUB         !== 'false',
  materialOptimizer: process.env.BUILDSENSE_MATERIAL_OPTIMIZER !== 'false',
  greenScore:        process.env.BUILDSENSE_GREEN_SCORE        !== 'false',
  changeOrders:      process.env.BUILDSENSE_CHANGE_ORDERS      !== 'false',
  healthScore:       process.env.BUILDSENSE_HEALTH_SCORE       !== 'false',
  scheduler:         process.env.BUILDSENSE_SCHEDULER         !== 'false',
  evidenceGate:      process.env.BUILDSENSE_EVIDENCE_GATE      !== 'false',
  passport:          process.env.BUILDSENSE_PASSPORT           !== 'false',
};

/**
 * Returns true when the given BuildSense flag is enabled.
 * Pass the env-var style name (e.g. 'BUILDSENSE_BOQ') or the
 * camelCase key (e.g. 'boq', 'vendorHub').
 */
export function featureEnabled(flag: string): boolean {
  // Strip prefix if passed as 'BUILDSENSE_FOO_BAR' → 'fooBar'
  const key = flag
    .replace(/^BUILDSENSE_/, '')
    .toLowerCase()
    .replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  return (features as Record<string, boolean>)[key] !== false;
}

/** True only when real (non-placeholder) Razorpay credentials are configured. */
export function razorpayLive(): boolean {
  const id = config.razorpayKeyId;
  const secret = config.razorpayKeySecret;
  return /^rzp_(test|live)_/.test(id) && !/placeholder/i.test(id + secret) && secret.length > 8;
}

if (isProd) {
  const weak = config.jwtSecret === DEV_SECRET || /change_me|change_in_prod/i.test(config.jwtSecret);
  if (weak) {
    throw new Error('JWT_ACCESS_SECRET must be set to a strong secret in production.');
  }
  if (/change_me/i.test(config.aiKey)) {
    throw new Error('AI_INTERNAL_API_KEY must be changed in production.');
  }
}
