import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getDb } from './db/index.js';
import { initializeSchema } from './db/schema.js';
import {
  refreshGlobalVisaRules,
  startVisaRulesCronScheduler,
} from './services/visaRuleUpdater.js';
import authRouter from './routes/auth.js';
import agencyRouter from './routes/agency.js';
import publicRouter from './routes/public.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function bootstrap() {
  const db = await getDb();
  await initializeSchema(db);
  startVisaRulesCronScheduler(db);
  console.log(`[db] Connected (${db.mode}) and schema verified.`);

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, dbMode: db.mode, service: 'nexa-copilot' });
  });

  app.post('/api/cron/refresh-visa-rules', async (req, res) => {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (cronSecret) {
      const authHeader = req.get('authorization') || '';
      const headerSecret = req.get('x-cron-secret') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : headerSecret.trim();
      if (token !== cronSecret) {
        res.status(401).json({ error: 'Invalid cron secret.' });
        return;
      }
    }

    try {
      const result = await refreshGlobalVisaRules(db);
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('[cron/refresh-visa-rules] error:', err);
      res.status(500).json({ error: 'Failed to refresh global visa rules.' });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/agency', agencyRouter);
  app.use('/api/public', publicRouter);

  // Serve Vite production bundle in production (or when built)
  const clientDistPath = path.resolve(__dirname, '../../client');
  const devDistFallback = path.resolve(process.cwd(), 'dist/client');
  const staticDir = fs.existsSync(clientDistPath) ? clientDistPath : devDistFallback;

  if (fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => {
    console.log(`[server] Nexa Copilot running on http://localhost:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start Nexa Copilot server:', err);
  process.exit(1);
});
