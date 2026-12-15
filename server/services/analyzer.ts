import { z } from 'zod';
import type {
  AgencyUpsellServices,
  CountryRecommendation,
  CountryVisaBrief,
  MultiCountryComparison,
  OutputA,
  OutputB,
  PartnerUniversity,
  RiskLevel,
  StudentIntakeInput,
  VisaRule,
} from '../../shared/types.js';

const OutputASchema = z.object({
  readiness_badge: z.string().min(1),
  encouraging_summary: z.string().min(1),
  minor_gap_alert: z.string().min(1),
  cta_headline: z.string().min(1),
  cta_subtext: z.string().min(1),
});

const OutputBSchema = z.object({
  visa_risk_score: z.number().min(0).max(100),
  readiness_score: z.number().min(0).max(100).optional(),
  risk_level: z.enum(['Low', 'Medium', 'High']),
  risk_score_explanation: z.string().min(1),
  budget_math_summary: z.string().optional(),
  no_match_guidance: z.string().optional(),
  profile_snapshot: z.string().min(1),
  multi_country_comparison: z
    .object({
      best_fit_country: z.string().min(1),
      best_fit_reason: z.string().min(1),
      backup_country: z.string().min(1),
      backup_reason: z.string().min(1),
      countries_evaluated: z
        .array(
          z.object({
            rank: z.number().int().min(1),
            country: z.string().min(1),
            visa_success_outlook: z.string().min(1),
            why_it_fits: z.string().min(1),
            watch_out: z.string().optional(),
          }),
        )
        .min(1),
      country_pitch_script: z.string().min(1),
    })
    .optional(),
  senior_red_flag_alerts: z
    .array(
      z.object({
        trigger: z.string().min(1),
        fresher_mistake: z.string().min(1),
        senior_counselor_move: z.string().min(1),
      }),
    )
    .optional(),
  exact_issues: z.array(
    z.object({
      category: z.enum([
        'Academic',
        'Study Gap',
        'Backlogs',
        'English Proficiency',
        'Financial / Visa',
      ]),
      severity: z.enum(['Low', 'Medium', 'High']),
      detail: z.string().min(1),
      visa_officer_impact: z.string().min(1),
    }),
  ),
  exact_fixes_and_upsells: z.array(
    z.object({
      action_item: z.string().min(1),
      required_documents: z.array(z.string()).min(1),
      upsell_opportunity: z.string().min(1),
    }),
  ),
  matched_partner_universities: z.array(
    z.object({
      university_name: z.string().min(1),
      country: z.string().min(1),
      course_level: z.string().min(1),
      key_streams: z.string().optional(),
      annual_tuition_fee: z.string().optional(),
      initial_deposit: z.string().optional(),
      moi_accepted: z.string().optional(),
      special_notes: z.string().optional(),
      commission_tier: z.string().min(1),
      intake: z.string().min(1),
      match_confidence: z.enum(['Strong Match', 'Conditional Match', 'Stretch Match']),
      match_rationale: z.string().min(1),
      counselor_pitch_angle: z.string().min(1),
    }),
  ),
  opening_counseling_script: z.string().min(1),
  point_by_point_script: z.array(
    z.object({
      stage: z.string().min(1),
      key_point_to_highlight: z.string().min(1),
      exact_script: z.string().min(1),
    }),
  ),
  common_objections_and_rebuttals: z.array(
    z.object({
      likely_objection: z.string().min(1),
      expert_rebuttal: z.string().min(1),
    }),
  ),
});

const DualAnalysisSchema = z.object({
  output_a: OutputASchema,
  output_b: OutputBSchema,
});

function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName.trim();
}

function extractCleanSubject(targetCourse: string): string {
  const trimmed = targetCourse.trim();
  if (!trimmed) return 'your preferred field';
  const stripped = trimmed
    .replace(/^(?:master'?s|masters|msc|m\.sc\.?|ms|m\.tech|bachelor'?s|bachelors|bsc|b\.sc\.?|b\.tech|b\.e\.?|pg\s*diploma|diploma)\s*(?:in|of)?\s+/i, '')
    .replace(/^mba\s*\/\s*/i, '')
    .trim();
  return stripped || trimmed;
}

function getConversationalFinancialPhrase(country: string): string {
  switch (country.toLowerCase()) {
    case 'canada':
      return 'tuition plus mandatory CAD 20,635 living funds and PAL letter';
    case 'uk':
      return 'tuition plus 9 months of UKVI living funds';
    case 'australia':
      return 'tuition plus AUD 29,710 in living funds';
    case 'usa':
      return '1st-year tuition and living proof for your I-20';
    case 'germany':
      return 'tuition plus the EUR 11,904 blocked account';
    case 'ireland':
      return 'upfront tuition plus EUR 10,000 in living proof';
    case 'france':
      return 'tuition plus EUR 7,380 in living proof';
    case 'new zealand':
      return 'tuition plus NZD 20,000 in living funds';
    default:
      return '1st-year tuition and mandatory visa living funds';
  }
}

function getConversationalPswPhrase(country: string): string {
  switch (country.toLowerCase()) {
    case 'canada':
      return 'up to 3 years of post-study work permit (PGWP)';
    case 'uk':
      return 'up to 2 years of Graduate Route post-study work';
    case 'australia':
      return '2 to 3 years of post-study work rights';
    case 'usa':
      return '12 months of OPT (or up to 36 months for STEM degrees)';
    case 'germany':
      return '18 months of job-seeker stay back';
    case 'ireland':
      return '1 to 2 years of post-study work rights';
    case 'france':
      return '1 to 2 years of post-study stay back';
    case 'new zealand':
      return 'up to 3 years of post-study work rights';
    default:
      return 'post-study work rights';
  }
}

function parsePercentageEquivalent(raw: string): number {
  const cleaned = raw.trim().toLowerCase();
  const numMatch = cleaned.match(/\d+(\.\d+)?/);
  if (!numMatch) return 60;
  const val = Number(numMatch[0]);
  if (cleaned.includes('cgpa') || cleaned.includes('gpa') || val <= 10) {
    if (val <= 4.0) return Math.round((val / 4.0) * 100);
    return Math.round(val * 9.5);
  }
  return Math.min(100, Math.max(0, Math.round(val)));
}

function parseEnglishDetails(raw: string): {
  hasScore: boolean;
  ieltsEq: number;
  isMoi: boolean;
} {
  const lower = raw.toLowerCase();
  const isMoi = lower.includes('moi');
  const hasPending =
    lower.includes('not taken') ||
    lower.includes('pending') ||
    lower.includes('planning') ||
    lower.includes('none') ||
    lower.includes('no ielts') ||
    isMoi;

  let ieltsEq = 0;
  const ieltsMatch = lower.match(/ielts\s*[:\-]?\s*(\d(?:\.\d)?)/);
  const pteMatch = lower.match(/pte\s*[:\-]?\s*(\d{2})/);
  const toeflMatch = lower.match(/toefl\s*[:\-]?\s*(\d{2,3})/);
  const duolingoMatch = lower.match(/(?:det|duolingo)\s*[:\-]?\s*(\d{2,3})/);

  if (ieltsMatch) {
    ieltsEq = Number(ieltsMatch[1]);
  } else if (pteMatch) {
    const pte = Number(pteMatch[1]);
    ieltsEq = pte >= 65 ? 7.0 : pte >= 58 ? 6.5 : pte >= 50 ? 6.0 : 5.5;
  } else if (toeflMatch) {
    const t = Number(toeflMatch[1]);
    ieltsEq = t >= 95 ? 7.0 : t >= 80 ? 6.5 : t >= 70 ? 6.0 : 5.5;
  } else if (duolingoMatch) {
    const det = Number(duolingoMatch[1]);
    ieltsEq = det >= 120 ? 6.5 : det >= 105 ? 6.0 : 5.5;
  } else if (!hasPending) {
    const genericBand = lower.match(/\b([4-8](?:\.[05])?)\b/);
    if (genericBand) ieltsEq = Number(genericBand[1]);
  }

  return { hasScore: ieltsEq > 0, ieltsEq, isMoi };
}

function detectAcademicLevelInfo(qualification: string, targetCourse: string): {
  isHighSchoolOr12th: boolean;
  wantsPostgrad: boolean;
  impossibleProgression: boolean;
  eligibleLevel: 'Bachelors' | 'Masters';
} {
  const q = qualification.toLowerCase();
  const c = targetCourse.toLowerCase();

  const hasGradDegree =
    q.includes('b.tech') ||
    q.includes('btech') ||
    q.includes('b.e') ||
    q.includes('b.com') ||
    q.includes('bcom') ||
    q.includes('b.sc') ||
    q.includes('bsc') ||
    q.includes('bba') ||
    q.includes('bca') ||
    q.includes('bachelor') ||
    q.includes('master') ||
    q.includes('m.tech') ||
    q.includes('mba') ||
    q.includes('mca');

  const isHighSchoolOr12th =
    !hasGradDegree &&
    (q.includes('12th') ||
      q.includes('12 ') ||
      q.includes('intermediate') ||
      q.includes('hsc') ||
      q.includes('puc') ||
      q.includes('high school') ||
      q.includes('mpc') ||
      q.includes('bipc') ||
      q.includes('mec') ||
      q.includes('cec') ||
      q.includes('diploma'));

  const wantsPostgrad =
    c.includes('master') ||
    c.includes('msc') ||
    c.includes('m.sc') ||
    c.includes('ms ') ||
    c.startsWith('ms') ||
    c.includes('mba') ||
    c.includes('m.tech') ||
    c.includes('pg ');

  const impossibleProgression = isHighSchoolOr12th && wantsPostgrad;
  return {
    isHighSchoolOr12th,
    wantsPostgrad,
    impossibleProgression,
    eligibleLevel: isHighSchoolOr12th ? 'Bachelors' : 'Masters',
  };
}

