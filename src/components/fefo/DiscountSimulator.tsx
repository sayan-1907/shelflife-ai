import * as Slider from '@radix-ui/react-slider';
import { Percent, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency, formatCurrencyPrecise } from '../../config/locale';
import { getCurrentPrice, simulateDiscount } from '../../domain/pricing';
import { isActionAllowed } from '../../domain/status';
import type { EnrichedBatch } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { AssumptionsPopover } from '../ui/AssumptionsPopover';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { StatusBadge } from '../ui/StatusBadge';
import { SellOrDonateCards } from './SellOrDonateCards';

export interface DiscountSimulatorProps {
  selectableBatches: EnrichedBatch[];
  selectedItem: EnrichedBatch | null;
  onSelectBatch: (batchId: string) => void;
}

export function DiscountSimulator({
  selectableBatches,
  selectedItem,
  onSelectBatch,
}: DiscountSimulatorProps) {
  const settings = useStore((s) => s.settings);
  const applyDiscount = useStore((s) => s.applyDiscount);

  const sim = selectedItem
    ? simulateDiscount(
        selectedItem.batch,
        selectedItem.product,
        selectedItem.daysLeft,
        settings.assumptions
      )
    : null;

  const [discountPct, setDiscountPct] = useState<number>(0);

  useEffect(() => {
    if (selectedItem && sim) {
      setDiscountPct(
        selectedItem.batch.discountPct > 0
          ? selectedItem.batch.discountPct
          : sim.recommendedDiscountPct
      );
    }
  }, [selectedItem?.batch.id, sim?.recommendedDiscountPct]);

  if (!selectedItem || !sim) {
    return (
      <Card>
        <CardContent>
          <EmptyState
            icon={<SlidersHorizontal className="h-5 w-5" />}
            title="No active batches to simulate"
            description="Add or reset demo stock to run elasticity-based markdown simulations."
          />
        </CardContent>
      </Card>
    );
  }

  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  const minStep = sim.allowedSteps[0] ?? 10;
  const maxStep = sim.allowedSteps[sim.allowedSteps.length - 1] ?? 10;
  const activePoint =
    sim.points.find((p) => p.discountPct === discountPct) ?? sim.recommendedPoint;
  const effectivePct = sim.canDiscount ? activePoint.discountPct : 0;
  const markdownPrice = getCurrentPrice(selectedItem.product.price, effectivePct);
  const canApplyStatus = isActionAllowed(selectedItem.status, 'discount');

  const chartData = sim.points.map((pt) => ({
    discountLabel: `${pt.discountPct}%`,
    discountPct: pt.discountPct,
    projectedRevenue: Math.round(pt.projectedRevenue),
    isRecommended: pt.isRecommended,
  }));

  return (
    <Card className="lg:sticky lg:top-20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Percent className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Demand-Aware Discount Simulator
          </h2>
          <AssumptionsPopover highlight="pricing" />
        </div>
        <StatusBadge status={selectedItem.status} daysLeft={selectedItem.daysLeft} compact />
      </CardHeader>

      <CardContent className="space-y-4">
        <div>
          <label
            htmlFor="simulator-batch-select"
            className="block text-xs font-medium text-slate-600"
          >
            Simulated batch
          </label>
          <select
            id="simulator-batch-select"
            value={selectedItem.batch.id}
            onChange={(e) => onSelectBatch(e.target.value)}
            className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            {selectableBatches.map((b) => (
              <option key={b.batch.id} value={b.batch.id}>
                {b.product.name} ({b.batch.batchCode}) · {b.daysLeft}d left · {b.batch.quantity}{' '}
                units
              </option>
            ))}
          </select>
        </div>

        {/* Price & Slider */}
        {!sim.canDiscount ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {sim.disabledReason}
          </div>
        ) : (
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs text-slate-500">Markdown price at {effectivePct}% off</div>
                <div className="mt-0.5 flex items-baseline gap-2 tabular-nums">
                  <span className="text-lg font-semibold text-emerald-700">
                    {formatCurrencyPrecise(markdownPrice, localeConfig)}
                  </span>
                  <span className="text-xs text-slate-400 line-through">
                    {formatCurrencyPrecise(selectedItem.product.price, localeConfig)}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <Badge variant="emerald">Recommended: {sim.recommendedDiscountPct}%</Badge>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  Cost floor max: {sim.allowedMaxPct}%
                </div>
              </div>
            </div>

            <div className="pt-1">
              <Slider.Root
                aria-label="Markdown discount percentage"
                min={minStep}
                max={maxStep}
                step={5}
                value={[effectivePct >= minStep ? effectivePct : sim.recommendedDiscountPct]}
                onValueChange={(vals) => {
                  if (typeof vals[0] === 'number') setDiscountPct(vals[0]);
                }}
                className="relative flex h-6 w-full touch-none select-none items-center"
              >
                <Slider.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-slate-200">
                  <Slider.Range className="absolute h-full bg-emerald-600" />
                </Slider.Track>
                <Slider.Thumb className="block h-5 w-5 rounded-full border-2 border-emerald-600 bg-white shadow transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2" />
              </Slider.Root>
              <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                <span>{minStep}%</span>
                <span>Current: {effectivePct}%</span>
                <span>{maxStep}%</span>
              </div>
            </div>
          </div>
        )}

        {/* Revenue Curve */}
        <div className="rounded-xl border border-slate-200 p-3">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">Projected revenue curve</span>
            <span className="text-[11px] text-slate-500">0% baseline vs. markdown steps</span>
          </div>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="discountLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} width={46} />
                <RechartsTooltip
                  formatter={(value: number) => [
                    formatCurrency(value, localeConfig),
                    'Projected revenue',
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="projectedRevenue"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#059669' }}
                  activeDot={{ r: 5 }}
                />
                {sim.canDiscount && (
                  <ReferenceDot
                    x={`${sim.recommendedDiscountPct}%`}
                    y={Math.round(sim.recommendedPoint.projectedRevenue)}
                    r={6}
                    fill="#d97706"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Projected Metrics + 0% Baseline */}
        <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="text-slate-500">Projected units cleared</div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900">
              {Math.round(activePoint.clearedPct * 100)}% ({activePoint.projectedSold.toFixed(1)})
            </div>
            <div className="text-[11px] text-slate-500">
              0% baseline: {sim.baseline.projectedSold.toFixed(1)} units
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="text-slate-500">Projected revenue recovered</div>
            <div className="mt-0.5 text-sm font-semibold text-emerald-700">
              {formatCurrency(activePoint.projectedRevenue, localeConfig)}
            </div>
            <div className="text-[11px] text-slate-500">
              0% baseline: {formatCurrency(sim.baseline.projectedRevenue, localeConfig)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="text-slate-500">Projected residual at-risk</div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900">
              {activePoint.residualAtRisk.toFixed(1)} units
            </div>
            <div className="text-[11px] text-slate-500">
              0% baseline: {sim.baseline.residualAtRisk.toFixed(1)} units
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="text-slate-500">Loss if wasted · Margin/unit</div>
            <div className="mt-0.5 text-sm font-semibold text-rose-700">
              {formatCurrency(activePoint.lossIfWasted, localeConfig)}
            </div>
            <div className="text-[11px] text-slate-600">
              Projected margin: {formatCurrencyPrecise(activePoint.marginPerUnit, localeConfig)}
              /unit
            </div>
          </div>
        </div>

        {/* Apply action */}
        {canApplyStatus ? (
          <Button
            variant="primary"
            className="w-full"
            disabled={!sim.canDiscount}
            onClick={() => applyDiscount(selectedItem.batch.id, effectivePct)}
          >
            Apply {effectivePct}% discount
          </Button>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-center text-xs text-slate-600">
            Early-warning Fresh batch: markdowns unlock automatically when it enters Push to Front.
          </div>
        )}

        <SellOrDonateCards item={selectedItem} />
      </CardContent>
    </Card>
  );
}
