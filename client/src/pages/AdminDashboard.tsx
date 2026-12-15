import { useEffect, useMemo, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import {
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe2,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  Agency,
  AgencyUpsellServices,
  Counselor,
  PartnerUniversity,
  RiskLevel,
  StudentReportAdminRow,
  VisaRule,
} from '../../../shared/types';

type ScreenKey = 'leads' | 'partners' | 'distribution' | 'settings';
type LeadFilter = 'All' | 'Unassigned' | 'Assigned';

interface HandoffReceipt {
  leadName: string;
  counselorName: string;
  counselorWhatsapp?: string;
  counselorEmail?: string;
  counselorReportUrl: string;
  whatsappStatus: string;
  emailStatus: string;
  whatsappDeepLink: string;
  emailMailtoLink: string;
}

function formatLeadTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently';
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return isToday
    ? `Today, ${timeStr}`
    : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
}

function RiskPill({
  level,
  summary,
}: {
  level: RiskLevel;
  summary?: string;
}) {
  const cfg =
    level === 'Low'
      ? { label: 'High Fit', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', dot: 'bg-emerald-500' }
      : level === 'Medium'
        ? { label: 'Medium Risk', cls: 'bg-amber-50 text-amber-700 ring-amber-600/20', dot: 'bg-amber-500' }
        : { label: 'High Risk', cls: 'bg-rose-50 text-rose-700 ring-rose-600/20', dot: 'bg-rose-500' };

  return (
    <div className="space-y-1">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cfg.cls}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
        {cfg.label}
      </span>
      {summary && <div className="text-[11px] text-slate-500">{summary}</div>}
    </div>
  );
}

