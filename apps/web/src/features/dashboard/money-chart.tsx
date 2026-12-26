'use client';

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface ChartPoint {
  label: string;
  value: number;
  previous: number;
}

/** Bars for the chosen period and a line for the period before it, on one scale. */
export default function MoneyChart({
  data,
  name,
  format,
  formatTick,
}: {
  data: ChartPoint[];
  name: string;
  format: (value: number) => string;
  formatTick: (value: number) => string;
}) {
  const tick = { fill: 'var(--muted-foreground)', fontSize: 12 };
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 220 }}>
      <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={tick} minTickGap={16} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={tick}
          width={46}
          tickFormatter={formatTick}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ fill: 'var(--accent)' }}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as ChartPoint | undefined;
            if (!active || !point) return null;
            return (
              <div className="bg-popover shadow-popover rounded-md border px-3 py-2 text-xs">
                <p className="font-semibold">{point.label}</p>
                <p className="mt-1 tabular-nums">
                  {name}: <strong>{format(point.value)}</strong>
                </p>
                <p className="text-muted-foreground tabular-nums">
                  Previous: {format(point.previous)}
                </p>
              </div>
            );
          }}
        />
        <Bar dataKey="value" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        <Line
          dataKey="previous"
          stroke="var(--chart-previous)"
          strokeWidth={2}
          strokeDasharray="5 4"
          dot={false}
          activeDot={{ r: 4 }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
