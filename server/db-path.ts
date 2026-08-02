/** SQLite file path — ignore Railway Postgres DATABASE_URL if one is attached. */
export function resolveSqlitePath(): string {
  const configured = process.env.SQLITE_PATH?.trim();
  if (configured) return configured;

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) return "data.db";

  const lower = databaseUrl.toLowerCase();
  if (
    lower.startsWith("postgres://") ||
    lower.startsWith("postgresql://") ||
    lower.startsWith("mysql://") ||
    lower.startsWith("mongodb://")
  ) {
    return "data.db";
  }

  return databaseUrl;
}