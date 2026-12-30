import { randomBytes } from './random';

export function randomUniform(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error('maxExclusive must be a positive integer');
  }
  if (maxExclusive === 1) {
    return 0;
  }

  const maxUint = 0x1_0000_0000;
  const limit = maxUint - (maxUint % maxExclusive);
  while (true) {
    const bytes = randomBytes(4);
    const value = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
    if (value < limit) {
      return value % maxExclusive;
    }
  }
}

export function shuffleInPlace<T>(items: T[]): T[] {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = randomUniform(index + 1);
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
  return items;
}

export function pickRandom<T>(items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error('Cannot pick from an empty list');
  }
  return items[randomUniform(items.length)];
}

export function pickUnique<T>(items: readonly T[], count: number): T[] {
  if (count > items.length) {
    throw new Error('Cannot pick more unique items than available');
  }
  return shuffleInPlace([...items]).slice(0, count);
}
