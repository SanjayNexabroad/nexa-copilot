import { Router } from 'express';
import crypto from 'node:crypto';
import multer from 'multer';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { analyzeStudentIntake } from '../services/analyzer.js';
import { extractDocumentExcerpt } from '../services/documentParser.js';
import { publishLeadCreated } from '../services/realtime.js';
import type {
  AgencyUpsellServices,
  CounselorPrivateReport,
  OutputA,
  PartnerUniversity,
  StudentPublicReport,
  VisaRule,
} from '../../shared/types.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const IntakeSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required'),
  phone_whatsapp: z.string().trim().min(7, 'Phone / WhatsApp number is required'),
  target_country: z.string().trim().min(2, 'Target country is required'),
  target_course_level: z.string().trim().optional().default(''),
  highest_qualification: z.string().trim().min(2, 'Highest qualification & stream is required'),
  percentage_cgpa: z.string().trim().min(1, 'Percentage or CGPA is required'),
  year_of_passing: z.coerce
    .number()
    .int()
    .min(1995, 'Enter a valid passing year')
    .max(new Date().getFullYear() + 1, 'Enter a valid passing year'),
  gap_activity: z.string().trim().optional().default(''),
  backlogs: z.coerce.number().int().min(0).max(50),
  backlogs_label: z.string().trim().optional().default(''),
  english_status: z.string().trim().optional().default(''),
  budget_funding: z.string().trim().optional().default(''),
  prior_visa_refusal: z.string().trim().optional().default('No'),
  english_status_budget: z.string().trim().optional().default(''),
  intake_source: z.enum(['Desk QR', 'Web Link']).optional().default('Web Link'),
});

router.get('/agency/:slug', async (req, res) => {
  try {
    const db = await getDb();
    const result = await db.query<{
      id: string;
      name: string;
      slug: string;
      logo_url: string;
      branch_whatsapp: string;
    }>(
      'SELECT id, name, slug, logo_url, branch_whatsapp FROM agencies WHERE slug = $1 LIMIT 1',
      [req.params.slug.toLowerCase()],
    );
    const agency = result.rows[0];
    if (!agency) {
      res.status(404).json({ error: 'Agency intake page not found.' });
      return;
    }
    res.json({ agency });
  } catch (err) {
    console.error('[public/agency GET] error:', err);
    res.status(500).json({ error: 'Failed to load intake form.' });
  }
});

