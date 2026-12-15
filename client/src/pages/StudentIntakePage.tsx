import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  GraduationCap,
  Loader2,
  PhoneCall,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import type { OutputA } from '../../../shared/types';

const COUNTRIES = ['UK', 'Canada', 'Australia', 'USA', 'Germany', 'Ireland', 'New Zealand'];
const QUALIFICATIONS = [
  '12th / High School',
  "Bachelor's Degree",
  "Master's Degree",
  'Diploma / Associate',
];
const QUICK_ENGLISH_PRESETS = [
  'IELTS 6.5 | Budget 25L',
  'IELTS 6.0 | Budget 20L',
  'PTE 60 | Budget 22L',
  'Not Taken Yet | Budget 20L',
  'MOI Waiver | Needs Education Loan',
];

export function StudentIntakePage() {
  const { agency_slug = '' } = useParams<{ agency_slug: string }>();
  const [agencyName, setAgencyName] = useState('');
  const [loadingAgency, setLoadingAgency] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // 8-Field Intake State
  const [name, setName] = useState('');
  const [phoneWhatsapp, setPhoneWhatsapp] = useState('');
  const [targetCountry, setTargetCountry] = useState('UK');
  const [highestQualification, setHighestQualification] = useState("Bachelor's Degree");
  const [percentageCgpa, setPercentageCgpa] = useState('');
  const [yearOfPassing, setYearOfPassing] = useState('2024');
  const [backlogs, setBacklogs] = useState('0');
  const [englishStatusBudget, setEnglishStatusBudget] = useState('');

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
        if (active) setAgencyName(res.agency.name);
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.public.submitIntake(agency_slug, {
        name,
        phone_whatsapp: phoneWhatsapp,
        target_country: targetCountry,
        highest_qualification: highestQualification,
        percentage_cgpa: percentageCgpa,
        year_of_passing: Number(yearOfPassing),
        backlogs: Number(backlogs),
        english_status_budget: englishStatusBudget,
      });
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
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                {agencyName}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {result.output_a.readiness_badge}
              </span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">
              Your {targetCountry} Study Readiness Summary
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
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            <GraduationCap className="h-4 w-4" />
            {agencyName}
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Instant Study Abroad Eligibility Check
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Takes 45 seconds · Get your preliminary readiness summary instantly.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {error && (
            <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 1. Name */}
            <div>
              <label className="block text-sm font-medium text-slate-700">1. Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {/* 2. Phone / WhatsApp */}
            <div>
              <label className="block text-sm font-medium text-slate-700">
                2. Phone / WhatsApp Number
              </label>
              <input
                type="tel"
                required
                value={phoneWhatsapp}
                onChange={(e) => setPhoneWhatsapp(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* 3. Target Country */}
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  3. Target Country
                </label>
                <select
                  value={targetCountry}
                  onChange={(e) => setTargetCountry(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Highest Qualification */}
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  4. Highest Qualification
                </label>
                <select
                  value={highestQualification}
                  onChange={(e) => setHighestQualification(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {QUALIFICATIONS.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {/* 5. Percentage / CGPA */}
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  5. Percentage / CGPA
                </label>
                <input
                  type="text"
                  required
                  value={percentageCgpa}
                  onChange={(e) => setPercentageCgpa(e.target.value)}
                  placeholder="e.g. 72% or 7.6 CGPA"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* 6. Year of Passing */}
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  6. Year of Passing
                </label>
                <input
                  type="number"
                  required
                  min={1995}
                  max={new Date().getFullYear() + 1}
                  value={yearOfPassing}
                  onChange={(e) => setYearOfPassing(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* 7. Backlogs */}
              <div>
                <label className="block text-sm font-medium text-slate-700">7. Backlogs</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={50}
                  value={backlogs}
                  onChange={(e) => setBacklogs(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {/* 8. English Test Status / Budget */}
            <div>
              <label className="block text-sm font-medium text-slate-700">
                8. English Test Status &amp; Budget
              </label>
              <input
                type="text"
                required
                value={englishStatusBudget}
                onChange={(e) => setEnglishStatusBudget(e.target.value)}
                placeholder="e.g. IELTS 6.5 | Budget 25L INR (or Not Taken)"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_ENGLISH_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setEnglishStatusBudget(preset)}
                    className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Your Profile...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Get Instant Readiness Summary
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
