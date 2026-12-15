import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  FileText,
  GraduationCap,
  Loader2,
  MessageSquare,
  PhoneCall,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type { OutputA } from '../../../shared/types';

const COUNTRIES = [
  'UK',
  'Canada',
  'Australia',
  'USA',
  'Germany',
  'Ireland',
  'New Zealand',
  'Not Sure / Open to Suggestions',
];

const COURSE_PRESETS = [
  "Master's in Data Science / CS",
  'MBA / Master’s in Management',
  "Master's in Engineering / IT",
  "Bachelor's in Business / IT",
  'MSc Finance / Analytics',
  'Healthcare / Nursing',
];

const QUALIFICATION_PRESETS = [
  'B.Tech / B.E. (CSE / IT)',
  'B.Tech / B.E. (Mechanical / Civil / ECE)',
  'B.Com / BBA',
  'B.Sc / BCA',
  '12th MPC / Science',
  '12th Commerce / Arts',
];

const GAP_ACTIVITIES = [
  'Fresh Grad / Currently Studying',
  'Working Full-Time',
  'Internship / Freelancing',
  'Preparing for Exams / Unemployed',
  'Family Business',
];

const BACKLOG_OPTIONS = [
  { label: '0', value: 0 },
  { label: '1–5', value: 3 },
  { label: '6–10', value: 8 },
  { label: '10+', value: 12 },
];

const ENGLISH_TESTS = ['Not Taken Yet', 'IELTS', 'PTE', 'TOEFL', 'Duolingo', 'MOI Waiver'];

const FUNDING_OPTIONS = [
  'Family Savings / Self-Funded',
  'Need 100% Education Loan',
  'Savings + Education Loan Mix',
];

const BUDGET_OPTIONS = ['Under ₹15L', '₹15–25L', '₹25–40L', '₹40L+'];

