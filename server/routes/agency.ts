import { Router, type Request } from 'express';
import crypto from 'node:crypto';
import multer from 'multer';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { requireAgencyAdmin, type AuthenticatedRequest } from '../auth.js';
import {
  buildPartnerTemplateWorkbook,
  parsePartnerUniversitiesBuffer,
} from '../services/excel.js';
import { generateIntakeQr } from '../services/qr.js';
import { dispatchCounselorHandoff } from '../services/notifier.js';
import { refreshGlobalVisaRules } from '../services/visaRuleUpdater.js';
import { subscribeAgencyEvents } from '../services/realtime.js';
import { analyzeStudentIntake } from '../services/analyzer.js';
import type {
  Agency,
  AgencyUpsellServices,
  Counselor,
  PartnerUniversity,
  RiskLevel,
  StudentReportAdminRow,
  VisaRule,
} from '../../shared/types.js';

const router = Router();
router.use(requireAgencyAdmin);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function resolveBaseUrl(req: Request): string {
  const configured = process.env.APP_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

router.get('/overview', async (req: AuthenticatedRequest, res) => {
  try {
    const db = await getDb();
    const agencyId = req.agencyId!;

    const [agencyRes, partnerCountRes, counselorCountRes, leadsCountRes] = await Promise.all([
      db.query<Agency>(
        `SELECT id, name, slug, email, logo_url, branch_whatsapp, crm_webhook_url,
                monthly_quota, upsell_services, created_at
         FROM agencies WHERE id = $1`,
        [agencyId],
      ),
      db.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM partner_universities WHERE agency_id = $1',
        [agencyId],
      ),
      db.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM counselors WHERE agency_id = $1',
        [agencyId],
      ),
      db.query<{ total: string; unassigned: string; assigned: string; this_month: string }>(
        `SELECT
           COUNT(*)::text AS total,
           COUNT(*) FILTER (WHERE status = 'Unassigned')::text AS unassigned,
           COUNT(*) FILTER (WHERE status = 'Assigned')::text AS assigned,
           COUNT(*) FILTER (WHERE date_trunc('month', created_at) = date_trunc('month', NOW()))::text AS this_month
         FROM student_reports WHERE agency_id = $1`,
        [agencyId],
      ),
    ]);

    const agency = agencyRes.rows[0];
    if (!agency) {
      res.status(404).json({ error: 'Agency not found.' });
      return;
    }

    const baseUrl = resolveBaseUrl(req);
    res.json({
      agency,
      baseUrl,
      intakeUrl: `${baseUrl}/${agency.slug}`,
      stats: {
        partnerCount: Number(partnerCountRes.rows[0]?.count ?? 0),
        counselorCount: Number(counselorCountRes.rows[0]?.count ?? 0),
        totalLeads: Number(leadsCountRes.rows[0]?.total ?? 0),
        unassignedLeads: Number(leadsCountRes.rows[0]?.unassigned ?? 0),
        assignedLeads: Number(leadsCountRes.rows[0]?.assigned ?? 0),
        monthlyLeads: Number(leadsCountRes.rows[0]?.this_month ?? 0),
        monthlyQuota: Number(agency.monthly_quota ?? 500),
      },
    });
  } catch (err) {
    console.error('[agency/overview] error:', err);
    res.status(500).json({ error: 'Failed to load agency overview.' });
  }
});

router.get('/template', (_req, res) => {
  const buffer = buildPartnerTemplateWorkbook();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="NexaAbroad_University_Template.xlsx"',
  );
  res.send(buffer);
});

router.get('/partners', async (req: AuthenticatedRequest, res) => {
  try {
    const db = await getDb();
    const result = await db.query<PartnerUniversity>(
      `SELECT id, agency_id, university_name, country, course_level,
              key_streams, non_relevant_bg_ok,
              min_percentage::float AS min_percentage, max_backlogs,
              min_ielts::float AS min_ielts, min_pte, moi_accepted,
              min_english_score, max_study_gap,
              annual_tuition_fee, initial_deposit,
              commission_tier, intake, special_notes, created_at
       FROM partner_universities
       WHERE agency_id = $1
       ORDER BY country ASC, university_name ASC`,
      [req.agencyId],
    );
    res.json({ universities: result.rows });
  } catch (err) {
    console.error('[agency/partners GET] error:', err);
    res.status(500).json({ error: 'Failed to fetch partner universities.' });
  }
});

