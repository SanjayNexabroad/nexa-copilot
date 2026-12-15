import { z } from 'zod';
import type {
  CountryVisaBrief,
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
  mentionsLowBudget: boolean;
} {
  const lower = raw.toLowerCase();
  const hasPending =
    lower.includes('not taken') ||
    lower.includes('pending') ||
    lower.includes('planning') ||
    lower.includes('none') ||
    lower.includes('no ielts') ||
    lower.includes('moi');

  let ieltsEq = 0;
  const ieltsMatch = lower.match(/ielts\s*[:\-]?\s*(\d(?:\.\d)?)/);
  const pteMatch = lower.match(/pte\s*[:\-]?\s*(\d{2})/);
  const duolingoMatch = lower.match(/(?:det|duolingo)\s*[:\-]?\s*(\d{2,3})/);

  if (ieltsMatch) {
    ieltsEq = Number(ieltsMatch[1]);
  } else if (pteMatch) {
    const pte = Number(pteMatch[1]);
    ieltsEq = pte >= 65 ? 7.0 : pte >= 58 ? 6.5 : pte >= 50 ? 6.0 : 5.5;
  } else if (duolingoMatch) {
    const det = Number(duolingoMatch[1]);
    ieltsEq = det >= 120 ? 6.5 : det >= 105 ? 6.0 : 5.5;
  } else if (!hasPending) {
    const genericBand = lower.match(/\b([4-8](?:\.[05])?)\b/);
    if (genericBand) ieltsEq = Number(genericBand[1]);
  }

  const mentionsLowBudget =
    lower.includes('loan') ||
    lower.includes('budget tight') ||
    lower.includes('scholarship') ||
    lower.includes('10l') ||
    lower.includes('12l') ||
    lower.includes('15l');

  return {
    hasScore: ieltsEq > 0,
    ieltsEq,
    mentionsLowBudget,
  };
}

function scorePartnerUniversities(
  input: StudentIntakeInput,
  partners: PartnerUniversity[],
): Array<
  PartnerUniversity & {
    score: number;
    confidence: 'Strong Match' | 'Conditional Match' | 'Stretch Match';
    rationale: string;
  }