function detectTargetStreamCategory(targetCourse: string): 'tech' | 'business' | 'health' | 'general' {
  const c = targetCourse.toLowerCase();
  if (
    c.includes('data science') ||
    c.includes('computer') ||
    c.includes(' cs') ||
    c.includes('/ cs') ||
    c.includes('software') ||
    c.includes('ai') ||
    c.includes('it') ||
    c.includes('engineering') ||
    c.includes('cyber')
  ) {
    return 'tech';
  }
  if (
    c.includes('mba') ||
    c.includes('business') ||
    c.includes('management') ||
    c.includes('finance') ||
    c.includes('marketing') ||
    c.includes('accounting')
  ) {
    return 'business';
  }
  if (c.includes('nursing') || c.includes('health') || c.includes('pharma') || c.includes('bio')) {
    return 'health';
  }
  return 'general';
}

function isUniversityStreamCompatible(u: PartnerUniversity, targetStream: 'tech' | 'business' | 'health' | 'general'): boolean {
  if (targetStream === 'general') return true;
  const streams = (u.key_streams || 'All Streams').toLowerCase();
  if (streams.includes('all')) return true;

  if (targetStream === 'tech') {
    return (
      streams.includes('it') ||
      streams.includes('cs') ||
      streams.includes('computer') ||
      streams.includes('data') ||
      streams.includes('eng') ||
      streams.includes('tech') ||
      streams.includes('stem')
    );
  }
  if (targetStream === 'business') {
    return (
      streams.includes('business') ||
      streams.includes('mba') ||
      streams.includes('management') ||
      streams.includes('finance') ||
      streams.includes('commerce')
    );
  }
  if (targetStream === 'health') {
    return streams.includes('health') || streams.includes('nursing') || streams.includes('bio') || streams.includes('med');
  }
  return true;
}

function detectStreamMismatch(qualification: string, targetCourse: string): {
  mismatch: boolean;
  reason: string;
} {
  const q = qualification.toLowerCase();
  const c = targetCourse.toLowerCase();
  if (!c) return { mismatch: false, reason: '' };

  const isTechCourse =
    c.includes('data science') ||
    c.includes('computer') ||
    c.includes('ai') ||
    c.includes('software') ||
    c.includes('cyber') ||
    c.includes('engineering');
  const isTechBackground =
    q.includes('b.tech') ||
    q.includes('btech') ||
    q.includes('b.e') ||
    q.includes('bca') ||
    q.includes('bsc') ||
    q.includes('cs') ||
    q.includes('it') ||
    q.includes('engineering') ||
    q.includes('mpc') ||
    q.includes('science');

  const isCommerceArtsBg =
    q.includes('b.com') ||
    q.includes('bcom') ||
    q.includes('bba') ||
    q.includes('ba ') ||
    q.includes('arts') ||
    q.includes('commerce') ||
    q.includes('humanities') ||
    q.includes('mec') ||
    q.includes('cec');

  if (isTechCourse && isCommerceArtsBg && !isTechBackground) {
    return {
      mismatch: true,
      reason: `Transitioning from "${qualification}" into "${targetCourse}" is a cross-stream jump.`,
    };
  }

  const isHealthcareCourse =
    c.includes('nursing') || c.includes('public health') || c.includes('pharma') || c.includes('bio');
  const isBioBg =
    q.includes('bio') || q.includes('bipc') || q.includes('nursing') || q.includes('pharma') || q.includes('mbbs') || q.includes('bsc');
  if (isHealthcareCourse && !isBioBg && (isCommerceArtsBg || q.includes('mechanical') || q.includes('civil'))) {
    return {
      mismatch: true,
      reason: `Moving from "${qualification}" to "${targetCourse}" requires healthcare/science prerequisite justification.`,
    };
  }

  if (c.includes('mba') && (q.includes('b.tech') || q.includes('mechanical') || q.includes('civil') || q.includes('b.e'))) {
    return {
      mismatch: true,
      reason: `Technical graduate ("${qualification}") applying for "${targetCourse}" needs management/leadership progression proof.`,
    };
  }

  return { mismatch: false, reason: '' };
}

function detectUnexplainedGap(studyGap: number, gapActivity: string): {
  unexplained: boolean;
  isWorking: boolean;
} {
  const act = gapActivity.toLowerCase();
  const isWorking =
    act.includes('work') ||
    act.includes('job') ||
    act.includes('employ') ||
    act.includes('it ') ||
    act.includes('business') ||
    act.includes('intern');
  const isIdleOrExam =
    act.includes('unemployed') ||
    act.includes('no job') ||
    act.includes('exam') ||
    act.includes('preparing') ||
    act.includes('break') ||
    act.includes('gap') ||
    act === '';
  return {
    unexplained: studyGap >= 2 && (isIdleOrExam || !isWorking),
    isWorking,
  };
}

function detectBudgetConstraints(budgetFunding: string): {
  needsLoan: boolean;
  isSelfFunded: boolean;
  tightBudget: boolean;
} {
  const lower = budgetFunding.toLowerCase();
  const needsLoan = lower.includes('loan');
  const isSelfFunded =
    !needsLoan && (lower.includes('self') || lower.includes('savings') || lower.includes('family'));
  return {
    needsLoan,
    isSelfFunded,
    tightBudget: lower.includes('under') || lower.includes('15l') || lower.includes('15-25') || lower.includes('15–25'),
  };
}

function detectPriorRefusal(priorRefusal: string): boolean {
  const lower = priorRefusal.trim().toLowerCase();
  return lower.startsWith('yes') || lower.includes('refus') || lower.includes('reject');
}

function parseBudgetLakhs(budgetFunding: string): number {
  const lower = budgetFunding.toLowerCase();
  if (lower.includes('under') || lower.includes('15l')) return 15;
  if (lower.includes('15–25') || lower.includes('15-25')) return 25;
  if (lower.includes('25–40') || lower.includes('25-40')) return 40;
  if (lower.includes('40l+')) return 65;
  return 30;
}

function estimateTuitionLakhs(rawTuition: string): number | null {
  if (!rawTuition) return null;
  const numMatch = rawTuition.replace(/,/g, '').match(/\d+(\.\d+)?/);
  if (!numMatch) return null;
  const amt = Number(numMatch[0]);
  if (!Number.isFinite(amt)) return null;
  const lower = rawTuition.toLowerCase();
  if (lower.includes('₹') || lower.includes('inr') || lower.includes('l')) {
    return amt > 100 ? amt / 100000 : amt;
  }
  if (lower.includes('£') || lower.includes('gbp')) return (amt * 107) / 100000;
  if (lower.includes('cad')) return (amt * 62) / 100000;
  if (lower.includes('aud')) return (amt * 56) / 100000;
  if (lower.includes('€') || lower.includes('eur')) return (amt * 92) / 100000;
  return (amt * 84) / 100000;
}

function getCountryLivingLakhs(country: string): { livingLakhs: number; defaultTuitionLakhs: number; label: string } {
  switch (country.toLowerCase()) {
    case 'canada':
      return { livingLakhs: 12.8, defaultTuitionLakhs: 13.0, label: 'CAD 20,635 GIC/living' };
    case 'australia':
      return { livingLakhs: 16.6, defaultTuitionLakhs: 17.9, label: 'AUD 29,710 living cost' };
    case 'uk':
      return { livingLakhs: 11.0, defaultTuitionLakhs: 17.5, label: '9-mo UKVI maintenance (£10,224)' };
    case 'usa':
      return { livingLakhs: 11.5, defaultTuitionLakhs: 20.0, label: '1-yr I-20 living expense' };
    case 'germany':
      return { livingLakhs: 11.0, defaultTuitionLakhs: 8.5, label: 'EUR 11,904 Blocked Account' };
    case 'ireland':
      return { livingLakhs: 9.2, defaultTuitionLakhs: 13.0, label: 'EUR 10,000 living proof' };
    case 'france':
      return { livingLakhs: 6.8, defaultTuitionLakhs: 10.0, label: 'EUR 7,380 living proof' };
    case 'new zealand':
      return { livingLakhs: 10.2, defaultTuitionLakhs: 15.0, label: 'NZD 20,000 living / FTS' };
    default:
      return { livingLakhs: 10.0, defaultTuitionLakhs: 14.0, label: '1-yr living expenses' };
  }
}

function computeBudgetAnalysis(
  country: string,
  budgetMaxLakhs: number,
  topCountryPartner: PartnerUniversity | undefined,
): {
  tuitionLakhs: number;
  livingLakhs: number;
  totalRequiredLakhs: number;
  shortfallLakhs: number;
  summary: string;
} {
  const base = getCountryLivingLakhs(country);
  const partnerTuition = topCountryPartner
    ? estimateTuitionLakhs(topCountryPartner.annual_tuition_fee)
    : null;
  const tuitionLakhs = partnerTuition ?? base.defaultTuitionLakhs;
  const totalRequiredLakhs = Number((tuitionLakhs + base.livingLakhs).toFixed(1));
  const shortfallLakhs = Math.max(0, Math.ceil(totalRequiredLakhs - budgetMaxLakhs));

  const summary =
    shortfallLakhs > 0
      ? `Budget Shortfall of ~₹${shortfallLakhs}L for ${country}: 1st-year Tuition (~₹${Math.round(
          tuitionLakhs,
        )}L) + ${base.label} (~₹${Math.round(base.livingLakhs)}L) = ~₹${Math.round(
          totalRequiredLakhs,
        )}L required vs student's ₹${budgetMaxLakhs}L max budget.`
      : `${country} total 1st-year outlay (~₹${Math.round(
          totalRequiredLakhs,
        )}L: Tuition ~₹${Math.round(tuitionLakhs)}L + ${base.label} ~₹${Math.round(
          base.livingLakhs,
        )}L) fits within the student's ₹${budgetMaxLakhs}L budget.`;

  return {
    tuitionLakhs,
    livingLakhs: base.livingLakhs,
    totalRequiredLakhs,
    shortfallLakhs,
    summary,
  };
}

