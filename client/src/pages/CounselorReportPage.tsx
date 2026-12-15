import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  CheckSquare,
  Copy,
  Globe2,
  Loader2,
  MessageCircleQuestion,
  MessageSquare,
  Phone,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { api } from '../lib/api';
import { RiskBadge } from '../components/RiskBadge';
import type { CounselorPrivateReport } from '../../../shared/types';

export function CounselorReportPage() {
  const { token = '' } = useParams<{ token: string }>();
  const [report, setReport] = useState<CounselorPrivateReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.public.counselorReport(token);
        if (active) setReport(res.report);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Cheat sheet not found');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const copyValue = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="font-display text-lg font-bold text-slate-900">
            Counselor Cheat Sheet Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-600">{error || 'Invalid private URL.'}</p>
        </div>
      </div>
    );
  }

  const { output_b } = report;
  const cleanPhone = report.phone_whatsapp.replace(/[^0-9]/g, '');
  const studentFirstName = report.student_name.trim().split(/\s+/)[0] || report.student_name;
  const generalGreeting = `Hi ${studentFirstName}, thanks for completing your study abroad readiness check with ${report.agency_name}. Do you have a few minutes to connect?`;

  const crmClipboardText = [
    `Name: ${report.student_name}`,
    `Phone/WhatsApp: ${report.phone_whatsapp}`,
    `Target Country: ${report.target_country}`,
    `Target Course: ${report.target_course_level || 'N/A'}`,
    `Qualification: ${report.highest_qualification}`,
    `Score: ${report.percentage_cgpa}`,
    `Passing Year & Activity: ${report.year_of_passing} (${report.gap_activity || 'N/A'})`,
    `Backlogs: ${report.backlogs_label || report.backlogs}`,
    `English: ${report.english_status || report.english_status_budget}`,
    `Budget & Funding: ${report.budget_funding || 'N/A'}`,
    `Prior Visa Refusal: ${report.prior_visa_refusal || 'No'}`,
    `AI Risk: ${output_b.risk_level} (${output_b.visa_risk_score}/100)`,
  ].join('\n');

  const fullScriptCopyText = [
    `Opening Hook:\n${output_b.opening_counseling_script}`,
    ...(output_b.point_by_point_script || []).map(
      (s) => `\n${s.stage} (${s.key_point_to_highlight}):\n${s.exact_script}`,
    ),
  ].join('\n');

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                <span>{report.agency_name}</span>
                <span>·</span>
                <span>Expert Counselor Cheat Sheet</span>
              </div>
              <h1 className="mt-1.5 font-display text-2xl font-extrabold text-slate-900">
                {report.student_name} — {report.target_country}
              </h1>
              <p className="mt-1 text-sm text-slate-600">{output_b.profile_snapshot}</p>
            </div>

            <div className="flex flex-col items-start gap-2 sm:items-end">
              <RiskBadge
                level={output_b.risk_level}
                score={output_b.visa_risk_score}
                readinessScore={output_b.readiness_score}
              />
              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${report.phone_whatsapp}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call {report.phone_whatsapp}
                </a>
                <a
                  href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(generalGreeting)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
                <button
                  onClick={() => void copyValue(crmClipboardText, 'crm-copy')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedKey === 'crm-copy' ? 'Copied for CRM!' : 'Copy Details for CRM'}
                </button>
              </div>
            </div>
          </div>

          {output_b.risk_score_explanation && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Readiness &amp; Risk Breakdown:</span>{' '}
              {output_b.risk_score_explanation}
            </div>
          )}

          {output_b.budget_math_summary && (
            <div
              className={`mt-2.5 rounded-lg border px-3.5 py-2 text-xs font-medium ${
                output_b.budget_math_summary.toLowerCase().includes('shortfall')
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              <span className="font-bold">INR Cost vs. Budget Check:</span>{' '}
              {output_b.budget_math_summary}
            </div>
          )}

          {/* 10-Field Raw Data Grid */}
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-4">
            <div>
              <span className="text-slate-500">Target Course &amp; Level</span>
              <div className="mt-0.5 font-semibold text-slate-900">
                {report.target_course_level || 'Not specified'}
              </div>
            </div>
            <div>
              <span className="text-slate-500">Qualification &amp; Stream</span>
              <div className="mt-0.5 font-semibold text-slate-900">
                {report.highest_qualification}
              </div>
            </div>
            <div>
              <span className="text-slate-500">Percentage / CGPA</span>
              <div className="mt-0.5 font-semibold text-slate-900">{report.percentage_cgpa}</div>
            </div>
            <div>
              <span className="text-slate-500">Total Backlogs</span>
              <div className="mt-0.5 font-semibold text-slate-900">
                {report.backlogs_label || report.backlogs}
              </div>
            </div>
            <div>
              <span className="text-slate-500">Passing Year &amp; Activity</span>
              <div className="mt-0.5 font-semibold text-slate-900">
                {report.year_of_passing}
                {report.gap_activity ? ` · ${report.gap_activity}` : ''}
              </div>
            </div>
            <div>
              <span className="text-slate-500">English Status</span>
              <div className="mt-0.5 font-semibold text-slate-900">
                {report.english_status || report.english_status_budget}
              </div>
            </div>
            <div>
              <span className="text-slate-500">Budget &amp; Funding</span>
              <div className="mt-0.5 font-semibold text-slate-900">
                {report.budget_funding || 'See English/Budget'}
              </div>
            </div>
            <div>
              <span className="text-slate-500">Prior Visa Refusals</span>
              <div
                className={`mt-0.5 font-semibold ${
                  report.prior_visa_refusal?.toLowerCase().startsWith('yes')
                    ? 'text-rose-700'
                    : 'text-slate-900'
                }`}
              >
                {report.prior_visa_refusal || 'No'}
              </div>
            </div>
          </div>

          {report.document_excerpt && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              <div className="font-bold text-slate-800">
                Extracted Resume / Marksheet Highlights
              </div>
              <p className="mt-1 line-clamp-4 leading-relaxed">{report.document_excerpt}</p>
            </div>
          )}
        </div>

        {/* Multi-Country Comparison (When Student Selected "Not Sure / Open to Suggestions") */}
        {output_b.multi_country_comparison && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe2 className="h-5 w-5 text-emerald-700" />
                <h2 className="font-display text-base font-bold text-emerald-950">
                  Multi-Country Profile Match &amp; Country Comparison Script
                </h2>
              </div>
              <button
                onClick={() =>
                  void copyValue(
                    output_b.multi_country_comparison!.country_pitch_script,
                    'country-pitch',
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-300 hover:bg-emerald-100"
              >
                <Copy className="h-3 w-3" />
                {copiedKey === 'country-pitch' ? 'Copied Pitch!' : 'Copy Country Pitch'}
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-300 bg-white p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  #1 Best-Fit Country (Highest Visa Fit &amp; Commission)
                </div>
                <div className="mt-1 font-display text-lg font-extrabold text-slate-900">
                  Recommend {output_b.multi_country_comparison.best_fit_country} First
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {output_b.multi_country_comparison.best_fit_reason}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                  #2 Backup Country Option
                </div>
                <div className="mt-1 font-display text-lg font-extrabold text-slate-900">
                  {output_b.multi_country_comparison.backup_country}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {output_b.multi_country_comparison.backup_reason}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-white p-4 ring-1 ring-emerald-200">
              <div className="text-xs font-bold text-emerald-900">
                Ready-to-Use 3-Sentence Country Pitch Script
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                &ldquo;{output_b.multi_country_comparison.country_pitch_script}&rdquo;
              </p>
            </div>
          </div>
        )}

        {/* Senior Red-Flag Alerts (Hidden Rejection Triggers) */}
        {output_b.senior_red_flag_alerts && output_b.senior_red_flag_alerts.length > 0 && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              <h2 className="font-display text-base font-bold text-rose-950">
                Hidden Rejection Triggers Detected (Don&apos;t Make These Rookie Mistakes)
              </h2>
            </div>
            <div className="mt-4 space-y-3">
              {output_b.senior_red_flag_alerts.map((alert, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-rose-200 bg-white p-4 text-xs"
                >
                  <div className="font-bold text-rose-800">Trigger: {alert.trigger}</div>
                  <div className="mt-1.5 text-slate-600">
                    <span className="font-semibold text-slate-800">What a fresher misses:</span>{' '}
                    {alert.fresher_mistake}
                  </div>
                  <div className="mt-2 rounded-lg bg-indigo-50 p-2.5 text-indigo-950">
                    <span className="font-semibold text-indigo-700">What to say instead:</span>{' '}
                    {alert.senior_counselor_move}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live Country Visa & Policy Brief */}
        {output_b.country_visa_brief && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe2 className="h-5 w-5 text-indigo-600" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Live {output_b.country_visa_brief.country} Visa &amp; Policy Reference (
                  {output_b.country_visa_brief.visa_route})
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                Rules synced: {output_b.country_visa_brief.rules_last_updated}
              </span>
            </div>

            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3.5">
                <div className="font-bold text-slate-800">Financial Proof Rule</div>
                <p className="mt-1 leading-relaxed text-slate-600">
                  {output_b.country_visa_brief.financial_proof_rule}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5">
                <div className="font-bold text-slate-800">Post-Study Work Rights</div>
                <p className="mt-1 leading-relaxed text-slate-600">
                  {output_b.country_visa_brief.post_study_work_rights}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5">
                <div className="font-bold text-slate-800">Part-Time Work &amp; Dependents</div>
                <p className="mt-1 leading-relaxed text-slate-600">
                  <strong>Work:</strong> {output_b.country_visa_brief.part_time_work_limit}
                  <br />
                  <strong>Dependents:</strong> {output_b.country_visa_brief.dependents_policy}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50/70 p-3.5 border border-amber-100">
                <div className="font-bold text-amber-900">Credibility / Visa Interview Triggers</div>
                <p className="mt-1 leading-relaxed text-amber-900">
                  {output_b.country_visa_brief.credibility_interview_triggers}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 3-Sentence Opening Hook */}
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-indigo-950">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              3-Sentence Opening Call Hook
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => void copyValue(output_b.opening_counseling_script, 'hook')}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
              >
                <Copy className="h-3 w-3" />
                {copiedKey === 'hook' ? 'Copied Hook!' : 'Copy Hook'}
              </button>
              {output_b.point_by_point_script && output_b.point_by_point_script.length > 0 && (
                <button
                  onClick={() => void copyValue(fullScriptCopyText, 'full-script')}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Copy className="h-3 w-3" />
                  {copiedKey === 'full-script' ? 'Copied Full Playbook!' : 'Copy Full Script'}
                </button>
              )}
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-indigo-950">
            &ldquo;{output_b.opening_counseling_script}&rdquo;
          </p>
        </div>

        {/* Point-by-Point Detailed Counseling Playbook */}
        {output_b.point_by_point_script && output_b.point_by_point_script.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="h-5 w-5 text-indigo-600" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Point-by-Point Counseling Script (Speak Like a Senior Expert)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Follow these 5 stages in order—each highlights the exact point to cover and what to say word-for-word.
            </p>

            <div className="mt-4 space-y-3.5">
              {output_b.point_by_point_script.map((step, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold uppercase tracking-wider text-indigo-700">
                      {step.stage}
                    </span>
                    <button
                      onClick={() => void copyValue(step.exact_script, `stage-${i}`)}
                      className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedKey === `stage-${i}` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-800">
                    Highlight: {step.key_point_to_highlight}
                  </div>
                  <p className="mt-2 rounded-lg bg-white p-3 text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200/70">
                    {step.exact_script}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Matched Partner Universities */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-indigo-600" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Top Matched Partner Universities (From Your Excel Sheet)
            </h2>
          </div>

          {output_b.matched_partner_universities.length === 0 ? (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950">
              {output_b.no_match_guidance ||
                'No compatible partner university matched this exact level & stream in your uploaded Excel sheet.'}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {output_b.matched_partner_universities.map((u, idx) => (
                <div
                  key={`${u.university_name}-${idx}`}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-slate-900">
                          {u.university_name}
                        </span>
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                          {u.commission_tier}
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          {u.match_confidence}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{u.match_rationale}</p>
                      {(u.annual_tuition_fee || u.initial_deposit || u.moi_accepted || u.key_streams) && (
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-600">
                          {u.key_streams && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5">
                              Streams: {u.key_streams}
                            </span>
                          )}
                          {u.annual_tuition_fee && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5">
                              Tuition: {u.annual_tuition_fee}
                            </span>
                          )}
                          {u.initial_deposit && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5">
                              Deposit: {u.initial_deposit}
                            </span>
                          )}
                          {u.moi_accepted && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5">
                              MOI: {u.moi_accepted}
                            </span>
                          )}
                        </div>
                      )}
                      {u.special_notes && (
                        <p className="mt-1.5 text-[11px] font-medium text-amber-800">
                          Note: {u.special_notes}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-xs font-medium text-slate-500 sm:text-right">
                      <div>
                        {u.country} · {u.course_level}
                      </div>
                      <div>Intake: {u.intake}</div>
                    </div>
                  </div>
                  {u.counselor_pitch_angle && (
                    <div className="mt-2.5 rounded-lg bg-indigo-50/50 px-3 py-2 text-xs text-indigo-950">
                      <span className="font-semibold">How to pitch:</span>{' '}
                      {u.counselor_pitch_angle}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Exact Issues & Exact Fixes / Upsells */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-rose-600" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Exact Academic / Gap / Visa Issues
              </h2>
            </div>
            <div className="mt-4 space-y-3">
              {output_b.exact_issues.map((issue, i) => (
                <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">{issue.category}</span>
                    <RiskBadge level={issue.severity} />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{issue.detail}</p>
                  {issue.visa_officer_impact && (
                    <p className="mt-1.5 text-[11px] text-rose-700">
                      <strong>Visa Officer View:</strong> {issue.visa_officer_impact}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-emerald-600" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Exact Fixes, Docs &amp; Revenue Upsells
              </h2>
            </div>
            <div className="mt-4 space-y-3">
              {output_b.exact_fixes_and_upsells.map((fix, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5"
                >
                  <div className="text-xs font-semibold text-slate-900">{fix.action_item}</div>
                  {fix.required_documents && fix.required_documents.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {fix.required_documents.map((doc, j) => (
                        <li
                          key={j}
                          className="flex items-center gap-1.5 text-[11px] text-slate-700"
                        >
                          <CheckSquare className="h-3 w-3 shrink-0 text-emerald-600" />
                          {doc}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    <AlertTriangle className="h-3 w-3" />
                    Upsell: {fix.upsell_opportunity}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Common Objections & Expert Rebuttals */}
        {output_b.common_objections_and_rebuttals &&
          output_b.common_objections_and_rebuttals.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <MessageCircleQuestion className="h-5 w-5 text-amber-600" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Likely Student / Parent Objections &amp; Word-for-Word Rebuttals
                </h2>
              </div>
              <div className="mt-4 space-y-3">
                {output_b.common_objections_and_rebuttals.map((obj, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 p-4">
                    <div className="text-xs font-bold text-slate-900">
                      Objection: {obj.likely_objection}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                      <span className="font-semibold text-indigo-700">Expert Rebuttal:</span>{' '}
                      {obj.expert_rebuttal}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