router.post('/partners/upload', upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please upload an Excel (.xlsx / .xls) or CSV file.' });
      return;
    }

    const { universities, skippedRows } = parsePartnerUniversitiesBuffer(req.file.buffer);
    if (universities.length === 0) {
      res.status(400).json({
        error:
          'No valid rows found. Ensure your sheet includes "University Name" and "Country" columns.',
      });
      return;
    }

    const db = await getDb();
    const agencyId = req.agencyId!;
    const mode = req.body?.mode === 'append' || req.query?.mode === 'append' ? 'append' : 'replace';

    const insertedCount = await db.withTransaction(async (tx) => {
      if (mode === 'replace') {
        await tx.query('DELETE FROM partner_universities WHERE agency_id = $1', [agencyId]);
      }

      let count = 0;
      for (const u of universities) {
        await tx.query(
          `INSERT INTO partner_universities (
            id, agency_id, university_name, country, course_level,
            key_streams, non_relevant_bg_ok,
            min_percentage, max_backlogs, min_ielts, min_pte, moi_accepted,
            min_english_score, max_study_gap,
            annual_tuition_fee, initial_deposit,
            commission_tier, intake, special_notes
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7,
            $8, $9, $10, $11, $12,
            $13, $14,
            $15, $16,
            $17, $18, $19
          )`,
          [
            crypto.randomUUID(),
            agencyId,
            u.university_name,
            u.country,
            u.course_level,
            u.key_streams,
            u.non_relevant_bg_ok,
            u.min_percentage,
            u.max_backlogs,
            u.min_ielts,
            u.min_pte,
            u.moi_accepted,
            u.min_english_score,
            u.max_study_gap,
            u.annual_tuition_fee,
            u.initial_deposit,
            u.commission_tier,
            u.intake,
            u.special_notes,
          ],
        );
        count += 1;
      }
      return count;
    });

    const allRes = await db.query<PartnerUniversity>(
      `SELECT id, agency_id, university_name, country, course_level,
              key_streams, non_relevant_bg_ok,
              min_percentage::float AS min_percentage, max_backlogs,
              min_ielts::float AS min_ielts, min_pte, moi_accepted,
              min_english_score, max_study_gap,
              annual_tuition_fee, initial_deposit,
              commission_tier, intake, special_notes, created_at
       FROM partner_universities
       WHERE agency_id = $1
       ORDER BY country ASC, university_name ASC`,
      [agencyId],
    );

    res.json({
      insertedCount,
      skippedRows,
      mode,
      universities: allRes.rows,
    });
  } catch (err) {
    console.error('[agency/partners/upload] error:', err);
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to parse partner university spreadsheet.',
    });
  }
});

const CounselorSchema = z.object({
  name: z.string().trim().min(2, 'Counselor name is required'),
  whatsapp: z.string().trim().min(7, 'Valid WhatsApp number is required'),
  email: z.string().trim().email('Valid email address is required'),
});

router.get('/counselors', async (req: AuthenticatedRequest, res) => {
  try {
    const db = await getDb();
    const result = await db.query<Counselor>(
      `SELECT id, agency_id, name, whatsapp, email, created_at
       FROM counselors
       WHERE agency_id = $1
       ORDER BY created_at ASC`,
      [req.agencyId],
    );
    res.json({ counselors: result.rows });
  } catch (err) {
    console.error('[agency/counselors GET] error:', err);
    res.status(500).json({ error: 'Failed to load counselors.' });
  }
});

router.post('/counselors', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = CounselorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid counselor input' });
      return;
    }

    const db = await getDb();
    const inserted = await db.query<Counselor>(
      `INSERT INTO counselors (id, agency_id, name, whatsapp, email)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, agency_id, name, whatsapp, email, created_at`,
      [
        crypto.randomUUID(),
        req.agencyId,
        parsed.data.name,
        parsed.data.whatsapp,
        parsed.data.email,
      ],
    );

    res.status(201).json({ counselor: inserted.rows[0] });
  } catch (err) {
    console.error('[agency/counselors POST] error:', err);
    res.status(500).json({ error: 'Failed to add counselor.' });
  }
});

router.put('/counselors/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = CounselorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid counselor input' });
      return;
    }

    const db = await getDb();
    const updated = await db.query<Counselor>(
      `UPDATE counselors
       SET name = $1, whatsapp = $2, email = $3
       WHERE id = $4 AND agency_id = $5
       RETURNING id, agency_id, name, whatsapp, email, created_at`,
      [
        parsed.data.name,
        parsed.data.whatsapp,
        parsed.data.email,
        req.params.id,
        req.agencyId,
      ],
    );

    if (updated.rows.length === 0) {
      res.status(404).json({ error: 'Counselor not found.' });
      return;
    }

    res.json({ counselor: updated.rows[0] });
  } catch (err) {
    console.error('[agency/counselors PUT] error:', err);
    res.status(500).json({ error: 'Failed to update counselor.' });
  }
});

