import { defineConfig } from "prisma/config";

/**
 * Prisma CLI config. The runtime client gets its URL from `databaseUrl()`.
 * The fallback only lets `prisma generate` run without a local database.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url:
      process.env.DATABASE_URL_POOLED ??
      process.env.DATABASE_URL ??
      "postgresql://localhost:5432/ragatlive",
  },
});
