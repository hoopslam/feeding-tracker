export type Config = {
  supabaseUrl: string;
  serviceRoleKey: string;
  expoAccessToken: string | undefined;
  pollMs: number;
  batchSize: number;
  leaseSeconds: number;
};

/** Fails at startup, naming every problem, rather than on the first job. */
export function readConfig(env: Record<string, string | undefined>): Config {
  const problems: string[] = [];
  const required = (name: string): string => {
    const value = env[name]?.trim();
    if (!value) problems.push(`${name} is required`);
    return value ?? "";
  };
  const integer = (name: string, fallback: number, min: number, max: number): number => {
    const value = env[name]?.trim() ? Number(env[name]) : fallback;
    if (!Number.isInteger(value) || value < min || value > max) {
      problems.push(`${name} must be a whole number from ${min} to ${max}`);
    }
    return value;
  };
  const config: Config = {
    supabaseUrl: required("SUPABASE_URL").replace(/\/+$/, ""),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
    expoAccessToken: env.EXPO_ACCESS_TOKEN?.trim() || undefined,
    pollMs: integer("POLL_INTERVAL_MS", 5000, 500, 60_000),
    batchSize: integer("BATCH_SIZE", 50, 1, 100),
    // If a batch outlives its lease, another worker may send the rest of it again.
    leaseSeconds: integer("LEASE_SECONDS", 120, 60, 900),
  };
  if (problems.length > 0) throw new Error(problems.join("; "));
  return config;
}