router.delete('/counselors/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const db = await getDb();
    await db.query('DELETE FROM counselors WHERE id = $1 AND agency_id = $2', [
      req.params.id,
      req.agencyId,
    ]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[agency/counselors DELETE] error:', err);
    res.status(500).json({ error: 'Failed to remove counselor.' });
  }
});

router.get('/qr', async (req: AuthenticatedRequest, res) => {
  try {
    const db = await getDb();
    const result = await db.query<{ name: string; slug: string }>(
      'SELECT name, slug FROM agencies WHERE id = $1 LIMIT 1',
      [req.agencyId],
    );
    const agency = result.rows[0];
    if (!agency) {
      res.status(404).json({ error: 'Agency not found.' });
      return;
    }

    const baseUrl = resolveBaseUrl(req);
    const intakeUrl = `${baseUrl}/${agency.slug}`;
    const qrIntakeUrl = `${intakeUrl}?src=qr`;
    const qr = await generateIntakeQr(qrIntakeUrl);

    res.json({
      agencyName: agency.name,
      agencySlug: agency.slug,
      intakeUrl,
      qrIntakeUrl,
      ...qr,
    });
  } catch (err) {
    console.error('[agency/qr] error:', err);
    res.status(500).json({ error: 'Failed to generate QR code.' });
  }
});

router.get('/events', (req: AuthenticatedRequest, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`: connected\n\n`);

  const unsubscribe = subscribeAgencyEvents(req.agencyId!, (payload) => {
    res.write(`event: ${payload.type}\ndata: ${JSON.stringify(payload.lead)}\n\n`);
  });

  const keepalive = setInterval(() => {
    res.write(`: ping\n\n`);
  }, 25000);

  req.on('close', () => {
    clearInterval(keepalive);
    unsubscribe();
  });
});

router.get('/leads', async (req: AuthenticatedRequest, res) => {
  try {
    const db = await getDb();
    const result = await db.query<
      StudentReportAdminRow & {
        output_b?: {
          exact_issues?: Array<{ category: string }>;
          senior_red_flag_alerts?: Array<{ trigger: string }>;
        };
      }
    >(
      `SELECT sr.id,
              sr.student_name,
              sr.phone_whatsapp,
              sr.target_country,
              sr.target_course_level,
              sr.intake_source,
              sr.risk_level,
              sr.visa_risk_score,
              sr.status,
              sr.assigned_counselor_id,
              c.name AS assigned_counselor_name,
              c.whatsapp AS assigned_counselor_whatsapp,
              c.email AS assigned_counselor_email,
              sr.counselor_token,
              sr.student_token,
              sr.created_at,
              sr.assigned_at,
              sr.output_b
       FROM student_reports sr
       LEFT JOIN counselors c ON c.id = sr.assigned_counselor_id
       WHERE sr.agency_id = $1
       ORDER BY sr.created_at DESC`,
      [req.agencyId],
    );

    const leads: StudentReportAdminRow[] = result.rows.map((row) => {
      const issues = row.output_b?.exact_issues || [];
      const riskSummary =
        issues.length > 0
          ? issues
              .slice(0, 2)
              .map((i) => i.category)
              .join(' + ')
          : 'Clean profile';
      const { output_b: _omit, ...rest } = row;
      return {
        ...rest,
        risk_summary: riskSummary,
      };
    });

    res.json({ leads });
  } catch (err) {
    console.error('[agency/leads] error:', err);
    res.status(500).json({ error: 'Failed to fetch incoming leads.' });
  }
});

const AssignSchema = z.object({
  counselorId: z.string().uuid('Please select a valid counselor'),
});

