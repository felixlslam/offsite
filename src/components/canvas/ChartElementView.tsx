import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ChartElement } from '../../../shared/types';

export function ChartElementView({
  element,
  isDarkTheme,
}: {
  element: ChartElement;
  isDarkTheme?: boolean;
}) {
  // Explicit pixel dimensions (never ResponsiveContainer) inside CSS-scaled 1280x720 canvas
  const chartWidth = Math.max(160, Math.round(element.width - 36));
  const chartHeight = Math.max(120, Math.round(element.height - (element.title ? 68 : 36)));

  const axisColor = isDarkTheme ? '#cbd5e1' : '#64748b';
  const gridColor = isDarkTheme ? 'rgba(255,255,255,0.12)' : 'rgba(148,163,184,0.25)';

  const primarySeries = element.seriesKeys[0] ?? 'Value';

  return (
    <div
      className={`w-full h-full rounded-2xl border p-4 flex flex-col overflow-hidden ${
        isDarkTheme
          ? 'bg-slate-900/70 border-white/15 text-white'
          : 'bg-white/95 border-slate-200 text-slate-900 shadow-xs'
      }`}
    >
      {element.title && (
        <h3 className="text-sm font-bold mb-2 shrink-0 truncate">{element.title}</h3>
      )}

      <div className="flex-1 flex items-center justify-center min-h-0">
        {element.chartType === 'bar' && (
          <BarChart width={chartWidth} height={chartHeight} data={element.data}>
            {element.showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />}
            <XAxis dataKey="name" stroke={axisColor} fontSize={12} />
            <YAxis stroke={axisColor} fontSize={12} />
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                color: '#0f172a',
              }}
            />
            {element.showLegend && <Legend wrapperStyle={{ fontSize: 12 }} />}
            {element.seriesKeys.map((key, idx) => (
              <Bar
                key={key}
                dataKey={key}
                fill={element.colors[idx % element.colors.length] ?? '#6366f1'}
                radius={[6, 6, 0, 0]}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        )}

        {element.chartType === 'line' && (
          <LineChart width={chartWidth} height={chartHeight} data={element.data}>
            {element.showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />}
            <XAxis dataKey="name" stroke={axisColor} fontSize={12} />
            <YAxis stroke={axisColor} fontSize={12} />
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                color: '#0f172a',
              }}
            />
            {element.showLegend && <Legend wrapperStyle={{ fontSize: 12 }} />}
            {element.seriesKeys.map((key, idx) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                stroke={element.colors[idx % element.colors.length] ?? '#6366f1'}
                strokeWidth={3}
                dot={{ r: 4 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        )}

        {element.chartType === 'area' && (
          <AreaChart width={chartWidth} height={chartHeight} data={element.data}>
            {element.showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />}
            <XAxis dataKey="name" stroke={axisColor} fontSize={12} />
            <YAxis stroke={axisColor} fontSize={12} />
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                color: '#0f172a',
              }}
            />
            {element.showLegend && <Legend wrapperStyle={{ fontSize: 12 }} />}
            {element.seriesKeys.map((key, idx) => {
              const color = element.colors[idx % element.colors.length] ?? '#6366f1';
              return (
                <Area
                  key={key}
                  type="monotone"
                  dataKey={key}
                  stroke={color}
                  fill={color}
                  fillOpacity={0.22}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
              );
            })}
          </AreaChart>
        )}

        {element.chartType === 'pie' && (
          <PieChart width={chartWidth} height={chartHeight}>
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                color: '#0f172a',
              }}
            />
            {element.showLegend && <Legend wrapperStyle={{ fontSize: 12 }} />}
            <Pie
              data={element.data}
              dataKey={primarySeries}
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={Math.max(40, Math.min(chartWidth, chartHeight) * 0.34)}
              innerRadius={Math.max(18, Math.min(chartWidth, chartHeight) * 0.16)}
              paddingAngle={3}
              isAnimationActive={false}
            >
              {element.data.map((_, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={element.colors[idx % element.colors.length] ?? '#6366f1'}
                />
              ))}
            </Pie>
          </PieChart>
        )}
      </div>
    </div>
  );
}
