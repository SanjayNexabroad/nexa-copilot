export type RiskLevel = 'Low' | 'Medium' | 'High';
export type LeadStatus = 'Unassigned' | 'Assigned';

export interface AgencyUpsellServices {
  ielts_coaching: boolean;
  education_loan: boolean;
  sop_visa_docs: boolean;
  foreign_language: boolean;
}

export interface Agency {
  id: string;
  name: string;
  slug: string;
  email: string;
  logo_url?: string;
  branch_whatsapp?: string;
  crm_webhook_url?: string;
  monthly_quota?: number;
  upsell_services?: AgencyUpsellServices;
  created_at: string;
}

export interface Counselor {
  id: string;
  agency_id: string;
  name: string;
  whatsapp: string;
  email: string;
  created_at: string;
}

export interface PartnerUniversity {
  id: string;
  agency_id: string;
  university_name: string;
  country: string;
  course_level: string;
  key_streams: string;
  non_relevant_bg_ok: string;
  min_percentage: number;
  max_backlogs: number;
  min_ielts: number;
  min_pte: number;
  moi_accepted: string;
  min_english_score: string;
  max_study_gap: number;
  annual_tuition_fee: string;
  initial_deposit: string;
  commission_tier: string;
  intake: string;
  special_notes: string;
  created_at: string;
}

export interface VisaRule {
  country: string;
  visa_route: string;
  min_academic_pct: number;
  max_recommended_gap_years: number;
  typical_ielts_min: number;
  typical_pte_min: number;
  min_annual_budget_usd: number;
  financial_proof_rule: string;
  post_study_work_rights: string;
  part_time_work_limit: string;
  dependents_policy: string;
  credibility_interview_triggers: string;
  key_visa_notes: string;
  last_updated_at: string;
  source_summary: string;
}

export interface StudentIntakeInput {
  name: string;
  phone_whatsapp: string;
  target_country: string;
  target_course_level: string;
  highest_qualification: string;
  percentage_cgpa: string;
  year_of_passing: number;
  gap_activity: string;
  backlogs: number;
  backlogs_label?: string;
  english_status: string;
  budget_funding: string;
  prior_visa_refusal: string;
  english_status_budget: string;
  intake_source?: 'Desk QR' | 'Web Link';
  document_excerpt?: string;
}

/**
 * Output A (Student-Facing):
 * High-level encouraging readiness summary + minor gap alert + CTA.
 * Strictly withholds specific university names and exact fixes.
 */
export interface OutputA {
  readiness_badge: string;
  encouraging_summary: string;
  minor_gap_alert: string;
  cta_headline: string;
  cta_subtext: string;
}

export interface MatchedUniversity {
  university_name: string;
  country: string;
  course_level: string;
  key_streams?: string;
  annual_tuition_fee?: string;
  initial_deposit?: string;
  moi_accepted?: string;
  special_notes?: string;
  commission_tier: string;
  intake: string;
  match_confidence: 'Strong Match' | 'Conditional Match' | 'Stretch Match';
  match_rationale: string;
  counselor_pitch_angle?: string;
}

export interface ExactIssue {
  category: 'Academic' | 'Study Gap' | 'Backlogs' | 'English Proficiency' | 'Financial / Visa';
  severity: RiskLevel;
  detail: string;
  visa_officer_impact?: string;
}

export interface ExactFixUpsell {
  action_item: string;
  required_documents?: string[];
  upsell_opportunity: string;
}

export interface ScriptSection {
  stage: string;
  key_point_to_highlight: string;
  exact_script: string;
}

export interface ObjectionRebuttal {
  likely_objection: string;
  expert_rebuttal: string;
}

export interface CountryVisaBrief {
  country: string;
  visa_route: string;
  financial_proof_rule: string;
  post_study_work_rights: string;
  part_time_work_limit: string;
  dependents_policy: string;
  credibility_interview_triggers: string;
  rules_last_updated: string;
}

export interface CountryRecommendation {
  rank: number;
  country: string;
  visa_success_outlook: string;
  why_it_fits: string;
  watch_out?: string;
}

export interface MultiCountryComparison {
  best_fit_country: string;
  best_fit_reason: string;
  backup_country: string;
  backup_reason: string;
  countries_evaluated: CountryRecommendation[];
  country_pitch_script: string;
}

/**
 * Output B (Counselor-Facing):
 * Detailed expert cheat sheet equipping even a fresher counselor with
 * visa rules, exact issues, fixes/upsells, matched partner universities,
 * 3-sentence opening hook, point-by-point counseling script, and objection handling.
 */
export interface OutputB {
  visa_risk_score: number;
  readiness_score?: number;
  risk_level: RiskLevel;
  risk_score_explanation?: string;
  budget_math_summary?: string;
  no_match_guidance?: string;
  profile_snapshot: string;
  multi_country_comparison?: MultiCountryComparison;
  senior_red_flag_alerts?: Array<{
    trigger: string;
    fresher_mistake: string;
    senior_counselor_move: string;
  }>;
  country_visa_brief?: CountryVisaBrief;
  exact_issues: ExactIssue[];
  exact_fixes_and_upsells: ExactFixUpsell[];
  matched_partner_universities: MatchedUniversity[];
  opening_counseling_script: string;
  point_by_point_script?: ScriptSection[];
  common_objections_and_rebuttals?: ObjectionRebuttal[];
}

export interface StudentReportAdminRow {
  id: string;
  student_name: string;
  phone_whatsapp: string;
  target_country: string;
  target_course_level?: string;
  intake_source?: string;
  risk_level: RiskLevel;
  visa_risk_score: number;
  risk_summary?: string;
  status: LeadStatus;
  assigned_counselor_id: string | null;
  assigned_counselor_name: string | null;
  assigned_counselor_whatsapp?: string | null;
  assigned_counselor_email?: string | null;
  counselor_token: string;
  student_token: string;
  created_at: string;
  assigned_at: string | null;
}

export interface StudentPublicReport {
  agency_name: string;
  logo_url?: string;
  branch_whatsapp?: string;
  student_name: string;
  target_country: string;
  created_at: string;
  output_a: OutputA;
}

export interface CounselorPrivateReport {
  agency_name: string;
  student_name: string;
  phone_whatsapp: string;
  target_country: string;
  target_course_level?: string;
  highest_qualification: string;
  percentage_cgpa: string;
  year_of_passing: number;
  gap_activity?: string;
  backlogs: number;
  backlogs_label?: string;
  english_status?: string;
  budget_funding?: string;
  prior_visa_refusal?: string;
  english_status_budget: string;
  document_excerpt?: string;
  status: LeadStatus;
  assigned_counselor_name: string | null;
  created_at: string;
  output_b: OutputB;
}
