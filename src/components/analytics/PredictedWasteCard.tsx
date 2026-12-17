import { AlertTriangle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../../config/locale';
import type { PredictedWasteCategoryPoint } from '../../domain/analytics';
import { useStore } from '../../store/useStore';
import { Card, CardContent, CardHeader } from '../ui/Card';

export interface PredictedWasteCardProps {
  data: PredictedWasteCategoryPoint[];
}

export function PredictedWasteCard({ data }: PredictedWasteCardProps) {
  const settings = useStore((s) => s.settings);
  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  const totalAtRiskUnits = data.reduce((sum, d) => sum + d.atRiskUnits, 0);
  const totalAtRiskValue = data.reduce((sum, d) => sum + d.valueAtRisk, 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Predicted Waste by Category (Now)
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-600 tabular-nums">
          {totalAtRiskUnits.toLocaleString(settings.locale)} units ·{' '}
          {formatCurrency(totalAtRiskValue, localeConfig)} at risk
        </span>
      </CardHeader>

      <CardContent>
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height={256} minWidth={0}>
            <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#475569' }} width={40} />
              <Tooltip
                formatter={(val: number, _name: string, props: { payload?: PredictedWasteCategoryPoint }) => {
                  const costVal = props.payload
                    ? formatCurrency(props.payload.valueAtRisk, localeConfig)
                    : '';
                  return [`${val.toLocaleString(settings.locale)} units (${costVal})`, 'Predicted waste'];
                }}
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="atRiskUnits"
                name="Units at risk"
                fill="#f59e0b"
                radius={[8, 8, 0, 0]}
                maxBarSize={48}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