export function StudentIntakePage() {
  const { agency_slug = '' } = useParams<{ agency_slug: string }>();
  const [searchParams] = useSearchParams();
  const intakeSource = searchParams.get('src') === 'qr' ? 'Desk QR' : 'Web Link';

  const [agencyName, setAgencyName] = useState('');
  const [agencyLogo, setAgencyLogo] = useState('');
  const [branchWhatsapp, setBranchWhatsapp] = useState('');
  const [loadingAgency, setLoadingAgency] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Identity & Target Goal (3 Fields)
  const [name, setName] = useState('');
  const [phoneWhatsapp, setPhoneWhatsapp] = useState('');
  const [targetCountry, setTargetCountry] = useState('UK');
  const [targetCourseLevel, setTargetCourseLevel] = useState('');

  // Step 2: Academic Reality & Red Flags (4 Fields)
  const [highestQualification, setHighestQualification] = useState('');
  const [percentageCgpa, setPercentageCgpa] = useState('');
  const [yearOfPassing, setYearOfPassing] = useState('2024');
  const [gapActivity, setGapActivity] = useState('Fresh Grad / Currently Studying');
  const [backlogsLabel, setBacklogsLabel] = useState('0');
  const [backlogsCount, setBacklogsCount] = useState(0);

  // Step 3: English, Budget & Prior Refusals (3 Fields + Optional PDF)
  const [englishTest, setEnglishTest] = useState('Not Taken Yet');
  const [englishScore, setEnglishScore] = useState('');
  const [fundingSource, setFundingSource] = useState('Family Savings / Self-Funded');
  const [budgetRange, setBudgetRange] = useState('₹15–25L');
  const [hasPriorRefusal, setHasPriorRefusal] = useState<'No' | 'Yes'>('No');
  const [refusalDetails, setRefusalDetails] = useState('');
  const [documentFile, setDocumentFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    student_token: string;
    output_a: OutputA;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.public.agencyBySlug(agency_slug);
        if (active) {
          setAgencyName(res.agency.name);
          setAgencyLogo(res.agency.logo_url || '');
          setBranchWhatsapp(res.agency.branch_whatsapp || '');
        }
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoadingAgency(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [agency_slug]);

  const isTwelfthSelected =
    /12th|intermediate|high school|mpc|bipc|mec|diploma/i.test(highestQualification) &&
    !/b\.tech|btech|b\.com|bcom|b\.sc|bsc|bba|bca|bachelor|master|mba/i.test(highestQualification);
  const isPostgradTarget = /master|msc|m\.sc|ms |mba|pg /i.test(targetCourseLevel);
  const hasLevelConflict = isTwelfthSelected && isPostgradTarget;

  const validateStep = (currentStep: 1 | 2): boolean => {
    setError('');
    if (currentStep === 1) {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return false;
      }
      if (phoneWhatsapp.trim().length < 7) {
        setError('Please enter a valid WhatsApp / phone number.');
        return false;
      }
      if (targetCourseLevel.trim().length < 2) {
        setError('Please select or enter your target course & level.');
        return false;
      }
      return true;
    }
    if (currentStep === 2) {
      if (highestQualification.trim().length < 2) {
        setError('Please select or enter your highest qualification & stream.');
        return false;
      }
      if (!percentageCgpa.trim()) {
        setError('Please enter your overall percentage or CGPA.');
        return false;
      }
      return true;
    }
    return true;
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (file && file.size > 5 * 1024 * 1024) {
      setError('Resume / Marksheet file must be under 5 MB.');
      return;
    }
    setError('');
    setDocumentFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const needsScore = ['IELTS', 'PTE', 'TOEFL', 'Duolingo'].includes(englishTest);
    const englishStatus =
      needsScore && englishScore.trim() ? `${englishTest} ${englishScore.trim()}` : englishTest;
    const budgetFunding = `${fundingSource} | Budget ${budgetRange}`;
    const priorRefusalText =
      hasPriorRefusal === 'Yes'
        ? `Yes${refusalDetails.trim() ? ` (${refusalDetails.trim()})` : ''}`
        : 'No';

    try {
      const res = await api.public.submitIntake(
        agency_slug,
        {
          name: name.trim(),
          phone_whatsapp: phoneWhatsapp.trim(),
          target_country: targetCountry,
          target_course_level: targetCourseLevel.trim(),
          highest_qualification: highestQualification.trim(),
          percentage_cgpa: percentageCgpa.trim(),
          year_of_passing: Number(yearOfPassing),
          gap_activity: gapActivity,
          backlogs: backlogsCount,
          backlogs_label: backlogsLabel,
          english_status: englishStatus,
          budget_funding: budgetFunding,
          prior_visa_refusal: priorRefusalText,
          english_status_budget: `${englishStatus} | ${budgetFunding}`,
          intake_source: intakeSource,
        },
        documentFile,
      );
      if (res.branch_whatsapp) setBranchWhatsapp(res.branch_whatsapp);
      if (res.logo_url) setAgencyLogo(res.logo_url);
      setResult({
        student_token: res.student_token,
        output_a: res.output_a,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process intake.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingAgency) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="font-display text-xl font-bold text-slate-900">Intake Page Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">
            Please verify the agency link or scan the QR code provided by your consultancy.
          </p>
        </div>
      </div>
    );
  }

  if (result) {
    const privateUrl = `${window.location.origin}/s/${result.student_token}`;
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
        <div className="mx-auto max-w-xl">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {agencyLogo && (
                  <img
                    src={agencyLogo}
                    alt={agencyName}
                    className="h-7 w-7 rounded-md object-cover ring-1 ring-slate-200"
                  />
                )}
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  {agencyName}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {result.output_a.readiness_badge}
              </span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">
              Your Study Abroad Readiness Summary
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              {result.output_a.encouraging_summary}
            </p>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                    Profile Checkpoint Alert
                  </div>
                  <p className="mt-1 text-sm text-amber-900">{result.output_a.minor_gap_alert}</p>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-indigo-600 p-5 text-white">
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <PhoneCall className="h-4 w-4" />
                {result.output_a.cta_headline}
              </div>
              <p className="mt-1.5 text-sm text-indigo-100">{result.output_a.cta_subtext}</p>
              {branchWhatsapp && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/${branchWhatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                      `Hi ${agencyName}, I just completed my Nexa Copilot readiness check (${name}).`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-indigo-700 shadow-xs hover:bg-indigo-50"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    WhatsApp Senior Counselor
                  </a>
                  <a
                    href={`tel:${branchWhatsapp}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    Call {branchWhatsapp}
                  </a>
                </div>
              )}
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Your Private Summary Link
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="truncate text-xs text-slate-700">{privateUrl}</code>
                <button
                  onClick={async () => {
                    await navigator.clipboard.writeText(privateUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Copy className="h-3 w-3" />
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-xl">
        <div className="mb-5 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            {agencyLogo ? (
              <img
                src={agencyLogo}
                alt={agencyName}
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <GraduationCap className="h-4 w-4" />
            )}
            {agencyName}
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            60-Second Eligibility Check
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Tap-friendly 3-step profile check · Instant preliminary report
          </p>
        </div>

        {/* 3-Step Progress Bar */}
        <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className={step === 1 ? 'text-indigo-600' : 'text-emerald-600'}>
              1. Identity &amp; Goal
            </span>
            <span
              className={
                step === 2 ? 'text-indigo-600' : step > 2 ? 'text-emerald-600' : 'text-slate-400'
              }
            >
              2. Academics &amp; Gap
            </span>
            <span className={step === 3 ? 'text-indigo-600' : 'text-slate-400'}>
              3. English &amp; Budget
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: step === 1 ? '33.3%' : step === 2 ? '66.6%' : '100%' }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 sm:text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* STEP 1: IDENTITY & TARGET GOAL */}
            {step === 1 && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-700">1. Full Name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      WhatsApp Number
                    </label>
                    <input
                      type="tel"
                      value={phoneWhatsapp}
                      onChange={(e) => setPhoneWhatsapp(e.target.value)}
                      placeholder="e.g. +91 98765 43210"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    2. Preferred Country
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {COUNTRIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTargetCountry(c)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          targetCountry === c
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    3. Target Course &amp; Level
                  </label>
                  <input
                    type="text"
                    value={targetCourseLevel}
                    onChange={(e) => setTargetCourseLevel(e.target.value)}
                    placeholder="e.g. Master's in Data Science, MBA, Bachelor's in Business"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {COURSE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTargetCourseLevel(preset)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                          targetCourseLevel === preset
                            ? 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-300'
                            : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (validateStep(1)) setStep(2);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition"
                >
                  Next: Academic Reality
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}

            {/* STEP 2: ACADEMIC REALITY & RED FLAGS */}
            {step === 2 && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    4. Highest Qualification &amp; Stream / Branch
                  </label>
                  <input
                    type="text"
                    value={highestQualification}
                    onChange={(e) => setHighestQualification(e.target.value)}
                    placeholder="e.g. B.Tech CSE, B.Com, 12th MPC"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {QUALIFICATION_PRESETS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setHighestQualification(q)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                          highestQualification === q
                            ? 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-300'
                            : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                  {hasLevelConflict && (
                    <div className="mt-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                      <div className="font-bold">
                        Note: With 12th Grade, a Bachelor&apos;s degree is required before a Master&apos;s/MBA.
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setTargetCourseLevel(
                            /data|cs|it|eng|software/i.test(targetCourseLevel)
                              ? "Bachelor's in Computer Science / IT"
                              : "Bachelor's in Business / Management",
                          )
                        }
                        className="mt-2 inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700"
                      >
                        Switch target to Bachelor&apos;s
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      5. Overall Percentage / CGPA
                    </label>
                    <input
                      type="text"
                      value={percentageCgpa}
                      onChange={(e) => setPercentageCgpa(e.target.value)}
                      placeholder="e.g. 68% or 7.4 CGPA"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      6. Year of Passing
                    </label>
                    <input
                      type="number"
                      min={1995}
                      max={new Date().getFullYear() + 1}
                      value={yearOfPassing}
                      onChange={(e) => setYearOfPassing(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    What have you been doing since passing?
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {GAP_ACTIVITIES.map((act) => (
                      <button
                        key={act}
                        type="button"
                        onClick={() => setGapActivity(act)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          gapActivity === act
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {act}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    7. Total Backlogs / Arrears (History + Active)
                  </label>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {BACKLOG_OPTIONS.map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          setBacklogsLabel(opt.label);
                          setBacklogsCount(opt.value);
                        }}
                        className={`rounded-lg py-2 text-xs font-bold transition ${
                          backlogsLabel === opt.label
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setStep(1);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (validateStep(2)) setStep(3);
                    }}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition"
                  >
                    Next: English &amp; Budget
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}

            {/* STEP 3: ENGLISH, BUDGET & PRIOR VISA REFUSALS */}
            {step === 3 && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    8. English Test Status &amp; Score
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {ENGLISH_TESTS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setEnglishTest(t)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          englishTest === t
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  {['IELTS', 'PTE', 'TOEFL', 'Duolingo'].includes(englishTest) && (
                    <input
                      type="text"
                      value={englishScore}
                      onChange={(e) => setEnglishScore(e.target.value)}
                      placeholder={`Enter your ${englishTest} score (e.g. 6.5 or 62)`}
                      className="mt-2.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    9. Funding Source &amp; Total Budget
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {FUNDING_OPTIONS.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFundingSource(f)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          fundingSource === f
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2.5 grid grid-cols-4 gap-2">
                    {BUDGET_OPTIONS.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBudgetRange(b)}
                        className={`rounded-lg py-2 text-xs font-semibold transition ${
                          budgetRange === b
                            ? 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-300'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    10. Any Prior Visa Refusals?
                  </label>
                  <div className="mt-2 flex gap-2">
                    {(['No', 'Yes'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setHasPriorRefusal(opt)}
                        className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                          hasPriorRefusal === opt
                            ? opt === 'Yes'
                              ? 'bg-amber-600 text-white'
                              : 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {hasPriorRefusal === 'Yes' && (
                    <input
                      type="text"
                      value={refusalDetails}
                      onChange={(e) => setRefusalDetails(e.target.value)}
                      placeholder="Optional: Which country & year? (e.g. Canada 2024)"
                      className="mt-2.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  )}
                </div>

                {/* Optional Pro Addition: Resume / Marksheet PDF */}
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-700">
                      Optional: Upload Resume / Latest Marksheet (PDF)
                    </div>
                    {documentFile && (
                      <button
                        type="button"
                        onClick={() => setDocumentFile(null)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Skip if not handy—uploading helps us spot exact subject marks &amp; work dates automatically.
                  </p>
                  {documentFile ? (
                    <div className="mt-2 flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200">
                      <FileText className="h-4 w-4 shrink-0" />
                      <span className="truncate">{documentFile.name}</span>
                    </div>
                  ) : (
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                      <Upload className="h-3.5 w-3.5" />
                      Attach PDF
                      <input
                        type="file"
                        accept=".pdf,.txt"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setStep(2);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analyzing Profile...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Get Instant Readiness Report
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