function extractCommissionScore(tier: string): number {
  const lower = tier.toLowerCase();
  const pctMatch = lower.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) return Number(pctMatch[1]);
  if (lower.includes('tier 1') || lower.includes('high')) return 16;
  if (lower.includes('tier 2')) return 12;
  return 8;
}

function scoreSingleUniversity(
  u: PartnerUniversity,
  input: StudentIntakeInput,
  pct: number,
  studyGap: number,
  english: ReturnType<typeof parseEnglishDetails>,
  streamCheck: ReturnType<typeof detectStreamMismatch>,
  budgetCheck: ReturnType<typeof detectBudgetConstraints>,
  budgetLakhs: number,
  eligibleLevel: 'Bachelors' | 'Masters',
  targetStream: 'tech' | 'business' | 'health' | 'general',
): (PartnerUniversity & {
  score: number;
  confidence: 'Strong Match' | 'Conditional Match' | 'Stretch Match';
  rationale: string;
}) | null {
  const uLevelLower = u.course_level.toLowerCase();
  const isUniMasters = uLevelLower.includes('master') || uLevelLower.includes('mba') || uLevelLower.includes('pg');
  const isUniBachelors = uLevelLower.includes('bachelor') || uLevelLower.includes('ug') || uLevelLower.includes('diploma');

  // Strict Academic Level Guardrail: never pitch Masters to a 12th grade student
  if (eligibleLevel === 'Bachelors' && isUniMasters && !isUniBachelors) {
    return null;
  }

  // Strict Stream Guardrail: never pitch MBA/Business-only to a CS/Data Science student
  if (!isUniversityStreamCompatible(u, targetStream)) {
    return null;
  }

  let score = 100;
  const notes: string[] = [];

  if (pct >= Number(u.min_percentage)) {
    notes.push(`Meets ${u.min_percentage}% academic floor (~${pct}%)`);
  } else {
    const diff = Number(u.min_percentage) - pct;
    score -= Math.min(40, diff * 3);
    notes.push(`${diff}% below ${u.min_percentage}% threshold (check pathway/waiver)`);
  }

  if (input.backlogs <= u.max_backlogs) {
    notes.push(`Backlogs (${input.backlogs}) within max ${u.max_backlogs}`);
  } else {
    score -= 30;
    notes.push(`Backlogs (${input.backlogs}) exceed cap of ${u.max_backlogs}`);
  }

  if (studyGap <= u.max_study_gap) {
    notes.push(`Study gap (${studyGap}y) within ${u.max_study_gap}y limit`);
  } else {
    score -= 20;
    notes.push(`Gap (${studyGap}y) exceeds ${u.max_study_gap}y limit`);
  }

  const minIelts = Number(u.min_ielts || 6.0);
  const minPte = Number(u.min_pte || 59);
  const moiLower = (u.moi_accepted || '').toLowerCase();
  const acceptsMoi = moiLower.startsWith('yes');

  if (english.hasScore) {
    if (english.ieltsEq >= minIelts) {
      notes.push(`Meets English min (IELTS ${minIelts} / PTE ${minPte})`);
    } else {
      score -= 18;
      notes.push(`English (~${english.ieltsEq}) below IELTS ${minIelts} / PTE ${minPte}`);
    }
  } else if (english.isMoi || !english.hasScore) {
    if (acceptsMoi) {
      score += 5;
      notes.push(`MOI Accepted (${u.moi_accepted})`);
    } else {
      score -= 8;
      notes.push(`No MOI waiver (${minIelts} IELTS / ${minPte} PTE needed)`);
    }
  }

  const nonRelLower = (u.non_relevant_bg_ok || '').toLowerCase();
  if (streamCheck.mismatch) {
    if (nonRelLower === 'no') {
      score -= 25;
      notes.push('Strict relevant-background requirement');
    } else if (nonRelLower.startsWith('yes')) {
      score += 4;
      notes.push(`Accepts non-relevant bg (${u.non_relevant_bg_ok})`);
    }
  }

  const tuitionLakhs = estimateTuitionLakhs(u.annual_tuition_fee);
  if (tuitionLakhs !== null) {
    if (tuitionLakhs <= budgetLakhs) {
      score += 6;
      notes.push(`Tuition ${u.annual_tuition_fee} (~₹${Math.round(tuitionLakhs)}L) fits ₹${budgetLakhs}L cap`);
    } else {
      score -= 18;
      notes.push(`Tuition ${u.annual_tuition_fee} (~₹${Math.round(tuitionLakhs)}L) exceeds ₹${budgetLakhs}L`);
    }
  } else if (budgetCheck.needsLoan && u.initial_deposit) {
    notes.push(`Tuition ${u.annual_tuition_fee || 'N/A'} · Deposit ${u.initial_deposit}`);
  }

  if (eligibleLevel === 'Masters' && isUniMasters) score += 5;
  if (eligibleLevel === 'Bachelors' && isUniBachelors) score += 5;

  score += Math.round(extractCommissionScore(u.commission_tier) / 2);

  const confidence: 'Strong Match' | 'Conditional Match' | 'Stretch Match' =
    score >= 85 ? 'Strong Match' : score >= 60 ? 'Conditional Match' : 'Stretch Match';

  return {
    ...u,
    score,
    confidence,
    rationale: notes.join('; '),
  };
}

type ScoredPartner = NonNullable<ReturnType<typeof scoreSingleUniversity>>;

interface MultiCountryEvaluation {
  isOpenToSuggestions: boolean;
  effectiveCountry: string;
  eligibleCountries: string[];
  topPartners: ScoredPartner[];
  noMatchGuidance?: string;
  comparison?: MultiCountryComparison;
}

