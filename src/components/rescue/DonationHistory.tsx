import { format } from 'date-fns';
import { History, XCircle } from 'lucide-react';
import type { Donation, DonationStatus } from '../../domain/types';
import { selectNgosById, selectProductsBySku } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';

const STATUS_BADGE_MAP: Record<DonationStatus, { label: string; variant: BadgeVariant }> = {
  pending_pickup: { label: 'Pending Pickup', variant: 'amber' },
  collected: { label: 'Collected', variant: 'emerald' },
  rejected: { label: 'Rejected', variant: 'rose' },
  missed: { label: 'Missed', variant: 'rose' },
  cancelled: { label: 'Cancelled', variant: 'slate' },
};

function DonationProgress({ status }: { status: DonationStatus }) {
  const steps = ['Created', 'Dispatched', 'Pickup', status === 'collected' ? 'Collected' : 'Outcome'];
  const activeCount = status === 'pending_pickup' ? 3 : 4;
  const isNegative = status === 'rejected' || status === 'missed' || status === 'cancelled';

  return (
    <div
      className="flex min-w-[160px] items-center gap-1"
      aria-label={`Progress: ${STATUS_BADGE_MAP[status].label}`}
    >
      {steps.map((label, idx) => {
        const done = idx < activeCount;
        const barColor = !done
          ? 'bg-slate-200'
          : idx === 3 && isNegative
            ? 'bg-rose-400'
            : 'bg-emerald-500';
        return (
          <div key={label} className="flex flex-1 flex-col gap-0.5">
            <div className={cn('h-1.5 rounded-full', barColor)} />
            <span className="text-[10px] text-slate-500">{label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function DonationHistory() {
  const donations = useStore((s) => s.donations);
  const ngos = useStore((s) => s.ngos);
  const products = useStore((s) => s.products);
  const role = useStore((s) => s.role);
  const updateDonationStatus = useStore((s) => s.updateDonationStatus);

  const ngosById = selectNgosById(ngos);
  const productsBySku = selectProductsBySku(products);

  const summarizeLines = (d: Donation) =>
    d.lines
      .map((l) => `${l.quantity} × ${productsBySku[l.sku]?.name ?? l.sku}`)
      .join(', ');

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Donation History &amp; Tracking</h2>
        </div>
        <Badge variant="neutral" className="tabular-nums">
          {donations.length} total
        </Badge>
      </CardHeader>

      <CardContent>
        {donations.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="No donations logged yet"
            description="Scheduled NGO pickups will appear here with live tracking."
          />
        ) : (
          <>
            {/* Desktop table (md and up) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th scope="col" className="pb-2.5 pr-4">
                      Donation / NGO
                    </th>
                    <th scope="col" className="pb-2.5 pr-4">
                      Items
                    </th>
                    <th scope="col" className="pb-2.5 pr-4">
                      Pickup &amp; Updated
                    </th>
                    <th scope="col" className="pb-2.5 pr-4">
                      Status
                    </th>
                    <th scope="col" className="pb-2.5 pr-4">
                      Progress
                    </th>
                    <th scope="col" className="pb-2.5 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {donations.map((donation) => {
                    const ngo = ngosById[donation.ngoId];
                    const badge = STATUS_BADGE_MAP[donation.status];
                    return (
                      <tr key={donation.id} className="align-top hover:bg-slate-50/60">
                        <td className="py-3 pr-4">
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                            {donation.id}
                          </code>
                          <div className="mt-1 font-semibold text-slate-900">
                            {ngo?.name ?? donation.ngoId}
                          </div>
                        </td>
                        <td className="max-w-xs py-3 pr-4 text-xs text-slate-700">
                          {summarizeLines(donation)}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 text-xs text-slate-500 tabular-nums">
                          <div>
                            {format(new Date(donation.pickupStart), 'dd MMM, HH:mm')}–
                            {format(new Date(donation.pickupEnd), 'HH:mm')}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            Updated {format(new Date(donation.updatedAt), 'dd MMM, HH:mm')}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <DonationProgress status={donation.status} />
                        </td>
                        <td className="py-3 text-right">
                          {role === 'store' && donation.status === 'pending_pickup' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => updateDonationStatus(donation.id, 'cancelled')}
                              className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              Cancel Pickup
                            </Button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards (< md) */}
            <div className="space-y-3 md:hidden">
              {donations.map((donation) => {
                const ngo = ngosById[donation.ngoId];
                const badge = STATUS_BADGE_MAP[donation.status];
                return (
                  <div
                    key={donation.id}
                    className="rounded-xl border border-slate-200 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                            {donation.id}
                          </code>
                          <span className="text-sm font-semibold text-slate-900">
                            {ngo?.name ?? donation.ngoId}
                          </span>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </div>
                        <p className="text-xs text-slate-700">{summarizeLines(donation)}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          Pickup: {format(new Date(donation.pickupStart), 'dd MMM, HH:mm')}–
                          {format(new Date(donation.pickupEnd), 'HH:mm')} · Updated{' '}
                          {format(new Date(donation.updatedAt), 'dd MMM, HH:mm')}
                        </p>
                      </div>

                      {role === 'store' && donation.status === 'pending_pickup' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateDonationStatus(donation.id, 'cancelled')}
                          className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel Pickup
                        </Button>
                      )}
                    </div>

                    <div className="mt-3">
                      <DonationProgress status={donation.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
