import { Pool } from "pg";

let pool: Pool | undefined;
let schemaReady: Promise<void> | undefined;

function getPool() {
  const connectionString =
    process.env.DATABASE_URL_POOLED ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.PRISMA_DATABASE_URL;
  if (!connectionString) throw new Error("A PostgreSQL connection string is required for webhook idempotency.");
  if (connectionString.startsWith("prisma+postgres://")) {
    throw new Error("WhatsApp idempotency requires a pooled PostgreSQL TCP URL, not Prisma Accelerate.");
  }
  pool ??= new Pool({
    connectionString,
    max: 1,
    ssl: /localhost|127\.0\.0\.1/.test(connectionString)
      ? false
      : { rejectUnauthorized: false },
    connectionTimeoutMillis: 8000,
  });
  return pool;
}

async function ensureSchema() {
  schemaReady ??= getPool()
    .query(`
      CREATE TABLE IF NOT EXISTS processed_webhook_messages (
        wamid varchar(255) PRIMARY KEY,
        processed_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS processed_webhook_messages_processed_at_idx
        ON processed_webhook_messages (processed_at);
    `)
    .then(() => undefined)
    .catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  await schemaReady;
}

/**
 * Atomically claims a Meta message ID. The primary key makes concurrent
 * webhook deliveries idempotent across serverless instances.
 */
export async function claimWhatsAppMessage(wamid: string): Promise<boolean> {
  if (!wamid || wamid.length > 255) return false;
  await ensureSchema();
  const result = await getPool().query(
    "INSERT INTO processed_webhook_messages (wamid) VALUES ($1) ON CONFLICT DO NOTHING RETURNING wamid",
    [wamid],
  );
  return result.rowCount === 1;
}

/** Retain only recent IDs; safe to call opportunistically from webhook traffic. */
export async function pruneProcessedWhatsAppMessages(): Promise<void> {
  await ensureSchema();
  await getPool().query(
    "DELETE FROM processed_webhook_messages WHERE processed_at < now() - interval '7 days'",
  );
}
