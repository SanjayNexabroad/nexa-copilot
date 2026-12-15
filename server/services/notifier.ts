import type { Counselor, RiskLevel } from '../../shared/types.js';

export interface NotificationResult {
  whatsappStatus: 'sent' | 'logged_preview' | 'failed';
  emailStatus: 'sent' | 'logged_preview' | 'failed';
  whatsappDeepLink: string;
  emailMailtoLink: string;
  messagePreview: string;
}

export async function dispatchCounselorHandoff(params: {
  agencyName: string;
  counselor: Counselor;
  studentName: string;
  studentPhone: string;
  targetCountry: string;
  riskLevel: RiskLevel;
  counselorReportUrl: string;
}): Promise<NotificationResult> {
  const {
    agencyName,
    counselor,
    studentName,
    studentPhone,
    targetCountry,
    riskLevel,
    counselorReportUrl,
  } = params;

  const messageText = [
    `[${agencyName} — Nexa Copilot Lead Handoff]`,
    `Hi ${counselor.name}, a new ${targetCountry} student lead has been assigned to you.`,
    `Student: ${studentName}`,
    `Phone / WhatsApp: ${studentPhone}`,
    `Visa Risk Level: ${riskLevel}`,
    `Private Counselor Cheat Sheet & Matches: ${counselorReportUrl}`,
  ].join('\n');

  const cleanPhone = counselor.whatsapp.replace(/[^0-9]/g, '');
  const whatsappDeepLink = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`;
  const emailSubject = `New Assigned Lead: ${studentName} (${targetCountry} · ${riskLevel} Risk)`;
  const emailMailtoLink = `mailto:${encodeURIComponent(counselor.email)}?subject=${encodeURIComponent(
    emailSubject,
  )}&body=${encodeURIComponent(messageText)}`;

  let whatsappStatus: NotificationResult['whatsappStatus'] = 'logged_preview';
  let emailStatus: NotificationResult['emailStatus'] = 'logged_preview';

  const whatsappWebhook = process.env.WHATSAPP_WEBHOOK_URL?.trim();
  if (whatsappWebhook) {
    try {
      const res = await fetch(whatsappWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: counselor.whatsapp,
          counselorName: counselor.name,
          agencyName,
          studentName,
          studentPhone,
          targetCountry,
          riskLevel,
          counselorReportUrl,
          text: messageText,
        }),
      });
      whatsappStatus = res.ok ? 'sent' : 'failed';
    } catch (err) {
      console.error('[notifier] WhatsApp webhook error:', err);
      whatsappStatus = 'failed';
    }
  } else {
    console.log('[notifier] WhatsApp alert (configure WHATSAPP_WEBHOOK_URL to auto-send):\n' + messageText);
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const emailWebhook = process.env.EMAIL_WEBHOOK_URL?.trim();

  if (resendKey) {
    try {
      const fromEmail = process.env.RESEND_FROM_EMAIL || 'Nexa Copilot <alerts@nexaabroad.com>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [counselor.email],
          subject: `New Assigned Lead: ${studentName} (${targetCountry} · ${riskLevel} Risk)`,
          text: messageText,
          html: `
            <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
              <h2 style="margin:0 0 12px;color:#0f172a;">New Lead Assigned — ${agencyName}</h2>
              <p style="color:#475569;margin:0 0 16px;">Hi ${counselor.name}, a student lead has been handed off to you via Nexa Copilot.</p>
              <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
                <tr><td style="padding:6px 0;color:#64748b;">Student</td><td style="padding:6px 0;font-weight:600;color:#0f172a;">${studentName}</td></tr>
                <tr><td style="padding:6px 0;color:#64748b;">WhatsApp / Phone</td><td style="padding:6px 0;font-weight:600;color:#0f172a;">${studentPhone}</td></tr>
                <tr><td style="padding:6px 0;color:#64748b;">Target Country</td><td style="padding:6px 0;font-weight:600;color:#0f172a;">${targetCountry}</td></tr>
                <tr><td style="padding:6px 0;color:#64748b;">Visa Risk Level</td><td style="padding:6px 0;font-weight:600;color:#0f172a;">${riskLevel}</td></tr>
              </table>
              <a href="${counselorReportUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Open Counselor Cheat Sheet &amp; Matches</a>
            </div>
          `,
        }),
      });
      emailStatus = res.ok ? 'sent' : 'failed';
    } catch (err) {
      console.error('[notifier] Resend email error:', err);
      emailStatus = 'failed';
    }
  } else if (emailWebhook) {
    try {
      const res = await fetch(emailWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: counselor.email,
          subject: `New Assigned Lead: ${studentName} (${targetCountry} · ${riskLevel} Risk)`,
          text: messageText,
          counselorReportUrl,
        }),
      });
      emailStatus = res.ok ? 'sent' : 'failed';
    } catch (err) {
      console.error('[notifier] Email webhook error:', err);
      emailStatus = 'failed';
    }
  } else {
    console.log(`[notifier] Email alert to ${counselor.email} (configure RESEND_API_KEY or EMAIL_WEBHOOK_URL to auto-send)`);
  }

  return {
    whatsappStatus,
    emailStatus,
    whatsappDeepLink,
    emailMailtoLink,
    messagePreview: messageText,
  };
}
