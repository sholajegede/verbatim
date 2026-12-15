import { mkdirSync } from 'node:fs';
import { config } from './config';

export type Row = Record<string, unknown>;

export interface Db {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}

const SCHEMA = `
create table if not exists courts (
  id text primary key,
  name text not null,
  location text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists clerks (
  id text primary key,
  name text not null,
  username text not null unique,
  court_id text not null references courts(id),
  pass_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);
create table if not exists records (
  id text primary key,
  case_number text not null default '',
  title text not null default '',
  case_type text not null default '',
  court_id text references courts(id),
  clerk_id text references clerks(id),
  status text not null default 'open',
  started_at timestamptz not null,
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  turns integer not null default 0,
  checked integer not null default 0,
  flagged integer not null default 0,
  languages text not null default '',
  body text not null,
  encrypted boolean not null default false,
  fingerprint text not null default ''
);
create index if not exists records_updated on records (updated_at desc);
create index if not exists records_fingerprint on records (fingerprint);
create table if not exists audit (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor_type text not null,
  actor_id text,
  actor_name text,
  action text not null,
  target text,
  detail text not null default ''
);
create index if not exists audit_at on audit (at desc);
create table if not exists usage (
  id bigserial primary key,
  at timestamptz not null default now(),
  kind text not null,
  visitor text,
  path text,
  source text,
  country text,
  city text,
  language text,
  detail text,
  amount real
);
create index if not exists usage_at on usage (at desc);
`;

// One connection per process. Next builds pages and API routes as separate bundles, so the
// handle lives on globalThis: two embedded databases on the same folder would corrupt it.
const holder = globalThis as unknown as { __verbatimDb?: Promise<Db> };

/** Postgres from DATABASE_URL, or an embedded Postgres kept in DATA_DIR on this machine. */
export function db(): Promise<Db> {
  holder.__verbatimDb ??= connect().catch((error) => {
    holder.__verbatimDb = undefined;
    throw error;
  });
  return holder.__verbatimDb;
}

async function connect(): Promise<Db> {
  const url = config.databaseUrl();
  let client: Db;
  if (url) {
    const { default: postgres } = await import('postgres');
    // prepare: false, because hosted Postgres often sits behind a connection pooler that cannot keep prepared statements.
    const sql = postgres(url, { max: 5, prepare: false, onnotice: () => undefined });
    client = { query: async (text, params = []) => (await sql.unsafe(text, params as never[])) as never };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const dir = config.dataDir();
    mkdirSync(dir, { recursive: true });
    const lite = new PGlite(dir);
    client = { query: async (text, params = []) => (await lite.query(text, params)).rows as never };
  }
  for (const statement of SCHEMA.split(';').map((s) => s.trim()).filter(Boolean)) {
    await client.query(statement);
  }
  return client;
}
