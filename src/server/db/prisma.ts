import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { databaseUrl } from "@/config/env";

let client: PrismaClient | undefined;

/**
 * Lazy Prisma client. Call it only after `ready()` says PostgreSQL is up, so
 * the in-memory development and test path never opens a second pool.
 */
export function getPrisma(): PrismaClient {
  if (client) return client;
  const url = databaseUrl();
  if (!url) {
    throw new Error("Prisma needs DATABASE_URL or DATABASE_URL_POOLED.");
  }
  client = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
  return client;
}
