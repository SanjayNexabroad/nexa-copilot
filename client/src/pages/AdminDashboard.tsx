import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe2,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { RiskBadge } from '../components/RiskBadge';
import type {
  Agency,
  AgencyUpsellServices,
  Counselor,
  PartnerUniversity,
  StudentReportAdminRow,
  VisaRule,
} from '../../../shared/types';

type TabKey = 'leads' | 'partners' | 'setup' | 'rules';

interface HandoffReceipt {
  leadName: string;
  counselorName: string;
  counselorReportUrl: string;
  whatsappStatus: string;
  emailStatus: string;
  whatsappDeepLink: string;
}

export function AdminDashboard() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>('leads');
  const [loading, setLoading] = useState(true);
  const [agency, setAgency] = useState<Agency | null>(null);
  const [intakeUrl, setIntakeUrl] = useState('');
  const [leads, setLeads] = useState<StudentReportAdminRow[]>([]);
  const [partners, setPartners] = useState<PartnerUniversity[]>([]);
  const [counselors, setCounselors] = useState<Counselor[]>([]);
  const [visaRules, setVisaRules] = useState<VisaRule[]>([]);
  const [syncingRules, setSyncingRules] = useState(false);
  const [rulesMessage, setRulesMessage] = useState('');
  const [upsellServices, setUpsellServices] = useState<AgencyUpsellServices>({
    ielts_coaching: true,
    education_loan: true,
    sop_visa_docs: true,
    foreign_language: false,
  });
  const [savingServices, setSavingServices] = useState(false);
  const [servicesSavedMsg, setServicesSavedMsg] = useState('');
  const [qrPng, setQrPng] = useState('');

  // Form states
  const [selectedCounselorByLead, setSelectedCounselorByLead] = useState<Record<string, string>>({});
  const [assigningLeadId, setAssigningLeadId] = useState<string | null>(null);
  const [handoffReceipt, setHandoffReceipt] = useState<HandoffReceipt | null>(null);

  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [excelMessage, setExcelMessage] = useState('');

  const [cName, setCName] = useState('');
  const [cWhatsapp, setCWhatsapp] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [addingCounselor, setAddingCounselor] = useState(false);

  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      setError('');
      const [overviewRes, leadsRes, partnersRes, counselorsRes, qrRes, rulesRes] = await Promise.all([
        api.agency.overview(),
        api.agency.leads(),
        api.agency.partners(),
        api.agency.counselors(),
        api.agency.qr(),
        api.agency.visaRules(),
      ]);

      setAgency(overviewRes.agency);
      if (overviewRes.agency.upsell_services) {
        setUpsellServices(overviewRes.agency.upsell_services);
      }
      setIntakeUrl(overviewRes.intakeUrl);
      setLeads(leadsRes.leads);
      setPartners(partnersRes.universities);
      setCounselors(counselorsRes.counselors);
      setQrPng(qrRes.pngDataUrl);
      setVisaRules(rulesRes.rules);

      if (counselorsRes.counselors.length > 0) {
        setSelectedCounselorByLead((prev) => {
          const next = { ...prev };
          for (const lead of leadsRes.leads) {
            if (!next[lead.id]) {
              next[lead.id] = counselorsRes.counselors[0].id;
            }
          }
          return next;
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load dashboard';
      if (msg.toLowerCase().includes('unauthorized')) {
        navigate('/login');
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const copyText = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleLogout = async () => {
    await api.auth.logout();
    navigate('/login');
  };

  const handleExcelUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setExcelMessage('');
    setUploadingExcel(true);
    try {
      const res = await api.agency.uploadPartners(file);
      setPartners(res.universities);
      setExcelMessage(
        `Saved ${res.insertedCount} partner universities to Neon.${
          res.skippedRows > 0 ? ` (${res.skippedRows} blank/incomplete rows skipped)` : ''
        }`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Excel upload failed');
    } finally {
      setUploadingExcel(false);
      e.target.value = '';
    }
  };

  const handleAddCounselor = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setAddingCounselor(true);
    try {
      const res = await api.agency.addCounselor({
        name: cName,
        whatsapp: cWhatsapp,
        email: cEmail,
      });
      const updated = [...counselors, res.counselor];
      setCounselors(updated);
      setCName('');
      setCWhatsapp('');
      setCEmail('');
      setSelectedCounselorByLead((prev) => {
        const next = { ...prev };
        for (const lead of leads) {
          if (!next[lead.id]) next[lead.id] = res.counselor.id;
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add counselor');
    } finally {
      setAddingCounselor(false);
    }
  };

  const handleDeleteCounselor = async (id: string) => {
    try {
      await api.agency.deleteCounselor(id);
      setCounselors((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete counselor');
    }
  };

  const handleSyncVisaRules = async () => {
    setError('');
    setRulesMessage('');
    setSyncingRules(true);
    try {
      const res = await api.agency.refreshVisaRules();
      setVisaRules(res.rules);
      setRulesMessage(`Synced ${res.updatedCount} country visa policies (${res.source}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync country visa rules');
    } finally {
      setSyncingRules(false);
    }
  };

  const handleToggleService = async (key: keyof AgencyUpsellServices) => {
    const next = { ...upsellServices, [key]: !upsellServices[key] };
    setUpsellServices(next);
    setSavingServices(true);
    setServicesSavedMsg('');
    try {
      await api.agency.updateServices(next);
      setServicesSavedMsg('Saved');
      setTimeout(() => setServicesSavedMsg(''), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update services');
    } finally {
      setSavingServices(false);
    }
  };

  const handleAssignLead = async (lead: StudentReportAdminRow) => {
    const counselorId = selectedCounselorByLead[lead.id];
    if (!counselorId) {
      setError('Please add and select a counselor before assigning.');
      setTab('setup');
      return;
    }

    setError('');
    setAssigningLeadId(lead.id);
    try {
      const res = await api.agency.assignLead(lead.id, counselorId);
      setLeads((prev) => prev.map((row) => (row.id === lead.id ? res.lead : row)));
      setHandoffReceipt({
        leadName: res.lead.student_name,
        counselorName: res.lead.assigned_counselor_name || 'Counselor',
        counselorReportUrl: res.counselorReportUrl,
        whatsappStatus: res.notification.whatsappStatus,
        emailStatus: res.notification.emailStatus,
        whatsappDeepLink: res.notification.whatsappDeepLink,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed');
    } finally {
      setAssigningLeadId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  const unassignedCount = leads.filter((l) => l.status === 'Unassigned').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-display font-bold text-white">
              N
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold text-slate-900">
                  {agency?.name || 'Agency Console'}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  Admin
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Nexa Copilot · Strict Cutoff Handoff Console
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {intakeUrl && (
              <Link
                to={`/${agency?.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Open Student Form
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
            <button
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        {/* 5-Minute Onboarding Checklist Banner if setup incomplete */}
        {(partners.length === 0 || counselors.length === 0) && (
          <div className="no-print mb-6 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 sm:p-5">
            <h2 className="font-display text-sm font-bold text-indigo-950">
              Complete Your 5-Minute Agency Setup
            </h2>
            <div className="mt-2.5 flex flex-wrap gap-3 text-xs font-medium">
              <button
                onClick={() => setTab('partners')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                  partners.length > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-white text-indigo-700 ring-1 ring-indigo-300'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {partners.length > 0
                  ? `${partners.length} Partner Universities Uploaded`
                  : '1. Upload Partner University Excel'}
              </button>
              <button
                onClick={() => setTab('setup')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                  counselors.length > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-white text-indigo-700 ring-1 ring-indigo-300'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {counselors.length > 0
                  ? `${counselors.length} Counselor(s) Added`
                  : '2. Add Counselor Contacts & Download QR'}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="no-print mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {handoffReceipt && (
          <div className="no-print mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2 font-display text-sm font-bold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Handoff Complete — {handoffReceipt.leadName} assigned to{' '}
                  {handoffReceipt.counselorName}
                </div>
                <p className="mt-1 text-xs text-emerald-800">
                  Strict system cutoff reached. WhatsApp: {handoffReceipt.whatsappStatus} · Email:{' '}
                  {handoffReceipt.emailStatus}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={handoffReceipt.whatsappDeepLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Send via WhatsApp
                </a>
                <button
                  onClick={() =>
                    void copyText(handoffReceipt.counselorReportUrl, 'handoff-link')
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedKey === 'handoff-link' ? 'Copied Link!' : 'Copy Counselor Link'}
                </button>
                <a
                  href={handoffReceipt.counselorReportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  Preview Output B
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="no-print mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            onClick={() => setTab('leads')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'leads'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            Incoming Leads
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                tab === 'leads'
                  ? 'bg-indigo-500 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {unassignedCount} unassigned
            </span>
          </button>

          <button
            onClick={() => setTab('partners')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'partners'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Partner Universities ({partners.length})
          </button>

          <button
            onClick={() => setTab('setup')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'setup'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <QrCode className="h-4 w-4" />
            Counselors &amp; QR Kit ({counselors.length})
          </button>

          <button
            onClick={() => setTab('rules')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'rules'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <Globe2 className="h-4 w-4" />
            Country Visa Rules ({visaRules.length})
          </button>
        </div>

        {/* TAB 1: LEADS TABLE (Strict Cutoff) */}
        {tab === 'leads' && (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h1 className="font-display text-lg font-bold text-slate-900">
                  Incoming Student Inquiries
                </h1>
                <p className="text-xs text-slate-500">
                  Assign each lead to a counselor to deliver Output B. Nexa Copilot stops at assignment.
                </p>
              </div>
              {intakeUrl && (
                <button
                  onClick={() => void copyText(intakeUrl, 'top-intake')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedKey === 'top-intake' ? 'Copied Form URL!' : 'Copy Student Intake URL'}
                </button>
              )}
            </div>

            {leads.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="text-sm font-medium text-slate-700">No student inquiries yet.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Share your public link or print your desk QR code from the Counselors &amp; QR Kit tab.
                </p>
                {intakeUrl && (
                  <Link
                    to={`/${agency?.slug}`}
                    target="_blank"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Open Public Intake Form
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Name</th>
                      <th className="px-5 py-3">Country</th>
                      <th className="px-5 py-3">Risk Level</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Handoff Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {leads.map((lead) => (
                      <tr key={lead.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{lead.student_name}</div>
                          <div className="text-xs text-slate-500">{lead.phone_whatsapp}</div>
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-700">
                          {lead.target_country}
                        </td>
                        <td className="px-5 py-3.5">
                          <RiskBadge level={lead.risk_level} score={lead.visa_risk_score} />
                        </td>
                        <td className="px-5 py-3.5">
                          {lead.status === 'Assigned' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Assigned to {lead.assigned_counselor_name || 'Counselor'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {lead.status === 'Unassigned' ? (
                            counselors.length > 0 ? (
                              <div className="inline-flex items-center gap-2">
                                <select
                                  value={selectedCounselorByLead[lead.id] || ''}
                                  onChange={(e) =>
                                    setSelectedCounselorByLead((prev) => ({
                                      ...prev,
                                      [lead.id]: e.target.value,
                                    }))
                                  }
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                                >
                                  {counselors.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => void handleAssignLead(lead)}
                                  disabled={assigningLeadId === lead.id}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
                                >
                                  {assigningLeadId === lead.id && (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  )}
                                  Assign to{' '}
                                  {counselors.find((c) => c.id === selectedCounselorByLead[lead.id])
                                    ?.name || 'Counselor'}
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setTab('setup')}
                                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                              >
                                + Add counselor to assign
                              </button>
                            )
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <Link
                                to={`/c/${lead.counselor_token}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                View Output B
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PARTNER UNIVERSITIES EXCEL */}
        {tab === 'partners' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Partner University Excel Sheet
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Upload your agency&apos;s partner criteria &amp; commission tiers. Uploading a new
                    sheet replaces your current active list in Neon.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <a
                    href="/api/agency/template"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Download className="h-4 w-4" />
                    Download Excel Template
                  </a>

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition">
                    {uploadingExcel ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    Upload Excel / CSV
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleExcelUpload}
                      disabled={uploadingExcel}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {excelMessage && (
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  {excelMessage}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              {partners.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-slate-500">
                  No partner universities uploaded yet. Download our template above, fill your
                  partners, and upload it here.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3.5 py-3">University Name</th>
                        <th className="px-3.5 py-3">Country</th>
                        <th className="px-3.5 py-3">Level &amp; Streams</th>
                        <th className="px-3.5 py-3">Non-Rel OK</th>
                        <th className="px-3.5 py-3">Min %</th>
                        <th className="px-3.5 py-3">Backlogs</th>
                        <th className="px-3.5 py-3">IELTS / PTE</th>
                        <th className="px-3.5 py-3">MOI</th>
                        <th className="px-3.5 py-3">Gap</th>
                        <th className="px-3.5 py-3">Tuition / Deposit</th>
                        <th className="px-3.5 py-3">Commission</th>
                        <th className="px-3.5 py-3">Intakes &amp; Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {partners.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-3.5 py-3 font-semibold text-slate-900">
                            {u.university_name}
                          </td>
                          <td className="px-3.5 py-3 text-slate-700">{u.country}</td>
                          <td className="px-3.5 py-3 text-slate-600">
                            <div className="font-medium text-slate-800">{u.course_level}</div>
                            <div className="text-[11px] text-slate-500">{u.key_streams}</div>
                          </td>
                          <td className="px-3.5 py-3 text-slate-700">{u.non_relevant_bg_ok}</td>
                          <td className="px-3.5 py-3 text-slate-700">{u.min_percentage}%</td>
                          <td className="px-3.5 py-3 text-slate-700">{u.max_backlogs}</td>
                          <td className="px-3.5 py-3 text-slate-700">
                            {u.min_ielts} / {u.min_pte}
                          </td>
                          <td className="px-3.5 py-3 text-slate-700">{u.moi_accepted}</td>
                          <td className="px-3.5 py-3 text-slate-700">{u.max_study_gap}y</td>
                          <td className="px-3.5 py-3 text-slate-700">
                            <div>{u.annual_tuition_fee || '—'}</div>
                            <div className="text-[11px] text-slate-500">
                              Dep: {u.initial_deposit || '—'}
                            </div>
                          </td>
                          <td className="px-3.5 py-3">
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                              {u.commission_tier}
                            </span>
                          </td>
                          <td className="px-3.5 py-3 text-slate-600 max-w-xs">
                            <div className="font-medium text-slate-700">{u.intake}</div>
                            {u.special_notes && (
                              <div className="text-[11px] text-amber-700">{u.special_notes}</div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: COUNSELORS & QR KIT */}
        {tab === 'setup' && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Counselor Contacts (Zero Passwords) */}
            <div className="no-print rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-600" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Counselor Contacts
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                WhatsApp &amp; email only—counselors never need passwords or user accounts.
              </p>

              <form onSubmit={handleAddCounselor} className="mt-5 grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Counselor Name"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={cWhatsapp}
                  onChange={(e) => setCWhatsapp(e.target.value)}
                  placeholder="WhatsApp (+91...)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={cEmail}
                  onChange={(e) => setCEmail(e.target.value)}
                  placeholder="Email"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={addingCounselor}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {addingCounselor ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Add Counselor
                </button>
              </form>

              <div className="mt-5 divide-y divide-slate-200">
                {counselors.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No counselors added yet.
                  </p>
                ) : (
                  counselors.map((c) => (
                    <div key={c.id} className="flex items-center justify-between py-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500">
                          {c.whatsapp} · {c.email}
                        </div>
                      </div>
                      <button
                        onClick={() => void handleDeleteCounselor(c.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                        title="Remove counselor"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Agency Upsell / Service Menu (4 Checkboxes) */}
              <div className="mt-6 border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Agency Upsell / Service Menu
                    </h3>
                    <p className="text-xs text-slate-500">
                      AI only instructs counselors to pitch the services your branch offers.
                    </p>
                  </div>
                  {(savingServices || servicesSavedMsg) && (
                    <span className="text-xs font-semibold text-emerald-600">
                      {savingServices ? 'Saving...' : servicesSavedMsg}
                    </span>
                  )}
                </div>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {[
                    { key: 'ielts_coaching' as const, label: 'In-House IELTS / PTE Coaching' },
                    { key: 'education_loan' as const, label: 'Education Loan Assistance' },
                    { key: 'sop_visa_docs' as const, label: 'SOP / Visa Documentation Services' },
                    { key: 'foreign_language' as const, label: 'German / Foreign Language Classes' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <input
                        type="checkbox"
                        checked={upsellServices[item.key]}
                        onChange={() => void handleToggleService(item.key)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      {item.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Printable QR Code & Intake URL */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="no-print flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Agency QR Code &amp; Public Intake Link
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Place at your reception desk or link from Instagram/WhatsApp.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  {agency?.name}
                </div>
                <h3 className="mt-1 font-display text-base font-bold text-slate-900">
                  Instant Study Abroad Eligibility Check
                </h3>
                {qrPng && (
                  <img
                    src={qrPng}
                    alt="Agency Intake QR Code"
                    className="mt-4 h-48 w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-sm"
                  />
                )}
                <p className="mt-3 text-xs font-medium text-slate-600">
                  Scan QR or visit: <span className="font-semibold text-slate-900">{intakeUrl}</span>
                </p>
              </div>

              <div className="no-print mt-5 flex flex-wrap gap-2.5">
                <button
                  onClick={() => void copyText(intakeUrl, 'qr-url')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedKey === 'qr-url' ? 'Copied Link!' : 'Copy Public URL'}
                </button>
                {qrPng && (
                  <a
                    href={qrPng}
                    download={`${agency?.slug || 'agency'}-nexa-qr.png`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download QR PNG
                  </a>
                )}
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Poster
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: LIVE COUNTRY VISA RULES (AUTO-SYNCED) */}
        {tab === 'rules' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Global Country Visa &amp; Policy Rules
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Auto-refreshed on a weekly schedule in Neon and injected into every Counselor
                    Cheat Sheet so even fresher counselors stay accurate.
                  </p>
                </div>

                <button
                  onClick={() => void handleSyncVisaRules()}
                  disabled={syncingRules}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
                >
                  {syncingRules ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Sync Country Rules Now
                </button>
              </div>

              {rulesMessage && (
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  {rulesMessage}
                </div>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {visaRules.map((r) => (
                <div
                  key={r.country}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {r.country} — {r.visa_route}
                      </h3>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Min {r.min_academic_pct}% · Max {r.max_recommended_gap_years}y gap · IELTS{' '}
                        {r.typical_ielts_min} / PTE {r.typical_pte_min}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {new Date(r.last_updated_at).toISOString().slice(0, 10)}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 text-xs text-slate-600">
                    <p>
                      <strong className="text-slate-800">Financial Rule:</strong>{' '}
                      {r.financial_proof_rule}
                    </p>
                    <p>
                      <strong className="text-slate-800">Post-Study Work:</strong>{' '}
                      {r.post_study_work_rights}
                    </p>
                    <p>
                      <strong className="text-slate-800">Work / Dependents:</strong>{' '}
                      {r.part_time_work_limit} · {r.dependents_policy}
                    </p>
                    <p className="text-amber-800">
                      <strong>Credibility Triggers:</strong> {r.credibility_interview_triggers}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
