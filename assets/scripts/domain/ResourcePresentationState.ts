export type DepletionTier = 'full' | 'medium' | 'low' | 'empty';
export type CarryTier = 'empty' | 'half' | 'full';

export function depletionTier(remaining: number, maxAmount: number): DepletionTier {
  const ratio = safeRatio(remaining, maxAmount);
  if (ratio > 0.66) return 'full';
  if (ratio > 0.25) return 'medium';
  if (ratio > 0) return 'low';
  return 'empty';
}

export function carryTier(amount: number, capacity: number): CarryTier {
  const ratio = safeRatio(amount, capacity);
  if (ratio <= 0.02) return 'empty';
  if (ratio < 0.75) return 'half';
  return 'full';
}

function safeRatio(amount: number, total: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (!Number.isFinite(total) || total <= 0) return 1;
  return Math.min(1, amount / total);
}
