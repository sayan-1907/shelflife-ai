import { PackageSearch, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AlertBanner } from '../components/inventory/AlertBanner';
import { DiscountDialog } from '../components/inventory/DiscountDialog';
import { DisposeDialog } from '../components/inventory/DisposeDialog';
import { InventoryCards } from '../components/inventory/InventoryCards';
import { InventoryToolbar, type SortOption } from '../components/inventory/InventoryToolbar';
import { InventoryTable } from '../components/inventory/InventoryTable';
import { KpiRow } from '../components/inventory/KpiRow';
import { RecordSaleDialog } from '../components/inventory/RecordSaleDialog';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import type { Category, EnrichedBatch, Status } from '../domain/types';
import { useToday } from '../hooks/useToday';
import { selectEnrichedBatches, selectKpiSummary } from '../store/selectors';
import { useStore } from '../store/useStore';

export function Dashboard() {
  const today = useToday();
  const products = useStore((s) => s.products);
  const batches = useStore((s) => s.batches);
  const donations = useStore((s) => s.donations);
  const events = useStore((s) => s.events);
  const settings = useStore((s) => s.settings);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('fefo');

  const [saleTarget, setSaleTarget] = useState<EnrichedBatch | null>(null);
  const [discountTarget, setDiscountTarget] = useState<EnrichedBatch | null>(null);
  const [disposeTarget, setDisposeTarget] = useState<EnrichedBatch | null>(null);

  const enriched = useMemo(
    () => selectEnrichedBatches({ batches, products }, today),
    [batches, products, today]
  );

  const kpis = useMemo(
    () => selectKpiSummary({ batches, products, donations, events, settings }, today),
    [batches, products, donations, events, settings, today]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = enriched.filter((item) => {
      if (categoryFilter !== 'all' && item.product.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.product.name} ${item.product.brand} ${item.batch.batchCode} ${item.product.sku} ${item.batch.zone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'predicted_waste') {
        if (b.atRiskQty !== a.atRiskQty) return b.atRiskQty - a.atRiskQty;
        return a.daysLeft - b.daysLeft;
      }
      if (sortBy === 'value_at_risk') {
        if (b.valueAtRisk !== a.valueAtRisk) return b.valueAtRisk - a.valueAtRisk;
        return a.daysLeft - b.daysLeft;
      }
      // default: fefo (soonest expiry)
      if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
      return b.atRiskQty - a.atRiskQty;
    });
  }, [enriched, search, categoryFilter, statusFilter, sortBy]);

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setSortBy('fefo');
  };

  return (
    <AppShell
      title="Store Inventory Dashboard"
      subtitle="Live FEFO shelf tracking, predicted waste alerts, and rescue actions"
    >
      <div className="space-y-5">
        <AlertBanner
          batchCount={kpis.urgent48hBatchCount}
          totalUnits={kpis.urgent48hUnits}
        />

        <KpiRow kpis={kpis} />

        <InventoryToolbar
          search={search}
          onSearchChange={setSearch}
          categoryFilter={categoryFilter}
          onCategoryChange={setCategoryFilter}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          sortBy={sortBy}
          onSortChange={setSortBy}
          totalCount={enriched.length}
          filteredCount={filteredItems.length}
        />

        {filteredItems.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="h-6 w-6" />}
            title="No batches match these filters"
            description="Try clearing your search or switching category and status filters to view all active and quarantined batches."
            action={
              <Button variant="outline" onClick={clearFilters}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            <InventoryTable
              items={filteredItems}
              onRecordSale={setSaleTarget}
              onOpenDiscount={setDiscountTarget}
              onOpenDispose={setDisposeTarget}
            />
            <InventoryCards
              items={filteredItems}
              onRecordSale={setSaleTarget}
              onOpenDiscount={setDiscountTarget}
              onOpenDispose={setDisposeTarget}
            />
          </>
        )}
      </div>

      <RecordSaleDialog item={saleTarget} onClose={() => setSaleTarget(null)} />
      <DiscountDialog item={discountTarget} onClose={() => setDiscountTarget(null)} />
      <DisposeDialog item={disposeTarget} onClose={() => setDisposeTarget(null)} />
    </AppShell>
  );
}
