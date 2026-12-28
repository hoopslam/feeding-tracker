export type PushMessage = {
  to: string;
  title: string;
  body: string;
  sound: "default";
  channelId: string;
  /** Seconds. A phone that was off longer than this does not show the message. */
  ttl: number;
};

/** What Expo said about one message, now or in a later receipt. */
export type PushResult =
  | { status: "ok"; receiptId?: string }
  | { status: "error"; error: string };

/** Results are in the order of the messages. Throws when the whole request failed. */
export interface PushSender {
  send(messages: PushMessage[]): Promise<PushResult[]>;
  /** Receipts that are not ready yet are left out. */
  receipts(ids: string[]): Promise<Map<string, PushResult>>;
}

/** Expo's error for a token whose app was uninstalled or that lost permission. */
export const DEVICE_NOT_REGISTERED = "DeviceNotRegistered";

/** Expo accepts at most 100 messages per request. */
export const MAX_MESSAGES = 100;

const TIMEOUT_MS = 15_000;

type Ticket = { status: "ok"; id?: string } | { status: "error"; details?: { error?: string } };

const toResult = (ticket: Ticket): PushResult =>
  ticket.status === "ok"
    ? { status: "ok", receiptId: ticket.id }
    : { status: "error", error: ticket.details?.error ?? "Unknown" };

export function createExpoSender(accessToken: string | undefined): PushSender {
  const post = async (path: string, body: unknown): Promise<unknown> => {
    const response = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Expo answered ${response.status}`);
    return ((await response.json()) as { data: unknown }).data;
  };

  return {
    async send(messages) {
      const tickets = (await post("send", messages)) as Ticket[];
      if (tickets.length !== messages.length) throw new Error("Expo answered with the wrong number of tickets");
      return tickets.map(toResult);
    },
    async receipts(ids) {
      const receipts = (await post("getReceipts", { ids })) as Record<string, Ticket>;
      return new Map(Object.entries(receipts).map(([id, receipt]) => [id, toResult(receipt)]));
    },
  };
}
