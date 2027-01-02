export type Device = { token: string; locale: string };

export type Job = {
  id: number;
  lease_id: string;
  event_kind: "feed" | "diaper" | "sleep" | "tummy";
  attempts: number;
  /** The recipient's devices that have not received this message yet. */
  devices: Device[];
};

/** The notification_jobs table, through its functions. Finishing a job whose lease expired does nothing. */
export interface JobQueue {
  claim(batchSize: number, leaseSeconds: number): Promise<Job[]>;
  complete(job: Job): Promise<void>;
  fail(job: Job, reason: string, delivered: string[]): Promise<void>;
  removeToken(token: string): Promise<void>;
}

const TIMEOUT_MS = 15_000;

/** Calls Supabase's REST API with the service-role key, the only role allowed to touch jobs. */
export function createSupabaseQueue(url: string, serviceRoleKey: string): JobQueue {
  const request = async (method: string, path: string, body?: unknown): Promise<unknown> => {
    const response = await fetch(`${url}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: serviceRoleKey,
        authorization: `Bearer ${serviceRoleKey}`,
        "content-type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Supabase answered ${response.status}`);
    return text ? JSON.parse(text) : null;
  };

  return {
    claim: async (batchSize, leaseSeconds) =>
      (await request("POST", "rpc/claim_notification_jobs", {
        batch_size: batchSize,
        lease_seconds: leaseSeconds,
      })) as Job[],
    async complete(job) {
      await request("POST", "rpc/complete_notification_job", { job_id: job.id, job_lease: job.lease_id });
    },
    async fail(job, reason, delivered) {
      await request("POST", "rpc/fail_notification_job", {
        job_id: job.id,
        job_lease: job.lease_id,
        reason,
        delivered,
      });
    },
    async removeToken(token) {
      await request("DELETE", `push_tokens?token=eq.${encodeURIComponent(token)}`);
    },
  };
}