> {
  const currentYear = new Date().getFullYear();
  const studyGap = Math.max(0, currentYear - input.year_of_passing);
  const pct = parsePercentageEquivalent(input.percentage_cgpa);

  const countryMatches = partners.filter(
    (u) => u.country.toLowerCase() === input.target_country.trim().toLowerCase(),
  );
  const pool = countryMatches.length > 0 ? countryMatches : partners;

  const scored = pool.map((u) => {
    let score = 100;
    const notes: string[] = [];

    if (pct >= Number(u.min_percentage)) {
      notes.push(`Meets ${u.min_percentage}% academic floor (~${pct}%)`);
    } else {
      const diff = Number(u.min_percentage) - pct;
      score -= Math.min(40, diff * 3);
      notes.push(`${diff}% below ${u.min_percentage}% threshold (check waiver/pathway)`);
    }

    if (input.backlogs <= u.max_backlogs) {
      notes.push(`Backlogs (${input.backlogs}) within max ${u.max_backlogs}`);
    } else {
      score -= 25;
      notes.push(`Backlogs (${input.backlogs}) exceed cap of ${u.max_backlogs}`);
    }

    if (studyGap <= u.max_study_gap) {
      notes.push(`Study gap (${studyGap}y) within ${u.max_study_gap}y limit`);
    } else {
      score -= 20;
      notes.push(`Gap (${studyGap}y) exceeds ${u.max_study_gap}y standard limit`);
    }

    if (
      u.commission_tier.toLowerCase().includes('tier 1') ||
      u.commission_tier.toLowerCase().includes('high')
    ) {
      score += 8;
    }

    const confidence: 'Strong Match' | 'Conditional Match' | 'Stretch Match' =
      score >= 85 ? 'Strong Match' : score >= 60 ? 'Conditional Match' : 'Stretch Match';

    return {
      ...u,
      score,
      confidence,
      rationale: notes.join('; '),
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5);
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
  visaRule: VisaRule | null,
  partners: PartnerUniversity[],
): { output_a: OutputA; output_b: OutputB } {
  const currentYear = new Date().getFullYear();
  const studyGap = Math.max(0, currentYear - input.year_of_passing);
  const pct = parsePercentageEquivalent(input.percentage_cgpa);
  const english = parseEnglishDetails(input.english_status_budget);

  let riskScore = 15;
  const riskFactors: string[] = [];
  const issues: OutputB['exact_issues'] = [];
  const fixes: OutputB['exact_fixes_and_upsells'] = [];

  const minCountryPct = visaRule ? Number(visaRule.min_academic_pct) : 58;
  const maxCountryGap = visaRule ? visaRule.max_recommended_gap_years : 4;
  const minIelts = visaRule ? Number(visaRule.typical_ielts_min) : 6.0;

  if (pct < minCountryPct) {
    riskScore += 25;
    riskFactors.push(`+25 academic below ${minCountryPct}%`);
    issues.push({
      category: 'Academic',
      severity: 'High',
      detail: `Academic score (~${pct}% from "${input.percentage_cgpa}") is below the typical ${minCountryPct}% benchmark for ${input.target_country}.`,
      visa_officer_impact:
        'Admissions and visa officers may question academic preparedness for direct degree entry.',
    });
    fixes.push({
      action_item:
        'Pitch pathway/pre-masters entry or flexible-criteria partner universities from our sheet.',
      required_documents: [
        'All semester/year transcripts & provisional degree certificate',
        'Strong academic SOP explaining subject strengths',
      ],
      upsell_opportunity: 'SOP & Academic Justification Package + Pathway Admissions Filing',
    });
  } else if (pct < 65) {
    riskScore += 10;
    riskFactors.push('+10 borderline academic percentage');
    issues.push({
      category: 'Academic',
      severity: 'Medium',
      detail: `Borderline academic average (~${pct}%) narrows competitive scholarship and selective university options.`,
      visa_officer_impact:
        'Acceptable for partner universities, though high-tier institutions will reject without strong progression.',
    });
  }

  if (studyGap > maxCountryGap) {
    riskScore += 25;
    riskFactors.push(`+25 study gap (${studyGap}y > ${maxCountryGap}y)`);
    issues.push({
      category: 'Study Gap',
      severity: 'High',
      detail: `${studyGap}-year gap since ${input.year_of_passing} exceeds ${input.target_country}'s recommended ${maxCountryGap}-year threshold.`,
      visa_officer_impact:
        'Primary trigger for credibility interviews and Genuine Student / SOP scrutiny if unexplained.',
    });
    fixes.push({
      action_item:
        'Build a month-by-month gap timeline backed by verifiable work, internship, or certification records.',
      required_documents: [
        'Experience letters on company letterhead + salary slips / bank credits',
        'Relieving letter or freelance/business registration proof',
      ],
      upsell_opportunity: 'Visa Credibility & Gap Justification Documentation Service',
    });
  } else if (studyGap >= 2) {
    riskScore += 10;
    riskFactors.push(`+10 moderate study gap (${studyGap}y)`);
    issues.push({
      category: 'Study Gap',
      severity: 'Medium',
      detail: `${studyGap}-year gap since ${input.year_of_passing} requires clean documentary continuity before visa filing.`,
      visa_officer_impact:
        'Visa officer may ask why the student waited before pursuing higher studies.',
    });
    fixes.push({
      action_item:
        'Collect chronological CV and employer/internship proof before submitting offer applications.',
      required_documents: ['Updated CV', 'Employment / Internship / Exam prep proof'],
      upsell_opportunity: 'Mock Credibility Interview Prep',
    });
  }

  if (input.backlogs > 5) {
    riskScore += 25;
    riskFactors.push(`+25 high backlogs (${input.backlogs})`);
    issues.push({
      category: 'Backlogs',
      severity: 'High',
      detail: `${input.backlogs} backlogs triggers high university & visa screening for ${input.target_country}.`,
      visa_officer_impact:
        'Signals academic inconsistency; visa refusal risk increases unless cleared and well-justified.',
    });
    fixes.push({
      action_item:
        'Target high-backlog-tolerance partner universities and attach consolidated attempt-history marksheets.',
      required_documents: ['All attempt-wise marksheets', 'Backlog clearance summary'],
      upsell_opportunity: 'Priority Multi-University Application Bundle',
    });
  } else if (input.backlogs > 0) {
    riskScore += 8;
    riskFactors.push(`+8 minor backlogs (${input.backlogs})`);
    issues.push({
      category: 'Backlogs',
      severity: 'Low',
      detail: `${input.backlogs} backlog(s) reported — within tolerance for several partner universities.`,
      visa_officer_impact: 'Low impact once cleared; ensure transcript clearly reflects pass status.',
    });
  }

  if (!english.hasScore) {
    riskScore += 15;
    riskFactors.push('+15 missing finalized English score');
    issues.push({
      category: 'English Proficiency',
      severity: 'Medium',
      detail: `No finalized IELTS/PTE score detected ("${input.english_status_budget}").`,
      visa_officer_impact:
        'Delays unconditional offer and weakens credibility if relying solely on an MOI waiver.',
    });
    fixes.push({
      action_item:
        'Book diagnostic English test immediately or verify MOI waiver eligibility for conditional offer.',
      required_documents: ['12th English marksheet (for MOI check)', 'Passport copy'],
      upsell_opportunity: 'In-House IELTS / PTE Fast-Track Coaching Batch',
    });
  } else if (english.ieltsEq < minIelts) {
    riskScore += 18;
    riskFactors.push(`+18 English below ${minIelts}`);
    issues.push({
      category: 'English Proficiency',
      severity: 'High',
      detail: `Current English equivalence (~${english.ieltsEq}) is below ${input.target_country}'s typical ${minIelts} requirement.`,
      visa_officer_impact:
        'Direct visa refusal or mandatory pre-sessional English extension if score is not raised.',
    });
    fixes.push({
      action_item: 'Enroll student in targeted score retake or attach pre-sessional English pathway.',
      required_documents: ['Existing IELTS/PTE scorecard'],
      upsell_opportunity: '1-on-1 IELTS/PTE Score Booster Coaching',
    });
  }

  if (english.mentionsLowBudget || !input.english_status_budget.match(/\d{2,}/)) {
    riskScore += 8;
    riskFactors.push('+8 financial proof verification needed');
    issues.push({
      category: 'Financial / Visa',
      severity: 'Medium',
      detail: `Liquid funding & living-expense readiness needs verification against ${input.target_country}'s financial rules.`,
      visa_officer_impact:
        visaRule?.financial_proof_rule ||
        'Insufficient or unseasoned funds is one of the top reasons for student visa refusals.',
    });
    fixes.push({
      action_item:
        'Verify sponsor bank balance seasoning or initiate education loan pre-approval immediately.',
      required_documents: [
        '6-month sponsor bank statement / ITR',
        'Co-applicant KYC & income proof for education loan',
      ],
      upsell_opportunity: 'Education Loan & GIC / Blocked Account Assistance Partner Referral',
    });
  }

  riskScore = Math.max(5, Math.min(95, riskScore));
  const risk_level: RiskLevel = riskScore >= 60 ? 'High' : riskScore >= 35 ? 'Medium' : 'Low';
  const risk_score_explanation =
    riskFactors.length > 0
      ? `Baseline 15 + risk adjustments (${riskFactors.join(', ')}) = ${riskScore}/100.`
      : `Clean profile baseline (${riskScore}/100) with no major academic, gap, or English red flags.`;

  const topMatches = scorePartnerUniversities(input, partners);
  const topUniName = topMatches[0]?.university_name || 'our top partner universities';
  const topIntake = topMatches[0]?.intake || 'the upcoming intake';

  const output_a: OutputA = {
    readiness_badge:
      risk_level === 'Low'
        ? 'Strong Admit Readiness'
        : risk_level === 'Medium'
          ? 'Promising Profile — Needs Fine-Tuning'
          : 'Eligible via Guided Pathway',
    encouraging_summary: `Great news, ${input.name}! Based on your ${input.highest_qualification} background (${input.percentage_cgpa}) and interest in ${input.target_country}, your profile qualifies for multiple high-potential university options through ${agencyName}.`,
    minor_gap_alert:
      issues.length > 0
        ? `We spotted ${issues.length} profile checkpoint(s) (such as ${issues
            .slice(0, 2)
            .map((i) => i.category.toLowerCase())
            .join(' & ')}) that can impact scholarship and visa approval if not positioned carefully.`
        : `Your academic timeline and profile look solid—timing your intake and documentation properly will maximize your admit speed.`,
    cta_headline: 'Connect with Senior Counselor',
    cta_subtext: `Our senior ${input.target_country} specialist at ${agencyName} has your shortlisted university matches and step-by-step application plan ready.`,
  };

  const countryBrief = buildCountryVisaBrief(input.target_country, visaRule);

  const output_b: OutputB = {
    visa_risk_score: riskScore,
    risk_level,
    risk_score_explanation,
    profile_snapshot: `${input.name} | ${input.highest_qualification} (${input.percentage_cgpa}, passed ${input.year_of_passing}, ${studyGap}y gap) | ${input.backlogs} backlogs | ${input.english_status_budget}`,
    country_visa_brief: countryBrief,
    exact_issues:
      issues.length > 0
        ? issues
        : [
            {
              category: 'Financial / Visa',
              severity: 'Low',
              detail:
                'No major academic or backlog red flags; verify liquid financial proof early for smooth visa filing.',
              visa_officer_impact:
                'Ensure funds meet exact maintenance duration requirements before CAS/I-20/visa filing.',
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
      commission_tier: m.commission_tier,
      intake: m.intake,
      match_confidence: m.confidence,
      match_rationale: m.rationale,
      counselor_pitch_angle: `Position ${m.university_name} (${m.intake}) for fast offer turnaround, ${m.course_level} eligibility fit, and post-study career ROI in ${m.country}.`,
    })),
    opening_counseling_script: `Hi ${input.name}, I just reviewed your ${input.target_country} eligibility report from ${agencyName} and your ${input.highest_qualification} background puts you in a solid position for ${topIntake}. Specifically, we have shortlisted high-acceptance partner options like ${topUniName} where your profile aligns well, provided we structure your ${issues[0]?.category.toLowerCase() ?? 'application'} timeline cleanly. Are you free for a quick 10-minute call today so I can walk you through the shortlisted universities and fee waivers?`,
    point_by_point_script: [
      {
        stage: '1. Rapport & Strength Highlight',
        key_point_to_highlight: `Validate ${input.name}'s ${input.highest_qualification} (${input.percentage_cgpa}) and ${input.target_country} choice.`,
        exact_script: `"Hi ${input.name}, thanks for completing your readiness check with ${agencyName}. First, the good news—with ${input.percentage_cgpa} in your ${input.highest_qualification}, you are genuinely eligible for ${input.target_country} for ${topIntake}, and we already have strong partner university matches lined up for you."`,
      },
      {
        stage: '2. Gap / Backlog / Profile Risk Positioning',
        key_point_to_highlight:
          issues.length > 0
            ? `Address ${issues.map((i) => i.category).join(', ')} transparently without scaring the student.`
            : 'Emphasize clean timeline advantage for faster conditional/unconditional offers.',
        exact_script:
          issues.length > 0
            ? `"Before we rush into applications, there is one important area we need to handle smartly—your ${issues[0].category.toLowerCase()} (${issues[0].detail}). Most students get rejected or delayed because they submit raw documents without explanation, whereas we package this cleanly for admissions and the visa officer."`
            : `"Because your academic timeline and ${input.backlogs} backlogs look clean, you have a strong advantage to target early scholarship deadlines and smooth visa clearance if we file ahead of the rush."`,
      },
      {
        stage: '3. Partner University & Intake Pitch',
        key_point_to_highlight: `Pitch ${topUniName} (plus 1–2 backup partner options) and create intake urgency.`,
        exact_script: `"Based on your profile, ${topUniName} is one of our strongest matches right now because their eligibility criteria fit your profile and their ${topIntake} intake is open. Plus, because they are an official partner of ${agencyName}, we can fast-track your offer letter and check application fee waivers or early-bird bursaries."`,
      },
      {
        stage: '4. Country Visa, Financial & Post-Study Work Policy',
        key_point_to_highlight: `Demonstrate expert knowledge of ${input.target_country} financial rules & post-study work rights.`,
        exact_script: `"On the visa side for ${input.target_country}, the key rule to prepare early is: ${visaRule?.financial_proof_rule || 'verifiable liquid tuition and living funds'}. Once you graduate, ${visaRule?.post_study_work_rights || 'post-study work pathways give you strong career runway'}, and you can work ${visaRule?.part_time_work_limit || 'part-time during studies'} to offset living costs."`,
      },
      {
        stage: '5. Closing CTA & Document Ask',
        key_point_to_highlight: 'Lock commitment: collect core documents today and pitch relevant upsell.',
        exact_script: `"Here is our immediate 48-hour action plan: send me your marksheets, passport copy, and ${!english.hasScore ? 'let us lock your IELTS/PTE diagnostic test' : 'your English scorecard'} on WhatsApp today. I will finalize your top 3 university applications this week and guide you on ${english.mentionsLowBudget ? 'non-collateral education loan pre-approval' : 'your financial timeline'}—shall I send the checklist on WhatsApp right now?"`,
      },
    ],
    common_objections_and_rebuttals: [
      {
        likely_objection: '"I don\'t have IELTS/PTE yet—can we wait until later?"',
        expert_rebuttal:
          '"We can file conditional applications right away at select partners (or check MOI waiver where eligible), so you don\'t lose seats—while simultaneously starting fast-track IELTS/PTE prep so your unconditional offer and visa aren\'t delayed."',
      },
      {
        likely_objection: `"Will my ${studyGap > 1 ? `${studyGap}-year study gap` : `${input.backlogs} backlogs`} cause a visa rejection?"`,
        expert_rebuttal:
          '"Not when documented properly. Visa officers reject unexplained timelines, not students with clear progression—if we attach verifiable experience/clearance letters and structure your SOP/credibility interview prep upfront, partner approvals remain very strong."',
      },
      {
        likely_objection: '"Why these universities? Can I just apply to top-ranked public ones?"',
        expert_rebuttal:
          `"We can always include an aspirational option, but ${topUniName} matches your exact academic cutoffs, gives much faster offer turnaround, and keeps your visa credibility strong—plus our partner channel helps unlock fee waivers and priority support."`,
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
  visaRule: VisaRule | null,
  candidatePartners: ReturnType<typeof scorePartnerUniversities>,
): string {
  const currentYear = new Date().getFullYear();
  const studyGap = Math.max(0, currentYear - input.year_of_passing);

  return `You are Nexa Copilot, a senior study abroad mentor training a fresher counselor at "${agencyName}" to sound like a 10-year expert.

Analyze this student's 8-field intake profile against the live Neon global visa rules and the agency's partner universities below, and return ONLY valid JSON matching the exact schema.

STUDENT INTAKE:
- Name: ${input.name}
- Phone/WhatsApp: ${input.phone_whatsapp}
- Target Country: ${input.target_country}
- Highest Qualification: ${input.highest_qualification}
- Percentage / CGPA: ${input.percentage_cgpa}
- Year of Passing: ${input.year_of_passing} (Calculated Study Gap: ${studyGap} years as of ${currentYear})
- Backlogs: ${input.backlogs}
- English Test Status & Budget: ${input.english_status_budget}

LIVE GLOBAL VISA / POLICY RULE FOR ${input.target_country}:
${visaRule ? JSON.stringify(visaRule) : 'Use current international student visa norms for the target country.'}

AGENCY PARTNER UNIVERSITIES (Pre-ranked candidates from Neon):
${
  candidatePartners.length > 0
    ? JSON.stringify(
        candidatePartners.map((u) => ({
          university_name: u.university_name,
          country: u.country,
          course_level: u.course_level,
          min_percentage: u.min_percentage,
          max_backlogs: u.max_backlogs,
          min_english_score: u.min_english_score,
          max_study_gap: u.max_study_gap,
          commission_tier: u.commission_tier,
          intake: u.intake,
          pre_score_notes: u.rationale,
        })),
      )
    : 'No partner universities uploaded yet for this agency.'
}

STRICT OUTPUT RULES:
1. "output_a" is STUDENT-FACING:
   - Encouraging readiness summary + minor gap alert + "Connect with Senior Counselor" CTA.
   - MUST STRICTLY WITHHOLD specific university names and exact step-by-step fixes so the student must speak to the counselor.
2. "output_b" is COUNSELOR-FACING (make a fresher counselor perform like an expert):
   - visa_risk_score (0-100 integer) + risk_level ("Low" | "Medium" | "High") + risk_score_explanation.
   - exact_issues: specific academic, gap, backlog, English, and financial/visa risks, EACH with "visa_officer_impact".
   - exact_fixes_and_upsells: concrete fixes, "required_documents" array, and agency revenue "upsell_opportunity".
   - matched_partner_universities: up to 5 BEST matches strictly from the AGENCY PARTNER UNIVERSITIES list above (never invent names), preserving exact commission_tier & intake, plus a "counselor_pitch_angle".
   - opening_counseling_script: crisp 3-sentence opening hook.
   - point_by_point_script: 5 stages ("1. Rapport & Strength Highlight", "2. Gap / Risk Positioning", "3. Partner University & Intake Pitch", "4. Visa, Financial & Work Policy", "5. Closing CTA & Document Ask") giving word-for-word scripts for every point to highlight.
   - common_objections_and_rebuttals: 3 realistic student/parent objections for this profile with word-for-word expert rebuttals.

Return JSON with this exact shape:
{
  "output_a": {
    "readiness_badge": "string",
    "encouraging_summary": "string",
    "minor_gap_alert": "string",
    "cta_headline": "Connect with Senior Counselor",
    "cta_subtext": "string"
  },
  "output_b": {
    "visa_risk_score": 42,
    "risk_level": "Low" | "Medium" | "High",
    "risk_score_explanation": "string",
    "profile_snapshot": "string",
    "exact_issues": [{ "category": "Academic" | "Study Gap" | "Backlogs" | "English Proficiency" | "Financial / Visa", "severity": "Low" | "Medium" | "High", "detail": "string", "visa_officer_impact": "string" }],
    "exact_fixes_and_upsells": [{ "action_item": "string", "required_documents": ["string"], "upsell_opportunity": "string" }],
    "matched_partner_universities": [{ "university_name": "string", "country": "string", "course_level": "string", "commission_tier": "string", "intake": "string", "match_confidence": "Strong Match" | "Conditional Match" | "Stretch Match", "match_rationale": "string", "counselor_pitch_angle": "string" }],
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
        {
          role: 'system',
          content: 'You output strictly valid JSON following the user schema.',
        },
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
  visaRule: VisaRule | null;
  partners: PartnerUniversity[];
}): Promise<{ output_a: OutputA; output_b: OutputB; engine: 'gemini' | 'openai' | 'rules-fallback' }> {
  const { input, agencyName, visaRule, partners } = params;
  const candidatePartners = scorePartnerUniversities(input, partners);
  const prompt = buildLlmPrompt(input, agencyName, visaRule, candidatePartners);
  const countryVisaBrief = buildCountryVisaBrief(input.target_country, visaRule);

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
          country_visa_brief: countryVisaBrief,
        },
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
          country_visa_brief: countryVisaBrief,
        },
        engine: 'openai',
      };
    } catch (err) {
      console.warn('[analyzer] OpenAI structured call failed, falling back:', err);
    }
  }

  const deterministic = buildDeterministicAnalysis(input, agencyName, visaRule, partners);
  return {
    ...deterministic,
    engine: 'rules-fallback',
  };
}
