export function formatLabel(value: string) {
  return value.trim();
}

export function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

export function maskSecret(value: string) {
  return value ? '•'.repeat(Math.min(value.length, 12)) : '';
}
