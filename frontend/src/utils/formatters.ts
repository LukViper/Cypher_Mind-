// Placeholder utility functions for future formatting helpers.
export function formatLabel(value: string) {
  return value.trim().toLowerCase();
}

export function formatDate(value: string) {
  return new Date(value).toISOString();
}
