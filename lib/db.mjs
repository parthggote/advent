import pg from "pg";

const { Pool } = pg;

function buildPoolConfig(rawUrl) {
  const value = (rawUrl || "").trim();
  if (!value) {
    throw new Error("DATABASE_URL is not configured.");
  }

  // Support passwords containing an unencoded '@' (e.g. postgresql://user:pass@word@host:5432/db).
  const match = value.match(/^postgres(?:ql)?:\/\/([^:]+):(.+)@([^/@:]+)(?::(\d+))?\/([^?]*)(\?.*)?$/i);
  if (match) {
    const [, rawUser, rawPassword, host, portStr, rawDb, query = ""] = match;
    const isLocal = host === "localhost" || host === "127.0.0.1";
    const sslDisabled = /sslmode=disable/i.test(query);
    return {
      user: decodeURIComponent(rawUser),
      password: rawPassword.includes("%") ? safeDecode(rawPassword) : rawPassword,
      host,
      port: portStr ? Number(portStr) : 5432,
      database: decodeURIComponent(rawDb || "postgres"),
      ssl: isLocal || sslDisabled ? false : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 8000,
    };
  }

  const parsed = new URL(value);
  const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  const sslDisabled = parsed.searchParams.get("sslmode") === "disable";
  return {
    connectionString: value,
    ssl: isLocal || sslDisabled ? false : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 8000,
  };
}

function safeDecode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export function getPool() {
  if (!globalThis.__adventPgPool) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    globalThis.__adventPgPool = new Pool(buildPoolConfig(url));
  }
  return globalThis.__adventPgPool;
}

export async function ensureSchema() {
  if (!globalThis.__adventSchemaPromise) {
    globalThis.__adventSchemaPromise = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS advent_calendars (
          id TEXT PRIMARY KEY,
          recipient TEXT NOT NULL DEFAULT 'Anushka (chiu mauu)',
          sender TEXT NOT NULL DEFAULT 'Parth',
          cards JSONB NOT NULL,
          custom_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
          music_day INTEGER NOT NULL DEFAULT 14,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS advent_media (
          id UUID PRIMARY KEY,
          kind TEXT NOT NULL CHECK (kind IN ('image', 'video', 'audio')),
          mime_type TEXT NOT NULL,
          filename TEXT NOT NULL DEFAULT '',
          size_bytes INTEGER NOT NULL,
          data BYTEA NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })().catch((error) => {
      globalThis.__adventSchemaPromise = null;
      throw error;
    });
  }
  return globalThis.__adventSchemaPromise;
}

