import { PieChart as PieIcon } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatCurrency } from '../../config/locale';
import type { StockHealthPoint } from '../../domain/analytics';
import { useStore } from '../../store/useStore';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';

export interface StockHealthCardProps {
  data: StockHealthPoint[];
}

export function StockHealthCard({ data }: StockHealthCardProps) {
  const settings = useStore((s) => s.settings);
  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  const totalUnits = data.reduce((sum, d) => sum + d.units, 0);
  const nonZero = data.filter((d) => d.units > 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <PieIcon className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Current Stock Health</h2>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          {totalUnits.toLocaleString(settings.locale)} total units
        </span>
      </CardHeader>

      <CardContent>
        {totalUnits === 0 ? (
          <EmptyState
            icon={<PieIcon className="h-5 w-5" />}
            title="No inventory batches on hand"
            description="Add stock or reset demo data to inspect status distribution."
            className="py-8"
          />
        ) : (
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height={224} minWidth={0}>
                <PieChart>
                  <Pie
                    data={nonZero}
                    dataKey="units"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={54}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {nonZero.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number, name: string) => [
                      `${val.toLocaleString(settings.locale)} units`,
                      name,
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <ul className="space-y-2.5 text-xs">
              {data.map((row) => {
                const share = totalUnits > 0 ? Math.round((row.units / totalUnits) * 100) : 0;
                return (
                  <li
                    key={row.status}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-slate-800">{row.label}</span>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-semibold text-slate-900">
                        {row.units.toLocaleString(settings.locale)} ({share}%)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatCurrency(row.valueAtCost, localeConfig)}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
