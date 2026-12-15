import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import type { VisaRule } from '../db/schema.js';
import { analyzeStudentIntake } from '../services/analyzer.js';
import type {
  CounselorPrivateReport,
  OutputA,
  OutputB,
  PartnerUniversity,
  StudentPublicReport,
} from '../../shared/types.js';

const router = Router();

const IntakeSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required'),
  phone_whatsapp: z.string().trim().min(7, 'Phone / WhatsApp number is required'),
  target_country: z.string().trim().min(2, 'Target country is required'),
  highest_qualification: z.string().trim().min(2, 'Highest qualification is required'),
  percentage_cgpa: z.string().trim().min(1, 'Percentage or CGPA is required'),
  year_of_passing: z.coerce
    .number()
    .int()
    .min(1995, 'Enter a valid passing year')
    .max(new Date().getFullYear() + 1, 'Enter a valid passing year'),
  backlogs: z.coerce.number().int().min(0).max(50),
  english_status_budget: z.string().trim().min(2, 'English test status & budget is required'),
});

router.get('/agency/:slug', async (req, res) => {
  try {
    const db = await getDb();
    const result = await db.query<{ id: string; name: string; slug: string }>(
      'SELECT id, name, slug FROM agencies WHERE slug = $1 LIMIT 1',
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

router.post('/agency/:slug/intake', async (req, res) => {
  try {
    const parsed = IntakeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please check all 8 fields.' });
      return;
    }

    const db = await getDb();
    const agencyRes = await db.query<{ id: string; name: string; slug: string }>(
      'SELECT id, name, slug FROM agencies WHERE slug = $1 LIMIT 1',
      [req.params.slug.toLowerCase()],
    );
    const agency = agencyRes.rows[0];
    if (!agency) {
      res.status(404).json({ error: 'Agency not found.' });
      return;
    }

    const input = parsed.data;

    // Fetch global visa/eligibility rules + this agency's uploaded partner universities from Neon
    const [visaRuleRes, partnersRes] = await Promise.all([
      db.query<VisaRule>(
        'SELECT * FROM global_visa_rules WHERE LOWER(country) = LOWER($1) LIMIT 1',
        [input.target_country],
      ),
      db.query<PartnerUniversity>(
        `SELECT id, agency_id, university_name, country, course_level,
                min_percentage::float AS min_percentage, max_backlogs,
                min_english_score, max_study_gap, commission_tier, intake, created_at
         FROM partner_universities
         WHERE agency_id = $1`,
        [agency.id],
      ),
    ]);

    const analysis = await analyzeStudentIntake({
      input,
      agencyName: agency.name,
      visaRule: visaRuleRes.rows[0] || null,
      partners: partnersRes.rows,
    });

    const studentToken = crypto.randomBytes(24).toString('base64url');
    const counselorToken = crypto.randomBytes(24).toString('base64url');
    const reportId = crypto.randomUUID();

    await db.query(
      `INSERT INTO student_reports (
        id, agency_id, student_token, counselor_token,
        student_name, phone_whatsapp, target_country, highest_qualification,
        percentage_cgpa, year_of_passing, backlogs, english_status_budget,
        risk_level, visa_risk_score, output_a, output_b, status
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, $8,
        $9, $10, $11, $12,
        $13, $14, $15::jsonb, $16::jsonb, 'Unassigned'
      )`,
      [
        reportId,
        agency.id,
        studentToken,
        counselorToken,
        input.name,
        input.phone_whatsapp,
        input.target_country,
        input.highest_qualification,
        input.percentage_cgpa,
        input.year_of_passing,
        input.backlogs,
        input.english_status_budget,
        analysis.output_b.risk_level,
        Math.round(analysis.output_b.visa_risk_score),
        JSON.stringify(analysis.output_a),
        JSON.stringify(analysis.output_b),
      ],
    );

    // Strictly return ONLY Output A and student_token to the student
    res.status(201).json({
      student_token: studentToken,
      agency_name: agency.name,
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
      student_name: string;
      target_country: string;
      created_at: string;
      output_a: OutputA;
    }>(
      `SELECT a.name AS agency_name,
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
              sr.highest_qualification,
              sr.percentage_cgpa,
              sr.year_of_passing,
              sr.backlogs,
              sr.english_status_budget,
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
