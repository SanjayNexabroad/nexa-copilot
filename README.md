# Nexa Copilot (NexaAbroad v1)

Pure B2B SaaS **Student Gap Analyzer & Counselor Cheat Sheet** for Study Abroad Consultancies.

## Architecture (Neon + Render)

- **Backend & Frontend**: Single Render Web Service (`express` + `vite` React + TypeScript + Tailwind CSS)
- **Database**: Neon Serverless Postgres (`DATABASE_URL`) with 4 lean operational tables (`agencies`, `counselors`, `partner_universities`, `student_reports`) + `global_visa_rules` reference table.
  - When `DATABASE_URL` is unset locally, automatically falls back to embedded local Postgres (`@electric-sql/pglite`) so you can test end-to-end without external credentials.
- **AI Evaluation Engine**: Single structured LLM call (`GEMINI_API_KEY` or `OPENAI_API_KEY`) generating isolated `output_a` (student-facing) and `output_b` (counselor-facing), with a deterministic rule-based fallback when no API key is configured.
- **Strict Cutoff**: Nexa Copilot stops the moment an Agency Admin clicks **Assign to [Counselor]**, dispatching WhatsApp/Email alerts (`WHATSAPP_WEBHOOK_URL` / `RESEND_API_KEY` / `EMAIL_WEBHOOK_URL`) and marking the lead `Assigned`.

## Local Development

```bash
cp .env.example .env
npm install
npm run dev
```

- Frontend dev server: `http://localhost:5173`
- Express API server: `http://localhost:3000`

## Production Build & Test

```bash
npm run typecheck
npm run build
node --test tests/e2e.test.mjs
npm start
```

## Deploy to Render

1. Create a Neon Postgres database and copy its `DATABASE_URL`.
2. Connect this repository to Render using `render.yaml` (`buildCommand: npm install && npm run build`, `startCommand: npm start`).
3. Set `DATABASE_URL`, `APP_BASE_URL` (your Render/custom domain), and `GEMINI_API_KEY` (or `OPENAI_API_KEY`) in Render Environment Variables.
