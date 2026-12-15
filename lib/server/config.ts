import path from 'node:path';

/** Everything a court can set, read in one place. See .env.example. */
export const config = {
  /** Where the embedded database keeps its files when DATABASE_URL is not set. */
  dataDir(): string {
    return process.env.DATA_DIR ?? (process.env.VERCEL ? '/tmp/verbatim' : path.join(process.cwd(), 'data'));
  },
  /** A Postgres URL. Without it, Verbatim runs its own embedded Postgres in DATA_DIR. */
  databaseUrl(): string | undefined {
    return process.env.DATABASE_URL || undefined;
  },
  /** When true, only signed-in clerks can record, and the speech routes refuse everyone else. */
  requireSignIn(): boolean {
    return process.env.REQUIRE_SIGN_IN === 'true';
  },
  plotweaverBaseUrl(): string {
    return (process.env.PLOTWEAVER_BASE_URL || 'https://api.plotweaver.app/v1').replace(/\/+$/, '');
  },
  /** Running on Vercel, where the embedded database lives in temporary storage. */
  hosted(): boolean {
    return Boolean(process.env.VERCEL) && !process.env.DATABASE_URL;
  },
};