router.post('/leads/:id/assign', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = AssignSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid counselor' });
      return;
    }

    const db = await getDb();
    const agencyId = req.agencyId!;
    const leadId = req.params.id;
    const { counselorId } = parsed.data;

    const [agencyRes, counselorRes, leadRes] = await Promise.all([
      db.query<{ name: string }>('SELECT name FROM agencies WHERE id = $1 LIMIT 1', [agencyId]),
      db.query<Counselor>(
        'SELECT id, agency_id, name, whatsapp, email, created_at FROM counselors WHERE id = $1 AND agency_id = $2 LIMIT 1',
        [counselorId, agencyId],
      ),
      db.query<{
        id: string;
        student_name: string;
        phone_whatsapp: string;
        target_country: string;
        risk_level: RiskLevel;
        counselor_token: string;
        status: string;
      }>(
        `SELECT id, student_name, phone_whatsapp, target_country, risk_level, counselor_token, status
         FROM student_reports
         WHERE id = $1 AND agency_id = $2
         LIMIT 1`,
        [leadId, agencyId],
      ),
    ]);

    const agency = agencyRes.rows[0];
    const counselor = counselorRes.rows[0];
    const lead = leadRes.rows[0];

    if (!agency || !counselor || !lead) {
      res.status(404).json({ error: 'Lead or counselor not found for your agency.' });
      return;
    }

    if (lead.status === 'Assigned') {
      res.status(409).json({
        error: 'This lead has already been assigned and handed off (strict system cutoff).',
      });
      return;
    }

    await db.query(
      `UPDATE student_reports
       SET status = 'Assigned',
           assigned_counselor_id = $1,
           assigned_at = NOW()
       WHERE id = $2 AND agency_id = $3`,
      [counselor.id, lead.id, agencyId],
    );

    const baseUrl = resolveBaseUrl(req);
    const counselorReportUrl = `${baseUrl}/c/${lead.counselor_token}`;

    const notification = await dispatchCounselorHandoff({
      agencyName: agency.name,
      counselor,
      studentName: lead.student_name,
      studentPhone: lead.phone_whatsapp,
      targetCountry: lead.target_country,
      riskLevel: lead.risk_level,
      counselorReportUrl,
    });

    const updatedRes = await db.query<StudentReportAdminRow>(
      `SELECT sr.id,
              sr.student_name,
              sr.phone_whatsapp,
              sr.target_country,
              sr.target_course_level,
              sr.intake_source,
              sr.risk_level,
              sr.visa_risk_score,
              sr.status,
              sr.assigned_counselor_id,
              c.name AS assigned_counselor_name,
              c.whatsapp AS assigned_counselor_whatsapp,
              c.email AS assigned_counselor_email,
              sr.counselor_token,
              sr.student_token,
              sr.created_at,
              sr.assigned_at
       FROM student_reports sr
       LEFT JOIN counselors c ON c.id = sr.assigned_counselor_id
       WHERE sr.id = $1 LIMIT 1`,
      [lead.id],
    );

    res.json({
      lead: updatedRes.rows[0],
      counselorReportUrl,
      notification,
    });
  } catch (err) {
    console.error('[agency/leads/assign] error:', err);
    res.status(500).json({ error: 'Failed to assign lead to counselor.' });
  }
});

router.post('/leads/:id/notify', async (req: AuthenticatedRequest, res) => {
  try {
    const db = await getDb();
    const agencyId = req.agencyId!;
    const leadId = req.params.id;

    const [agencyRes, leadRes] = await Promise.all([
      db.query<{ name: string }>('SELECT name FROM agencies WHERE id = $1 LIMIT 1', [agencyId]),
      db.query<{
        id: string;
        student_name: string;
        phone_whatsapp: string;
        target_country: string;
        risk_level: RiskLevel;
        counselor_token: string;
        status: string;
        assigned_counselor_id: string | null;
      }>(
        `SELECT id, student_name, phone_whatsapp, target_country, risk_level,
                counselor_token, status, assigned_counselor_id
         FROM student_reports
         WHERE id = $1 AND agency_id = $2
         LIMIT 1`,
        [leadId, agencyId],
      ),
    ]);

    const agency = agencyRes.rows[0];
    const lead = leadRes.rows[0];
    if (!agency || !lead) {
      res.status(404).json({ error: 'Lead not found for your agency.' });
      return;
    }
    if (!lead.assigned_counselor_id) {
      res.status(400).json({ error: 'Lead is not assigned to a counselor yet.' });
      return;
    }

    const counselorRes = await db.query<Counselor>(
      'SELECT id, agency_id, name, whatsapp, email, created_at FROM counselors WHERE id = $1 AND agency_id = $2 LIMIT 1',
      [lead.assigned_counselor_id, agencyId],
    );
    const counselor = counselorRes.rows[0];
    if (!counselor) {
      res.status(404).json({ error: 'Assigned counselor no longer exists.' });
      return;
    }

    const baseUrl = resolveBaseUrl(req);
    const counselorReportUrl = `${baseUrl}/c/${lead.counselor_token}`;
    const notification = await dispatchCounselorHandoff({
      agencyName: agency.name,
      counselor,
      studentName: lead.student_name,
      studentPhone: lead.phone_whatsapp,
      targetCountry: lead.target_country,
      riskLevel: lead.risk_level,
      counselorReportUrl,
    });

    res.json({
      counselor,
      counselorReportUrl,
      notification,
    });
  } catch (err) {
    console.error('[agency/leads/notify] error:', err);
    res.status(500).json({ error: 'Failed to prepare counselor notification.' });
  }
});

