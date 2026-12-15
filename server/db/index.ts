import { Pool, type QueryResultRow } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';

export interface DbClient {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: T[]; rowCount: number }>;
  withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  mode: 'neon' | 'local-pglite';
}

let cachedDb: DbClient | null = null;

export async function getDb(): Promise<DbClient> {
  if (cachedDb) return cachedDb;

  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
      max: 10,
    });

    const clientWrapper: DbClient = {
      mode: 'neon',
      async query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
        const res = await pool.query<T>(text, params);
        return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
      },
      async withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
        const pgClient = await pool.connect();
        const txClient: DbClient = {
          mode: 'neon',
          async query<R extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
            const res = await pgClient.query<R>(text, params);
            return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
          },
          withTransaction: () => {
            throw new Error('Nested transactions are not supported');
          },
        };
        try {
          await pgClient.query('BEGIN');
          const result = await fn(txClient);
          await pgClient.query('COMMIT');
          return result;
        } catch (err) {
          await pgClient.query('ROLLBACK');
          throw err;
        } finally {
          pgClient.release();
        }
      },
    };

    cachedDb = clientWrapper;
    return cachedDb;
  }

  // Local embedded Postgres fallback when DATABASE_URL is not configured yet
  const rawDataDir = process.env.PGLITE_DATA_DIR?.trim();
  let pglite: PGlite;
  if (rawDataDir === 'memory') {
    pglite = new PGlite();
  } else {
    const dataDir = rawDataDir
      ? path.resolve(rawDataDir)
      : path.resolve(process.cwd(), '.local-pgdata');
    fs.mkdirSync(dataDir, { recursive: true });
    pglite = new PGlite(dataDir);
  }
  await pglite.waitReady;

  const localWrapper: DbClient = {
    mode: 'local-pglite',
    async query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
      const res = await pglite.query<T>(text, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      return pglite.transaction(async (tx) => {
        const txWrapper: DbClient = {
          mode: 'local-pglite',
          async query<R extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
            const res = await tx.query<R>(text, params);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
          withTransaction: () => {
            throw new Error('Nested transactions are not supported');
          },
        };
        return fn(txWrapper);
      });
    },
  };

  cachedDb = localWrapper;
  return cachedDb;
}
