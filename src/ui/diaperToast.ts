export type DiaperToast = {
  diaperId: string;
  token: number;
};

type Listener = (toast: DiaperToast | null) => void;

let current: DiaperToast | null = null;
let token = 0;
const listeners = new Set<Listener>();

export function showDiaperToast(diaperId: string): void {
  token += 1;
  current = { diaperId, token };
  for (const listener of listeners) listener(current);
}

export function clearDiaperToast(): void {
  if (!current) return;
  current = null;
  for (const listener of listeners) listener(null);
}

export function subscribeDiaperToast(listener: Listener): () => void {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}