router.post('/leads/:id/reanalyze', async (req: AuthenticatedRequest, res) => {
  try {
    const db = await getDb();
    const agencyId = req.agencyId!;
    const leadId = req.params.id;

    const [agencyRes, leadRes, allRulesRes, partnersRes] = await Promise.all([
      db.query<{ name: string; upsell_services: AgencyUpsellServices | null }>(
        'SELECT name, upsell_services FROM agencies WHERE id = $1 LIMIT 1',
        [agencyId],
      ),
      db.query<{
        id: string;
        student_name: string;
        phone_whatsapp: string;
        target_country: string;
        target_course_level: string;
        highest_qualification: string;
        percentage_cgpa: string;
        year_of_passing: number;
        gap_activity: string;
        backlogs: number;
        backlogs_label: string;
        english_status: string;
        budget_funding: string;
        prior_visa_refusal: string;
        english_status_budget: string;
        intake_source: 'Desk QR' | 'Web Link';
        document_excerpt: string;
      }>(
        `SELECT id, student_name, phone_whatsapp, target_country, target_course_level,
                highest_qualification, percentage_cgpa, year_of_passing, gap_activity,
                backlogs, backlogs_label, english_status, budget_funding,
                prior_visa_refusal, english_status_budget, intake_source, document_excerpt
         FROM student_reports
         WHERE id = $1 AND agency_id = $2
         LIMIT 1`,
        [leadId, agencyId],
      ),
      db.query<VisaRule>('SELECT * FROM global_visa_rules ORDER BY country ASC'),
      db.query<PartnerUniversity>(
        `SELECT id, agency_id, university_name, country, course_level,
                key_streams, non_relevant_bg_ok,
                min_percentage::float AS min_percentage, max_backlogs,
                min_ielts::float AS min_ielts, min_pte, moi_accepted,
                min_english_score, max_study_gap,
                annual_tuition_fee, initial_deposit,
                commission_tier, intake, special_notes, created_at
         FROM partner_universities
         WHERE agency_id = $1`,
        [agencyId],
      ),
    ]);

    const agency = agencyRes.rows[0];
    const row = leadRes.rows[0];
    if (!agency || !row) {
      res.status(404).json({ error: 'Lead not found for your agency.' });
      return;
    }

    const analysis = await analyzeStudentIntake({
      input: {
        name: row.student_name,
        phone_whatsapp: row.phone_whatsapp,
        target_country: row.target_country,
        target_course_level: row.target_course_level || '',
        highest_qualification: row.highest_qualification,
        percentage_cgpa: row.percentage_cgpa,
        year_of_passing: row.year_of_passing,
        gap_activity: row.gap_activity || '',
        backlogs: row.backlogs,
        backlogs_label: row.backlogs_label || String(row.backlogs),
        english_status: row.english_status || row.english_status_budget,
        budget_funding: row.budget_funding || '',
        prior_visa_refusal: row.prior_visa_refusal || 'No',
        english_status_budget: row.english_status_budget,
        intake_source: row.intake_source || 'Web Link',
        document_excerpt: row.document_excerpt || '',
      },
      agencyName: agency.name,
      upsellServices: agency.upsell_services || {
        ielts_coaching: true,
        education_loan: true,
        sop_visa_docs: true,
        foreign_language: false,
      },
      allVisaRules: allRulesRes.rows,
      partners: partnersRes.rows,
    });

    await db.query(
      `UPDATE student_reports
       SET risk_level = $1,
           visa_risk_score = $2,
           output_a = $3::jsonb,
           output_b = $4::jsonb
       WHERE id = $5 AND agency_id = $6`,
      [
        analysis.output_b.risk_level,
        Math.round(analysis.output_b.visa_risk_score),
        JSON.stringify(analysis.output_a),
        JSON.stringify(analysis.output_b),
        leadId,
        agencyId,
      ],
    );

    const updatedRes = await db.query<StudentReportAdminRow>(
      `SELECT sr.id,
              sr.student_name,
              sr.phone_whatsapp,
              sr.target_country,
              sr.target_course_level,
              sr.intake_source,
              sr.risk_level,
              sr.visa_risk_score,
              sr.status,
              sr.assigned_counselor_id,
              c.name AS assigned_counselor_name,
              c.whatsapp AS assigned_counselor_whatsapp,
              c.email AS assigned_counselor_email,
              sr.counselor_token,
              sr.student_token,
              sr.created_at,
              sr.assigned_at
       FROM student_reports sr
       LEFT JOIN counselors c ON c.id = sr.assigned_counselor_id
       WHERE sr.id = $1 LIMIT 1`,
      [leadId],
    );

    const issues = analysis.output_b.exact_issues || [];
    const riskSummary =
      issues.length > 0
        ? issues
            .slice(0, 2)
            .map((i) => i.category)
            .join(' + ')
        : 'Clean profile';

    res.json({
      lead: {
        ...updatedRes.rows[0],
        risk_summary: riskSummary,
      },
      engine: analysis.engine,
    });
  } catch (err) {
    console.error('[agency/leads/reanalyze] error:', err);
    res.status(500).json({ error: 'Failed to re-analyze lead.' });
  }
});

