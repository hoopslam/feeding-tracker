/** 1s, 2s, 4s, 8s, 16s, then 32s. */
export function retryDelayMs(failures: number): number {
  const step = Math.min(Math.max(Math.floor(failures), 1), 6);
  return 1000 * 2 ** (step - 1);
}

export const MAX_SYNC_RETRIES = 6;
