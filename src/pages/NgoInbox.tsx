import { format } from 'date-fns';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Inbox,
  MapPin,
  Phone,
  Snowflake,
  Users,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AppShell } from '../components/layout/AppShell';
import { Badge, type BadgeVariant } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { CATEGORY_PROFILES } from '../config/categoryProfiles';
import type { Donation, DonationStatus } from '../domain/types';
import { selectNgosById, selectProductsBySku } from '../store/selectors';
import { useStore } from '../store/useStore';

const STATUS_BADGE: Record<DonationStatus, { label: string; variant: BadgeVariant }> = {
  pending_pickup: { label: 'Pending Pickup', variant: 'amber' },
  collected: { label: 'Collected', variant: 'emerald' },
  rejected: { label: 'Rejected', variant: 'rose' },
  missed: { label: 'Missed', variant: 'rose' },
  cancelled: { label: 'Cancelled', variant: 'slate' },
};

export function NgoInboxPage() {
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);
  const activeNgoId = useStore((s) => s.activeNgoId);
  const setActiveNgoId = useStore((s) => s.setActiveNgoId);
  const ngos = useStore((s) => s.ngos);
  const donations = useStore((s) => s.donations);
  const products = useStore((s) => s.products);
  const kgPerMeal = useStore((s) => s.settings.assumptions.kgPerMeal);
  const updateDonationStatus = useStore((s) => s.updateDonationStatus);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const ngosById = selectNgosById(ngos);
  const productsBySku = selectProductsBySku(products);
  const activeNgo = ngosById[activeNgoId] ?? ngos[0];

  const ngoDonations = donations.filter((d) => d.ngoId === (activeNgo?.id ?? activeNgoId));
  const pendingDonations = ngoDonations.filter((d) => d.status === 'pending_pickup');
  const resolvedDonations = ngoDonations.filter((d) => d.status !== 'pending_pickup');

  const computeDonationMetrics = (donation: Donation) => {
    let units = 0;
    let kg = 0;
    let needsCold = false;
    for (const line of donation.lines) {
      units += line.quantity;
      const product = productsBySku[line.sku];
      if (product) {
        kg += (line.quantity * product.unitWeightG) / 1000;
        if (CATEGORY_PROFILES[product.category].coldChain) {
          needsCold = true;
        }
      }
    }
    const meals = kgPerMeal > 0 ? Math.round(kg / kgPerMeal) : 0;
    return { units, kg, meals, needsCold };
  };

  const handleCopyMessage = async (donation: Donation) => {
    try {
      await navigator.clipboard.writeText(donation.message);
      setCopiedId(donation.id);
      toast.success('Pickup manifest copied');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('Could not copy message.');
    }
  };

  return (
    <AppShell
      title="NGO Coordinator Inbox"
      subtitle={activeNgo ? `Incoming surplus pickups for ${activeNgo.name}` : 'NGO Demo View'}
    >
      <div className="space-y-5">
        {role !== 'ngo' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                You are currently viewing as <strong>Store Manager</strong>. Switch to the NGO
                Coordinator demo persona to confirm collections or report rejected/missed pickups.
              </span>
            </div>
            <Button variant="amber" size="sm" onClick={() => setRole('ngo')}>
              Switch to NGO Coordinator (demo)
            </Button>
          </div>
        )}

        {/* Active NGO Selector & Profile */}
        <Card>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  {activeNgo?.name ?? activeNgoId}
                </h2>
                <Badge variant="neutral">Demo NGO</Badge>
                {activeNgo?.hasRefrigeration && (
                  <Badge variant="sky">
                    <Snowflake className="h-3 w-3" aria-hidden="true" />
                    Cold chain
                  </Badge>
                )}
              </div>
              {activeNgo && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {activeNgo.area} · {activeNgo.distanceKm.toFixed(1)} km
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {activeNgo.hours.open}–{activeNgo.hours.close}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {activeNgo.phone}
                  </span>
                  <span>Capacity {activeNgo.capacityKgPerDay} kg/day</span>
                </div>
              )}
            </div>

            <div className="w-full sm:w-72">
              <label htmlFor="ngo-inbox-select" className="block text-xs font-medium text-slate-700">
                Active NGO Organization
              </label>
              <select
                id="ngo-inbox-select"
                value={activeNgo?.id ?? activeNgoId}
                onChange={(e) => setActiveNgoId(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {ngos.map((ngo) => (
                  <option key={ngo.id} value={ngo.id}>
                    {ngo.name} ({ngo.area})
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Pending Pickups */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">Pending Incoming Pickups</h2>
              <Badge variant="amber" className="tabular-nums">
                {pendingDonations.length}
              </Badge>
            </div>
          </CardHeader>

          <CardContent>
            {pendingDonations.length === 0 ? (
              <EmptyState
                icon={<Inbox className="h-5 w-5" />}
                title="No pending pickups"
                description="All incoming dispatches for this NGO have been processed. Dispatch a new basket from the NGO Rescue Hub to test incoming pickups."
              />
            ) : (
              <div className="space-y-4">
                {pendingDonations.map((donation) => {
                  const metrics = computeDonationMetrics(donation);
                  return (
                    <div
                      key={donation.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                              {donation.id}
                            </code>
                            <Badge variant="amber">Pending Pickup</Badge>
                            {metrics.needsCold && (
                              <Badge variant="sky">
                                <Snowflake className="h-3 w-3" aria-hidden="true" />
                                Cold chain
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-slate-600 tabular-nums">
                            Window:{' '}
                            <strong className="text-slate-900">
                              {format(new Date(donation.pickupStart), 'dd MMM yyyy, HH:mm')}–
                              {format(new Date(donation.pickupEnd), 'HH:mm')}
                            </strong>{' '}
                            · {metrics.units} units · {metrics.kg.toFixed(1)} kg · ~{metrics.meals}{' '}
                            meals
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={role !== 'ngo'}
                            onClick={() => updateDonationStatus(donation.id, 'collected')}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Mark Collected
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={role !== 'ngo'}
                            onClick={() => updateDonationStatus(donation.id, 'rejected')}
                            className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Reject
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={role !== 'ngo'}
                            onClick={() => updateDonationStatus(donation.id, 'missed')}
                          >
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                            Missed
                          </Button>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <div className="text-xs font-semibold text-slate-700">Manifest Items</div>
                          <ul className="mt-1.5 space-y-1 text-xs text-slate-700 tabular-nums">
                            {donation.lines.map((line) => (
                              <li key={line.batchId}>
                                <strong>{line.quantity} ×</strong>{' '}
                                {productsBySku[line.sku]?.name ?? line.sku}
                              </li>
                            ))}
                          </ul>
                          {donation.note && (
                            <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-600">
                              <strong>Note:</strong> {donation.note}
                            </p>
                          )}
                        </div>

                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-700">
                              Dispatch Message
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleCopyMessage(donation)}
                            >
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              {copiedId === donation.id ? 'Copied' : 'Copy'}
                            </Button>
                          </div>
                          <pre className="mt-1.5 max-h-28 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] text-slate-700">
                            {donation.message}
                          </pre>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Past / Resolved Pickups */}
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-slate-900">
              Completed &amp; Past Pickups ({resolvedDonations.length})
            </h2>
          </CardHeader>
          <CardContent>
            {resolvedDonations.length === 0 ? (
              <p className="text-xs text-slate-500">No completed or past pickups yet for this NGO.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {resolvedDonations.map((donation) => {
                  const badge = STATUS_BADGE[donation.status];
                  const metrics = computeDonationMetrics(donation);
                  return (
                    <div
                      key={donation.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">
                            {donation.id}
                          </code>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                          <span className="font-medium text-slate-800 tabular-nums">
                            {metrics.units} units ({metrics.kg.toFixed(1)} kg)
                          </span>
                        </div>
                        <p className="text-slate-600">
                          {donation.lines
                            .map((l) => `${l.quantity} × ${productsBySku[l.sku]?.name ?? l.sku}`)
                            .join(', ')}
                        </p>
                      </div>
                      <span className="text-slate-400 tabular-nums">
                        Updated {format(new Date(donation.updatedAt), 'dd MMM yyyy, HH:mm')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