const UpsellServicesSchema = z.object({
  ielts_coaching: z.boolean(),
  education_loan: z.boolean(),
  sop_visa_docs: z.boolean(),
  foreign_language: z.boolean(),
});

router.put('/services', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = UpsellServicesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid service menu settings.' });
      return;
    }

    const db = await getDb();
    const updated = await db.query<{ upsell_services: AgencyUpsellServices }>(
      `UPDATE agencies
       SET upsell_services = $1::jsonb
       WHERE id = $2
       RETURNING upsell_services`,
      [JSON.stringify(parsed.data), req.agencyId],
    );

    res.json({ upsell_services: updated.rows[0]?.upsell_services || parsed.data });
  } catch (err) {
    console.error('[agency/services PUT] error:', err);
    res.status(500).json({ error: 'Failed to save agency service menu.' });
  }
});

const AgencyProfileSchema = z.object({
  name: z.string().trim().min(2, 'Agency name must be at least 2 characters'),
  logo_url: z.string().max(400000, 'Logo file is too large (max ~250KB)').optional().default(''),
  branch_whatsapp: z.string().trim().max(40).optional().default(''),
  crm_webhook_url: z
    .string()
    .trim()
    .refine((v) => v === '' || /^https?:\/\/.+/i.test(v), 'CRM webhook must start with http:// or https://')
    .optional()
    .default(''),
});

router.put('/profile', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = AgencyProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid agency settings.' });
      return;
    }

    const db = await getDb();
    const updated = await db.query<Agency>(
      `UPDATE agencies
       SET name = $1,
           logo_url = $2,
           branch_whatsapp = $3,
           crm_webhook_url = $4
       WHERE id = $5
       RETURNING id, name, slug, email, logo_url, branch_whatsapp, crm_webhook_url,
                 monthly_quota, upsell_services, created_at`,
      [
        parsed.data.name,
        parsed.data.logo_url,
        parsed.data.branch_whatsapp,
        parsed.data.crm_webhook_url,
        req.agencyId,
      ],
    );

    res.json({ agency: updated.rows[0] });
  } catch (err) {
    console.error('[agency/profile PUT] error:', err);
    res.status(500).json({ error: 'Failed to update agency profile.' });
  }
});

router.get('/visa-rules', async (_req, res) => {
  try {
    const db = await getDb();
    const result = await db.query<VisaRule>(
      'SELECT * FROM global_visa_rules ORDER BY country ASC',
    );
    res.json({ rules: result.rows });
  } catch (err) {
    console.error('[agency/visa-rules GET] error:', err);
    res.status(500).json({ error: 'Failed to fetch global visa rules.' });
  }
});

router.post('/visa-rules/refresh', async (_req, res) => {
  try {
    const db = await getDb();
    const result = await refreshGlobalVisaRules(db);
    const rulesRes = await db.query<VisaRule>(
      'SELECT * FROM global_visa_rules ORDER BY country ASC',
    );
    res.json({ ...result, rules: rulesRes.rows });
  } catch (err) {
    console.error('[agency/visa-rules/refresh POST] error:', err);
    res.status(500).json({ error: 'Failed to sync global visa rules.' });
  }
});

export default router;
