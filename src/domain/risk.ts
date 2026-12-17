import { getDaysLeft } from './clock';
import { getBatchStatus } from './status';
import type { Batch, BatchConflict, BatchRiskInfo, Product, Risk } from './types';

export function classifyRisk(ratio: number): Risk {
  if (ratio < 0.15) return 'low';
  if (ratio < 0.5) return 'medium';
  return 'high';
}

export function computeFefoRiskMap(
  batches: Batch[],
  productsBySku: Record<string, Product>,
  today: Date
): Record<string, BatchRiskInfo> {
  const result: Record<string, BatchRiskInfo> = {};
  const grouped = new Map<string, Batch[]>();

  for (const batch of batches) {
    const list = grouped.get(batch.sku);
    if (list) {
      list.push(batch);
    } else {
      grouped.set(batch.sku, [batch]);
    }
  }

  for (const [sku, skuBatches] of grouped.entries()) {
    const product = productsBySku[sku];
    const avgDailySales = product ? product.avgDailySales : 0;

    const sorted = [...skuBatches].sort((a, b) => {
      const dateCmp = a.expiryDate.localeCompare(b.expiryDate);
      if (dateCmp !== 0) return dateCmp;
      return a.id.localeCompare(b.id);
    });

    let consumed = 0;

    for (const batch of sorted) {
      const daysLeft = getDaysLeft(batch.expiryDate, today);
      if (batch.quantity <= 0) {
        result[batch.id] = {
          batchId: batch.id,
          sellable: 0,
          atRiskQty: 0,
          ratio: 0,
          risk: 'low',
        };
        continue;
      }

      const capacity = Math.max(0, avgDailySales * daysLeft - consumed);
      const sellable = Math.min(batch.quantity, capacity);
      consumed += sellable;
      const atRiskQty = Math.max(0, batch.quantity - sellable);
      const ratio = batch.quantity > 0 ? atRiskQty / batch.quantity : 0;

      result[batch.id] = {
        batchId: batch.id,
        sellable,
        atRiskQty,
        ratio,
        risk: classifyRisk(ratio),
      };
    }
  }

  return result;
}

export function findBatchConflicts(
  batches: Batch[],
  productsBySku: Record<string, Product>,
  today: Date
): BatchConflict[] {
  const conflicts: BatchConflict[] = [];
  const grouped = new Map<string, Batch[]>();

  for (const batch of batches) {
    if (batch.quantity <= 0) continue;
    const product = productsBySku[batch.sku];
    if (!product) continue;
    const daysLeft = getDaysLeft(batch.expiryDate, today);
    const status = getBatchStatus(product.category, daysLeft);
    if (status === 'expired') continue;

    const list = grouped.get(batch.sku);
    if (list) {
      list.push(batch);
    } else {
      grouped.set(batch.sku, [batch]);
    }
  }

  for (const [sku, skuBatches] of grouped.entries()) {
    if (skuBatches.length < 2) continue;
    const product = productsBySku[sku];
    if (!product) continue;

    const sorted = [...skuBatches].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    for (let i = 0; i < sorted.length; i++) {
      const earlier = sorted[i];
      if (!earlier || earlier.frontShelf) continue;

      const earlierDays = getDaysLeft(earlier.expiryDate, today);
      let conflictingLater: Batch | undefined;

      for (let j = i + 1; j < sorted.length; j++) {
        const candidate = sorted[j];
        if (!candidate) continue;
        const candidateDays = getDaysLeft(candidate.expiryDate, today);
        const gap = candidateDays - earlierDays;
        if (gap <= 0) continue;

        if (candidate.frontShelf) {
          conflictingLater = candidate;
          break;
        }
        if (gap >= 3 && !conflictingLater) {
          conflictingLater = candidate;
        }
      }

      if (conflictingLater) {
        const laterDays = getDaysLeft(conflictingLater.expiryDate, today);
        conflicts.push({
          sku,
          productName: product.name,
          earlierBatch: earlier,
          laterBatch: conflictingLater,
          earlierDaysLeft: earlierDays,
          laterDaysLeft: laterDays,
          gapDays: laterDays - earlierDays,
        });
        break;
      }
    }
  }

  return conflicts.sort((a, b) => a.earlierDaysLeft - b.earlierDaysLeft);
}