export function AdminDashboard() {
  const navigate = useNavigate();
  const [screen, setScreen] = useState<ScreenKey>('leads');
  const [loading, setLoading] = useState(true);

  const [agency, setAgency] = useState<Agency | null>(null);
  const [intakeUrl, setIntakeUrl] = useState('');
  const [monthlyLeads, setMonthlyLeads] = useState(0);
  const [monthlyQuota, setMonthlyQuota] = useState(500);
  const [leads, setLeads] = useState<StudentReportAdminRow[]>([]);
  const [partners, setPartners] = useState<PartnerUniversity[]>([]);
  const [counselors, setCounselors] = useState<Counselor[]>([]);
  const [visaRules, setVisaRules] = useState<VisaRule[]>([]);
  const [qrPng, setQrPng] = useState('');

  // Screen 1 filters & dispatch state
  const [leadFilter, setLeadFilter] = useState<LeadFilter>('All');
  const [leadSearch, setLeadSearch] = useState('');
  const [assigningLeadId, setAssigningLeadId] = useState<string | null>(null);
  const [notifyingLeadId, setNotifyingLeadId] = useState<string | null>(null);
  const [reanalyzingLeadId, setReanalyzingLeadId] = useState<string | null>(null);
  const [reanalyzeMessage, setReanalyzeMessage] = useState('');
  const [handoffReceipt, setHandoffReceipt] = useState<HandoffReceipt | null>(null);

  // Screen 2 Excel sync state
  const [uploadMode, setUploadMode] = useState<'replace' | 'append'>('replace');
  const [draggingFile, setDraggingFile] = useState(false);
  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [excelMessage, setExcelMessage] = useState('');
  const [partnerSearch, setPartnerSearch] = useState('');

  // Screen 4 Settings state
  const [profileName, setProfileName] = useState('');
  const [profileLogo, setProfileLogo] = useState('');
  const [profileWhatsapp, setProfileWhatsapp] = useState('');
  const [profileWebhook, setProfileWebhook] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  const [cName, setCName] = useState('');
  const [cWhatsapp, setCWhatsapp] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [addingCounselor, setAddingCounselor] = useState(false);
  const [editingCounselorId, setEditingCounselorId] = useState<string | null>(null);
  const [editCName, setEditCName] = useState('');
  const [editCWhatsapp, setEditCWhatsapp] = useState('');
  const [editCEmail, setEditCEmail] = useState('');
  const [savingCounselorEdit, setSavingCounselorEdit] = useState(false);

  const [upsellServices, setUpsellServices] = useState<AgencyUpsellServices>({
    ielts_coaching: true,
    education_loan: true,
    sop_visa_docs: true,
    foreign_language: false,
  });
  const [savingServices, setSavingServices] = useState(false);
  const [servicesSavedMsg, setServicesSavedMsg] = useState('');

  // Country Rules Modal
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [syncingRules, setSyncingRules] = useState(false);
  const [rulesMessage, setRulesMessage] = useState('');

  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  const syncLeadsQuietly = async () => {
    try {
      const [overviewRes, leadsRes] = await Promise.all([
        api.agency.overview(),
        api.agency.leads(),
      ]);
      setLeads(leadsRes.leads);
      setMonthlyLeads(overviewRes.stats.monthlyLeads ?? overviewRes.stats.totalLeads);
      setMonthlyQuota(overviewRes.stats.monthlyQuota ?? 500);
    } catch {
      // ignore transient background sync failures
    }
  };

  const loadAll = async () => {
    try {
      setError('');
      const [overviewRes, leadsRes, partnersRes, counselorsRes, qrRes, rulesRes] =
        await Promise.all([
          api.agency.overview(),
          api.agency.leads(),
          api.agency.partners(),
          api.agency.counselors(),
          api.agency.qr(),
          api.agency.visaRules(),
        ]);

      setAgency(overviewRes.agency);
      setProfileName(overviewRes.agency.name || '');
      setProfileLogo(overviewRes.agency.logo_url || '');
      setProfileWhatsapp(overviewRes.agency.branch_whatsapp || '');
      setProfileWebhook(overviewRes.agency.crm_webhook_url || '');
      if (overviewRes.agency.upsell_services) {
        setUpsellServices(overviewRes.agency.upsell_services);
      }

      setIntakeUrl(overviewRes.intakeUrl);
      setMonthlyLeads(overviewRes.stats.monthlyLeads ?? overviewRes.stats.totalLeads);
      setMonthlyQuota(overviewRes.stats.monthlyQuota ?? 500);
      setLeads(leadsRes.leads);
      setPartners(partnersRes.universities);
      setCounselors(counselorsRes.counselors);
      setQrPng(qrRes.pngDataUrl);
      setVisaRules(rulesRes.rules);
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

  // Instant realtime push via SSE + focus/visibility & 15s background sync fallback
  useEffect(() => {
    if (!agency?.id) return;

    const es = new EventSource('/api/agency/events', { withCredentials: true });

    es.onopen = () => {
      setLiveConnected(true);
    };

    es.onerror = () => {
      setLiveConnected(false);
    };

    es.addEventListener('lead_created', (event) => {
      try {
        const newLead = JSON.parse((event as MessageEvent<string>).data) as StudentReportAdminRow;
        setLeads((prev) => {
          if (prev.some((row) => row.id === newLead.id)) return prev;
          setMonthlyLeads((m) => m + 1);
          return [newLead, ...prev];
        });
      } catch {
        // ignore malformed event payload
      }
    });

    const handleVisibleSync = () => {
      if (document.visibilityState === 'visible') {
        void syncLeadsQuietly();
      }
    };

    window.addEventListener('focus', handleVisibleSync);
    document.addEventListener('visibilitychange', handleVisibleSync);

    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncLeadsQuietly();
      }
    }, 15000);

    return () => {
      es.close();
      setLiveConnected(false);
      window.removeEventListener('focus', handleVisibleSync);
      document.removeEventListener('visibilitychange', handleVisibleSync);
      window.clearInterval(pollTimer);
    };
  }, [agency?.id]);

  const copyText = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleLogout = async () => {
    await api.auth.logout();
    navigate('/login');
  };

  const handleAssignImmediate = async (lead: StudentReportAdminRow, counselorId: string) => {
    if (!counselorId) return;
    setError('');
    setAssigningLeadId(lead.id);
    try {
      const res = await api.agency.assignLead(lead.id, counselorId);
      setLeads((prev) => prev.map((row) => (row.id === lead.id ? res.lead : row)));
      setHandoffReceipt({
        leadName: res.lead.student_name,
        counselorName: res.lead.assigned_counselor_name || 'Counselor',
        counselorWhatsapp: res.lead.assigned_counselor_whatsapp || undefined,
        counselorEmail: res.lead.assigned_counselor_email || undefined,
        counselorReportUrl: res.counselorReportUrl,
        whatsappStatus: res.notification.whatsappStatus,
        emailStatus: res.notification.emailStatus,
        whatsappDeepLink: res.notification.whatsappDeepLink,
        emailMailtoLink: res.notification.emailMailtoLink,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed');
    } finally {
      setAssigningLeadId(null);
    }
  };

  const handleNotifyAssignedLead = async (lead: StudentReportAdminRow) => {
    setError('');
    setNotifyingLeadId(lead.id);
    try {
      const res = await api.agency.notifyAssignedCounselor(lead.id);
      setHandoffReceipt({
        leadName: lead.student_name,
        counselorName: res.counselor.name,
        counselorWhatsapp: res.counselor.whatsapp,
        counselorEmail: res.counselor.email,
        counselorReportUrl: res.counselorReportUrl,
        whatsappStatus: res.notification.whatsappStatus,
        emailStatus: res.notification.emailStatus,
        whatsappDeepLink: res.notification.whatsappDeepLink,
        emailMailtoLink: res.notification.emailMailtoLink,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare counselor alert');
    } finally {
      setNotifyingLeadId(null);
    }
  };

  const handleReanalyzeLead = async (lead: StudentReportAdminRow) => {
    setError('');
    setReanalyzeMessage('');
    setReanalyzingLeadId(lead.id);
    try {
      const res = await api.agency.reanalyzeLead(lead.id);
      setLeads((prev) => prev.map((row) => (row.id === lead.id ? res.lead : row)));
      setReanalyzeMessage(
        `Re-analyzed ${res.lead.student_name}'s report with the latest guardrails & partner sheet.`,
      );
      setTimeout(() => setReanalyzeMessage(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-analysis failed');
    } finally {
      setReanalyzingLeadId(null);
    }
  };

  const processExcelFile = async (file: File) => {
    setError('');
    setExcelMessage('');
    setUploadingExcel(true);
    try {
      const res = await api.agency.uploadPartners(file, uploadMode);
      setPartners(res.universities);
      setExcelMessage(
        `✅ ${res.insertedCount} Universities ${
          res.mode === 'append' ? 'appended' : 'imported'
        } successfully (${res.skippedRows} skipped rows).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Excel upload failed');
    } finally {
      setUploadingExcel(false);
    }
  };

  const handleExcelInput = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processExcelFile(file);
    e.target.value = '';
  };

  const handleExcelDrop = async (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processExcelFile(file);
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 250 * 1024) {
      setError('Logo image must be under 250 KB (use a small square PNG/JPG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfileLogo(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavingProfile(true);
    setProfileSavedMsg('');
    try {
      const res = await api.agency.updateProfile({
        name: profileName,
        logo_url: profileLogo,
        branch_whatsapp: profileWhatsapp,
        crm_webhook_url: profileWebhook,
      });
      setAgency(res.agency);
      setProfileSavedMsg('Settings saved!');
      setTimeout(() => setProfileSavedMsg(''), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save agency settings.');
    } finally {
      setSavingProfile(false);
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
      setCounselors((prev) => [...prev, res.counselor]);
      setCName('');
      setCWhatsapp('');
      setCEmail('');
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

  const handleSaveCounselorEdit = async (id: string) => {
    setError('');
    setSavingCounselorEdit(true);
    try {
      const res = await api.agency.updateCounselor(id, {
        name: editCName,
        whatsapp: editCWhatsapp,
        email: editCEmail,
      });
      setCounselors((prev) => prev.map((c) => (c.id === id ? res.counselor : c)));
      setEditingCounselorId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update counselor');
    } finally {
      setSavingCounselorEdit(false);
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

  const handleSyncVisaRules = async () => {
    setError('');
    setRulesMessage('');
    setSyncingRules(true);
    try {
      const res = await api.agency.refreshVisaRules();
      setVisaRules(res.rules);
      setRulesMessage(`Synced ${res.updatedCount} country policies (${res.source}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync country visa rules');
    } finally {
      setSyncingRules(false);
    }
  };

  const handleDownloadStandeePdf = () => {
    if (!qrPng) return;
    // Generate crisp A5 Reception Standee PDF (148 x 210 mm)
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

    doc.setFillColor(248, 250, 252);
    doc.rect(0, 0, 148, 210, 'F');

    // Top brand accent bar
    doc.setFillColor(79, 70, 229);
    doc.rect(0, 0, 148, 22, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(agency?.name || 'Study Abroad Desk', 74, 14, { align: 'center' });

    let yCursor = 34;
    if (agency?.logo_url && agency.logo_url.startsWith('data:image/')) {
      try {
        const format = agency.logo_url.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(agency.logo_url, format, 62, yCursor, 24, 24);
        yCursor += 30;
      } catch {
        // Ignore non-PNG/JPEG logo formats in PDF
      }
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    const headlineLines = doc.splitTextToSize(
      'Scan to Check Your Study Abroad Eligibility & Visa Readiness in 60 Seconds',
      120,
    ) as string[];
    doc.text(headlineLines, 74, yCursor, { align: 'center' });
    yCursor += headlineLines.length * 7 + 6;

    // White QR frame
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(34, yCursor, 80, 80, 4, 4, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(34, yCursor, 80, 80, 4, 4, 'S');
    doc.addImage(qrPng, 'PNG', 39, yCursor + 5, 70, 70);
    yCursor += 89;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Point your phone camera at the QR code above or visit:', 74, yCursor, {
      align: 'center',
    });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 70, 229);
    doc.text(intakeUrl, 74, yCursor + 6, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Powered by Nexa Copilot', 74, 200, { align: 'center' });

    doc.save(`${agency?.slug || 'agency'}-reception-standee-A5.pdf`);
  };

  const unassignedCount = leads.filter((l) => l.status === 'Unassigned').length;

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    return leads.filter((l) => {
      if (leadFilter !== 'All' && l.status !== leadFilter) return false;
      if (!q) return true;
      return (
        l.student_name.toLowerCase().includes(q) ||
        l.phone_whatsapp.toLowerCase().includes(q) ||
        l.target_country.toLowerCase().includes(q) ||
        (l.target_course_level || '').toLowerCase().includes(q)
      );
    });
  }, [leads, leadFilter, leadSearch]);

  const filteredPartners = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    if (!q) return partners;
    return partners.filter(
      (u) =>
        u.university_name.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q) ||
        u.key_streams.toLowerCase().includes(q) ||
        u.special_notes.toLowerCase().includes(q),
    );
  }, [partners, partnerSearch]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  const embedCode = `<iframe src="${intakeUrl}" width="100%" height="760" style="border:0;border-radius:16px;" title="${
    agency?.name || 'Study Abroad'
  } Eligibility Check"></iframe>`;

  const navItems: Array<{
    key: ScreenKey;
    label: string;
    icon: typeof Inbox;
    badge?: number;
  }> = [
    { key: 'leads', label: 'Incoming Leads', icon: Inbox, badge: unassignedCount },
    { key: 'partners', label: 'Partner Universities', icon: FileSpreadsheet },
    { key: 'distribution', label: 'QR & Intake Studio', icon: QrCode },
    { key: 'settings', label: 'Agency Setup', icon: Settings },
  ];

  const quotaPct = Math.min(100, Math.round((monthlyLeads / Math.max(1, monthlyQuota)) * 100));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Single Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            {agency?.logo_url ? (
              <img
                src={agency.logo_url}
                alt={agency.name}
                className="h-9 w-9 rounded-lg object-cover ring-1 ring-slate-200"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-display font-bold text-white">
                N
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold text-slate-900">
                {agency?.name || 'Agency Console'}
              </div>
              <div className="text-[11px] font-medium text-slate-500">Control Panel &amp; Inbox</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = screen === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setScreen(item.key)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 space-y-1.5">
          <button
            onClick={() => setShowRulesModal(true)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <Globe2 className="h-3.5 w-3.5 text-indigo-600" />
            Live 8-Country Visa Rules
          </button>
          {intakeUrl && (
            <Link
              to={`/${agency?.slug}`}
              target="_blank"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Preview Student Form
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0">
        {/* Mobile Header & 4-Screen Switcher */}
        <header className="border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 font-display text-sm font-bold text-white">
                N
              </div>
              <span className="font-display text-sm font-bold text-slate-900">
                {agency?.name}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowRulesModal(true)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
                title="Country Visa Rules"
              >
                <Globe2 className="h-4 w-4" />
              </button>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => setScreen(item.key)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  screen === item.key
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {item.label}
                {typeof item.badge === 'number' && item.badge > 0 ? ` (${item.badge})` : ''}
              </button>
            ))}
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {/* Setup Alert Banner if missing partners or counselors */}
          {(partners.length === 0 || counselors.length === 0) && (
            <div className="mb-5 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-display text-xs font-bold uppercase tracking-wider text-indigo-900">
                  Complete 5-Min Onboarding
                </span>
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  {partners.length === 0 && (
                    <button
                      onClick={() => setScreen('partners')}
                      className="rounded-lg bg-white px-3 py-1.5 text-indigo-700 ring-1 ring-indigo-300"
                    >
                      1. Upload Partner Universities
                    </button>
                  )}
                  {counselors.length === 0 && (
                    <button
                      onClick={() => setScreen('settings')}
                      className="rounded-lg bg-white px-3 py-1.5 text-indigo-700 ring-1 ring-indigo-300"
                    >
                      2. Add Counselor Contacts
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {reanalyzeMessage && (
            <div className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-semibold text-indigo-800">
              {reanalyzeMessage}
            </div>
          )}

          {handoffReceipt && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-display text-xs font-bold text-emerald-950 sm:text-sm">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="truncate">
                      {handoffReceipt.leadName} → {handoffReceipt.counselorName}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-emerald-800">
                    {handoffReceipt.counselorWhatsapp || 'WhatsApp'} (
                    {handoffReceipt.whatsappStatus === 'sent' ? 'Auto-sent' : '1-click'}) ·{' '}
                    {handoffReceipt.counselorEmail || 'Email'} (
                    {handoffReceipt.emailStatus === 'sent' ? 'Auto-sent' : '1-click'})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {handoffReceipt.whatsappStatus !== 'sent' && (
                    <a
                      href={handoffReceipt.whatsappDeepLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  )}
                  {handoffReceipt.emailStatus !== 'sent' && (
                    <a
                      href={handoffReceipt.emailMailtoLink}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </a>
                  )}
                  <a
                    href={handoffReceipt.counselorReportUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                  >
                    Cheat Sheet
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setHandoffReceipt(null)}
                    className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
                    title="Dismiss"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================== */}
          {/* SCREEN 1: INCOMING LEADS & DISPATCH QUEUE (HOME SCREEN)    */}
          {/* ========================================================== */}
          {screen === 'leads' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-lg font-extrabold text-slate-900 sm:text-xl">
                    Incoming Leads &amp; Dispatch Queue
                  </h1>
                  <p className="text-xs text-slate-500">
                    Assign each evaluated student to a counselor—Nexa Copilot hands off and stops here.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      liveConnected
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        liveConnected ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    {liveConnected ? 'Live Auto-Sync' : 'Syncing...'}
                  </span>
                  <button
                    onClick={() => void loadAll()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh Inbox
                  </button>
                </div>
              </div>

              {/* 3 Top Summary Cards */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Leads Evaluated This Month
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                    {monthlyLeads}
                  </div>
                </div>

                <div
                  className={`rounded-xl border px-4 py-3.5 shadow-xs ${
                    unassignedCount > 0
                      ? 'border-amber-300 bg-amber-50/70'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div
                    className={`text-[11px] font-semibold ${
                      unassignedCount > 0 ? 'text-amber-800' : 'text-slate-500'
                    }`}
                  >
                    Unassigned / Waiting
                  </div>
                  <div
                    className={`mt-1 font-display text-2xl font-extrabold ${
                      unassignedCount > 0 ? 'text-amber-900' : 'text-slate-900'
                    }`}
                  >
                    {unassignedCount}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
                  <div className="text-[11px] font-semibold text-slate-500">Quota Used</div>
                  <div className="mt-1 flex items-baseline gap-1.5 font-display text-xl font-extrabold text-slate-900">
                    {monthlyLeads}
                    <span className="text-xs font-semibold text-slate-400">
                      / {monthlyQuota} AI Evaluations
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${quotaPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Quick Filter Bar */}
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                  {(['All', 'Unassigned', 'Assigned'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setLeadFilter(f)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                        leadFilter === f
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                <div className="relative sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                    placeholder="Search student name or phone..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Live Leads Table */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                {filteredLeads.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-slate-700">
                      {leads.length === 0
                        ? 'No student inquiries yet.'
                        : 'No leads match your filter.'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Share your Desk QR or public intake link from QR &amp; Intake Studio.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-3.5 py-2.5">Time</th>
                          <th className="px-3.5 py-2.5">Student</th>
                          <th className="px-3.5 py-2.5">Target</th>
                          <th className="px-3.5 py-2.5">AI Risk &amp; Fit</th>
                          <th className="px-3.5 py-2.5">Counselor</th>
                          <th className="px-3.5 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredLeads.map((lead) => (
                          <tr key={lead.id} className="hover:bg-slate-50/70">
                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              <div className="font-medium text-slate-800">
                                {formatLeadTime(lead.created_at)}
                              </div>
                              <span
                                className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  lead.intake_source === 'Desk QR'
                                    ? 'bg-indigo-50 text-indigo-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {lead.intake_source || 'Web Link'}
                              </span>
                            </td>

                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              <div className="font-semibold text-slate-900">
                                {lead.student_name}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                                <span>{lead.phone_whatsapp}</span>
                                <button
                                  onClick={() =>
                                    void copyText(
                                      `${lead.student_name} (${lead.phone_whatsapp})`,
                                      `lead-${lead.id}`,
                                    )
                                  }
                                  className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                                  title="Copy name & phone for CRM"
                                >
                                  <Copy className="h-3 w-3" />
                                </button>
                                {copiedKey === `lead-${lead.id}` && (
                                  <span className="text-[10px] font-semibold text-emerald-600">
                                    Copied
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-3.5 py-2.5 max-w-[180px]">
                              <div className="font-semibold text-slate-800 truncate">
                                {lead.target_country}
                              </div>
                              <div
                                className="text-[11px] text-slate-500 truncate"
                                title={lead.target_course_level || ''}
                              >
                                {lead.target_course_level || 'Program not specified'}
                              </div>
                            </td>

                            <td className="px-3.5 py-2.5 max-w-[180px]">
                              <RiskPill level={lead.risk_level} summary={lead.risk_summary} />
                            </td>

                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              {lead.status === 'Unassigned' ? (
                                counselors.length > 0 ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    {assigningLeadId === lead.id && (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                                    )}
                                    <select
                                      defaultValue=""
                                      disabled={assigningLeadId === lead.id}
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          void handleAssignImmediate(lead, e.target.value);
                                        }
                                      }}
                                      className="rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 focus:border-indigo-500 focus:outline-none"
                                    >
                                      <option value="" disabled>
                                        Assign Counselor ▾
                                      </option>
                                      {counselors.map((c) => (
                                        <option key={c.id} value={c.id}>
                                          {c.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => setScreen('settings')}
                                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                                  >
                                    + Add Counselor
                                  </button>
                                )
                              ) : (
                                <div
                                  title={`${lead.assigned_counselor_whatsapp || ''} ${lead.assigned_counselor_email || ''}`.trim()}
                                >
                                  <div className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                    <span>{lead.assigned_counselor_name || 'Assigned'}</span>
                                  </div>
                                  {lead.assigned_at && (
                                    <div className="text-[11px] text-slate-500">
                                      {new Date(lead.assigned_at).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {lead.status === 'Assigned' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void handleNotifyAssignedLead(lead)}
                                      disabled={notifyingLeadId === lead.id}
                                      title="Send or preview WhatsApp & Email alert to counselor"
                                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                                    >
                                      {notifyingLeadId === lead.id ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        <MessageSquare className="h-3 w-3" />
                                      )}
                                      Send Alert
                                    </button>
                                    <Link
                                      to={`/c/${lead.counselor_token}`}
                                      target="_blank"
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                    >
                                      Cheat Sheet
                                      <ExternalLink className="h-3 w-3" />
                                    </Link>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleReanalyzeLead(lead)}
                                  disabled={reanalyzingLeadId === lead.id}
                                  title="Re-Analyze with latest rules & partner sheet"
                                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-indigo-600 disabled:opacity-60"
                                >
                                  {reanalyzingLeadId === lead.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                                  )}
                                </button>
                              </div>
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

          {/* ========================================================== */}
          {/* SCREEN 2: PARTNER UNIVERSITIES MANAGER (EXCEL SYNC)        */}
          {/* ========================================================== */}
          {screen === 'partners' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-extrabold text-slate-900">
                  Partner Universities Manager
                </h1>
                <p className="text-xs text-slate-500">
                  Sync your partner criteria, tuition, deposits, and commission tiers into Neon.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {/* Step 1: Download Template */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                    Step 1
                  </span>
                  <h2 className="mt-2 font-display text-base font-bold text-slate-900">
                    Download Standard Excel Template
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Pre-formatted with exact numeric columns (`Min %`, `Max Backlogs`, `Min IELTS`,
                    `Min PTE`, `MOI Accepted`, `Max Gap`, `Tuition`, `Deposit`, `Commission Tier`,
                    `Notes`).
                  </p>
                  <a
                    href="/api/agency/template"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
                  >
                    <Download className="h-4 w-4" />
                    Download NexaAbroad_University_Template.xlsx
                  </a>
                </div>

                {/* Step 2: Drag & Drop Upload */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      Step 2
                    </span>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setUploadMode('replace')}
                        className={`rounded-md px-2.5 py-1 ${
                          uploadMode === 'replace'
                            ? 'bg-white text-indigo-700 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        Replace Entire List
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadMode('append')}
                        className={`rounded-md px-2.5 py-1 ${
                          uploadMode === 'append'
                            ? 'bg-white text-indigo-700 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        Append New
                      </button>
                    </div>
                  </div>

                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDraggingFile(true);
                    }}
                    onDragLeave={() => setDraggingFile(false)}
                    onDrop={handleExcelDrop}
                    className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                      draggingFile
                        ? 'border-indigo-500 bg-indigo-50/70'
                        : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400'
                    }`}
                  >
                    {uploadingExcel ? (
                      <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                    ) : (
                      <Upload className="h-6 w-6 text-indigo-600" />
                    )}
                    <span className="mt-2 text-xs font-semibold text-slate-800">
                      Drag &amp; drop your Excel/CSV file here, or click to browse
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-500">
                      Supports .xlsx, .xls, .csv ({uploadMode === 'replace' ? 'replaces active list' : 'appends to active list'})
                    </span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleExcelInput}
                      disabled={uploadingExcel}
                      className="hidden"
                    />
                  </label>

                  {excelMessage && (
                    <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                      {excelMessage}
                    </div>
                  )}
                </div>
              </div>

              {/* Searchable Read-Only Active Universities Preview */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-sm font-bold text-slate-900">
                    Active Partner Universities ({partners.length})
                  </div>
                  <div className="relative sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={partnerSearch}
                      onChange={(e) => setPartnerSearch(e.target.value)}
                      placeholder="Search university, country, stream..."
                      className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                {filteredPartners.length === 0 ? (
                  <div className="px-6 py-12 text-center text-xs text-slate-500">
                    {partners.length === 0
                      ? 'No partner universities uploaded yet.'
                      : 'No universities match your search.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-3.5 py-3">University</th>
                          <th className="px-3.5 py-3">Country</th>
                          <th className="px-3.5 py-3">Level &amp; Streams</th>
                          <th className="px-3.5 py-3">Non-Rel</th>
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
                        {filteredPartners.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50">
                            <td className="px-3.5 py-3 font-semibold text-slate-900">
                              {u.university_name}
                            </td>
                            <td className="px-3.5 py-3 text-slate-700">{u.country}</td>
                            <td className="px-3.5 py-3">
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
                            <td className="px-3.5 py-3 max-w-xs">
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

          {/* ========================================================== */}
          {/* SCREEN 3: QR CODE & INTAKE LINK STUDIO (DISTRIBUTION)      */}
          {/* ========================================================== */}
          {screen === 'distribution' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-extrabold text-slate-900">
                  QR Code &amp; Intake Link Studio
                </h1>
                <p className="text-xs text-slate-500">
                  Deploy Nexa Copilot inside your physical office and across your social channels in 60 seconds.
                </p>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Printable Desk QR & Standee PDF */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Printable Desk QR Code &amp; A5 Standee
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Scans from this QR automatically tag leads as &ldquo;Desk QR&rdquo; in your inbox.
                  </p>

                  <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                    {agency?.logo_url && (
                      <img
                        src={agency.logo_url}
                        alt={agency.name}
                        className="mb-2 h-12 w-12 rounded-xl object-cover ring-1 ring-slate-200"
                      />
                    )}
                    <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                      {agency?.name}
                    </div>
                    <div className="mt-1 max-w-xs font-display text-sm font-bold text-slate-900">
                      Scan to Check Your Study Abroad Eligibility &amp; Visa Readiness in 60 Seconds
                    </div>
                    {qrPng && (
                      <img
                        src={qrPng}
                        alt="Desk QR Code"
                        className="mt-4 h-44 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
                      />
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {qrPng && (
                      <a
                        href={qrPng}
                        download={`${agency?.slug || 'agency'}-desk-qr.png`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-4 w-4" />
                        Download QR PNG
                      </a>
                    )}
                    <button
                      onClick={handleDownloadStandeePdf}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Download className="h-4 w-4" />
                      Download Reception Standee PDF
                    </button>
                  </div>
                </div>

                {/* Unique Intake Link & Website Embed */}
                <div className="space-y-6">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Unique Student Intake Link
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Paste in your Instagram bio, WhatsApp auto-replies, or Facebook/Google Ads.
                    </p>
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <code className="flex-1 truncate text-xs font-semibold text-slate-800">
                        {intakeUrl}
                      </code>
                      <button
                        onClick={() => void copyText(intakeUrl, 'dist-url')}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copiedKey === 'dist-url' ? 'Copied!' : 'Copy Link'}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <div className="flex items-center gap-2">
                      <Code2 className="h-4 w-4 text-indigo-600" />
                      <h2 className="font-display text-base font-bold text-slate-900">
                        1-Line Website Embed Code
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Drop this snippet onto any WordPress, Webflow, or custom agency webpage.
                    </p>
                    <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3 text-[11px] text-slate-100">
                      {embedCode}
                    </pre>
                    <button
                      onClick={() => void copyText(embedCode, 'embed-code')}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedKey === 'embed-code' ? 'Copied Embed Snippet!' : 'Copy Embed Code'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================== */}
          {/* SCREEN 4: AGENCY SETUP & COUNSELOR CONTACTS (SETTINGS)     */}
          {/* ========================================================== */}
          {screen === 'settings' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-extrabold text-slate-900">
                  Agency Setup &amp; Counselor Contacts
                </h1>
                <p className="text-xs text-slate-500">
                  One-time branch configuration—no counselor passwords or CRM clutter.
                </p>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Agency Profile, Branding & CRM Webhook */}
                <form
                  onSubmit={handleSaveProfile}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Agency Profile, Branding &amp; CRM Webhook
                    </h2>
                    {profileSavedMsg && (
                      <span className="text-xs font-semibold text-emerald-600">
                        {profileSavedMsg}
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Agency Name
                    </label>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Agency Logo (Square PNG/JPG, max 250 KB)
                    </label>
                    <div className="mt-1.5 flex items-center gap-3">
                      {profileLogo ? (
                        <img
                          src={profileLogo}
                          alt="Agency logo"
                          className="h-12 w-12 rounded-xl object-cover ring-1 ring-slate-200"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-400">
                          Logo
                        </div>
                      )}
                      <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        Upload Logo
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>
                      {profileLogo && (
                        <button
                          type="button"
                          onClick={() => setProfileLogo('')}
                          className="text-xs font-medium text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Branch WhatsApp / Phone Number
                    </label>
                    <input
                      type="text"
                      value={profileWhatsapp}
                      onChange={(e) => setProfileWhatsapp(e.target.value)}
                      placeholder="e.g. +91 98765 43210"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Used on the student&apos;s &ldquo;Connect with Senior Counselor&rdquo; CTA button.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Optional CRM Webhook URL (LeadSquared / Zoho / Meritto)
                    </label>
                    <input
                      type="url"
                      value={profileWebhook}
                      onChange={(e) => setProfileWebhook(e.target.value)}
                      placeholder="https://api.yourcrm.com/webhooks/nexa-leads"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Auto-creates a lead in your external CRM whenever a student submits the form.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Save Agency Settings
                  </button>
                </form>

                {/* Counselor Directory + In-House Services Checklist */}
                <div className="space-y-6">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Counselor Directory (Zero Passwords)
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Populates the Assign to Counselor dropdown on Screen 1.
                    </p>

                    <form onSubmit={handleAddCounselor} className="mt-4 grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        value={cName}
                        onChange={(e) => setCName(e.target.value)}
                        placeholder="Name"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        value={cWhatsapp}
                        onChange={(e) => setCWhatsapp(e.target.value)}
                        placeholder="WhatsApp (+91...)"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <input
                        type="email"
                        required
                        value={cEmail}
                        onChange={(e) => setCEmail(e.target.value)}
                        placeholder="Email"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={addingCounselor}
                        className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        {addingCounselor ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                        Add Counselor
                      </button>
                    </form>

                    <div className="mt-4 divide-y divide-slate-200">
                      {counselors.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-500">
                          No counselors added yet.
                        </p>
                      ) : (
                        counselors.map((c) => (
                          <div key={c.id} className="py-2.5">
                            {editingCounselorId === c.id ? (
                              <div className="grid gap-2 sm:grid-cols-3">
                                <input
                                  type="text"
                                  value={editCName}
                                  onChange={(e) => setEditCName(e.target.value)}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                                />
                                <input
                                  type="text"
                                  value={editCWhatsapp}
                                  onChange={(e) => setEditCWhatsapp(e.target.value)}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                                />
                                <input
                                  type="email"
                                  value={editCEmail}
                                  onChange={(e) => setEditCEmail(e.target.value)}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                                />
                                <div className="sm:col-span-3 flex gap-2">
                                  <button
                                    type="button"
                                    disabled={savingCounselorEdit}
                                    onClick={() => void handleSaveCounselorEdit(c.id)}
                                    className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                                  >
                                    {savingCounselorEdit ? 'Saving...' : 'Save'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingCounselorId(null)}
                                    className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="text-xs font-bold text-slate-900">{c.name}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {c.whatsapp} · {c.email}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingCounselorId(c.id);
                                      setEditCName(c.name);
                                      setEditCWhatsapp(c.whatsapp);
                                      setEditCEmail(c.email);
                                    }}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                                    title="Edit counselor contact"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteCounselor(c.id)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                    title="Remove counselor"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* In-House Services Checklist */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-display text-base font-bold text-slate-900">
                          In-House Services Checklist (Upsell Triggers)
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          AI only pitches services your agency actually sells.
                        </p>
                      </div>
                      {(savingServices || servicesSavedMsg) && (
                        <span className="text-xs font-semibold text-emerald-600">
                          {savingServices ? 'Saving...' : servicesSavedMsg}
                        </span>
                      )}
                    </div>

                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      {[
                        {
                          key: 'ielts_coaching' as const,
                          label: 'In-House IELTS / PTE / TOEFL Coaching',
                        },
                        { key: 'education_loan' as const, label: 'Education Loan Assistance' },
                        {
                          key: 'sop_visa_docs' as const,
                          label: 'SOP / LOR & Visa Filing Support',
                        },
                        {
                          key: 'foreign_language' as const,
                          label: 'German / Foreign Language Training',
                        },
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
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Live 8-Country Visa Rules Modal (Maintained by NexaAbroad) */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Live 8-Country Visa Rules (Maintained by Nexa Copilot)
                </h2>
                <p className="text-xs text-slate-500">
                  Auto-updated weekly in Neon across all agencies.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void handleSyncVisaRules()}
                  disabled={syncingRules}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {syncingRules ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Sync Now
                </button>
                <button
                  onClick={() => setShowRulesModal(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {rulesMessage && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
                {rulesMessage}
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {visaRules.map((r) => (
                <div key={r.country} className="rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-sm font-bold text-slate-900">
                      {r.country} — {r.visa_route}
                    </div>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                      {new Date(r.last_updated_at).toISOString().slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-2 text-slate-600">
                    <strong>Financial:</strong> {r.financial_proof_rule}
                  </p>
                  <p className="mt-1 text-slate-600">
                    <strong>PSW:</strong> {r.post_study_work_rights}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
