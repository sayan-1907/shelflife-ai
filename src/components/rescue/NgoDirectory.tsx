import * as Popover from '@radix-ui/react-popover';
import {
  Award,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Phone,
  Snowflake,
  Split,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORY_PROFILES } from '../../config/categoryProfiles';
import { defaultClock } from '../../domain/clock';
import { getAvailablePickupSlots } from '../../domain/donations';
import type { NgoMatchResult, SplitBasketSuggestion } from '../../domain/types';
import { selectBatchesById, selectProductsBySku } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';

export interface NgoDirectoryProps {
  matches: NgoMatchResult[];
  splitSuggestion: SplitBasketSuggestion | null;
  hasBasketItems: boolean;
  onSelectNgoForDispatch: (ngoId: string) => void;
}

export function NgoDirectory({
  matches,
  splitSuggestion,
  hasBasketItems,
  onSelectNgoForDispatch,
}: NgoDirectoryProps) {
  const basket = useStore((s) => s.basket);
  const batches = useStore((s) => s.batches);
  const products = useStore((s) => s.products);
  const dispatchSplitDonation = useStore((s) => s.dispatchSplitDonation);

  const handleDispatchSplit = () => {
    if (!splitSuggestion) return;
    const now = defaultClock.now();
    const batchesById = selectBatchesById(batches);
    const productsBySku = selectProductsBySku(products);

    const legs = [];
    const linesPerLeg = [];

    for (const assignment of splitSuggestion.assignments) {
      const slots = getAvailablePickupSlots({
        ngo: assignment.ngo,
        basket: assignment.lines,
        batchesById,
        productsBySku,
        now,
      });
      const firstSlot = slots[0];
      if (!firstSlot) {
        toast.error(`No valid pickup slot available for ${assignment.ngo.name} before expiry.`);
        return;
      }
      legs.push({
        ngoId: assignment.ngo.id,
        pickupStart: firstSlot.startIso,
        pickupEnd: firstSlot.endIso,
      });
      linesPerLeg.push(assignment.lines);
    }

    dispatchSplitDonation(legs, linesPerLeg);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">NGO Directory</h2>
          <Badge variant="neutral">Demo data</Badge>
        </div>
        <span className="text-xs text-slate-500">
          {hasBasketItems ? 'Ranked by basket match score (0–100)' : 'Add items to score matches'}
        </span>
      </CardHeader>

      <CardContent className="space-y-4">
        {splitSuggestion && hasBasketItems && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-950">
                  <Split className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  <span>Split Basket Suggestion (100% Coverage)</span>
                </div>
                <p className="text-xs text-amber-900">
                  No single NGO covers every item in your basket. Split across{' '}
                  {splitSuggestion.assignments.length} partners:
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-amber-950 tabular-nums">
                  {splitSuggestion.assignments.map((a) => (
                    <li key={a.ngo.id}>
                      <strong>{a.ngo.name}</strong>: {a.units} units ({a.kg.toFixed(1)} kg)
                    </li>
                  ))}
                </ul>
              </div>
              <Button variant="amber" size="sm" onClick={handleDispatchSplit}>
                Dispatch Split ({splitSuggestion.assignments.length} Donations)
              </Button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {matches.map((match) => {
            const { ngo } = match;
            const zeroCoverage = hasBasketItems && match.acceptedUnits === 0;
            const partialCoverage =
              hasBasketItems && match.acceptedUnits > 0 && match.rejectedUnits > 0;

            return (
              <div
                key={ngo.id}
                className={cn(
                  'rounded-2xl border p-4 transition-all',
                  match.isBestMatch
                    ? 'border-emerald-500 bg-emerald-50/30 shadow-sm'
                    : 'border-slate-200 bg-white',
                  zeroCoverage && 'opacity-55'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{ngo.name}</h3>
                      {ngo.verified && (
                        <Badge variant="emerald">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Verified
                        </Badge>
                      )}
                      {match.isBestMatch && (
                        <Badge variant="emerald">
                          <Award className="h-3 w-3" aria-hidden="true" />
                          Best Match for your basket
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {ngo.area} · {ngo.distanceKm.toFixed(1)} km
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {ngo.hours.open}–{ngo.hours.close}
                        {match.isOpenNow ? (
                          <span className="font-semibold text-emerald-700">· Open now</span>
                        ) : match.opensLaterToday ? (
                          <span className="font-medium text-amber-700">· Opens later</span>
                        ) : (
                          <span className="text-slate-400">· Closed</span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                        {ngo.rating.toFixed(1)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {ngo.phone}
                      </span>
                    </div>
                  </div>

                  {hasBasketItems && (
                    <div className="flex items-center gap-2">
                      <div className="text-right tabular-nums">
                        <div className="text-xs text-slate-500">Match score</div>
                        <div className="text-lg font-bold text-slate-900">{match.score}/100</div>
                      </div>
                      <Popover.Root>
                        <Popover.Trigger asChild>
                          <button
                            type="button"
                            aria-label={`View score breakdown for ${ngo.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                          >
                            <Info className="h-4 w-4" />
                          </button>
                        </Popover.Trigger>
                        <Popover.Portal>
                          <Popover.Content
                            side="left"
                            sideOffset={6}
                            className="z-50 w-60 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-xl"
                          >
                            <div className="font-semibold text-slate-900">Score Breakdown</div>
                            <dl className="mt-2 space-y-1.5 tabular-nums">
                              <div className="flex justify-between">
                                <dt className="text-slate-500">Coverage (50)</dt>
                                <dd className="font-medium">{match.breakdown.coverage}</dd>
                              </div>
                              <div className="flex justify-between">
                                <dt className="text-slate-500">Distance (20)</dt>
                                <dd className="font-medium">{match.breakdown.distance}</dd>
                              </div>
                              <div className="flex justify-between">
                                <dt className="text-slate-500">Hours fit (15)</dt>
                                <dd className="font-medium">{match.breakdown.hoursFit}</dd>
                              </div>
                              <div className="flex justify-between">
                                <dt className="text-slate-500">Capacity (15)</dt>
                                <dd className="font-medium">{match.breakdown.capacity}</dd>
                              </div>
                            </dl>
                            <Popover.Arrow className="fill-white" />
                          </Popover.Content>
                        </Popover.Portal>
                      </Popover.Root>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ngo.acceptedCategories.map((cat) => (
                      <Badge key={cat} variant="neutral">
                        {CATEGORY_PROFILES[cat].shortLabel}
                      </Badge>
                    ))}
                    <Badge variant={ngo.hasRefrigeration ? 'sky' : 'slate'}>
                      <Snowflake className="h-3 w-3" aria-hidden="true" />
                      {ngo.hasRefrigeration ? 'Cold chain' : 'Ambient only'}
                    </Badge>
                    <Badge variant="neutral" className="tabular-nums">
                      Cap {ngo.capacityKgPerDay} kg/day
                    </Badge>
                  </div>

                  <Button
                    variant={match.isBestMatch ? 'primary' : 'outline'}
                    size="sm"
                    disabled={basket.length === 0 || zeroCoverage}
                    onClick={() => onSelectNgoForDispatch(ngo.id)}
                  >
                    Schedule Pickup
                  </Button>
                </div>

                {(zeroCoverage || partialCoverage) && match.unacceptedReason && (
                  <p className="mt-2 text-xs font-medium text-orange-700">
                    {match.unacceptedReason}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
