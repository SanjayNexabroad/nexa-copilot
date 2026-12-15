import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import {
  clearSessionCookie,
  hashPassword,
  requireAgencyAdmin,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from '../auth.js';

const router = Router();

const RESERVED_SLUGS = new Set([
  'api',
  'admin',
  'login',
  'signup',
  'register',
  's',
  'c',
  'r',
  'assets',
  'health',
]);

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

const SignupSchema = z.object({
  name: z.string().trim().min(2, 'Agency name must be at least 2 characters'),
  slug: z.string().trim().optional(),
  email: z.string().trim().email('Valid admin email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const LoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

router.post('/signup', async (req, res) => {
  try {
    const parsed = SignupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input' });
      return;
    }

    const { name, email, password } = parsed.data;
    let slug = toSlug(parsed.data.slug || name);
    if (!slug || slug.length < 2) {
      slug = `agency-${crypto.randomBytes(3).toString('hex')}`;
    }
    if (RESERVED_SLUGS.has(slug)) {
      res.status(400).json({ error: `The URL slug "${slug}" is reserved. Please pick another.` });
      return;
    }

    const db = await getDb();

    const existingEmail = await db.query<{ id: string }>(
      'SELECT id FROM agencies WHERE email = $1 LIMIT 1',
      [email],
    );
    if (existingEmail.rows.length > 0) {
      res.status(409).json({ error: 'An agency account with this email already exists.' });
      return;
    }

    const existingSlug = await db.query<{ id: string }>(
      'SELECT id FROM agencies WHERE slug = $1 LIMIT 1',
      [slug],
    );
    if (existingSlug.rows.length > 0) {
      if (parsed.data.slug) {
        res.status(409).json({ error: `The intake slug "${slug}" is already taken.` });
        return;
      }
      slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const id = crypto.randomUUID();
    const passwordHash = hashPassword(password);

    const inserted = await db.query<{
      id: string;
      name: string;
      slug: string;
      email: string;
      created_at: string;
    }>(
      `INSERT INTO agencies (id, name, slug, email, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, slug, email, logo_url, branch_whatsapp, crm_webhook_url, monthly_quota, upsell_services, created_at`,
      [id, name, slug, email, passwordHash],
    );

    const agency = inserted.rows[0];
    const token = signSessionToken(agency.id, agency.email);
    setSessionCookie(res, token);

    res.status(201).json({ agency });
  } catch (err) {
    console.error('[auth/signup] error:', err);
    res.status(500).json({ error: 'Failed to create agency account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const { email, password } = parsed.data;
    const db = await getDb();

    const result = await db.query<{
      id: string;
      name: string;
      slug: string;
      email: string;
      password_hash: string;
      logo_url: string;
      branch_whatsapp: string;
      crm_webhook_url: string;
      monthly_quota: number;
      upsell_services: unknown;
      created_at: string;
    }>(
      'SELECT id, name, slug, email, password_hash, logo_url, branch_whatsapp, crm_webhook_url, monthly_quota, upsell_services, created_at FROM agencies WHERE email = $1 LIMIT 1',
      [email],
    );

    const row = result.rows[0];
    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(row.id, row.email);
    setSessionCookie(res, token);

    res.json({
      agency: {
        id: row.id,
        name: row.name,
        slug: row.slug,
        email: row.email,
        logo_url: row.logo_url,
        branch_whatsapp: row.branch_whatsapp,
        crm_webhook_url: row.crm_webhook_url,
        monthly_quota: row.monthly_quota,
        upsell_services: row.upsell_services,
        created_at: row.created_at,
      },
    });
  } catch (err) {
    console.error('[auth/login] error:', err);
    res.status(500).json({ error: 'Failed to log in.' });
  }
});

router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAgencyAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const db = await getDb();
    const result = await db.query<{
      id: string;
      name: string;
      slug: string;
      email: string;
      logo_url: string;
      branch_whatsapp: string;
      crm_webhook_url: string;
      monthly_quota: number;
      upsell_services: unknown;
      created_at: string;
    }>(
      'SELECT id, name, slug, email, logo_url, branch_whatsapp, crm_webhook_url, monthly_quota, upsell_services, created_at FROM agencies WHERE id = $1 LIMIT 1',
      [req.agencyId],
    );

    const agency = result.rows[0];
    if (!agency) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Session invalid.' });
      return;
    }

    res.json({ agency });
  } catch (err) {
    console.error('[auth/me] error:', err);
    res.status(500).json({ error: 'Failed to load session.' });
  }
});

export default router;