function evaluateCountryAndPartners(
  input: StudentIntakeInput,
  partners: PartnerUniversity[],
  allRules: VisaRule[],
): MultiCountryEvaluation {
  const isOpen =
    input.target_country.toLowerCase().includes('open') ||
    input.target_country.toLowerCase().includes('suggest') ||
    input.target_country.toLowerCase().includes('not sure');

  const currentYear = new Date().getFullYear();
  const studyGap = Math.max(0, currentYear - input.year_of_passing);
  const pct = parsePercentageEquivalent(input.percentage_cgpa);
  const english = parseEnglishDetails(input.english_status || input.english_status_budget);
  const levelInfo = detectAcademicLevelInfo(input.highest_qualification, input.target_course_level);
  const targetStream = detectTargetStreamCategory(input.target_course_level);
  const streamCheck = detectStreamMismatch(input.highest_qualification, input.target_course_level);
  const budgetCheck = detectBudgetConstraints(input.budget_funding || input.english_status_budget);
  const budgetLakhs = parseBudgetLakhs(input.budget_funding || input.english_status_budget);
  const hasRefusal = detectPriorRefusal(input.prior_visa_refusal || 'No');

  const allCompatible = partners
    .map((u) =>
      scoreSingleUniversity(
        u,
        input,
        pct,
        studyGap,
        english,
        streamCheck,
        budgetCheck,
        budgetLakhs,
        levelInfo.eligibleLevel,
        targetStream,
      ),
    )
    .filter((x): x is ScoredPartner => x !== null);

  if (!isOpen) {
    const countryCompatible = allCompatible.filter(
      (u) => u.country.toLowerCase() === input.target_country.trim().toLowerCase(),
    );
    countryCompatible.sort(
      (a, b) =>
        b.score - a.score ||
        extractCommissionScore(b.commission_tier) - extractCommissionScore(a.commission_tier),
    );

    if (countryCompatible.length > 0) {
      return {
        isOpenToSuggestions: false,
        effectiveCountry: input.target_country,
        eligibleCountries: [input.target_country],
        topPartners: countryCompatible.slice(0, 5),
      };
    }

    // No compatible university in the chosen country! Pivot honestly instead of matching wrong stream/level.
    const cleanSubject = extractCleanSubject(input.target_course_level);
    const altPivots = [...allCompatible].sort((a, b) => b.score - a.score).slice(0, 3);
    const altCountries = Array.from(new Set(altPivots.map((u) => `${u.university_name} (${u.country} · ${u.course_level})`)));
    const noMatchGuidance =
      partners.length === 0
        ? `No partner universities have been uploaded yet in your agency Excel sheet.`
        : `No direct ${levelInfo.eligibleLevel} partner university for "${
            levelInfo.impossibleProgression ? cleanSubject : input.target_course_level || 'this stream'
          }" matched in ${input.target_country} in your Excel sheet.${
            altCountries.length > 0
              ? ` Pivot to: ${altCountries.join(', ')}.`
              : ` Ask your agency owner to add ${levelInfo.eligibleLevel} ${targetStream.toUpperCase()} partners for ${input.target_country}, or pitch a compatible pathway.`
          }`;

    return {
      isOpenToSuggestions: false,
      effectiveCountry: input.target_country,
      eligibleCountries: [input.target_country],
      topPartners: [],
      noMatchGuidance,
    };
  }

  // Multi-Country Evaluation
  const byCountry = new Map<string, ScoredPartner[]>();
  for (const item of allCompatible) {
    const arr = byCountry.get(item.country) || [];
    arr.push(item);
    byCountry.set(item.country, arr);
  }

  const candidateCountryNames = Array.from(
    new Set([...Array.from(byCountry.keys()), ...allRules.map((r) => r.country)]),
  );

  const countryRankings = candidateCountryNames.map((country) => {
    const unis = (byCountry.get(country) || []).sort(
      (a, b) =>
        b.score - a.score ||
        extractCommissionScore(b.commission_tier) - extractCommissionScore(a.commission_tier),
    );
    const rule = allRules.find((r) => r.country.toLowerCase() === country.toLowerCase()) || null;
    const budgetEval = computeBudgetAnalysis(country, budgetLakhs, unis[0]);

    let countryScore = unis.length > 0 ? unis[0].score + 15 : 58;
    const reasons: string[] = [];
    const watchOuts: string[] = [];

    if (budgetEval.shortfallLakhs > 0) {
      countryScore -= Math.min(25, budgetEval.shortfallLakhs * 2);
      watchOuts.push(`~₹${budgetEval.shortfallLakhs}L budget shortfall`);
    } else {
      countryScore += 10;
      reasons.push(`Total 1st-year cost (~₹${Math.round(budgetEval.totalRequiredLakhs)}L) fits ₹${budgetLakhs}L budget`);
    }

    if (rule) {
      if (pct >= Number(rule.min_academic_pct)) {
        countryScore += 5;
      } else {
        countryScore -= 15;
        watchOuts.push(`Below ${rule.min_academic_pct}% floor`);
      }

      if (studyGap <= rule.max_recommended_gap_years) {
        countryScore += 8;
        reasons.push(`${studyGap}y gap fits ${rule.max_recommended_gap_years}y visa norm`);
      } else {
        countryScore -= 22;
        watchOuts.push(`${studyGap}y gap exceeds ${rule.max_recommended_gap_years}y limit`);
      }

      if (input.backlogs >= 6 && ['canada', 'australia'].includes(country.toLowerCase())) {
        countryScore -= 24;
        watchOuts.push('Strict backlog & GS/SOP scrutiny');
      } else if (input.backlogs >= 6 && ['uk', 'germany', 'france', 'ireland'].includes(country.toLowerCase())) {
        countryScore += 8;
        reasons.push('Higher tolerance for backlog history at partner institutions');
      }

      if (hasRefusal && ['uk', 'ireland', 'germany', 'france'].includes(country.toLowerCase())) {
        countryScore += 10;
        reasons.push('Strong alternative pathway after prior visa refusal');
      }
    }

    if (unis.length > 0) {
      reasons.unshift(`${unis.length} compatible ${levelInfo.eligibleLevel} partner(s) up to ${unis[0].commission_tier}`);
      countryScore += Math.round(extractCommissionScore(unis[0].commission_tier) / 3);
    } else {
      countryScore -= 20;
    }

    return { country, countryScore, unis, rule, reasons, watchOuts };
  });

  countryRankings.sort((a, b) => b.countryScore - a.countryScore);

  const topCountries = countryRankings.slice(0, 3);
  const best = topCountries[0];
  const backup = topCountries[1] || topCountries[0];

  const multiTopPartners: ScoredPartner[] = [];
  for (const c of topCountries) {
    for (const u of c.unis.slice(0, 2)) {
      multiTopPartners.push(u);
    }
  }
  const finalPartners =
    multiTopPartners.length > 0 ? multiTopPartners.slice(0, 6) : allCompatible.slice(0, 5);

  const countriesEvaluated: CountryRecommendation[] = topCountries.map((c, idx) => ({
    rank: idx + 1,
    country: c.country,
    visa_success_outlook:
      c.countryScore >= 95
        ? 'High Visa & Admit Fit'
        : c.countryScore >= 75
          ? 'Strong Conditional Fit'
          : 'Backup / Conditional',
    why_it_fits:
      c.reasons.join(' · ') || `Matches academic profile and ${levelInfo.eligibleLevel} goals.`,
    watch_out: c.watchOuts[0],
  }));

  const bestReason =
    best.reasons.join(' · ') ||
    `Highest combined visa approval safety, budget fit, and partner commission tier.`;
  const backupReason =
    backup.country !== best.country
      ? `${backup.reasons.join(' · ') || 'Solid backup option'}${
          !english.hasScore ? ` (target IELTS ${backup.rule?.typical_ielts_min ?? 6.5})` : ''
        }`
      : 'Consider adding partner universities from a second country in your Excel sheet.';

  const countryPitchScript = `Hi ${input.name}, since you're open on destinations and want to keep your total budget within ₹${budgetLakhs}L${
    studyGap >= 2 ? ` without risking a visa hurdle on your ${studyGap}-year gap` : ''
  }, ${best.country} is currently your strongest #1 fit because ${bestReason.toLowerCase()}. As a #2 backup, ${
    backup.country
  } also works cleanly if we align your documents and timelines early. Let's look at your ${best.country} partner options first so your family gets the best ROI without stretching funds.`;

  return {
    isOpenToSuggestions: true,
    effectiveCountry: best.country,
    eligibleCountries: topCountries.map((c) => c.country),
    topPartners: finalPartners,
    comparison: {
      best_fit_country: best.country,
      best_fit_reason: bestReason,
      backup_country: backup.country,
      backup_reason: backupReason,
      countries_evaluated: countriesEvaluated,
      country_pitch_script: countryPitchScript,
    },
  };
}

function calibrateRiskLevel(score: number): RiskLevel {
  if (score >= 60) return 'High';
  if (score >= 35) return 'Medium';
  return 'Low';
}

function buildCountryVisaBrief(
  targetCountry: string,
  visaRule: VisaRule | null,
): CountryVisaBrief | undefined {
  if (!visaRule) return undefined;
  return {
    country: visaRule.country || targetCountry,
    visa_route: visaRule.visa_route,
    financial_proof_rule: visaRule.financial_proof_rule,
    post_study_work_rights: visaRule.post_study_work_rights,
    part_time_work_limit: visaRule.part_time_work_limit,
    dependents_policy: visaRule.dependents_policy,
    credibility_interview_triggers: visaRule.credibility_interview_triggers,
    rules_last_updated: visaRule.last_updated_at
      ? new Date(visaRule.last_updated_at).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  };
}

function sanitizeOutputA(outputA: OutputA, partners: PartnerUniversity[]): OutputA {
  let { readiness_badge, encouraging_summary, minor_gap_alert, cta_headline, cta_subtext } = outputA;

  for (const partner of partners) {
    const name = partner.university_name.trim();
    if (name.length >= 4) {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'gi');
      encouraging_summary = encouraging_summary.replace(regex, 'our partner universities');
      minor_gap_alert = minor_gap_alert.replace(regex, 'top partner institutions');
    }
  }

  return {
    readiness_badge,
    encouraging_summary,
    minor_gap_alert,
    cta_headline,
    cta_subtext,
  };
}

