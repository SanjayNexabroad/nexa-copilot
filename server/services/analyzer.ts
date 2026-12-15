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
  risk_level: z.enum(['Low', 'Medium', 'High']),
  risk_score_explanation: z.string().min(1),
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
  tightBudget: boolean;
} {
  const lower = budgetFunding.toLowerCase();
  return {
    needsLoan: lower.includes('loan'),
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
  return (amt * 84) / 100000; // USD default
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
  targetLevelLower: string,
): PartnerUniversity & {
  score: number;
  confidence: 'Strong Match' | 'Conditional Match' | 'Stretch Match';
  rationale: string;
} {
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
    } else if (
      nonRelLower.includes('business only') &&
      !targetLevelLower.includes('mba') &&
      !targetLevelLower.includes('business')
    ) {
      score -= 18;
      notes.push(`Non-relevant background limited (${u.non_relevant_bg_ok})`);
    } else if (nonRelLower.startsWith('yes')) {
      score += 4;
      notes.push(`Accepts non-relevant bg (${u.non_relevant_bg_ok})`);
    }
  }

  const tuitionLakhs = estimateTuitionLakhs(u.annual_tuition_fee);
  if (tuitionLakhs !== null) {
    if (tuitionLakhs <= budgetLakhs) {
      score += 6;
      notes.push(`Fits ~₹${budgetLakhs}L budget (${u.annual_tuition_fee})`);
    } else {
      score -= 18;
      notes.push(`Tuition (${u.annual_tuition_fee}) stretches ~₹${budgetLakhs}L budget`);
    }
  } else if (budgetCheck.needsLoan && u.initial_deposit) {
    notes.push(`Tuition ${u.annual_tuition_fee || 'N/A'} · Deposit ${u.initial_deposit}`);
  }

  if (targetLevelLower.includes('master') || targetLevelLower.includes('mba') || targetLevelLower.includes('ms')) {
    if (u.course_level.toLowerCase().includes('master')) score += 5;
  } else if (targetLevelLower.includes('bachelor') || targetLevelLower.includes('ug')) {
    if (u.course_level.toLowerCase().includes('bachelor')) score += 5;
  }

  // Commission weighting (ORDER BY commission_tier DESC effect)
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

interface MultiCountryEvaluation {
  isOpenToSuggestions: boolean;
  effectiveCountry: string;
  eligibleCountries: string[];
  topPartners: Array<
    PartnerUniversity & {
      score: number;
      confidence: 'Strong Match' | 'Conditional Match' | 'Stretch Match';
      rationale: string;
    }
  >;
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
  const streamCheck = detectStreamMismatch(input.highest_qualification, input.target_course_level);
  const budgetCheck = detectBudgetConstraints(input.budget_funding || input.english_status_budget);
  const budgetLakhs = parseBudgetLakhs(input.budget_funding || input.english_status_budget);
  const targetLevelLower = (input.target_course_level || '').toLowerCase();
  const hasRefusal = detectPriorRefusal(input.prior_visa_refusal || 'No');

  if (!isOpen) {
    const countryMatches = partners.filter(
      (u) => u.country.toLowerCase() === input.target_country.trim().toLowerCase(),
    );
    const pool = countryMatches.length > 0 ? countryMatches : partners;
    const scored = pool.map((u) =>
      scoreSingleUniversity(
        u,
        input,
        pct,
        studyGap,
        english,
        streamCheck,
        budgetCheck,
        budgetLakhs,
        targetLevelLower,
      ),
    );
    scored.sort((a, b) => b.score - a.score || extractCommissionScore(b.commission_tier) - extractCommissionScore(a.commission_tier));
    return {
      isOpenToSuggestions: false,
      effectiveCountry: input.target_country,
      eligibleCountries: [input.target_country],
      topPartners: scored.slice(0, 5),
    };
  }

  // Multi-Country Evaluation across ALL uploaded partner universities + 8 global visa rules
  const allScored = partners.map((u) =>
    scoreSingleUniversity(
      u,
      input,
      pct,
      studyGap,
      english,
      streamCheck,
      budgetCheck,
      budgetLakhs,
      targetLevelLower,
    ),
  );

