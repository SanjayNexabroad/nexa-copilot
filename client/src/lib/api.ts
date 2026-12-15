import type {
  Agency,
  AgencyUpsellServices,
  Counselor,
  CounselorPrivateReport,
  OutputA,
  PartnerUniversity,
  StudentIntakeInput,
  StudentPublicReport,
  StudentReportAdminRow,
  VisaRule,
} from '../../../shared/types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options?.headers,
    },
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  auth: {
    me: () => request<{ agency: Agency }>('/api/auth/me'),
    signup: (body: { name: string; slug?: string; email: string; password: string }) =>
      request<{ agency: Agency }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string }) =>
      request<{ agency: Agency }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  },
  agency: {
    overview: () =>
      request<{
        agency: Agency;
        baseUrl: string;
        intakeUrl: string;
        stats: {
          partnerCount: number;
          counselorCount: number;
          totalLeads: number;
          unassignedLeads: number;
          assignedLeads: number;
          monthlyLeads: number;
          monthlyQuota: number;
        };
      }>('/api/agency/overview'),
    partners: () => request<{ universities: PartnerUniversity[] }>('/api/agency/partners'),
    uploadPartners: (file: File, mode: 'replace' | 'append' = 'replace') => {
      const form = new FormData();
      form.append('mode', mode);
      form.append('file', file);
      return request<{
        insertedCount: number;
        skippedRows: number;
        mode: 'replace' | 'append';
        universities: PartnerUniversity[];
      }>('/api/agency/partners/upload', {
        method: 'POST',
        body: form,
      });
    },
    counselors: () => request<{ counselors: Counselor[] }>('/api/agency/counselors'),
    addCounselor: (body: { name: string; whatsapp: string; email: string }) =>
      request<{ counselor: Counselor }>('/api/agency/counselors', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    updateCounselor: (id: string, body: { name: string; whatsapp: string; email: string }) =>
      request<{ counselor: Counselor }>(`/api/agency/counselors/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    deleteCounselor: (id: string) =>
      request<{ ok: boolean }>(`/api/agency/counselors/${id}`, { method: 'DELETE' }),
    qr: () =>
      request<{
        agencyName: string;
        agencySlug: string;
        intakeUrl: string;
        qrIntakeUrl: string;
        pngDataUrl: string;
        svg: string;
      }>('/api/agency/qr'),
    leads: () => request<{ leads: StudentReportAdminRow[] }>('/api/agency/leads'),
    assignLead: (leadId: string, counselorId: string) =>
      request<{
        lead: StudentReportAdminRow;
        counselorReportUrl: string;
        notification: {
          whatsappStatus: 'sent' | 'logged_preview' | 'failed';
          emailStatus: 'sent' | 'logged_preview' | 'failed';
          whatsappDeepLink: string;
          emailMailtoLink: string;
          messagePreview: string;
        };
      }>(`/api/agency/leads/${leadId}/assign`, {
        method: 'POST',
        body: JSON.stringify({ counselorId }),
      }),
    reanalyzeLead: (leadId: string) =>
      request<{ lead: StudentReportAdminRow; engine: string }>(
        `/api/agency/leads/${leadId}/reanalyze`,
        { method: 'POST' },
      ),
    notifyAssignedCounselor: (leadId: string) =>
      request<{
        counselor: Counselor;
        counselorReportUrl: string;
        notification: {
          whatsappStatus: 'sent' | 'logged_preview' | 'failed';
          emailStatus: 'sent' | 'logged_preview' | 'failed';
          whatsappDeepLink: string;
          emailMailtoLink: string;
          messagePreview: string;
        };
      }>(`/api/agency/leads/${leadId}/notify`, { method: 'POST' }),
    visaRules: () => request<{ rules: VisaRule[] }>('/api/agency/visa-rules'),
    refreshVisaRules: () =>
      request<{ updatedCount: number; source: string; refreshedAt: string; rules: VisaRule[] }>(
        '/api/agency/visa-rules/refresh',
        { method: 'POST' },
      ),
    updateServices: (services: AgencyUpsellServices) =>
      request<{ upsell_services: AgencyUpsellServices }>('/api/agency/services', {
        method: 'PUT',
        body: JSON.stringify(services),
      }),
    updateProfile: (body: {
      name: string;
      logo_url?: string;
      branch_whatsapp?: string;
      crm_webhook_url?: string;
    }) =>
      request<{ agency: Agency }>('/api/agency/profile', {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
  },
  public: {
    agencyBySlug: (slug: string) =>
      request<{
        agency: {
          id: string;
          name: string;
          slug: string;
          logo_url?: string;
          branch_whatsapp?: string;
        };
      }>(`/api/public/agency/${encodeURIComponent(slug)}`),
    submitIntake: (slug: string, body: StudentIntakeInput, documentFile?: File | null) => {
      if (documentFile) {
        const form = new FormData();
        Object.entries(body).forEach(([k, v]) => {
          if (v !== undefined && v !== null) form.append(k, String(v));
        });
        form.append('document', documentFile);
        return request<{
          student_token: string;
          agency_name: string;
          logo_url?: string;
          branch_whatsapp?: string;
          student_name: string;
          target_country: string;
          output_a: OutputA;
        }>(`/api/public/agency/${encodeURIComponent(slug)}/intake`, {
          method: 'POST',
          body: form,
        });
      }
      return request<{
        student_token: string;
        agency_name: string;
        logo_url?: string;
        branch_whatsapp?: string;
        student_name: string;
        target_country: string;
        output_a: OutputA;
      }>(`/api/public/agency/${encodeURIComponent(slug)}/intake`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    studentReport: (token: string) =>
      request<{ report: StudentPublicReport }>(
        `/api/public/student-report/${encodeURIComponent(token)}`,
      ),
    counselorReport: (token: string) =>
      request<{ report: CounselorPrivateReport }>(
        `/api/public/counselor-report/${encodeURIComponent(token)}`,
      ),
  },
};
