const CLEAR_MS = 30_000;

export async function copyWithAutoClear(value: string, timeoutMs = CLEAR_MS): Promise<void> {
  if (!value || !navigator.clipboard?.writeText) {
    return;
  }
  await navigator.clipboard.writeText(value);
  window.setTimeout(() => {
    void navigator.clipboard.readText?.()
      .then((current) => {
        if (current === value) {
          return navigator.clipboard.writeText('');
        }
        return undefined;
      })
      .catch(() => undefined);
  }, timeoutMs);
}
