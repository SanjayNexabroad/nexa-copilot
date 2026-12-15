import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white font-display font-bold shadow-sm">
              N
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">
                Nexa Copilot
              </span>
              <span className="ml-2 hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 sm:inline-block">
                B2B Study Abroad SaaS
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              Agency Login
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
            >
              Start 5-Min Setup
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-22">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/70 px-3.5 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Built Exclusively for Study Abroad Consultancies
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Turn Every Walk-In &amp; QR Inquiry into a Ready-to-Close Counseling Session
            </h1>

            <p className="mt-5 text-lg leading-relaxed text-slate-600">
              Nexa Copilot is your AI Student Gap Analyzer &amp; Counselor Cheat Sheet. Match
              incoming inquiries to your high-commission partner universities, hand off to a
              counselor in one click, and keep managing inside your existing CRM.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-base font-semibold text-white shadow-md hover:bg-indigo-700 transition"
              >
                Create Agency Admin Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Sign In to Dashboard
              </Link>
            </div>

            <p className="mt-4 text-xs font-medium text-slate-500">
              1 Admin Login · Zero Counselor Passwords · Zero Student Logins · Strict Post-Handoff Cutoff
            </p>
          </div>

          <div className="mt-16 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
                1. Upload Partner Excel
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Download our 9-column template, upload your partner university criteria &amp;
                commission tiers, and add counselor WhatsApp/email contacts.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <QrCode className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
                2. QR &amp; 8-Field Intake
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Students scan your desk QR or link, submit 8 quick details, and get an encouraging
                readiness summary (with university names withheld).
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <UserCheck className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
                3. 1-Click Counselor Handoff
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Click &ldquo;Assign to Counselor&rdquo;. We send the private cheat sheet—visa risk
                score, exact fixes, partner matches, and 3-sentence opening script.
              </p>
            </div>
          </div>

          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
                  <ShieldCheck className="h-4 w-4" />
                  Strict System Cutoff Guarantee
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                  Zero CRM Bloat. Built to Feed Your Existing Workflow.
                </h3>
                <p className="mt-2 text-sm text-slate-600">
                  Nexa Copilot stops the moment a lead is assigned and delivered to a counselor. No
                  pipelines, no follow-up reminders, and no extra logins for your counseling team.
                </p>
              </div>
              <ul className="space-y-2.5 text-sm font-medium text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  100% Private Partner University Matching
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Automated WhatsApp &amp; Email Handoff Alerts
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Dual Output Isolation (Student vs. Counselor)
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
