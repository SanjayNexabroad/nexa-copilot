import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, MessageSquare, PhoneCall } from 'lucide-react';
import { api } from '../lib/api';
import type { StudentPublicReport } from '../../../shared/types';

export function StudentReportPage() {
  const { token = '' } = useParams<{ token: string }>();
  const [report, setReport] = useState<StudentPublicReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.public.studentReport(token);
        if (active) setReport(res.report);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Report not found');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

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
          <h1 className="font-display text-lg font-bold text-slate-900">Report Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">{error || 'Invalid report link.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {report.logo_url && (
              <img
                src={report.logo_url}
                alt={report.agency_name}
                className="h-7 w-7 rounded-md object-cover ring-1 ring-slate-200"
              />
            )}
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              {report.agency_name}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {report.output_a.readiness_badge}
          </span>
        </div>

        <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">
          {report.student_name}&apos;s {report.target_country} Readiness Summary
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-700">
          {report.output_a.encouraging_summary}
        </p>

        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Profile Checkpoint Alert
              </div>
              <p className="mt-1 text-sm text-amber-900">{report.output_a.minor_gap_alert}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-xl bg-indigo-600 p-5 text-white">
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <PhoneCall className="h-4 w-4" />
            {report.output_a.cta_headline}
          </div>
          <p className="mt-1.5 text-sm text-indigo-100">{report.output_a.cta_subtext}</p>
          {report.branch_whatsapp && (
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={`https://wa.me/${report.branch_whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  `Hi ${report.agency_name}, I reviewed my Nexa Copilot report (${report.student_name}).`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-indigo-700 shadow-xs hover:bg-indigo-50"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                WhatsApp Senior Counselor
              </a>
              <a
                href={`tel:${report.branch_whatsapp}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                Call {report.branch_whatsapp}
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
