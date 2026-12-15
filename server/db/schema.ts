import type { DbClient } from './index.js';
import type { VisaRule } from '../../shared/types.js';

export type { VisaRule };

export const BASELINE_VISA_RULES: Array<Omit<VisaRule, 'last_updated_at' | 'source_summary'>> = [
  {
    country: 'UK',
    visa_route: 'Student Route (CAS-based)',
    min_academic_pct: 55,
    max_recommended_gap_years: 5,
    typical_ielts_min: 6.0,
    typical_pte_min: 59,
    min_annual_budget_usd: 20000,
    financial_proof_rule:
      'Unpaid 1st-year tuition + 9 months living costs (GBP 1,483/mo London or GBP 1,136/mo outside London) held in eligible bank/loan account for 28 consecutive days.',
    post_study_work_rights:
      'Graduate Route: 2 years post-study work (3 years for PhD); check latest UKVI transition timelines if planning late 2026/2027 completion.',
    part_time_work_limit: '20 hours/week during term time; full-time during official vacations.',
    dependents_policy:
      'Taught Masters/Bachelors students cannot bring dependents; permitted only for PhD/research-based postgraduate programs.',
    credibility_interview_triggers:
      'Study gap > 2 years, sudden academic stream change, low IELTS/MOI waiver reliance, or unverified source of funds.',
    key_visa_notes:
      'CAS credibility interview is common for South Asian applicants with gaps > 2 yrs; MOI waivers accepted at select partner universities.',
  },
  {
    country: 'Canada',
    visa_route: 'Study Permit + Provincial Attestation Letter (PAL)',
    min_academic_pct: 60,
    max_recommended_gap_years: 3,
    typical_ielts_min: 6.0,
    typical_pte_min: 60,
    min_annual_budget_usd: 23000,
    financial_proof_rule:
      '1st-year tuition paid/arranged + minimum CAD 20,635 living funds (or GIC) + PAL from the province/territory (mandatory for most UG/PG diplomas & degrees).',
    post_study_work_rights:
      'PGWP up to 3 years for eligible programs; degree graduates exempt from field-of-study caps, whereas college diploma students must choose PGWP-eligible CIP codes.',
    part_time_work_limit: 'Up to 24 hours/week off-campus during academic sessions; full-time during scheduled breaks.',
    dependents_policy:
      'Spousal Open Work Permits restricted to Masters (16+ months), Doctoral, and select professional degree programs.',
    credibility_interview_triggers:
      'More than 4 backlogs, weak academic progression, college diploma after prior Master/Bachelor without clear ROI, or thin liquid funds.',
    key_visa_notes:
      'Note SDS fast-track was discontinued; all applicants apply via regular Study Permit stream requiring strong SOP + verifiable liquid funds + PAL.',
  },
  {
    country: 'Australia',
    visa_route: 'Student Visa (Subclass 500 — Genuine Student)',
    min_academic_pct: 60,
    max_recommended_gap_years: 3,
    typical_ielts_min: 6.0,
    typical_pte_min: 54,
    min_annual_budget_usd: 26000,
    financial_proof_rule:
      '1st-year tuition + AUD 29,710 annual living cost proof + OSHC + travel funds held in acceptable liquid deposits or sanctioned education loan.',
    post_study_work_rights:
      'Temporary Graduate Visa (Subclass 485): 2 years (Bachelors/Masters coursework), 3 years (Masters research/PhD); extra 1–2 years in designated regional cities.',
    part_time_work_limit: '48 hours per fortnight during study terms; unlimited during scheduled course breaks.',
    dependents_policy:
      'Spouse/dependents permitted with additional living-cost financial proof; work limits align with primary applicant.',
    credibility_interview_triggers:
      'Weak Genuine Student (GS) answers, unexplained study gap > 2 years, high backlogs, or mismatch between past study and target course.',
    key_visa_notes:
      'GS assessment replaced GTE and focuses tightly on why Australia, career ROI in home country, and verified sponsor income.',
  },
  {
    country: 'USA',
    visa_route: 'F-1 Student Visa (I-20)',
    min_academic_pct: 60,
    max_recommended_gap_years: 4,
    typical_ielts_min: 6.0,
    typical_pte_min: 55,
    min_annual_budget_usd: 26000,
    financial_proof_rule:
      'Liquid bank balance and/or sanctioned education loan covering at least the full 1-year I-20 cost of attendance (tuition + living).',
    post_study_work_rights:
      '12 months OPT after graduation + additional 24-month STEM OPT extension (36 months total) for qualifying STEM degrees.',
    part_time_work_limit: 'Up to 20 hours/week on-campus only during academic terms; CPT/OPT authorization required off-campus.',
    dependents_policy:
      'F-2 dependents permitted with additional financial proof; F-2 spouses cannot work.',
    credibility_interview_triggers:
      'Memorized/scripted visa answers, unclear university choice rationale, weak sponsor income/loan clarity, or suspected immigrant intent.',
    key_visa_notes:
      'In-person consular interview is decisive (often 90–120 seconds); clarity on why this university, funding source, and post-study return plan is critical.',
  },
  {
    country: 'Germany',
    visa_route: 'German National Student Visa + APS',
    min_academic_pct: 65,
    max_recommended_gap_years: 4,
    typical_ielts_min: 6.5,
    typical_pte_min: 60,
    min_annual_budget_usd: 14000,
    financial_proof_rule:
      'Mandatory Blocked Account (Sperrkonto) with EUR 11,904/year (EUR 992/month) + tuition proof if applying to private partner universities.',
    post_study_work_rights:
      '18-month Residence Permit to seek qualified employment after graduation, leading to EU Blue Card eligibility.',
    part_time_work_limit: '140 full days or 280 half days per year (20 hours/week standard during semester).',
    dependents_policy:
      'Family reunion visa permitted if primary applicant demonstrates sufficient housing and additional living funds.',
    credibility_interview_triggers:
      'Missing APS certificate (mandatory for India/China/Vietnam), >2 backlogs at public universities, or weak German/English readiness.',
    key_visa_notes:
      'Public universities are low/zero tuition but strict on percentage & backlogs; private partner universities offer faster admissions and flexible gap rules.',
  },
  {
    country: 'Ireland',
    visa_route: 'Irish Study Visa (D-Study / Stamp 2)',
    min_academic_pct: 60,
    max_recommended_gap_years: 4,
    typical_ielts_min: 6.0,
    typical_pte_min: 59,
    min_annual_budget_usd: 19000,
    financial_proof_rule:
      'Upfront tuition payment receipt + immediate access to EUR 10,000+ living expenses supported by 6 months of verifiable sponsor bank statements.',
    post_study_work_rights:
      'Third Level Graduate Scheme (Stamp 1G): 1 year for Level 8 Honours Bachelors, 2 years for Level 9 Masters / Level 10 PhD.',
    part_time_work_limit: '20 hours/week during term; 40 hours/week during June–September and mid-Dec to mid-Jan.',
    dependents_policy:
      'Non-EU/EEA degree students generally cannot bring dependents during initial Stamp 2 study period.',
    credibility_interview_triggers:
      'Unexplained lump-sum deposits in last 6 months, poor sponsor tax/income trail, or gap > 3 years without employment proof.',
    key_visa_notes:
      'Strong EU tech/pharma job market with 2-year Stamp 1G post-study visa for Masters graduates.',
  },
  {
    country: 'New Zealand',
    visa_route: 'Fee Paying Student Visa',
    min_academic_pct: 60,
    max_recommended_gap_years: 3,
    typical_ielts_min: 6.0,
    typical_pte_min: 54,
    min_annual_budget_usd: 22000,
    financial_proof_rule:
      '1st-year tuition + NZD 20,000/year living costs (FTS Funds Transfer Scheme recommended for smoother approval) or 6-month genuine savings.',
    post_study_work_rights:
      'Up to 3 years Post Study Work Visa for Level 7+ Bachelors, Masters, and PhD degrees (level 7/8 non-degree restricted to Green List roles).',
    part_time_work_limit: 'Up to 20 hours/week during study; full-time during scheduled holidays.',
    dependents_policy:
      'Partner open work visa available mainly for Level 9 Masters/PhD or Level 7/8 qualifications on the Green List.',
    credibility_interview_triggers:
      'Lump-sum funds not seasoned for 6 months (when not using FTS), >3 backlogs, or weak career justification.',
    key_visa_notes:
      'Using the Funds Transfer Scheme (FTS) dramatically strengthens financial credibility for South Asian applicants.',
  },
  {
    country: 'France',
    visa_route: 'VLS-TS Long-Stay Student Visa + Etudes en France (Campus France)',
    min_academic_pct: 55,
    max_recommended_gap_years: 5,
    typical_ielts_min: 6.0,
    typical_pte_min: 55,
    min_annual_budget_usd: 15000,
    financial_proof_rule:
      'Tuition deposit receipt + proof of EUR 7,380/year (EUR 615/month) living funds via bank balance, loan sanction, or French guarantor.',
    post_study_work_rights:
      'APS (Autorisation Provisoire de Séjour) / Recherche d’emploi: 1-year renewable (up to 2 years for Indian Masters graduates under bilateral pact).',
    part_time_work_limit: '964 hours/year (~20 hours/week) allowed on student residence permit.',
    dependents_policy:
      'Spouse/dependents must apply via separate family reunification or long-stay visitor route after primary student validates VLS-TS.',
    credibility_interview_triggers:
      'Weak Campus France academic interview answers, unclear reason for choosing France/program, or unverified tuition deposit.',
    key_visa_notes:
      'Great fallback for business/management & gap profiles; many English-taught Grandes Écoles accept MOI waivers.',
  },
];