  // Group scored partners by country
  const byCountry = new Map<string, typeof allScored>();
  for (const item of allScored) {
    const arr = byCountry.get(item.country) || [];
    arr.push(item);
    byCountry.set(item.country, arr);
  }

  // Rank every country present in global_visa_rules or agency's partner sheet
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

    let countryScore = unis.length > 0 ? unis[0].score + 15 : 62;
    const reasons: string[] = [];
    const watchOuts: string[] = [];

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
        watchOuts.push(`${studyGap}y gap exceeds ${rule.max_recommended_gap_years}y recommended limit`);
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

      if (budgetLakhs <= 25 && ['uk', 'germany', 'france', 'ireland'].includes(country.toLowerCase())) {
        countryScore += 8;
        reasons.push(`Fits ~₹${budgetLakhs}L budget (1-yr Masters / lower living proof)`);
      }
    }

    if (unis.length > 0) {
      reasons.unshift(
        `${unis.length} partner option(s) up to ${unis[0].commission_tier} (e.g. max ${unis[0].max_backlogs} backlogs)`,
      );
      countryScore += Math.round(extractCommissionScore(unis[0].commission_tier) / 3);
    } else {
      countryScore -= 20;
    }

    return {
      country,
      countryScore,
      unis,
      rule,
      reasons,
      watchOuts,
    };
  });

  countryRankings.sort((a, b) => b.countryScore - a.countryScore);

  const topCountries = countryRankings.slice(0, 3);
  const best = topCountries[0];
  const backup = topCountries[1] || topCountries[0];

  // Pull top 2 matching partner universities from the top 2-3 eligible countries
  const multiTopPartners: typeof allScored = [];
  for (const c of topCountries) {
    for (const u of c.unis.slice(0, 2)) {
      multiTopPartners.push(u);
    }
  }
  const finalPartners =
    multiTopPartners.length > 0
      ? multiTopPartners.slice(0, 6)
      : allScored
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);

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
      c.reasons.join(' · ') || `Matches academic profile and ${input.target_course_level || 'degree'} goals.`,
    watch_out: c.watchOuts[0],
  }));

  const bestReason =
    best.reasons.join(' · ') ||
    `Highest combined visa approval safety, budget alignment, and partner commission tier.`;
  const backupReason =
    backup.country !== best.country
      ? `${backup.reasons.join(' · ') || 'Solid backup option'}${
          !english.hasScore ? ` (if student targets IELTS ${backup.rule?.typical_ielts_min ?? 6.5})` : ''
        }`
      : 'Consider adding partner universities from a second country in your Excel sheet.';

  const countryPitchScript = `Since you are open to destinations and want to keep your budget around ${
    input.budget_funding || `₹${budgetLakhs}L`
  } without risking a visa refusal${studyGap >= 2 ? ` over your ${studyGap}-year gap` : ''}${
    input.backlogs >= 5 ? ` or ${input.backlogs_label || input.backlogs} backlogs` : ''
  }, ${best.country} is currently your strongest #1 option because ${bestReason.toLowerCase()}. As a #2 backup, ${
    backup.country
  } is also viable if we align your English score and documentation timeline cleanly. Let's review your top shortlisted partner options in ${
    best.country
  } first so we can lock the highest-approval offer right away.`;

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
  const { effectiveCountry, isOpenToSuggestions, eligibleCountries, topPartners: topMatches, comparison } =
    multiEval;
  const currentYear = new Date().getFullYear();
  const studyGap = Math.max(0, currentYear - input.year_of_passing);
  const pct = parsePercentageEquivalent(input.percentage_cgpa);
  const english = parseEnglishDetails(input.english_status || input.english_status_budget);
  const gapCheck = detectUnexplainedGap(studyGap, input.gap_activity || '');
  const streamCheck = detectStreamMismatch(input.highest_qualification, input.target_course_level);
  const budgetCheck = detectBudgetConstraints(input.budget_funding || input.english_status_budget);
  const hasRefusal = detectPriorRefusal(input.prior_visa_refusal || 'No');

  let riskScore = 15;
  const riskFactors: string[] = [];
  const issues: OutputB['exact_issues'] = [];
  const fixes: OutputB['exact_fixes_and_upsells'] = [];
  const seniorAlerts: NonNullable<OutputB['senior_red_flag_alerts']> = [];

  const minCountryPct = visaRule ? Number(visaRule.min_academic_pct) : 58;
  const maxCountryGap = visaRule ? visaRule.max_recommended_gap_years : 4;
  const minIelts = visaRule ? Number(visaRule.typical_ielts_min) : 6.0;

  if (pct < minCountryPct) {
    riskScore += 22;
    riskFactors.push(`+22 academic below ${minCountryPct}%`);
    issues.push({
      category: 'Academic',
      severity: 'High',
      detail: `Academic score (~${pct}% from "${input.percentage_cgpa}") is below the typical ${minCountryPct}% benchmark for ${effectiveCountry}.`,
      visa_officer_impact:
        'Admissions and visa officers may question academic preparedness for direct degree entry.',
    });
    fixes.push({
      action_item:
        'Pitch pre-masters / pathway entry or flexible-criteria partner universities from our sheet.',
      required_documents: [
        'All semester transcripts & degree certificate',
        'Strong academic SOP highlighting core subjects',
      ],
      upsell_opportunity: upsellServices.sop_visa_docs
        ? 'Agency SOP & Academic Justification Package'
        : 'External Pathway / SOP Documentation Guidance',
    });
  } else if (pct < 65) {
    riskScore += 8;
    riskFactors.push('+8 borderline academic percentage');
  }

  if (studyGap >= 2 && gapCheck.unexplained) {
    riskScore += 22;
    riskFactors.push(`+22 ${studyGap}y gap (${input.gap_activity || 'unexplained'})`);
    issues.push({
      category: 'Study Gap',
      severity: 'High',
      detail: `${studyGap}-year gap since ${input.year_of_passing} (${input.gap_activity || 'no verifiable employment'}) is a top refusal trigger in Canada, Australia & UK.`,
      visa_officer_impact:
        'Visa officer will suspect non-genuine student intent without verifiable salary slips, tax filings, or skill documentation.',
    });
    fixes.push({
      action_item:
        'Steer away from rigid public universities in AU/CA; pitch gap-tolerant UK/partner universities + build documented skill/internship timeline.',
      required_documents: [
        'Verifiable work/internship letters + bank salary credits (if any)',
        'Skill certifications / exam prep timeline for SOP',
      ],
      upsell_opportunity: 'Gap Justification SOP + Mock Credibility Interview Prep',
    });
    seniorAlerts.push({
      trigger: `Passed ${input.year_of_passing} (${studyGap}y gap) — ${input.gap_activity || 'No full-time work'}`,
      fresher_mistake: 'Promises admission anywhere without checking visa gap scrutiny.',
      senior_counselor_move:
        `"Because you have a ${studyGap}-year gap, we should avoid strict public universities in Australia/Canada and target gap-friendly partner universities in ${effectiveCountry}—plus we'll structure your SOP around your skill-building."`,
    });
  } else if (studyGap > maxCountryGap) {
    riskScore += 15;
    riskFactors.push(`+15 study gap (${studyGap}y)`);
    issues.push({
      category: 'Study Gap',
      severity: 'Medium',
      detail: `${studyGap}-year gap since ${input.year_of_passing} (${input.gap_activity}) needs formal employment/experience documentation.`,
      visa_officer_impact: 'Credibility interview likely if experience letters lack salary/tax trail.',
    });
  }

  if (input.backlogs >= 6) {
    riskScore += 22;
    riskFactors.push(`+22 backlog history (${input.backlogs_label || input.backlogs})`);
    issues.push({
      category: 'Backlogs',
      severity: 'High',
      detail: `${input.backlogs_label || input.backlogs} total backlogs (history + active). Many Tier-1 universities count cleared backlog history and reject automatically.`,
      visa_officer_impact:
        'High backlog count raises academic consistency concerns unless targeted to backlog-tolerant partners.',
    });
    fixes.push({
      action_item:
        'Filter out strict Tier-1 universities immediately; apply only to high-backlog-tolerance partner universities.',
      required_documents: ['All attempt-wise marksheets', 'Backlog clearance certificates'],
      upsell_opportunity: 'Priority Multi-University Application Bundle',
    });
    seniorAlerts.push({
      trigger: `${input.backlogs_label || input.backlogs} Backlogs (History + Active)`,
      fresher_mistake: 'Applies to strict Tier-1 universities and wastes the student’s application fee.',
      senior_counselor_move:
        `"With ${input.backlogs_label || input.backlogs} backlogs, Tier-1 universities will reject your application fee. Instead, here are partner universities from our list that accept higher backlog limits and still give full post-study work rights."`,
    });
  } else if (input.backlogs > 0) {
    riskScore += 6;
    riskFactors.push(`+6 minor backlogs (${input.backlogs})`);
  }

  if (streamCheck.mismatch) {
    riskScore += 16;
    riskFactors.push('+16 cross-stream progression risk');
    issues.push({
      category: 'Academic',
      severity: 'High',
      detail: `${streamCheck.reason} Sudden stream changes without bridge coursework trigger visa credibility doubts.`,
      visa_officer_impact:
        'Visa officer may refuse under Genuine Student / non-logical academic progression.',
    });
    fixes.push({
      action_item:
        'Write a bridge-rationale SOP linking prior coursework, certifications, or work projects to the target degree.',
      required_documents: [
        'MOOC / coding / analytics / domain certifications',
        'Detailed Statement of Purpose with bridge justification',
      ],
      upsell_opportunity: 'Expert Stream-Bridge SOP Drafting + Mock Visa Interview',
    });
    seniorAlerts.push({
      trigger: `Stream Switch: ${input.highest_qualification} → ${input.target_course_level}`,
      fresher_mistake: 'Misses visa risk of sudden academic stream change and submits generic SOP.',
      senior_counselor_move:
        `"Moving from ${input.highest_qualification} to ${input.target_course_level} requires a bridge rationale. In your SOP, we will highlight analytical/relevant projects or short certifications so the visa officer sees logical progression."`,
    });
  }

  if (!english.hasScore) {
    riskScore += 12;
    riskFactors.push('+12 no English score yet');
    issues.push({
      category: 'English Proficiency',
      severity: 'Medium',
      detail: `English status: "${input.english_status || input.english_status_budget}". No finalized IELTS/PTE/TOEFL score yet.`,
      visa_officer_impact:
        'Relying solely on an MOI waiver limits university choices and can trigger extra credibility questioning.',
    });
    fixes.push({
      action_item:
        'Offer conditional application via MOI-eligible partners now while enrolling in fast-track IELTS/PTE prep.',
      required_documents: ['12th English marksheet (for MOI check)', 'Passport copy'],
      upsell_opportunity: upsellServices.ielts_coaching
        ? 'Agency In-House IELTS / PTE Crash Course Batch'
        : 'Target MOI-Waiver Partners or External IELTS Prep',
    });
  } else if (english.ieltsEq < minIelts) {
    riskScore += 16;
    riskFactors.push(`+16 English (~${english.ieltsEq}) below ${minIelts}`);
    issues.push({
      category: 'English Proficiency',
      severity: 'High',
      detail: `Score equivalence (~${english.ieltsEq}) is below ${effectiveCountry}'s typical ${minIelts} floor.`,
      visa_officer_impact: 'Direct offer/visa rejection unless retaken or paired with pre-sessional English.',
    });
  }

  if (budgetCheck.needsLoan || budgetCheck.tightBudget) {
    riskScore += 8;
    riskFactors.push('+8 education loan / tight budget coordination');
    issues.push({
      category: 'Financial / Visa',
      severity: 'Medium',
      detail: `Funding profile: "${input.budget_funding || input.english_status_budget}". Cannot pitch ₹45L+ upfront-deposit options.`,
      visa_officer_impact:
        visaRule?.financial_proof_rule ||
        'Loan sanction letter and disbursement timeline must align cleanly before tuition deposit & visa filing.',
    });
    fixes.push({
      action_item:
        'Shortlist universities with fast conditional offers and flexible deposit deadlines so loan sanction finishes on time.',
      required_documents: [
        'Co-applicant KYC, ITR (2–3 yrs) & salary/business proof for education loan',
        '6-month bank statement',
      ],
      upsell_opportunity: upsellServices.education_loan
        ? 'Agency Education Loan Desk (100% Unsecured / Collateral Loan Sanction)'
        : 'Coordinate Direct Bank Loan Pre-Approval Before Deposit Deadline',
    });
    seniorAlerts.push({
      trigger: `Funding: ${input.budget_funding || 'Education Loan / Budget Sensitive'}`,
      fresher_mistake: 'Wastes 45 minutes pitching expensive ₹45L+ or upfront-deposit universities.',
      senior_counselor_move:
        '"Since we are planning around an education loan/tighter budget, let’s shortlist partner universities that issue conditional offers fast and offer scholarships so our loan partner can sanction your funds before the deposit deadline."',
    });
  }

  if (hasRefusal) {
    riskScore += 22;
    riskFactors.push('+22 prior visa refusal');
    issues.push({
      category: 'Financial / Visa',
      severity: 'High',
      detail: `Prior visa refusal reported ("${input.prior_visa_refusal}"). Refusal history dramatically increases scrutiny if applying to the same country without new circumstances.`,
      visa_officer_impact:
        'Non-disclosure causes an automatic multi-year ban; re-applying blindly repeats the refusal.',
    });
    fixes.push({
      action_item:
        'Obtain the exact previous refusal letter (214(b)/GCMS/refusal notice) and evaluate pivoting to a safer destination (e.g. UK/Germany/Ireland).',
      required_documents: ['Previous visa refusal letter / GCMS notes', 'Updated financial & SOP package'],
      upsell_opportunity: 'Refusal Re-Strategy & Credibility Remediation Package',
    });
    seniorAlerts.push({
      trigger: `Prior Visa Refusal: ${input.prior_visa_refusal}`,
      fresher_mistake: 'Treats a refused applicant like a fresh lead or advises hiding past refusals.',
      senior_counselor_move:
        '"Having a prior refusal is completely manageable if we declare it transparently and pivot smartly—let’s review your refusal letter first so we either fix the exact gap or target a higher-approval country like UK/Europe."',
    });
  }

  riskScore = Math.max(5, Math.min(95, riskScore));
  const risk_level: RiskLevel = riskScore >= 60 ? 'High' : riskScore >= 35 ? 'Medium' : 'Low';
  const risk_score_explanation =
    riskFactors.length > 0
      ? `Baseline 15 + risk adjustments (${riskFactors.join(', ')}) = ${riskScore}/100.`
      : `Clean profile baseline (${riskScore}/100) with no major academic, gap, stream, or visa red flags.`;

  const topUniName = topMatches[0]?.university_name || 'our top partner universities';
  const topIntake = topMatches[0]?.intake || 'the upcoming intake';

  const displayCountry = isOpenToSuggestions
    ? `${effectiveCountry} (Recommended Best Fit)`
    : effectiveCountry;

  const output_a: OutputA = {
    readiness_badge:
      risk_level === 'Low'
        ? 'Strong Admit Readiness'
        : risk_level === 'Medium'
          ? 'Promising Profile — Needs Fine-Tuning'
          : 'Eligible via Guided Strategy',
    encouraging_summary: isOpenToSuggestions
      ? `Great news, ${input.name}! Based on your academic profile (${input.percentage_cgpa}) and budget, you are eligible for ${eligibleCountries.length} top study destinations (${eligibleCountries.join(', ')}). Each has different post-study work rules and visa timelines—connect with our Senior Counselor to compare your best-fit options.`
      : `Great news, ${input.name}! Based on your ${input.highest_qualification} background (${input.percentage_cgpa}) for ${input.target_course_level || 'your target program'} in ${displayCountry}, your profile qualifies for strong university pathways through ${agencyName}.`,
    minor_gap_alert:
      issues.length > 0
        ? `We spotted ${issues.length} strategic checkpoint(s) (such as ${issues
            .slice(0, 2)
            .map((i) => i.category.toLowerCase())
            .join(' & ')}) that determine scholarship and visa approval—our senior counselor will walk you through how to position them cleanly.`
        : `Your academic timeline and profile look solid—timing your intake and financial documents properly will maximize your admit speed.`,
    cta_headline: 'Connect with Senior Counselor',
    cta_subtext: isOpenToSuggestions
      ? `Our senior advisor at ${agencyName} has compared ${eligibleCountries.join(', ')} for your budget & profile and has your top shortlisted options ready.`
      : `Our senior ${effectiveCountry} specialist at ${agencyName} has your shortlisted university matches and personalized roadmap ready.`,
  };

  const countryBrief = buildCountryVisaBrief(effectiveCountry, visaRule);

  if (upsellServices.foreign_language && ['germany', 'france'].includes(effectiveCountry.toLowerCase())) {
    fixes.push({
      action_item: `Enroll student in beginner ${effectiveCountry === 'Germany' ? 'German (A1/A2)' : 'French'} language prep to boost part-time job & visa readiness.`,
      required_documents: ['Passport copy'],
      upsell_opportunity: 'Agency In-House Foreign Language Classes',
    });
  }

  const output_b: OutputB = {
    visa_risk_score: riskScore,
    risk_level,
    risk_score_explanation,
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
              detail:
                'No major academic, backlog, stream, or refusal red flags; verify liquid financial proof early.',
              visa_officer_impact:
                'Ensure funds meet exact maintenance duration rules before CAS/I-20/visa filing.',
            },
          ],
    exact_fixes_and_upsells:
      fixes.length > 0
        ? fixes
        : [
            {
              action_item: 'Fast-track conditional/unconditional offer submission for the upcoming intake.',
              required_documents: ['Passport', 'Academic transcripts & certificates', 'Updated CV'],
              upsell_opportunity: 'SOP Polish + Education Loan / Forex Assistance',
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
      counselor_pitch_angle: `Position ${m.university_name} (${m.intake}, Tuition: ${m.annual_tuition_fee || 'TBD'}, Initial Deposit: ${m.initial_deposit || 'TBD'}) for ${input.target_course_level || m.course_level}${m.special_notes ? `. Watch-out: ${m.special_notes}` : ''}.`,
    })),
    opening_counseling_script: `Hi ${input.name}, I just reviewed your ${displayCountry} profile from ${agencyName} for ${input.target_course_level || 'your target degree'} and you have a solid path for ${topIntake}. Specifically, we shortlisted partner options like ${topUniName} that fit your academic background${budgetCheck.needsLoan ? ' and education loan timeline' : ''}, provided we structure your ${issues[0]?.category.toLowerCase() ?? 'application'} cleanly. Are you free for a quick 10-minute call today so I can walk you through the shortlisted universities and fee waivers?`,
    point_by_point_script: [
      {
        stage: '1. Rapport & Strength Highlight',
        key_point_to_highlight: `Validate ${input.name}'s ${input.highest_qualification} (${input.percentage_cgpa}) and ${input.target_course_level || 'degree'} goal.`,
        exact_script: `"Hi ${input.name}, thanks for completing your readiness check with ${agencyName}. First, the good news—with ${input.percentage_cgpa} in ${input.highest_qualification}, you have realistic options for ${input.target_course_level || 'your program'} in ${displayCountry} for ${topIntake}, and we already have partner university matches lined up."`,
      },
      {
        stage: '2. Hidden Rejection Triggers (Gap / Backlogs / Stream / Refusal)',
        key_point_to_highlight:
          seniorAlerts.length > 0
            ? `Address ${seniorAlerts.map((a) => a.trigger).join(' + ')} like a senior counselor.`
            : 'Highlight clean academic progression and zero prior visa red flags.',
        exact_script:
          seniorAlerts.length > 0
            ? seniorAlerts[0].senior_counselor_move
            : `"Because your academic progression, ${input.backlogs_label || input.backlogs} backlogs, and visa history look clean, you have a strong advantage to target early scholarship deadlines and smooth visa clearance."`,
      },
      {
        stage: '3. Partner University & Commission-Aligned Pitch',
        key_point_to_highlight: `Pitch ${topUniName} (and backup partners) while avoiding wasted fees at incompatible universities.`,
        exact_script: `"Based on your profile, ${topUniName} is one of our strongest matches right now because their eligibility criteria fit your exact profile and their ${topIntake} intake is open. Because they are an official partner of ${agencyName}, we can fast-track your offer letter and check fee waivers or bursaries."`,
      },
      {
        stage: '4. English, Budget/Loan & Live Visa Policy',
        key_point_to_highlight: `Cover ${input.english_status || 'English readiness'}, ${input.budget_funding || 'funding'}, and ${effectiveCountry} rules.`,
        exact_script: `"On funding and visa rules for ${effectiveCountry}: ${visaRule?.financial_proof_rule || 'verifiable tuition + living funds are required'}. ${budgetCheck.needsLoan ? 'Because you need an education loan, we will lock your conditional offer first so our loan partner can sanction funds well ahead of the deposit deadline.' : 'Let us verify your liquid sponsor statements early.'} After graduation, ${visaRule?.post_study_work_rights || 'post-study work rights give strong career ROI'}."`,
      },
      {
        stage: '5. Closing CTA & Document Ask',
        key_point_to_highlight: 'Lock 48-hour document collection + upsell (IELTS coaching / Loan / SOP).',
        exact_script: `"Here is our immediate 48-hour action plan: send me your marksheets, passport copy, ${studyGap >= 2 ? 'any work/certification proof, ' : ''}${hasRefusal ? 'your prior refusal letter, ' : ''}and ${!english.hasScore ? 'let us schedule your IELTS/PTE diagnostic test' : 'your English scorecard'} on WhatsApp today. Shall I send the exact checklist right now?"`,
      },
    ],
    common_objections_and_rebuttals: [
      {
        likely_objection: '"I don\'t have IELTS/PTE yet—can we wait until later?"',
        expert_rebuttal:
          '"We can file conditional applications right away at select partners (or check MOI waiver where eligible), so you don\'t lose seats—while starting fast-track IELTS/PTE prep so your unconditional offer and visa aren\'t delayed."',
      },
      {
        likely_objection: `"Will my ${studyGap >= 2 ? `${studyGap}-year gap` : input.backlogs >= 6 ? `${input.backlogs_label || input.backlogs} backlogs` : hasRefusal ? 'prior visa refusal' : 'academic profile'} cause a rejection?"`,
        expert_rebuttal:
          '"Not when positioned correctly upfront. Visa officers reject unaddressed risks, not well-documented applicants—by choosing backlog/gap-friendly partner universities and structuring your SOP + financial timeline before filing, approval rates stay strong."',
      },
      {
        likely_objection: '"Why these universities instead of famous public/Tier-1 universities?"',
        expert_rebuttal:
          `"Famous Tier-1 universities auto-reject profiles outside strict cutoffs and waste application fees. ${topUniName} matches your exact eligibility, issues conditional offers fast for loan sanctioning, and still delivers full post-study work rights."`,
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
  } = multiEval;
  const currentYear = new Date().getFullYear();
  const studyGap = Math.max(0, currentYear - input.year_of_passing);
  const activeUpsells = [
    upsellServices.ielts_coaching ? 'In-House IELTS/PTE Coaching' : null,
    upsellServices.education_loan ? 'Education Loan Assistance' : null,
    upsellServices.sop_visa_docs ? 'SOP / Visa Documentation Services' : null,
    upsellServices.foreign_language ? 'German / Foreign Language Classes' : null,
  ].filter(Boolean);

  return `You are Nexa Copilot, a 10-year veteran study abroad mentor arming a fresher counselor at "${agencyName}" to handle hidden visa & admission rejection triggers like an expert.

AGENCY IN-HOUSE SERVICES AVAILABLE TO PITCH (ONLY pitch upsells from this list):
${activeUpsells.length > 0 ? activeUpsells.join(', ') : 'None configured (focus purely on admission & visa fixes)'}

Analyze this student's 10-field profile (+ optional attached resume/marksheet excerpt) against live Neon visa rules and the agency's partner universities below, and return ONLY valid JSON matching the exact schema.

10-FIELD STUDENT PROFILE:
1. Name & WhatsApp: ${input.name} (${input.phone_whatsapp})
2. Preferred Country: ${input.target_country}${isOpenToSuggestions ? ` (MULTI-COUNTRY PROFILE MATCH MODE: evaluate top options across ${eligibleCountries.join(', ')}, ranking #1 Best-Fit "${effectiveCountry}" and #2 Backup)` : ''}
3. Target Course & Level: ${input.target_course_level || 'Not specified'}
4. Highest Qualification & Stream/Branch: ${input.highest_qualification}
5. Percentage / CGPA: ${input.percentage_cgpa}
6. Year of Passing & Gap Activity: ${input.year_of_passing} (${studyGap}y gap as of ${currentYear}) — Activity: ${input.gap_activity || 'Not specified'}
7. Total Backlogs (History + Active): ${input.backlogs_label || input.backlogs}
8. English Test Status & Score: ${input.english_status || input.english_status_budget}
9. Total Budget & Funding Source: ${input.budget_funding || 'See field 8'}
10. Prior Visa Refusals: ${input.prior_visa_refusal || 'No'}
${input.document_excerpt ? `\nEXTRACTED RESUME / MARKSHEET EXCERPT:\n${input.document_excerpt}\n` : ''}

LIVE GLOBAL VISA / POLICY RULES:
${isOpenToSuggestions ? JSON.stringify(allVisaRules.filter((r) => eligibleCountries.includes(r.country))) : visaRule ? JSON.stringify(visaRule) : 'Use current international student visa norms.'}

AGENCY PARTNER UNIVERSITIES (Pre-ranked candidates from Neon${isOpenToSuggestions ? ' across top 2–3 eligible countries, ordered by fit & commission' : ''}):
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
    : 'No partner universities uploaded yet for this agency.'
}

STRICT OUTPUT RULES:
1. "output_a" (STUDENT-FACING):
   - Encouraging readiness summary + minor gap alert + "Connect with Senior Counselor" CTA.
   - ${isOpenToSuggestions ? `Mention the 2–3 eligible destinations (${eligibleCountries.join(', ')}) to build excitement without naming specific universities or exact fixes.` : 'STRICTLY WITHHOLD specific partner university names and exact step-by-step fixes.'}
2. "output_b" (COUNSELOR-FACING EXPERT CHEAT SHEET):
   - ${isOpenToSuggestions ? `MUST include "multi_country_comparison" with #1 best_fit_country (highest visa safety + agency commission), #2 backup_country, countries_evaluated array, and a 3-sentence "country_pitch_script" guiding the family cleanly.` : 'Omit multi_country_comparison since student already picked a country.'}
   - Catch hidden triggers: unexplained study gaps (2+ yrs without verifiable work), backlog history (cleared + active), academic stream mismatch vs non_relevant_bg_ok, 100% education loan / tight budget vs annual_tuition_fee & initial_deposit, MOI waiver fit, regional/special notes, and prior visa refusals.
   - senior_red_flag_alerts: array of { trigger, fresher_mistake, senior_counselor_move } for every detected hidden trigger.
   - exact_issues: each with "visa_officer_impact".
   - exact_fixes_and_upsells: each with "action_item", "required_documents" array, and "upsell_opportunity" (strictly matching AGENCY IN-HOUSE SERVICES AVAILABLE TO PITCH when applicable).
   - matched_partner_universities: up to ${isOpenToSuggestions ? '6' : '5'} BEST matches strictly from the AGENCY PARTNER UNIVERSITIES list above (never invent names), preserving their exact key_streams, annual_tuition_fee, initial_deposit, moi_accepted, special_notes, commission_tier & intake, plus "counselor_pitch_angle".
   - opening_counseling_script: crisp 3-sentence opening hook.
   - point_by_point_script: 5 detailed stages covering rapport, hidden rejection triggers, partner pitch, budget/deposit/loan/visa rules, and closing document ask.
   - common_objections_and_rebuttals: 3 realistic objections with word-for-word expert rebuttals.

Return valid JSON matching:
{
  "output_a": { "readiness_badge": "string", "encouraging_summary": "string", "minor_gap_alert": "string", "cta_headline": "Connect with Senior Counselor", "cta_subtext": "string" },
  "output_b": {
    "visa_risk_score": 42,
    "risk_level": "Low" | "Medium" | "High",
    "risk_score_explanation": "string",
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
  const countryVisaBrief = buildCountryVisaBrief(effectiveCountry, visaRule);

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const raw = await callGeminiStructured(prompt, geminiKey);
      const parsed = DualAnalysisSchema.parse(raw);
      return {
        output_a: sanitizeOutputA(parsed.output_a, partners),
        output_b: {
          ...parsed.output_b,
          multi_country_comparison: parsed.output_b.multi_country_comparison || multiEval.comparison,
          country_visa_brief: countryVisaBrief,
        },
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
        output_b: {
          ...parsed.output_b,
          multi_country_comparison: parsed.output_b.multi_country_comparison || multiEval.comparison,
          country_visa_brief: countryVisaBrief,
        },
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