function buildDeterministicAnalysis(
  input: StudentIntakeInput,
  agencyName: string,
  upsellServices: AgencyUpsellServices,
  multiEval: MultiCountryEvaluation,
  visaRule: VisaRule | null,
  partners: PartnerUniversity[],
): { output_a: OutputA; output_b: OutputB } {
  const { effectiveCountry, isOpenToSuggestions, eligibleCountries, topPartners: topMatches, noMatchGuidance, comparison } =
    multiEval;
  const currentYear = new Date().getFullYear();
  const studyGap = Math.max(0, currentYear - input.year_of_passing);
  const pct = parsePercentageEquivalent(input.percentage_cgpa);
  const english = parseEnglishDetails(input.english_status || input.english_status_budget);
  const levelInfo = detectAcademicLevelInfo(input.highest_qualification, input.target_course_level);
  const gapCheck = detectUnexplainedGap(studyGap, input.gap_activity || '');
  const streamCheck = detectStreamMismatch(input.highest_qualification, input.target_course_level);
  const budgetCheck = detectBudgetConstraints(input.budget_funding || input.english_status_budget);
  const budgetLakhs = parseBudgetLakhs(input.budget_funding || input.english_status_budget);
  const budgetEval = computeBudgetAnalysis(effectiveCountry, budgetLakhs, topMatches[0]);
  const hasRefusal = detectPriorRefusal(input.prior_visa_refusal || 'No');

  let riskScore = 12;
  const riskFactors: string[] = [];
  const issues: OutputB['exact_issues'] = [];
  const fixes: OutputB['exact_fixes_and_upsells'] = [];
  const seniorAlerts: NonNullable<OutputB['senior_red_flag_alerts']> = [];

  const minCountryPct = visaRule ? Number(visaRule.min_academic_pct) : 58;
  const maxCountryGap = visaRule ? visaRule.max_recommended_gap_years : 4;
  const minIelts = visaRule ? Number(visaRule.typical_ielts_min) : 6.0;

  const firstName = getFirstName(input.name);
  const cleanSubject = extractCleanSubject(input.target_course_level);
  const financialPhrase = getConversationalFinancialPhrase(effectiveCountry);
  const pswPhrase = getConversationalPswPhrase(effectiveCountry);

  // 1. Impossible Academic Progression (e.g. 12th Grade -> Master's/MBA)
  if (levelInfo.impossibleProgression) {
    riskScore += 30;
    riskFactors.push('+30 impossible progression (12th → Master’s)');
    issues.push({
      category: 'Academic',
      severity: 'High',
      detail: `Student selected "${input.target_course_level}" with "${input.highest_qualification}". A 3- or 4-year Bachelor's degree is mandatory before applying for any Master's/MBA abroad.`,
      visa_officer_impact:
        'Impossible admission progression—counselor must redirect the student to Bachelor’s / UG Diploma programs immediately.',
    });
    fixes.push({
      action_item: `Educate student & parents politely that after 12th grade, the direct pathway is a Bachelor's degree (3–4 yrs) or Foundation + Bachelor's.`,
      required_documents: ['10th & 12th marksheets', 'Passport copy'],
      upsell_opportunity: upsellServices.sop_visa_docs
        ? 'Agency UG Application & SOP Guidance'
        : 'Redirect to Bachelor’s / UG Admission Pathway',
    });
    seniorAlerts.push({
      trigger: `Impossible Progression: ${input.highest_qualification} → ${input.target_course_level}`,
      fresher_mistake: 'Quotes Master’s universities or misses that 12th-pass students cannot enter a Master’s/MBA.',
      senior_counselor_move:
        `"${firstName}, since you have completed ${input.highest_qualification}, universities abroad require a Bachelor's degree before a Master's—so let's shortlist top Bachelor's programs in ${cleanSubject} so you graduate cleanly with full post-study work rights."`,
    });
  }

  if (pct < minCountryPct) {
    riskScore += 20;
    riskFactors.push(`+20 academic below ${minCountryPct}%`);
    issues.push({
      category: 'Academic',
      severity: 'High',
      detail: `Academic score (~${pct}% from "${input.percentage_cgpa}") is below the typical ${minCountryPct}% benchmark for ${effectiveCountry}.`,
      visa_officer_impact: 'Admissions and visa officers may question preparedness for direct entry.',
    });
    fixes.push({
      action_item: 'Pitch pathway/foundation entry or flexible-criteria partner universities.',
      required_documents: ['All semester/board transcripts', 'Strong academic SOP'],
      upsell_opportunity: upsellServices.sop_visa_docs
        ? 'Agency SOP & Academic Justification Package'
        : 'Pathway Admissions Guidance',
    });
  } else if (pct < 65) {
    riskScore += 6;
    riskFactors.push('+6 moderate academic percentage');
  }

  if (studyGap >= 2 && gapCheck.unexplained) {
    riskScore += 20;
    riskFactors.push(`+20 ${studyGap}y gap (${input.gap_activity || 'unexplained'})`);
    issues.push({
      category: 'Study Gap',
      severity: 'High',
      detail: `${studyGap}-year gap since ${input.year_of_passing} (${input.gap_activity || 'no verifiable employment'}) is a top refusal trigger in Canada, Australia & UK.`,
      visa_officer_impact:
        'Visa officer expects verifiable salary slips, tax filings, or clear academic/exam documentation.',
    });
    fixes.push({
      action_item:
        'Steer away from rigid AU/CA public universities; pitch gap-tolerant partners + build documented skill/internship timeline.',
      required_documents: ['Work/internship letters + bank salary credits (if any)', 'Certifications/exam admit cards'],
      upsell_opportunity: upsellServices.sop_visa_docs
        ? 'Agency Gap Justification SOP + Mock Credibility Interview'
        : 'Gap Documentation Review',
    });
    seniorAlerts.push({
      trigger: `Passed ${input.year_of_passing} (${studyGap}y gap) — ${input.gap_activity || 'No full-time work'}`,
      fresher_mistake: 'Promises admission anywhere without checking visa gap scrutiny.',
      senior_counselor_move:
        `"Because of your ${studyGap}-year gap, we should avoid strict public universities in Australia/Canada and target gap-friendly partner universities—plus we'll document your preparation/skill-building cleanly in your SOP."`,
    });
  } else if (studyGap === 1 && gapCheck.unexplained) {
    riskScore += 5;
    riskFactors.push('+5 1-year exam prep gap');
  } else if (studyGap > maxCountryGap) {
    riskScore += 15;
    riskFactors.push(`+15 study gap (${studyGap}y)`);
  }

  if (input.backlogs >= 6) {
    riskScore += 20;
    riskFactors.push(`+20 backlog history (${input.backlogs_label || input.backlogs})`);
    issues.push({
      category: 'Backlogs',
      severity: 'High',
      detail: `${input.backlogs_label || input.backlogs} total backlogs (history + active). Tier-1 universities count cleared backlog history and reject automatically.`,
      visa_officer_impact: 'High backlog count raises academic consistency concerns unless targeted properly.',
    });
    fixes.push({
      action_item: 'Filter out strict Tier-1 universities; apply only to high-backlog-tolerance partners.',
      required_documents: ['All attempt-wise marksheets', 'Backlog clearance certificates'],
      upsell_opportunity: 'Priority Multi-University Application Bundle',
    });
    seniorAlerts.push({
      trigger: `${input.backlogs_label || input.backlogs} Backlogs (History + Active)`,
      fresher_mistake: 'Applies to strict Tier-1 universities and wastes the student’s application fee.',
      senior_counselor_move:
        `"With ${input.backlogs_label || input.backlogs} backlogs, Tier-1 universities will reject your application fee. Instead, we'll target partner universities that accept your backlog range and still give full post-study work rights."`,
    });
  } else if (input.backlogs > 0) {
    riskScore += 6;
    riskFactors.push(`+6 minor backlogs (${input.backlogs})`);
  }

  if (!levelInfo.impossibleProgression && streamCheck.mismatch) {
    riskScore += 15;
    riskFactors.push('+15 cross-stream progression risk');
    issues.push({
      category: 'Academic',
      severity: 'High',
      detail: `${streamCheck.reason} Sudden stream changes without bridge coursework trigger visa credibility doubts.`,
      visa_officer_impact: 'Visa officer may refuse under non-logical academic progression.',
    });
    fixes.push({
      action_item: 'Write a bridge-rationale SOP linking prior coursework, certifications, or work projects to the target degree.',
      required_documents: ['Relevant certifications / project portfolio', 'Bridge-justified SOP'],
      upsell_opportunity: upsellServices.sop_visa_docs
        ? 'Agency Stream-Bridge SOP Drafting + Mock Interview'
        : 'Bridge SOP Documentation',
    });
    seniorAlerts.push({
      trigger: `Stream Switch: ${input.highest_qualification} → ${input.target_course_level}`,
      fresher_mistake: 'Misses visa risk of sudden stream change and submits generic SOP.',
      senior_counselor_move:
        `"Moving from ${input.highest_qualification} to ${input.target_course_level} needs a clear bridge story in your SOP—highlighting relevant analytical/project work so the visa officer sees logical progression."`,
    });
  }

  if (!english.hasScore) {
    riskScore += 12;
    riskFactors.push('+12 no English score yet');
    issues.push({
      category: 'English Proficiency',
      severity: 'Medium',
      detail: `English status: "${input.english_status || input.english_status_budget}". No finalized IELTS/PTE/TOEFL score yet.`,
      visa_officer_impact: 'Relying solely on MOI limits options and can invite extra credibility checks.',
    });
    fixes.push({
      action_item: 'File conditional offer via MOI-eligible partners now while starting fast-track IELTS/PTE prep.',
      required_documents: ['12th English marksheet (for MOI check)', 'Passport copy'],
      upsell_opportunity: upsellServices.ielts_coaching
        ? 'Agency In-House IELTS / PTE Crash Course Batch'
        : 'Target MOI-Waiver Partners or External IELTS Prep',
    });
  } else if (english.ieltsEq < minIelts) {
    riskScore += 15;
    riskFactors.push(`+15 English (~${english.ieltsEq}) below ${minIelts}`);
    issues.push({
      category: 'English Proficiency',
      severity: 'High',
      detail: `Score equivalence (~${english.ieltsEq}) is below ${effectiveCountry}'s typical ${minIelts} floor.`,
      visa_officer_impact: 'Direct offer/visa rejection unless retaken or paired with pre-sessional English.',
    });
  }

  // Real INR Budget Math Check (Tuition + Living vs Student Budget) & Respect Self-Funded vs Loan
  if (budgetEval.shortfallLakhs > 0) {
    riskScore += budgetEval.shortfallLakhs >= 8 ? 20 : 14;
    riskFactors.push(`+${budgetEval.shortfallLakhs >= 8 ? 20 : 14} budget shortfall (~₹${budgetEval.shortfallLakhs}L)`);
    issues.push({
      category: 'Financial / Visa',
      severity: budgetEval.shortfallLakhs >= 8 ? 'High' : 'Medium',
      detail: budgetEval.summary,
      visa_officer_impact:
        visaRule?.financial_proof_rule ||
        'Insufficient upfront funds for 1st-year tuition + living proof causes visa refusal.',
    });

    if (budgetCheck.isSelfFunded) {
      fixes.push({
        action_item: `Be upfront with parents: ${effectiveCountry} needs ~₹${Math.round(
          budgetEval.totalRequiredLakhs,
        )}L. Either top up family liquid funds by ~₹${budgetEval.shortfallLakhs}L OR pivot to UK/Germany/France where ₹${budgetLakhs}L covers costs comfortably.`,
        required_documents: [
          '6-month liquid sponsor bank statements / FD proof',
          'Sponsor ITR & income documents',
        ],
        upsell_opportunity: upsellServices.education_loan
          ? 'Optional Top-Up Education Loan (Only if family prefers not to stretch liquid savings)'
          : 'Country Pivot to Lower-Cost Destination (Germany / France / Ireland)',
      });
      seniorAlerts.push({
        trigger: `Self-Funded ₹${budgetLakhs}L vs ${effectiveCountry} Cost (~₹${Math.round(budgetEval.totalRequiredLakhs)}L)`,
        fresher_mistake: 'Tells the family their budget fits fine, or blindly pitches an education loan when they chose Self-Funded.',
        senior_counselor_move:
          `"Since you're self-funding within ₹${budgetLakhs}L, ${effectiveCountry} requires about ₹${Math.round(
            budgetEval.totalRequiredLakhs,
          )}L upfront (tuition + living proof)—so we can either top up family funds by ~₹${budgetEval.shortfallLakhs}L or look at countries where your ₹${budgetLakhs}L budget covers everything comfortably."`,
      });
    } else {
      fixes.push({
        action_item:
          'Shortlist universities with fast conditional offers and reasonable deposits so the education loan sanctions before the deposit deadline.',
        required_documents: [
          'Co-applicant KYC, ITR (2–3 yrs) & salary/business proof for education loan',
          '6-month bank statement',
        ],
        upsell_opportunity: upsellServices.education_loan
          ? 'Agency Education Loan Desk (100% Unsecured / Collateral Loan Sanction)'
          : 'Coordinate Direct Bank Loan Pre-Approval Before Deposit Deadline',
      });
      seniorAlerts.push({
        trigger: `Loan Funding + ~₹${budgetEval.shortfallLakhs}L Gap for ${effectiveCountry}`,
        fresher_mistake: 'Pitches ₹45L+ or heavy upfront-deposit universities without aligning loan sanction timing.',
        senior_counselor_move:
          `"Since we're using an education loan and ${effectiveCountry} needs ~₹${Math.round(
            budgetEval.totalRequiredLakhs,
          )}L total, let's lock fast conditional offers + scholarships so our loan desk sanctions funds well before deposit deadlines."`,
      });
    }
  } else if (budgetCheck.needsLoan) {
    riskScore += 6;
    riskFactors.push('+6 education loan coordination');
    fixes.push({
      action_item: 'Coordinate conditional offer + loan sanction timeline cleanly before tuition deposit.',
      required_documents: ['Co-applicant KYC & 2–3 yr ITRs'],
      upsell_opportunity: upsellServices.education_loan
        ? 'Agency Education Loan Desk'
        : 'Bank Loan Pre-Approval',
    });
  }

  if (hasRefusal) {
    riskScore += 22;
    riskFactors.push('+22 prior visa refusal');
    issues.push({
      category: 'Financial / Visa',
      severity: 'High',
      detail: `Prior visa refusal reported ("${input.prior_visa_refusal}"). Re-applying blindly repeats the refusal.`,
      visa_officer_impact: 'Non-disclosure causes a multi-year ban; refusal notice must be addressed.',
    });
    fixes.push({
      action_item: 'Review the exact refusal letter (214(b)/GCMS) and pivot to a higher-approval destination if needed.',
      required_documents: ['Previous refusal letter / GCMS notes', 'Updated financial & SOP package'],
      upsell_opportunity: upsellServices.sop_visa_docs
        ? 'Agency Refusal Re-Strategy & Credibility Package'
        : 'Refusal Documentation Review',
    });
    seniorAlerts.push({
      trigger: `Prior Visa Refusal: ${input.prior_visa_refusal}`,
      fresher_mistake: 'Treats a refused applicant like a fresh lead or advises hiding past refusals.',
      senior_counselor_move:
        '"Having a prior refusal is completely manageable if we declare it transparently and review your refusal letter first—we can either fix that exact gap or pivot to a higher-approval destination."',
    });
  }

  riskScore = Math.max(10, Math.min(95, riskScore));
  const risk_level = calibrateRiskLevel(riskScore);
  const readiness_score = Math.max(5, Math.min(95, 100 - riskScore));
  const risk_score_explanation =
    riskFactors.length > 0
      ? `Risk ${riskScore}/100 (${readiness_score}/100 Readiness): Baseline 12 + adjustments (${riskFactors.join(', ')}).`
      : `Risk ${riskScore}/100 (${readiness_score}/100 Readiness): Strong profile with minimal academic, gap, or financial friction.`;

  const topUniName = topMatches[0]?.university_name;
  const topIntake = topMatches[0]?.intake || 'the upcoming intake';
  const displayCountry = isOpenToSuggestions
    ? `${effectiveCountry} (Recommended Best Fit)`
    : effectiveCountry;

  const output_a: OutputA = {
    readiness_badge:
      risk_level === 'Low'
        ? 'Strong Admit Readiness'
        : risk_level === 'Medium'
          ? 'Promising Profile — Needs Strategy'
          : 'Guided Pathway Recommended',
    encouraging_summary: isOpenToSuggestions
      ? `Great news, ${input.name}! Based on your academic profile (${input.percentage_cgpa}) and budget, you are eligible for ${eligibleCountries.length} top study destinations (${eligibleCountries.join(', ')}). Each has different post-study work rules and visa timelines—connect with our Senior Counselor to compare your best-fit options.`
      : `Thanks for checking your eligibility, ${input.name}! Based on your ${input.highest_qualification} background (${input.percentage_cgpa}) and interest in ${effectiveCountry}, our team has mapped out your strongest university & visa pathway options.`,
    minor_gap_alert:
      issues.length > 0
        ? `We spotted ${issues.length} key checkpoint(s) (such as ${issues
            .slice(0, 2)
            .map((i) => i.category.toLowerCase())
            .join(' & ')}) that determine university eligibility and visa approval—our senior counselor will walk you through the exact roadmap.`
        : `Your academic profile and English readiness look solid—choosing the right intake and financial documentation timeline will maximize your admit speed.`,
    cta_headline: 'Connect with Senior Counselor',
    cta_subtext: isOpenToSuggestions
      ? `Our senior advisor at ${agencyName} has compared ${eligibleCountries.join(', ')} for your budget & profile and has your top shortlisted options ready.`
      : `Our senior ${effectiveCountry} advisor at ${agencyName} has your eligibility check and personalized university roadmap ready.`,
  };

  const countryBrief = buildCountryVisaBrief(effectiveCountry, visaRule);

  if (upsellServices.foreign_language && ['germany', 'france'].includes(effectiveCountry.toLowerCase())) {
    fixes.push({
      action_item: `Enroll student in beginner ${effectiveCountry === 'Germany' ? 'German (A1/A2)' : 'French'} language prep to boost part-time job & visa readiness.`,
      required_documents: ['Passport copy'],
      upsell_opportunity: 'Agency In-House Foreign Language Classes',
    });
  }

  // Natural Senior Indian Counselor Script Tone
  const openingHook = levelInfo.impossibleProgression
    ? `Hi ${firstName}, I just reviewed your profile for ${effectiveCountry}. Having ${input.percentage_cgpa} in ${input.highest_qualification} with ${input.backlogs_label || input.backlogs} backlogs${english.hasScore ? ` and ${input.english_status}` : ''} is a solid start, and since you've just finished 12th, let's plan your Bachelor's pathway in ${cleanSubject} smartly so your visa and budget align cleanly. Are you and your parents free for a quick 10-minute call today?`
    : topUniName
      ? `Hi ${firstName}, I just reviewed your profile for ${displayCountry}. Having ${input.percentage_cgpa} in ${input.highest_qualification} with ${input.backlogs_label || input.backlogs} backlogs${english.hasScore ? ` and ${input.english_status}` : ''} puts you in a strong position, and we already have partner options like ${topUniName} for ${topIntake}. Before we lock applications, tell me—are you strictly fixed on ${effectiveCountry}, or open to comparing countries where your ${input.budget_funding || `₹${budgetLakhs}L`} budget fits even more comfortably?`
      : `Hi ${firstName}, I just reviewed your profile for ${displayCountry}. Having ${input.percentage_cgpa} in ${input.highest_qualification} with ${input.backlogs_label || input.backlogs} backlogs${english.hasScore ? ` and ${input.english_status}` : ''} gives us clear options, and I want to walk you through the smartest university and budget fit so we don't waste application fees. Do you have 5 minutes to discuss?`;

  const output_b: OutputB = {
    visa_risk_score: riskScore,
    readiness_score,
    risk_level,
    risk_score_explanation,
    budget_math_summary: budgetEval.summary,
    no_match_guidance: noMatchGuidance,
    profile_snapshot: `${input.name} | ${input.highest_qualification} (${input.percentage_cgpa}, ${input.year_of_passing}, ${studyGap}y gap: ${input.gap_activity || 'N/A'}) → ${input.target_course_level || 'Degree'} in ${displayCountry} | Backlogs: ${input.backlogs_label || input.backlogs} | ${input.english_status || input.english_status_budget} | ${input.budget_funding || ''} | Prior Refusal: ${input.prior_visa_refusal || 'No'}`,
    multi_country_comparison: comparison,
    senior_red_flag_alerts: seniorAlerts,
    country_visa_brief: countryBrief,
    exact_issues:
      issues.length > 0
        ? issues
        : [
            {
              category: 'Financial / Visa',
              severity: 'Low',
              detail: 'No major academic, backlog, stream, or refusal red flags; verify liquid financial proof early.',
              visa_officer_impact: 'Ensure funds meet exact maintenance duration rules before visa filing.',
            },
          ],
    exact_fixes_and_upsells:
      fixes.length > 0
        ? fixes
        : [
            {
              action_item: 'Fast-track conditional/unconditional offer submission for the upcoming intake.',
              required_documents: ['Passport', 'Academic transcripts & certificates', 'Updated CV'],
              upsell_opportunity: upsellServices.sop_visa_docs
                ? 'Agency SOP & Visa Filing Support'
                : 'Fast-Track Offer Filing',
            },
          ],
    matched_partner_universities: topMatches.map((m) => ({
      university_name: m.university_name,
      country: m.country,
      course_level: m.course_level,
      key_streams: m.key_streams,
      annual_tuition_fee: m.annual_tuition_fee,
      initial_deposit: m.initial_deposit,
      moi_accepted: m.moi_accepted,
      special_notes: m.special_notes,
      commission_tier: m.commission_tier,
      intake: m.intake,
      match_confidence: m.confidence,
      match_rationale: m.rationale,
      counselor_pitch_angle: `Position ${m.university_name} (${m.intake}, Tuition: ${m.annual_tuition_fee || 'TBD'}, Deposit: ${m.initial_deposit || 'TBD'}) for ${levelInfo.eligibleLevel}${m.special_notes ? `. Watch-out: ${m.special_notes}` : ''}.`,
    })),
    opening_counseling_script: openingHook,
    point_by_point_script: [
      {
        stage: '1. Warm Indian Counselor Opening & Strength Highlight',
        key_point_to_highlight: `Praise real strengths (${input.percentage_cgpa}, ${input.backlogs_label || input.backlogs} backlogs, English) and ask the key budget/country question naturally.`,
        exact_script: `"${openingHook}"`,
      },
      {
        stage: '2. Academic / Gap / Hidden Trigger Positioning',
        key_point_to_highlight:
          seniorAlerts.length > 0
            ? `Address ${seniorAlerts.map((a) => a.trigger).join(' + ')} transparently with parents/student.`
            : 'Reassure student/parents on clean progression and timeline.',
        exact_script:
          seniorAlerts.length > 0
            ? seniorAlerts[0].senior_counselor_move
            : `"Your academic flow and ${input.backlogs_label || input.backlogs} backlogs are clean—visa officers like straightforward timelines like yours, especially if we keep your gap explanation crisp in the SOP."`,
      },
      {
        stage: '3. Partner University & Honest Stream Fit',
        key_point_to_highlight: topUniName
          ? `Pitch ${topUniName} (${topIntake}) with clear career & post-study work ROI.`
          : 'Be transparent if no direct partner matches in the chosen country and pivot smartly.',
        exact_script: topUniName
          ? `"Looking at your ${levelInfo.eligibleLevel} eligibility and ${cleanSubject} interest, ${topUniName} is a strong match for ${topIntake}—their entry criteria fit you well, and through ${agencyName} we can fast-track your offer and check early-bird fee waivers."`
          : levelInfo.impossibleProgression
            ? `"To be completely honest with you, for a ${cleanSubject} pathway after 12th in ${effectiveCountry}, we should be selective rather than wasting application fees—let's compare our top compatible ${levelInfo.eligibleLevel} partner options across UK/Europe/Ireland where acceptance and post-study work ROI are much stronger."`
            : `"To be completely honest with you, for ${cleanSubject} in ${effectiveCountry}, we should be selective rather than wasting application fees—let's compare our top compatible ${levelInfo.eligibleLevel} partner options across UK/Europe/Ireland where acceptance and post-study work ROI are much stronger."`,
      },
      {
        stage: '4. Real INR Budget, Funding & Visa Policy',
        key_point_to_highlight: `Explain exact INR cost (${budgetEval.summary}) respecting their ${budgetCheck.isSelfFunded ? 'Self-Funded' : 'Education Loan'} choice.`,
        exact_script:
          budgetEval.shortfallLakhs > 0
            ? budgetCheck.isSelfFunded
              ? `"One practical thing to plan with your parents right now: ${effectiveCountry} needs roughly ₹${Math.round(
                  budgetEval.totalRequiredLakhs,
                )}L upfront for ${financialPhrase}. Since you are self-funding around ₹${budgetLakhs}L, we can either top up liquid funds by ~₹${budgetEval.shortfallLakhs}L or look at destinations where ₹${budgetLakhs}L covers everything comfortably."`
              : `"On finances, ${effectiveCountry} requires roughly ₹${Math.round(
                  budgetEval.totalRequiredLakhs,
                )}L upfront for ${financialPhrase}. Since you're planning an education loan, let's lock a fast conditional offer first so your loan gets sanctioned well ahead of the deposit deadline."`
            : `"Budget-wise, your ₹${budgetLakhs}L plan aligns well with ${effectiveCountry} (${financialPhrase}). Plus after graduation, ${pswPhrase} gives you solid time to recover your investment."`,
      },
      {
        stage: '5. Closing Next Step & WhatsApp Document Ask',
        key_point_to_highlight: 'Lock 48-hour WhatsApp document collection without sounding pushy.',
        exact_script: `"Let's do one simple next step today—send me photos/PDFs of your marksheets, passport copy, ${
          !english.hasScore ? 'and let us check your English test plan ' : 'and your English scorecard '
        }on WhatsApp. I'll prepare your exact shortlist with fee waivers and visa timeline by tomorrow so you and your parents can decide calmly."`,
      },
    ],
    common_objections_and_rebuttals: [
      {
        likely_objection:
          budgetEval.shortfallLakhs > 0
            ? `"Is our ₹${budgetLakhs}L budget sufficient for ${effectiveCountry}?"`
            : '"Why these partner universities instead of top-ranked public universities?"',
        expert_rebuttal:
          budgetEval.shortfallLakhs > 0
            ? budgetCheck.isSelfFunded
              ? `"I want to be 100% transparent so there are no surprises at the visa stage: ${effectiveCountry} needs around ₹${Math.round(
                  budgetEval.totalRequiredLakhs,
                )}L total (tuition + mandatory living proof). With ₹${budgetLakhs}L self-funded, we should either plan a ~₹${budgetEval.shortfallLakhs}L buffer/scholarship or compare UK/Germany/France where ₹${budgetLakhs}L fits easily."`
              : `"With ₹${budgetLakhs}L via an education loan, ${effectiveCountry} needs around ₹${Math.round(
                  budgetEval.totalRequiredLakhs,
                )}L upfront, so we'll target universities offering scholarships and quick conditional offers so the bank loan covers the gap smoothly."`
            : `"Famous Tier-1 universities auto-reject profiles outside narrow cutoffs and waste application fees. Partner universities give fast offer turnaround, fee waivers, and the exact same post-study work visa rights."`,
      },
      {
        likely_objection: `"Will my ${studyGap >= 1 ? `${studyGap}-year gap` : `${input.backlogs_label || input.backlogs} backlogs`} hurt my visa?"`,
        expert_rebuttal:
          '"Not if we explain it cleanly upfront. Visa officers don’t reject students for a documented 1-year preparation gap or cleared backlogs—they reject vague timelines, which is exactly why we prepare your SOP and financial trail before filing."',
      },
      {
        likely_objection: '"What if we don\'t get an admit or visa?"',
        expert_rebuttal:
          '"That’s why we never apply blindly to just one strict university. We always pair a primary target with a high-acceptance backup partner that matches your exact percentage, backlogs, and budget—so your intake is never wasted."',
      },
    ],
  };

  return {
    output_a: sanitizeOutputA(output_a, partners),
    output_b,
  };
}

