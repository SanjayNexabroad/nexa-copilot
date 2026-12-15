import { z } from 'zod';
import type { DbClient } from '../db/index.js';
import { BASELINE_VISA_RULES } from '../db/schema.js';
import type { VisaRule } from '../../shared/types.js';

const RefreshedRuleSchema = z.object({
  country: z.string().min(2),
  visa_route: z.string().min(3),
  min_academic_pct: z.number().min(40).max(90),
  max_recommended_gap_years: z.number().int().min(1).max(10),
  typical_ielts_min: z.number().min(5.0).max(8.0),
  typical_pte_min: z.number().min(40).max(85),
  min_annual_budget_usd: z.number().int().min(8000).max(80000),
  financial_proof_rule: z.string().min(10),
  post_study_work_rights: z.string().min(10),
  part_time_work_limit: z.string().min(5),
  dependents_policy: z.string().min(5),
  credibility_interview_triggers: z.string().min(10),
  key_visa_notes: z.string().min(10),
});

const RefreshResponseSchema = z.object({
  rules: z.array(RefreshedRuleSchema).min(1),
});

function buildRuleRefreshPrompt(currentRules: VisaRule[]): string {
  const today = new Date().toISOString().slice(0, 10);
  return `You are an international student visa compliance analyst. Today's date is ${today}.

Review and update the student visa eligibility & counseling reference rules for these study abroad destinations:
${currentRules.map((r) => `- ${r.country}`).join('\n')}

Current stored rules in Neon:
${JSON.stringify(
  currentRules.map((r) => ({
    country: r.country,
    visa_route: r.visa_route,
    min_academic_pct: Number(r.min_academic_pct),
    max_recommended_gap_years: r.max_recommended_gap_years,
    typical_ielts_min: Number(r.typical_ielts_min),
    typical_pte_min: Number(r.typical_pte_min),
    min_annual_budget_usd: r.min_annual_budget_usd,
    financial_proof_rule: r.financial_proof_rule,
    post_study_work_rights: r.post_study_work_rights,
    part_time_work_limit: r.part_time_work_limit,
    dependents_policy: r.dependents_policy,
    credibility_interview_triggers: r.credibility_interview_triggers,
    key_visa_notes: r.key_visa_notes,
  })),
)}

Return strictly valid JSON with shape { "rules": [ ... ] } preserving every country above with accurate, actionable details for study abroad counselors (financial proof thresholds, GIC/blocked account/28-day rules, post-study work rights, part-time work limits, dependents rules, and credibility interview triggers).`;
}

async function fetchAiUpdatedRules(currentRules: VisaRule[]): Promise<{
  rules: Array<z.infer<typeof RefreshedRuleSchema>>;
  source: string;
} | null> {
  const prompt = buildRuleRefreshPrompt(currentRules);
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          // Enable Google Search grounding when available to pick up latest policy changes
          tools: [{ google_search: {} }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = RefreshResponseSchema.parse(JSON.parse(text));
          return { rules: parsed.rules, source: 'Gemini + Google Search policy sync' };
        }
      }
    } catch (err) {
      console.warn('[visa-cron] Gemini grounded refresh failed, trying fallback:', err);
    }
  }

  if (openaiKey) {
    try {
      const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'Return strictly valid JSON.' },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          const parsed = RefreshResponseSchema.parse(JSON.parse(text));
          return { rules: parsed.rules, source: 'OpenAI policy sync' };
        }
      }
    } catch (err) {
      console.warn('[visa-cron] OpenAI refresh failed, using baseline sync:', err);
    }
  }

  return null;
}

