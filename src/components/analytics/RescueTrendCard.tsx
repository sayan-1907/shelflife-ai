import { TrendingDown } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { RescueTrendPoint } from '../../domain/analytics';
import { cn } from '../../utils/cn';
import { Card, CardContent, CardHeader } from '../ui/Card';

export interface RescueTrendCardProps {
  weeklyData: RescueTrendPoint[];
  daily7Data: RescueTrendPoint[];
}

export function RescueTrendCard({ weeklyData, daily7Data }: RescueTrendCardProps) {
  const [range, setRange] = useState<'weekly' | 'daily7'>('weekly');
  const activeData = range === 'weekly' ? weeklyData : daily7Data;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <TrendingDown className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Rescue &amp; Waste-Rate Trend</h2>
        </div>

        <div
          role="group"
          aria-label="Trend time window"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs"
        >
          <button
            type="button"
            onClick={() => setRange('weekly')}
            aria-pressed={range === 'weekly'}
            className={cn(
              'min-h-[32px] rounded-lg px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
              range === 'weekly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            )}
          >
            Weekly (28d)
          </button>
          <button
            type="button"
            onClick={() => setRange('daily7')}
            aria-pressed={range === 'daily7'}
            className={cn(
              'min-h-[32px] rounded-lg px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
              range === 'daily7' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            )}
          >
            Last 7 days
          </button>
        </div>
      </CardHeader>

      <CardContent>
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height={256} minWidth={0}>
            <ComposedChart data={activeData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis yAxisId="units" tick={{ fontSize: 11, fill: '#475569' }} width={40} />
              <YAxis
                yAxisId="rate"
                orientation="right"
                unit="%"
                tick={{ fontSize: 11, fill: '#e11d48' }}
                width={42}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar
                yAxisId="units"
                dataKey="soldDiscounted"
                name="Sold (Markdown)"
                stackId="a"
                fill="#d97706"
              />
              <Bar
                yAxisId="units"
                dataKey="donated"
                name="Donated (Collected)"
                stackId="a"
                fill="#059669"
              />
              <Bar
                yAxisId="units"
                dataKey="wasted"
                name="Wasted"
                stackId="a"
                fill="#e11d48"
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="rate"
                type="monotone"
                dataKey="wasteRatePct"
                name="Waste rate %"
                stroke="#be123c"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
