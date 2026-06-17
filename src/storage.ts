const KEY = "chainpop.best";

export function loadBest(): number {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

export function saveBest(score: number): void {
  try {
    localStorage.setItem(KEY, String(score));
  } catch {
    // localStorage 不可の環境では黙って無視
  }
}