function buildLlmPrompt(
  input: StudentIntakeInput,
  agencyName: string,
  upsellServices: AgencyUpsellServices,
  multiEval: MultiCountryEvaluation,
  visaRule: VisaRule | null,
  allVisaRules: VisaRule[],
): string {
  const {
    effectiveCountry,
    isOpenToSuggestions,
    eligibleCountries,
    topPartners: candidatePartners,
    noMatchGuidance,
  } = multiEval;
  const currentYear = new Date().getFullYear();
  const studyGap = Math.max(0, currentYear - input.year_of_passing);
  const levelInfo = detectAcademicLevelInfo(input.highest_qualification, input.target_course_level);
  const budgetLakhs = parseBudgetLakhs(input.budget_funding || input.english_status_budget);
  const budgetCheck = detectBudgetConstraints(input.budget_funding || input.english_status_budget);
  const budgetEval = computeBudgetAnalysis(effectiveCountry, budgetLakhs, candidatePartners[0]);

  const activeUpsells = [
    upsellServices.ielts_coaching ? 'In-House IELTS/PTE Coaching' : null,
    upsellServices.education_loan ? 'Education Loan Assistance' : null,
    upsellServices.sop_visa_docs ? 'SOP / Visa Documentation Services' : null,
    upsellServices.foreign_language ? 'German / Foreign Language Classes' : null,
  ].filter(Boolean);

  return `You are a 10-year veteran Indian study abroad senior counselor mentoring a junior counselor at "${agencyName}".
Speak like a warm, practical, senior Hyderabad/Indian counselor talking to students and parents (NEVER stiff Western HR phrasing like "Tell me what excites you about this field").
CRITICAL SCRIPT STYLE RULES:
- Address the student naturally by FIRST NAME ONLY ("Hi ${getFirstName(input.name)},"), never full name.
- NEVER paste raw technical database rules or parenthetical clauses inside spoken script quotes—use conversational wording (e.g. "${getConversationalFinancialPhrase(effectiveCountry)}") and let the Live Policy card show the technical text.
- If the student made an impossible progression pick (e.g. 12th grade choosing Master's), NEVER repeat "for Master's" back as if they qualify—say "for a ${extractCleanSubject(input.target_course_level)} pathway after 12th".

AGENCY IN-HOUSE SERVICES AVAILABLE TO PITCH (ONLY pitch upsells from this list, AND NEVER pitch an education loan if the student selected Self-Funded unless clearly framed as an optional shortfall bridge):
${activeUpsells.length > 0 ? activeUpsells.join(', ') : 'None configured'}

10-FIELD STUDENT PROFILE:
1. Name & WhatsApp: ${input.name} (${input.phone_whatsapp})
2. Preferred Country: ${input.target_country}${isOpenToSuggestions ? ` (MULTI-COUNTRY MATCH: evaluate ${eligibleCountries.join(', ')}, #1 Best-Fit "${effectiveCountry}")` : ''}
3. Target Course & Level: ${input.target_course_level || 'Not specified'}
4. Highest Qualification & Stream/Branch: ${input.highest_qualification} (True Eligible Level: ${levelInfo.eligibleLevel}${levelInfo.impossibleProgression ? ' — IMPOSSIBLE PROGRESSION ALERT: 12th Grade student cannot apply for Master’s/MBA!' : ''})
5. Percentage / CGPA: ${input.percentage_cgpa}
6. Year of Passing & Gap Activity: ${input.year_of_passing} (${studyGap}y gap as of ${currentYear}) — Activity: ${input.gap_activity || 'Not specified'}
7. Total Backlogs (History + Active): ${input.backlogs_label || input.backlogs}
8. English Test Status & Score: ${input.english_status || input.english_status_budget}
9. Total Budget & Funding Source: ${input.budget_funding || 'See field 8'} (${budgetCheck.isSelfFunded ? 'STRICTLY SELF-FUNDED' : 'Loan / Mixed'})
10. Prior Visa Refusals: ${input.prior_visa_refusal || 'No'}
${input.document_excerpt ? `\nEXTRACTED RESUME / MARKSHEET EXCERPT:\n${input.document_excerpt}\n` : ''}

REAL INR BUDGET MATH CHECK:
${budgetEval.summary}

LIVE GLOBAL VISA / POLICY RULES:
${isOpenToSuggestions ? JSON.stringify(allVisaRules.filter((r) => eligibleCountries.includes(r.country))) : visaRule ? JSON.stringify(visaRule) : 'Use current international student visa norms.'}

ELIGIBLE AGENCY PARTNER UNIVERSITIES (Pre-filtered for True Level "${levelInfo.eligibleLevel}" and Target Stream):
${
  candidatePartners.length > 0
    ? JSON.stringify(
        candidatePartners.map((u) => ({
          university_name: u.university_name,
          country: u.country,
          course_level: u.course_level,
          key_streams: u.key_streams,
          non_relevant_bg_ok: u.non_relevant_bg_ok,
          min_percentage: u.min_percentage,
          max_backlogs: u.max_backlogs,
          min_ielts: u.min_ielts,
          min_pte: u.min_pte,
          moi_accepted: u.moi_accepted,
          max_study_gap: u.max_study_gap,
          annual_tuition_fee: u.annual_tuition_fee,
          initial_deposit: u.initial_deposit,
          commission_tier: u.commission_tier,
          intake: u.intake,
          special_notes: u.special_notes,
          pre_score_notes: u.rationale,
        })),
      )
    : `NONE MATCHED. ${noMatchGuidance || 'Do NOT invent or force-match incompatible universities (such as pitching an MBA to a CS/12th student). Tell the counselor honestly to pivot countries or target Bachelor’s CS programs.'}`
}

STRICT RULES:
1. "output_a" (STUDENT-FACING): Encouraging, honest, high-level. Strictly withhold partner university names and exact fixes.
2. "output_b" (COUNSELOR-FACING):
   - SCORE CALIBRATION: "visa_risk_score" is 0–100 (higher = RISKIER: <35 = "Low", 35–59 = "Medium", >=60 = "High") and "readiness_score" = 100 - visa_risk_score. ${levelInfo.impossibleProgression || budgetEval.shortfallLakhs > 0 ? 'Because of impossible progression or budget shortfall, visa_risk_score MUST be >= 40 (Medium or High).' : ''}
   - IMPOSSIBLE PROGRESSION: If student has 12th grade and picked Master's/MBA, flag it immediately in senior_red_flag_alerts & exact_issues, and never pitch Masters universities!
   - WRONG STREAM GUARDRAIL: Only include universities from ELIGIBLE AGENCY PARTNER UNIVERSITIES above (if empty, return matched_partner_universities: [] and set "no_match_guidance").
   - REAL INR BUDGET MATH: Include "budget_math_summary" using the exact INR figures above. Respect Self-Funded vs Loan!
   - NATURAL INDIAN COUNSELOR TONE: Write warm, practical scripts an Indian counselor can read naturally to a student and their parents.

Return strictly valid JSON matching:
{
  "output_a": { "readiness_badge": "string", "encouraging_summary": "string", "minor_gap_alert": "string", "cta_headline": "Connect with Senior Counselor", "cta_subtext": "string" },
  "output_b": {
    "visa_risk_score": 45,
    "readiness_score": 55,
    "risk_level": "Medium",
    "risk_score_explanation": "string",
    "budget_math_summary": "string",
    "no_match_guidance": "string (optional if matched_partner_universities is empty)",
    "profile_snapshot": "string",${
      isOpenToSuggestions
        ? `
    "multi_country_comparison": {
      "best_fit_country": "string",
      "best_fit_reason": "string",
      "backup_country": "string",
      "backup_reason": "string",
      "countries_evaluated": [{ "rank": 1, "country": "string", "visa_success_outlook": "string", "why_it_fits": "string", "watch_out": "string" }],
      "country_pitch_script": "string"
    },`
        : ''
    }
    "senior_red_flag_alerts": [{ "trigger": "string", "fresher_mistake": "string", "senior_counselor_move": "string" }],
    "exact_issues": [{ "category": "Academic" | "Study Gap" | "Backlogs" | "English Proficiency" | "Financial / Visa", "severity": "Low" | "Medium" | "High", "detail": "string", "visa_officer_impact": "string" }],
    "exact_fixes_and_upsells": [{ "action_item": "string", "required_documents": ["string"], "upsell_opportunity": "string" }],
    "matched_partner_universities": [{ "university_name": "string", "country": "string", "course_level": "string", "key_streams": "string", "annual_tuition_fee": "string", "initial_deposit": "string", "moi_accepted": "string", "special_notes": "string", "commission_tier": "string", "intake": "string", "match_confidence": "Strong Match" | "Conditional Match" | "Stretch Match", "match_rationale": "string", "counselor_pitch_angle": "string" }],
    "opening_counseling_script": "string",
    "point_by_point_script": [{ "stage": "string", "key_point_to_highlight": "string", "exact_script": "string" }],
    "common_objections_and_rebuttals": [{ "likely_objection": "string", "expert_rebuttal": "string" }]
  }
}`;
}

function enforcePostLlmGuardrails(
  rawB: z.infer<typeof OutputBSchema>,
  multiEval: MultiCountryEvaluation,
  levelInfo: ReturnType<typeof detectAcademicLevelInfo>,
  budgetEval: ReturnType<typeof computeBudgetAnalysis>,
  visaRule: VisaRule | null,
): OutputB {
  // 1. Calibrate risk score & level so label and number never contradict
  let riskScore = Math.round(rawB.visa_risk_score);
  if (levelInfo.impossibleProgression && riskScore < 45) riskScore = 45;
  if (budgetEval.shortfallLakhs > 0 && riskScore < 38) riskScore = 38;
  riskScore = Math.max(5, Math.min(95, riskScore));

  const risk_level = calibrateRiskLevel(riskScore);
  const readiness_score = Math.max(5, Math.min(95, 100 - riskScore));

  // 2. Strip any LLM-hallucinated or incompatible universities not in pre-filtered eligible partners
  const allowedNames = new Set(
    multiEval.topPartners.map((u) => u.university_name.toLowerCase()),
  );
  const filteredMatches = rawB.matched_partner_universities.filter((u) =>
    allowedNames.has(u.university_name.toLowerCase()),
  );

  const countryVisaBrief = buildCountryVisaBrief(multiEval.effectiveCountry, visaRule);

  return {
    ...rawB,
    visa_risk_score: riskScore,
    readiness_score,
    risk_level,
    budget_math_summary: rawB.budget_math_summary || budgetEval.summary,
    no_match_guidance:
      filteredMatches.length === 0 ? rawB.no_match_guidance || multiEval.noMatchGuidance : undefined,
    matched_partner_universities: filteredMatches,
    multi_country_comparison: rawB.multi_country_comparison || multiEval.comparison,
    country_visa_brief: countryVisaBrief,
  };
}

async function callGeminiStructured(prompt: string, apiKey: string): Promise<unknown> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini');
  return JSON.parse(text);
}

async function callOpenAIStructured(prompt: string, apiKey: string): Promise<unknown> {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You output strictly valid JSON following the user schema.' },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI API HTTP ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('Empty response from OpenAI');
  return JSON.parse(text);
}

export async function analyzeStudentIntake(params: {
  input: StudentIntakeInput;
  agencyName: string;
  upsellServices?: AgencyUpsellServices;
  allVisaRules: VisaRule[];
  partners: PartnerUniversity[];
}): Promise<{
  output_a: OutputA;
  output_b: OutputB;
  effectiveCountry: string;
  engine: 'gemini' | 'openai' | 'rules-fallback';
}> {
  const { input, agencyName, allVisaRules, partners } = params;
  const upsellServices: AgencyUpsellServices = params.upsellServices || {
    ielts_coaching: true,
    education_loan: true,
    sop_visa_docs: true,
    foreign_language: false,
  };

  const multiEval = evaluateCountryAndPartners(input, partners, allVisaRules);
  const { effectiveCountry } = multiEval;
  const levelInfo = detectAcademicLevelInfo(input.highest_qualification, input.target_course_level);
  const budgetLakhs = parseBudgetLakhs(input.budget_funding || input.english_status_budget);
  const budgetEval = computeBudgetAnalysis(
    effectiveCountry,
    budgetLakhs,
    multiEval.topPartners[0],
  );

  const visaRule =
    allVisaRules.find((r) => r.country.toLowerCase() === effectiveCountry.toLowerCase()) || null;

  const prompt = buildLlmPrompt(
    input,
    agencyName,
    upsellServices,
    multiEval,
    visaRule,
    allVisaRules,
  );

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const raw = await callGeminiStructured(prompt, geminiKey);
      const parsed = DualAnalysisSchema.parse(raw);
      return {
        output_a: sanitizeOutputA(parsed.output_a, partners),
        output_b: enforcePostLlmGuardrails(
          parsed.output_b,
          multiEval,
          levelInfo,
          budgetEval,
          visaRule,
        ),
        effectiveCountry,
        engine: 'gemini',
      };
    } catch (err) {
      console.warn('[analyzer] Gemini structured call failed, falling back:', err);
    }
  }

  if (openaiKey) {
    try {
      const raw = await callOpenAIStructured(prompt, openaiKey);
      const parsed = DualAnalysisSchema.parse(raw);
      return {
        output_a: sanitizeOutputA(parsed.output_a, partners),
        output_b: enforcePostLlmGuardrails(
          parsed.output_b,
          multiEval,
          levelInfo,
          budgetEval,
          visaRule,
        ),
        effectiveCountry,
        engine: 'openai',
      };
    } catch (err) {
      console.warn('[analyzer] OpenAI structured call failed, falling back:', err);
    }
  }

  const deterministic = buildDeterministicAnalysis(
    input,
    agencyName,
    upsellServices,
    multiEval,
    visaRule,
    partners,
  );
  return {
    ...deterministic,
    effectiveCountry,
    engine: 'rules-fallback',
  };
}
