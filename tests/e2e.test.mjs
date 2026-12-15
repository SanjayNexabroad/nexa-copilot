import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const PORT = 3199;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function waitForHealth(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Server did not become healthy in time');
}

test('Nexa Copilot end-to-end B2B workflow (Onboarding -> Intake -> Handoff -> Cutoff)', async (t) => {
  const proc = spawn('node', ['dist/server/server/index.js'], {
    env: {
      ...process.env,
      PORT: String(PORT),
      NODE_ENV: 'test',
      APP_BASE_URL: BASE_URL,
      PGLITE_DATA_DIR: 'memory',
      DATABASE_URL: '',
      GEMINI_API_KEY: '',
      OPENAI_API_KEY: '',
      CRON_SECRET: 'test-cron-secret',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  proc.stderr.on('data', (chunk) => {
    process.stderr.write(chunk);
  });

  t.after(() => {
    proc.kill('SIGTERM');
  });

  const health = await waitForHealth();
  assert.equal(health.ok, true);

  // Verify SPA bundle is served on root and agency slug routes
  const rootHtmlRes = await fetch(`${BASE_URL}/`);
  assert.equal(rootHtmlRes.status, 200);
  const rootHtml = await rootHtmlRes.text();
  assert.ok(rootHtml.includes('<div id="root"></div>'));

  let sessionCookie = '';

  // 1. Agency Admin Signup
  const signupRes = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Apex Overseas Education',
      slug: 'apex-overseas',
      email: 'admin@apexoverseas.test',
      password: 'password123',
    }),
  });
  assert.equal(signupRes.status, 201);
  const setCookie = signupRes.headers.get('set-cookie');
  assert.ok(setCookie, 'Expected session cookie on signup');
  sessionCookie = setCookie.split(';')[0];
  const signupData = await signupRes.json();
  assert.equal(signupData.agency.slug, 'apex-overseas');

  // 2. Download Partner University Excel Template
  const tplRes = await fetch(`${BASE_URL}/api/agency/template`, {
    headers: { Cookie: sessionCookie },
  });
  assert.equal(tplRes.status, 200);
  const tplBuf = await tplRes.arrayBuffer();
  assert.ok(tplBuf.byteLength > 1000, 'Template Excel workbook should be non-empty');

  // 3. Upload that Excel workbook as Agency Partner Universities
  const form = new FormData();
  form.append(
    'file',
    new Blob([tplBuf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    'partners.xlsx',
  );
  const uploadRes = await fetch(`${BASE_URL}/api/agency/partners/upload`, {
    method: 'POST',
    headers: { Cookie: sessionCookie },
    body: form,
  });
  assert.equal(uploadRes.status, 200);
  const uploadData = await uploadRes.json();
  assert.equal(uploadData.insertedCount, 4);
  assert.equal(uploadData.universities[0].min_ielts, 6);
  assert.ok(uploadData.universities[0].annual_tuition_fee);
  assert.ok(uploadData.universities[0].initial_deposit);

  // 3b. Save Agency Upsell / Service Menu (4 Checkboxes)
  const svcRes = await fetch(`${BASE_URL}/api/agency/services`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: sessionCookie,
    },
    body: JSON.stringify({
      ielts_coaching: true,
      education_loan: true,
      sop_visa_docs: true,
      foreign_language: false,
    }),
  });
  assert.equal(svcRes.status, 200);

  // 3c. Update Agency Profile & Branding (Logo, Branch WhatsApp, CRM Webhook)
  const profileRes = await fetch(`${BASE_URL}/api/agency/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: sessionCookie,
    },
    body: JSON.stringify({
      name: 'Apex Overseas Education',
      logo_url: '',
      branch_whatsapp: '+919900112233',
      crm_webhook_url: '',
    }),
  });
  assert.equal(profileRes.status, 200);
  const profileData = await profileRes.json();
  assert.equal(profileData.agency.branch_whatsapp, '+919900112233');

  // 4. Add Counselor (Zero Passwords)
  const counselorRes = await fetch(`${BASE_URL}/api/agency/counselors`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: sessionCookie,
    },
    body: JSON.stringify({
      name: 'Riya Kapoor',
      whatsapp: '+919876543210',
      email: 'riya@apexoverseas.test',
    }),
  });
  assert.equal(counselorRes.status, 201);
  const { counselor } = await counselorRes.json();

  // 5. Generate Agency QR Kit
  const qrRes = await fetch(`${BASE_URL}/api/agency/qr`, {
    headers: { Cookie: sessionCookie },
  });
  assert.equal(qrRes.status, 200);
  const qrData = await qrRes.json();
  assert.equal(qrData.intakeUrl, `${BASE_URL}/apex-overseas`);
  assert.equal(qrData.qrIntakeUrl, `${BASE_URL}/apex-overseas?src=qr`);
  assert.ok(qrData.pngDataUrl.startsWith('data:image/png;base64,'));

  // 6. Student Zero-Login 10-Field Intake Submission (including hidden triggers + Desk QR source)
  const intakeRes = await fetch(`${BASE_URL}/api/public/agency/apex-overseas/intake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Aarav Mehta',
      phone_whatsapp: '+919811122233',
      target_country: 'UK',
      target_course_level: "Master's in Data Science",
      highest_qualification: 'B.Com / BBA',
      percentage_cgpa: '61%',
      year_of_passing: 2023,
      gap_activity: 'Preparing for Exams / Unemployed',
      backlogs: 8,
      backlogs_label: '6–10',
      english_status: 'Not Taken Yet',
      budget_funding: 'Need 100% Education Loan | Budget ₹15–25L',
      prior_visa_refusal: 'Yes (Canada 2024)',
      english_status_budget: 'Not Taken Yet | Need 100% Education Loan | Budget ₹15–25L',
      intake_source: 'Desk QR',
    }),
  });
  assert.equal(intakeRes.status, 201);
  const intakeData = await intakeRes.json();
  assert.ok(intakeData.student_token);
  assert.equal(intakeData.counselor_token, undefined, 'Must never expose counselor_token to student');
  assert.equal(intakeData.output_b, undefined, 'Must never expose output_b to student');
  assert.ok(intakeData.output_a.encouraging_summary.includes('Aarav Mehta'));
  assert.ok(
    !intakeData.output_a.encouraging_summary.includes('Hertfordshire'),
    'Output A must withhold specific partner university names',
  );

  // 7. Student Private Report URL (/s/:token)
  const studentReportRes = await fetch(
    `${BASE_URL}/api/public/student-report/${intakeData.student_token}`,
  );
  assert.equal(studentReportRes.status, 200);
  const studentReportData = await studentReportRes.json();
  assert.equal(studentReportData.report.output_b, undefined);
  assert.equal(studentReportData.report.branch_whatsapp, '+919900112233');

  // 8. Admin Overview Quota & Leads Table & 1-Click Assignment Cutoff
  const overviewRes = await fetch(`${BASE_URL}/api/agency/overview`, {
    headers: { Cookie: sessionCookie },
  });
  assert.equal(overviewRes.status, 200);
  const overviewData = await overviewRes.json();
  assert.equal(overviewData.stats.monthlyLeads, 1);
  assert.equal(overviewData.stats.monthlyQuota, 500);

  const leadsRes = await fetch(`${BASE_URL}/api/agency/leads`, {
    headers: { Cookie: sessionCookie },
  });
  assert.equal(leadsRes.status, 200);
  const { leads } = await leadsRes.json();
  assert.equal(leads.length, 1);
  assert.equal(leads[0].status, 'Unassigned');
  assert.equal(leads[0].intake_source, 'Desk QR');

  const assignRes = await fetch(`${BASE_URL}/api/agency/leads/${leads[0].id}/assign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: sessionCookie,
    },
    body: JSON.stringify({ counselorId: counselor.id }),
  });
  assert.equal(assignRes.status, 200);
  const assignData = await assignRes.json();
  assert.equal(assignData.lead.status, 'Assigned');
  assert.equal(assignData.lead.assigned_counselor_name, 'Riya Kapoor');
  assert.ok(assignData.counselorReportUrl.includes('/c/'));

  // 9. Verify Strict Cutoff (cannot re-assign an already assigned lead) & Notify Endpoint
  const reAssignRes = await fetch(`${BASE_URL}/api/agency/leads/${leads[0].id}/assign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: sessionCookie,
    },
    body: JSON.stringify({ counselorId: counselor.id }),
  });
  assert.equal(reAssignRes.status, 409);

  const notifyRes = await fetch(`${BASE_URL}/api/agency/leads/${leads[0].id}/notify`, {
    method: 'POST',
    headers: { Cookie: sessionCookie },
  });
  assert.equal(notifyRes.status, 200);
  const notifyData = await notifyRes.json();
  assert.equal(notifyData.counselor.email, 'riya@apexoverseas.test');
  assert.ok(notifyData.notification.whatsappDeepLink.includes('wa.me/'));
  assert.ok(notifyData.notification.emailMailtoLink.startsWith('mailto:'));

  // 10. Verify Counselor Private Cheat Sheet (Detailed Expert Output B)
  const counselorReportRes = await fetch(
    `${BASE_URL}/api/public/counselor-report/${leads[0].counselor_token}`,
  );
  assert.equal(counselorReportRes.status, 200);
  const { report } = await counselorReportRes.json();
  assert.equal(report.student_name, 'Aarav Mehta');
  assert.equal(report.target_course_level, "Master's in Data Science");
  assert.equal(report.prior_visa_refusal, 'Yes (Canada 2024)');
  assert.ok(typeof report.output_b.visa_risk_score === 'number');
  assert.ok(report.output_b.risk_score_explanation);
  assert.ok(report.output_b.senior_red_flag_alerts.length >= 4);
  assert.ok(report.output_b.country_visa_brief);
  assert.equal(report.output_b.country_visa_brief.country, 'UK');
  assert.ok(report.output_b.country_visa_brief.financial_proof_rule.includes('28'));
  assert.ok(report.output_b.matched_partner_universities.length > 0);
  assert.ok(report.output_b.matched_partner_universities[0].counselor_pitch_angle);
  assert.ok(report.output_b.matched_partner_universities[0].annual_tuition_fee);
  assert.ok(report.output_b.matched_partner_universities[0].initial_deposit);
  assert.ok(report.output_b.opening_counseling_script.length > 20);
  assert.ok(report.output_b.point_by_point_script.length >= 5);
  assert.ok(report.output_b.common_objections_and_rebuttals.length >= 3);

  // 11. Verify Country Visa Rules (Top 8 Countries) & Cron Refresh Endpoint
  const rulesRes = await fetch(`${BASE_URL}/api/agency/visa-rules`, {
    headers: { Cookie: sessionCookie },
  });
  assert.equal(rulesRes.status, 200);
  const rulesData = await rulesRes.json();
  assert.ok(rulesData.rules.length >= 8);

  const unauthCronRes = await fetch(`${BASE_URL}/api/cron/refresh-visa-rules`, {
    method: 'POST',
  });
  assert.equal(unauthCronRes.status, 401);

  const authCronRes = await fetch(`${BASE_URL}/api/cron/refresh-visa-rules`, {
    method: 'POST',
    headers: { Authorization: 'Bearer test-cron-secret' },
  });
  assert.equal(authCronRes.status, 200);
  const cronData = await authCronRes.json();
  assert.equal(cronData.ok, true);
  assert.ok(cronData.updatedCount >= 8);

  // 12. Verify Multi-Country Profile Match ("Not Sure / Open to Suggestions") + Live SSE Push
  const sseAbort = new AbortController();
  const sseRes = await fetch(`${BASE_URL}/api/agency/events`, {
    headers: { Cookie: sessionCookie },
    signal: sseAbort.signal,
  });
  assert.equal(sseRes.status, 200);
  const sseReader = sseRes.body.getReader();
  const decoder = new TextDecoder();
  let sseBuffer = '';

  const multiIntakeRes = await fetch(`${BASE_URL}/api/public/agency/apex-overseas/intake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Karthik Rao',
      phone_whatsapp: '+919849012345',
      target_country: 'Not Sure / Open to Suggestions',
      target_course_level: "Master's in Data Science / CS",
      highest_qualification: 'B.Tech / B.E. (CSE / IT)',
      percentage_cgpa: '65%',
      year_of_passing: 2023,
      gap_activity: 'Working Full-Time',
      backlogs: 6,
      backlogs_label: '6–10',
      english_status: 'IELTS 6.0',
      budget_funding: 'Need 100% Education Loan | Budget ₹15–25L',
      prior_visa_refusal: 'No',
      intake_source: 'Web Link',
    }),
  });
  assert.equal(multiIntakeRes.status, 201);
  const multiIntakeData = await multiIntakeRes.json();
  assert.ok(multiIntakeData.output_a.encouraging_summary.includes('eligible for'));
  assert.ok(!multiIntakeData.output_a.encouraging_summary.includes('Hertfordshire'));

  // Confirm SSE immediately pushed event: lead_created without manual refresh
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline && !sseBuffer.includes('Karthik Rao')) {
    const { value, done } = await sseReader.read();
    if (done) break;
    sseBuffer += decoder.decode(value, { stream: true });
  }
  sseAbort.abort();
  assert.ok(sseBuffer.includes('event: lead_created'));
  assert.ok(sseBuffer.includes('Karthik Rao'));

  const leadsAfterMultiRes = await fetch(`${BASE_URL}/api/agency/leads`, {
    headers: { Cookie: sessionCookie },
  });
  const leadsAfterMulti = await leadsAfterMultiRes.json();
  const karthikLead = leadsAfterMulti.leads.find((l) => l.student_name === 'Karthik Rao');
  assert.ok(karthikLead);

  const karthikReportRes = await fetch(
    `${BASE_URL}/api/public/counselor-report/${karthikLead.counselor_token}`,
  );
  assert.equal(karthikReportRes.status, 200);
  const { report: karthikReport } = await karthikReportRes.json();
  assert.ok(karthikReport.output_b.multi_country_comparison);
  assert.equal(karthikReport.output_b.multi_country_comparison.best_fit_country, 'UK');
  assert.ok(karthikReport.output_b.multi_country_comparison.backup_country);
  assert.ok(karthikReport.output_b.multi_country_comparison.country_pitch_script.length > 30);

  // 13. Verify Sanjay Scenario Guardrails (12th MPC + Master's Data Science + Canada + Self-Funded 15-25L)
  const sanjayRes = await fetch(`${BASE_URL}/api/public/agency/apex-overseas/intake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Sanjay Rai',
      phone_whatsapp: '+919606241911',
      target_country: 'Canada',
      target_course_level: "Master's in Data Science / CS",
      highest_qualification: '12th MPC / Science',
      percentage_cgpa: '68%',
      year_of_passing: 2025,
      gap_activity: 'Preparing for Exams / Unemployed',
      backlogs: 0,
      backlogs_label: '0',
      english_status: 'IELTS 6.5',
      budget_funding: 'Family Savings / Self-Funded | Budget ₹15–25L',
      prior_visa_refusal: 'No',
      intake_source: 'Desk QR',
    }),
  });
  assert.equal(sanjayRes.status, 201);

  const leadsAfterSanjayRes = await fetch(`${BASE_URL}/api/agency/leads`, {
    headers: { Cookie: sessionCookie },
  });
  const leadsAfterSanjay = await leadsAfterSanjayRes.json();
  const sanjayLead = leadsAfterSanjay.leads.find((l) => l.student_name === 'Sanjay Rai');
  assert.ok(sanjayLead);

  const sanjayReportRes = await fetch(
    `${BASE_URL}/api/public/counselor-report/${sanjayLead.counselor_token}`,
  );
  assert.equal(sanjayReportRes.status, 200);
  const { report: sanjayReport } = await sanjayReportRes.json();

  // Must NOT be Low Risk and must calibrate readiness_score = 100 - visa_risk_score
  assert.notEqual(sanjayReport.output_b.risk_level, 'Low');
  assert.equal(
    sanjayReport.output_b.readiness_score,
    100 - sanjayReport.output_b.visa_risk_score,
  );
  // Must NOT pitch University Canada West (MBA Masters) to a 12th CS student!
  assert.equal(sanjayReport.output_b.matched_partner_universities.length, 0);
  assert.ok(sanjayReport.output_b.no_match_guidance);
  assert.ok(!sanjayReport.output_b.no_match_guidance.includes("Master's in"));
  assert.ok(sanjayReport.output_b.no_match_guidance.includes('Data Science / CS'));
  // Spoken scripts must use first name only and conversational financial phrasing (no raw DB strings)
  assert.ok(sanjayReport.output_b.opening_counseling_script.includes('Hi Sanjay,'));
  assert.ok(!sanjayReport.output_b.opening_counseling_script.includes('Hi Sanjay Rai'));
  assert.ok(
    !sanjayReport.output_b.point_by_point_script[2].exact_script.includes("Master's in"),
  );
  assert.ok(
    !sanjayReport.output_b.point_by_point_script[3].exact_script.includes(
      'mandatory for most UG/PG',
    ),
  );
  assert.ok(
    sanjayReport.output_b.point_by_point_script[3].exact_script.includes('PAL letter'),
  );
  // Must catch INR budget shortfall & impossible progression
  assert.ok(sanjayReport.output_b.budget_math_summary.toLowerCase().includes('shortfall'));
  assert.ok(
    sanjayReport.output_b.senior_red_flag_alerts.some((a) =>
      a.trigger.toLowerCase().includes('impossible progression'),
    ),
  );
  assert.ok(
    sanjayReport.output_b.senior_red_flag_alerts.some((a) =>
      a.trigger.toLowerCase().includes('self-funded'),
    ),
  );

  // 14. Verify Re-Analyze preserves counselor_token and refreshes report cleanly
  const reanalyzeRes = await fetch(`${BASE_URL}/api/agency/leads/${sanjayLead.id}/reanalyze`, {
    method: 'POST',
    headers: { Cookie: sessionCookie },
  });
  assert.equal(reanalyzeRes.status, 200);
  const reanalyzeData = await reanalyzeRes.json();
  assert.equal(reanalyzeData.lead.counselor_token, sanjayLead.counselor_token);
  assert.notEqual(reanalyzeData.lead.risk_level, 'Low');
});