export async function refreshGlobalVisaRules(db: DbClient): Promise<{
  updatedCount: number;
  source: string;
  refreshedAt: string;
}> {
  const existingRes = await db.query<VisaRule>(
    'SELECT * FROM global_visa_rules ORDER BY country ASC',
  );
  const currentRules = existingRes.rows;

  const aiResult = currentRules.length > 0 ? await fetchAiUpdatedRules(currentRules) : null;
  const rulesToSave = aiResult ? aiResult.rules : BASELINE_VISA_RULES;
  const source = aiResult ? aiResult.source : 'Curated baseline policy sync';

  for (const rule of rulesToSave) {
    await db.query(
      `INSERT INTO global_visa_rules (
        country, visa_route, min_academic_pct, max_recommended_gap_years,
        typical_ielts_min, typical_pte_min, min_annual_budget_usd,
        financial_proof_rule, post_study_work_rights, part_time_work_limit,
        dependents_policy, credibility_interview_triggers, key_visa_notes,
        last_updated_at, source_summary
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), $14)
      ON CONFLICT (country) DO UPDATE SET
        visa_route = EXCLUDED.visa_route,
        min_academic_pct = EXCLUDED.min_academic_pct,
        max_recommended_gap_years = EXCLUDED.max_recommended_gap_years,
        typical_ielts_min = EXCLUDED.typical_ielts_min,
        typical_pte_min = EXCLUDED.typical_pte_min,
        min_annual_budget_usd = EXCLUDED.min_annual_budget_usd,
        financial_proof_rule = EXCLUDED.financial_proof_rule,
        post_study_work_rights = EXCLUDED.post_study_work_rights,
        part_time_work_limit = EXCLUDED.part_time_work_limit,
        dependents_policy = EXCLUDED.dependents_policy,
        credibility_interview_triggers = EXCLUDED.credibility_interview_triggers,
        key_visa_notes = EXCLUDED.key_visa_notes,
        last_updated_at = NOW(),
        source_summary = EXCLUDED.source_summary;`,
      [
        rule.country,
        rule.visa_route,
        rule.min_academic_pct,
        rule.max_recommended_gap_years,
        rule.typical_ielts_min,
        rule.typical_pte_min,
        rule.min_annual_budget_usd,
        rule.financial_proof_rule,
        rule.post_study_work_rights,
        rule.part_time_work_limit,
        rule.dependents_policy,
        rule.credibility_interview_triggers,
        rule.key_visa_notes,
        source,
      ],
    );
  }

  return {
    updatedCount: rulesToSave.length,
    source,
    refreshedAt: new Date().toISOString(),
  };
}

/**
 * Starts a lightweight recurring check inside the server process AND ensures
 * stale rules (> VISA_RULES_REFRESH_DAYS, default 7 days) auto-refresh without
 * blocking startup. Works alongside Render Cron Jobs calling POST /api/cron/refresh-visa-rules.
 */
export function startVisaRulesCronScheduler(db: DbClient): void {
  const refreshDays = Math.max(1, Number(process.env.VISA_RULES_REFRESH_DAYS || 7));
  const checkIntervalMs = 1000 * 60 * 60 * 12; // check every 12 hours

  const checkAndRefreshIfStale = async () => {
    try {
      const res = await db.query<{ oldest_update: string | null }>(
        `SELECT MIN(last_updated_at)::text AS oldest_update FROM global_visa_rules`,
      );
      const oldestStr = res.rows[0]?.oldest_update;
      if (!oldestStr) return;

      const ageMs = Date.now() - new Date(oldestStr).getTime();
      const maxAgeMs = refreshDays * 24 * 60 * 60 * 1000;
      if (ageMs >= maxAgeMs) {
        console.log(`[visa-cron] Country visa rules are older than ${refreshDays}d; refreshing...`);
        const result = await refreshGlobalVisaRules(db);
        console.log(`[visa-cron] Refreshed ${result.updatedCount} countries (${result.source}).`);
      }
    } catch (err) {
      console.error('[visa-cron] Scheduled check failed:', err);
    }
  };

  // Run initial staleness check asynchronously after boot, then every 12 hours
  const timer = setInterval(() => {
    void checkAndRefreshIfStale();
  }, checkIntervalMs);
  timer.unref();

  if (process.env.NODE_ENV !== 'test') {
    setTimeout(() => {
      void checkAndRefreshIfStale();
    }, 5000).unref();
  }
}
