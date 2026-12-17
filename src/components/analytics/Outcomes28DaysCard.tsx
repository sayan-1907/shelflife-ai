import { BarChart3 } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../../config/locale';
import type { Outcome28DaysPoint } from '../../domain/analytics';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { Card, CardContent, CardHeader } from '../ui/Card';

export interface Outcomes28DaysCardProps {
  data: Outcome28DaysPoint[];
}

export function Outcomes28DaysCard({ data }: Outcomes28DaysCardProps) {
  const settings = useStore((s) => s.settings);
  const [metric, setMetric] = useState<'units' | 'value'>('units');

  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Outcomes, Last 28 Days</h2>
        </div>

        <div
          role="group"
          aria-label="Outcomes metric toggle"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs"
        >
          <button
            type="button"
            onClick={() => setMetric('units')}
            aria-pressed={metric === 'units'}
            className={cn(
              'min-h-[32px] rounded-lg px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
              metric === 'units' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            )}
          >
            Units
          </button>
          <button
            type="button"
            onClick={() => setMetric('value')}
            aria-pressed={metric === 'value'}
            className={cn(
              'min-h-[32px] rounded-lg px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
              metric === 'value' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            )}
          >
            {settings.currency}
          </button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="h-56 w-full min-w-0">
          <ResponsiveContainer width="100%" height={224} minWidth={0}>
            <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis
                tick={{ fontSize: 11, fill: '#475569' }}
                tickFormatter={(v: number) =>
                  metric === 'value'
                    ? formatCurrency(v, localeConfig)
                    : v.toLocaleString(settings.locale)
                }
                width={68}
              />
              <Tooltip
                formatter={(val: number) => [
                  metric === 'value'
                    ? formatCurrency(val, localeConfig)
                    : `${val.toLocaleString(settings.locale)} units`,
                  metric === 'value' ? 'Value' : 'Volume',
                ]}
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey={metric} radius={[8, 8, 0, 0]} maxBarSize={56}>
                {data.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
          {data.map((item) => (
            <div key={item.key} className="rounded-xl border border-slate-100 bg-slate-50 px-2 py-2">
              <div className="truncate text-[11px] text-slate-500">{item.label}</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {metric === 'value'
                  ? formatCurrency(item.value, localeConfig)
                  : `${item.units.toLocaleString(settings.locale)} u`}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