export async function initializeSchema(db: DbClient): Promise<void> {
  // 4 Lean Operational Tables: agencies, counselors, partner_universities, student_reports
  await db.query(`
    CREATE TABLE IF NOT EXISTS agencies (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      logo_url TEXT NOT NULL DEFAULT '',
      branch_whatsapp TEXT NOT NULL DEFAULT '',
      crm_webhook_url TEXT NOT NULL DEFAULT '',
      monthly_quota INTEGER NOT NULL DEFAULT 500,
      upsell_services JSONB NOT NULL DEFAULT '{"ielts_coaching":true,"education_loan":true,"sop_visa_docs":true,"foreign_language":false}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS counselors (
      id UUID PRIMARY KEY,
      agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      email TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS partner_universities (
      id UUID PRIMARY KEY,
      agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      university_name TEXT NOT NULL,
      country TEXT NOT NULL,
      course_level TEXT NOT NULL,
      key_streams TEXT NOT NULL DEFAULT 'All Streams',
      non_relevant_bg_ok TEXT NOT NULL DEFAULT 'Conditional',
      min_percentage NUMERIC NOT NULL DEFAULT 50,
      max_backlogs INTEGER NOT NULL DEFAULT 10,
      min_ielts NUMERIC NOT NULL DEFAULT 6.0,
      min_pte NUMERIC NOT NULL DEFAULT 59,
      moi_accepted TEXT NOT NULL DEFAULT 'No',
      min_english_score TEXT NOT NULL DEFAULT '6.0',
      max_study_gap INTEGER NOT NULL DEFAULT 5,
      annual_tuition_fee TEXT NOT NULL DEFAULT '',
      initial_deposit TEXT NOT NULL DEFAULT '',
      commission_tier TEXT NOT NULL DEFAULT 'Standard',
      intake TEXT NOT NULL DEFAULT 'Upcoming',
      special_notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS student_reports (
      id UUID PRIMARY KEY,
      agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      assigned_counselor_id UUID REFERENCES counselors(id) ON DELETE SET NULL,
      student_token TEXT NOT NULL UNIQUE,
      counselor_token TEXT NOT NULL UNIQUE,
      student_name TEXT NOT NULL,
      phone_whatsapp TEXT NOT NULL,
      target_country TEXT NOT NULL,
      highest_qualification TEXT NOT NULL,
      percentage_cgpa TEXT NOT NULL,
      year_of_passing INTEGER NOT NULL,
      backlogs INTEGER NOT NULL DEFAULT 0,
      english_status_budget TEXT NOT NULL,
      risk_level TEXT NOT NULL,
      visa_risk_score INTEGER NOT NULL,
      intake_source TEXT NOT NULL DEFAULT 'Web Link',
      output_a JSONB NOT NULL,
      output_b JSONB NOT NULL,
      status TEXT NOT NULL DEFAULT 'Unassigned',
      assigned_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Global visa/eligibility reference rules stored once in Neon
  await db.query(`
    CREATE TABLE IF NOT EXISTS global_visa_rules (
      country TEXT PRIMARY KEY,
      visa_route TEXT NOT NULL DEFAULT 'Student Visa',
      min_academic_pct NUMERIC NOT NULL,
      max_recommended_gap_years INTEGER NOT NULL,
      typical_ielts_min NUMERIC NOT NULL,
      typical_pte_min NUMERIC NOT NULL,
      min_annual_budget_usd INTEGER NOT NULL,
      financial_proof_rule TEXT NOT NULL DEFAULT '',
      post_study_work_rights TEXT NOT NULL DEFAULT '',
      part_time_work_limit TEXT NOT NULL DEFAULT '',
      dependents_policy TEXT NOT NULL DEFAULT '',
      credibility_interview_triggers TEXT NOT NULL DEFAULT '',
      key_visa_notes TEXT NOT NULL,
      last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      source_summary TEXT NOT NULL DEFAULT 'Curated policy baseline'
    );
  `);

  // Safe migrations for existing Neon databases upgrading from initial schema
  const alterStatements = [
    `ALTER TABLE global_visa_rules ADD COLUMN IF NOT EXISTS visa_route TEXT NOT NULL DEFAULT 'Student Visa';`,
    `ALTER TABLE global_visa_rules ADD COLUMN IF NOT EXISTS financial_proof_rule TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE global_visa_rules ADD COLUMN IF NOT EXISTS post_study_work_rights TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE global_visa_rules ADD COLUMN IF NOT EXISTS part_time_work_limit TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE global_visa_rules ADD COLUMN IF NOT EXISTS dependents_policy TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE global_visa_rules ADD COLUMN IF NOT EXISTS credibility_interview_triggers TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE global_visa_rules ADD COLUMN IF NOT EXISTS last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();`,
    `ALTER TABLE global_visa_rules ADD COLUMN IF NOT EXISTS source_summary TEXT NOT NULL DEFAULT 'Curated policy baseline';`,
    `ALTER TABLE student_reports ADD COLUMN IF NOT EXISTS target_course_level TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE student_reports ADD COLUMN IF NOT EXISTS gap_activity TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE student_reports ADD COLUMN IF NOT EXISTS backlogs_label TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE student_reports ADD COLUMN IF NOT EXISTS english_status TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE student_reports ADD COLUMN IF NOT EXISTS budget_funding TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE student_reports ADD COLUMN IF NOT EXISTS prior_visa_refusal TEXT NOT NULL DEFAULT 'No';`,
    `ALTER TABLE student_reports ADD COLUMN IF NOT EXISTS document_excerpt TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE agencies ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE agencies ADD COLUMN IF NOT EXISTS branch_whatsapp TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE agencies ADD COLUMN IF NOT EXISTS crm_webhook_url TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE agencies ADD COLUMN IF NOT EXISTS monthly_quota INTEGER NOT NULL DEFAULT 500;`,
    `ALTER TABLE agencies ADD COLUMN IF NOT EXISTS upsell_services JSONB NOT NULL DEFAULT '{"ielts_coaching":true,"education_loan":true,"sop_visa_docs":true,"foreign_language":false}'::jsonb;`,
    `ALTER TABLE student_reports ADD COLUMN IF NOT EXISTS intake_source TEXT NOT NULL DEFAULT 'Web Link';`,
    `ALTER TABLE partner_universities ADD COLUMN IF NOT EXISTS key_streams TEXT NOT NULL DEFAULT 'All Streams';`,
    `ALTER TABLE partner_universities ADD COLUMN IF NOT EXISTS non_relevant_bg_ok TEXT NOT NULL DEFAULT 'Conditional';`,
    `ALTER TABLE partner_universities ADD COLUMN IF NOT EXISTS min_ielts NUMERIC NOT NULL DEFAULT 6.0;`,
    `ALTER TABLE partner_universities ADD COLUMN IF NOT EXISTS min_pte NUMERIC NOT NULL DEFAULT 59;`,
    `ALTER TABLE partner_universities ADD COLUMN IF NOT EXISTS moi_accepted TEXT NOT NULL DEFAULT 'No';`,
    `ALTER TABLE partner_universities ADD COLUMN IF NOT EXISTS annual_tuition_fee TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE partner_universities ADD COLUMN IF NOT EXISTS initial_deposit TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE partner_universities ADD COLUMN IF NOT EXISTS special_notes TEXT NOT NULL DEFAULT '';`,
  ];
  for (const stmt of alterStatements) {
    await db.query(stmt);
  }

  await db.query(`CREATE INDEX IF NOT EXISTS idx_counselors_agency ON counselors(agency_id);`);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_partner_unis_agency ON partner_universities(agency_id, country);`);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_student_reports_agency ON student_reports(agency_id, created_at DESC);`);

  // Seed or backfill empty fields on existing global visa rules
  for (const rule of BASELINE_VISA_RULES) {
    await db.query(
      `INSERT INTO global_visa_rules (
        country, visa_route, min_academic_pct, max_recommended_gap_years,
        typical_ielts_min, typical_pte_min, min_annual_budget_usd,
        financial_proof_rule, post_study_work_rights, part_time_work_limit,
        dependents_policy, credibility_interview_triggers, key_visa_notes,
        last_updated_at, source_summary
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), 'Curated policy baseline')
      ON CONFLICT (country) DO UPDATE SET
        visa_route = CASE WHEN global_visa_rules.financial_proof_rule = '' THEN EXCLUDED.visa_route ELSE global_visa_rules.visa_route END,
        financial_proof_rule = CASE WHEN global_visa_rules.financial_proof_rule = '' THEN EXCLUDED.financial_proof_rule ELSE global_visa_rules.financial_proof_rule END,
        post_study_work_rights = CASE WHEN global_visa_rules.post_study_work_rights = '' THEN EXCLUDED.post_study_work_rights ELSE global_visa_rules.post_study_work_rights END,
        part_time_work_limit = CASE WHEN global_visa_rules.part_time_work_limit = '' THEN EXCLUDED.part_time_work_limit ELSE global_visa_rules.part_time_work_limit END,
        dependents_policy = CASE WHEN global_visa_rules.dependents_policy = '' THEN EXCLUDED.dependents_policy ELSE global_visa_rules.dependents_policy END,
        credibility_interview_triggers = CASE WHEN global_visa_rules.credibility_interview_triggers = '' THEN EXCLUDED.credibility_interview_triggers ELSE global_visa_rules.credibility_interview_triggers END;`,
      [
        rule.country,
        rule.visa_route,
        rule.min_academic_pct,
        rule.max_recommended_gap_years,
        rule.typical_ielts_min,
        rule.typical_pte_min,
        rule.min_annual_budget_usd,
        rule.financial_proof_rule,
        rule.post_study_work_rights,
        rule.part_time_work_limit,
        rule.dependents_policy,
        rule.credibility_interview_triggers,
        rule.key_visa_notes,
      ],
    );
  }
}