router.post('/agency/:slug/intake', upload.single('document'), async (req, res) => {
  try {
    const parsed = IntakeSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message || 'Please complete all required fields.' });
      return;
    }

    const raw = parsed.data;
    const englishStatus = raw.english_status || raw.english_status_budget || 'Not specified';
    const budgetFunding = raw.budget_funding || 'Not specified';
    const combinedEnglishBudget =
      raw.english_status_budget || `${englishStatus} | ${budgetFunding}`;
    const backlogsLabel = raw.backlogs_label || String(raw.backlogs);
    const documentExcerpt = await extractDocumentExcerpt(req.file);

    const input = {
      name: raw.name,
      phone_whatsapp: raw.phone_whatsapp,
      target_country: raw.target_country,
      target_course_level: raw.target_course_level,
      highest_qualification: raw.highest_qualification,
      percentage_cgpa: raw.percentage_cgpa,
      year_of_passing: raw.year_of_passing,
      gap_activity: raw.gap_activity,
      backlogs: raw.backlogs,
      backlogs_label: backlogsLabel,
      english_status: englishStatus,
      budget_funding: budgetFunding,
      prior_visa_refusal: raw.prior_visa_refusal || 'No',
      english_status_budget: combinedEnglishBudget,
      document_excerpt: documentExcerpt,
    };

    const db = await getDb();
    const agencyRes = await db.query<{
      id: string;
      name: string;
      slug: string;
      logo_url: string;
      branch_whatsapp: string;
      crm_webhook_url: string;
      upsell_services: AgencyUpsellServices | null;
    }>(
      `SELECT id, name, slug, logo_url, branch_whatsapp, crm_webhook_url, upsell_services
       FROM agencies WHERE slug = $1 LIMIT 1`,
      [req.params.slug.toLowerCase()],
    );
    const agency = agencyRes.rows[0];
    if (!agency) {
      res.status(404).json({ error: 'Agency not found.' });
      return;
    }

    const [allRulesRes, partnersRes] = await Promise.all([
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
        [agency.id],
      ),
    ]);

    const analysis = await analyzeStudentIntake({
      input,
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

    const studentToken = crypto.randomBytes(24).toString('base64url');
    const counselorToken = crypto.randomBytes(24).toString('base64url');
    const reportId = crypto.randomUUID();

    const insertedRes = await db.query<{ created_at: string }>(
      `INSERT INTO student_reports (
        id, agency_id, student_token, counselor_token,
        student_name, phone_whatsapp, target_country, target_course_level,
        highest_qualification, percentage_cgpa, year_of_passing, gap_activity,
        backlogs, backlogs_label, english_status, budget_funding,
        prior_visa_refusal, english_status_budget, document_excerpt,
        risk_level, visa_risk_score, intake_source, output_a, output_b, status
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, $8,
        $9, $10, $11, $12,
        $13, $14, $15, $16,
        $17, $18, $19,
        $20, $21, $22, $23::jsonb, $24::jsonb, 'Unassigned'
      )
      RETURNING created_at`,
      [
        reportId,
        agency.id,
        studentToken,
        counselorToken,
        input.name,
        input.phone_whatsapp,
        input.target_country,
        input.target_course_level,
        input.highest_qualification,
        input.percentage_cgpa,
        input.year_of_passing,
        input.gap_activity,
        input.backlogs,
        backlogsLabel,
        input.english_status,
        input.budget_funding,
        input.prior_visa_refusal,
        input.english_status_budget,
        documentExcerpt,
        analysis.output_b.risk_level,
        Math.round(analysis.output_b.visa_risk_score),
        raw.intake_source || 'Web Link',
        JSON.stringify(analysis.output_a),
        JSON.stringify(analysis.output_b),
      ],
    );

    const issues = analysis.output_b.exact_issues || [];
    const riskSummary =
      issues.length > 0
        ? issues
            .slice(0, 2)
            .map((i) => i.category)
            .join(' + ')
        : 'Clean profile';

    publishLeadCreated(agency.id, {
      id: reportId,
      student_name: input.name,
      phone_whatsapp: input.phone_whatsapp,
      target_country: input.target_country,
      target_course_level: input.target_course_level,
      intake_source: raw.intake_source || 'Web Link',
      risk_level: analysis.output_b.risk_level,
      visa_risk_score: Math.round(analysis.output_b.visa_risk_score),
      risk_summary: riskSummary,
      status: 'Unassigned',
      assigned_counselor_id: null,
      assigned_counselor_name: null,
      counselor_token: counselorToken,
      student_token: studentToken,
      created_at: insertedRes.rows[0]?.created_at || new Date().toISOString(),
      assigned_at: null,
    });

    // Optional CRM Webhook dispatch (LeadSquared / Zoho / Meritto) — non-blocking
    if (agency.crm_webhook_url) {
      const baseUrl = process.env.APP_BASE_URL?.trim().replace(/\/+$/, '') || '';
      void fetch(agency.crm_webhook_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'lead.evaluated',
          agency_name: agency.name,
          intake_source: raw.intake_source || 'Web Link',
          student_name: input.name,
          phone_whatsapp: input.phone_whatsapp,
          target_country: input.target_country,
          target_course_level: input.target_course_level,
          risk_level: analysis.output_b.risk_level,
          visa_risk_score: analysis.output_b.visa_risk_score,
          counselor_report_url: baseUrl ? `${baseUrl}/c/${counselorToken}` : `/c/${counselorToken}`,
          student_report_url: baseUrl ? `${baseUrl}/s/${studentToken}` : `/s/${studentToken}`,
        }),
      }).catch((err) => console.warn('[public/intake] CRM webhook failed:', err));
    }

    res.status(201).json({
      student_token: studentToken,
      agency_name: agency.name,
      logo_url: agency.logo_url || '',
      branch_whatsapp: agency.branch_whatsapp || '',
      student_name: input.name,
      target_country: input.target_country,
      output_a: analysis.output_a,
    });
  } catch (err) {
    console.error('[public/intake POST] error:', err);
    res.status(500).json({ error: 'Failed to analyze intake. Please try again.' });
  }
});

router.get('/student-report/:token', async (req, res) => {
  try {
    const db = await getDb();
    const result = await db.query<{
      agency_name: string;
      logo_url: string;
      branch_whatsapp: string;
      student_name: string;
      target_country: string;
      created_at: string;
      output_a: OutputA;
    }>(
      `SELECT a.name AS agency_name,
              a.logo_url,
              a.branch_whatsapp,
              sr.student_name,
              sr.target_country,
              sr.created_at,
              sr.output_a
       FROM student_reports sr
       JOIN agencies a ON a.id = sr.agency_id
       WHERE sr.student_token = $1
       LIMIT 1`,
      [req.params.token],
    );

    const report: StudentPublicReport | undefined = result.rows[0];
    if (!report) {
      res.status(404).json({ error: 'Student readiness summary not found.' });
      return;
    }

    res.json({ report });
  } catch (err) {
    console.error('[public/student-report] error:', err);
    res.status(500).json({ error: 'Failed to load student report.' });
  }
});

router.get('/counselor-report/:token', async (req, res) => {
  try {
    const db = await getDb();
    const result = await db.query<CounselorPrivateReport>(
      `SELECT a.name AS agency_name,
              sr.student_name,
              sr.phone_whatsapp,
              sr.target_country,
              sr.target_course_level,
              sr.highest_qualification,
              sr.percentage_cgpa,
              sr.year_of_passing,
              sr.gap_activity,
              sr.backlogs,
              sr.backlogs_label,
              sr.english_status,
              sr.budget_funding,
              sr.prior_visa_refusal,
              sr.english_status_budget,
              sr.document_excerpt,
              sr.status,
              c.name AS assigned_counselor_name,
              sr.created_at,
              sr.output_b
       FROM student_reports sr
       JOIN agencies a ON a.id = sr.agency_id
       LEFT JOIN counselors c ON c.id = sr.assigned_counselor_id
       WHERE sr.counselor_token = $1
       LIMIT 1`,
      [req.params.token],
    );

    const report = result.rows[0];
    if (!report) {
      res.status(404).json({ error: 'Counselor cheat sheet not found.' });
      return;
    }

    res.json({ report });
  } catch (err) {
    console.error('[public/counselor-report] error:', err);
    res.status(500).json({ error: 'Failed to load counselor report.' });
  }
});

export default router;
