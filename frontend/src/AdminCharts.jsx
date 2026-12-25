import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { useTheme } from './ThemeContext';

const teal = '#0F766E';
const amber = '#D97706';
const lightChartTheme = { grid: '#E5E7EB', muted: '#6B7280', tooltip: '#FFFFFF', tooltipBorder: '#E5E7EB', text: '#374151' };
const darkChartTheme = { grid: '#374151', muted: '#9CA3AF', tooltip: '#1F2937', tooltipBorder: '#4B5563', text: '#F3F4F6' };

function chartTooltip(theme) {
  return { contentStyle: { backgroundColor: theme.tooltip, borderColor: theme.tooltipBorder, color: theme.text }, labelStyle: { color: theme.text } };
}

export function AssignmentCompletionChart({ data }) {
  const { dark } = useTheme();
  const theme = dark ? darkChartTheme : lightChartTheme;
  const chartData = data.map((item) => ({ ...item, pending: item.expected - item.confirmed }));
  return <ResponsiveContainer width="100%" height="100%">
    <BarChart data={chartData} margin={{ top: 5, right: 12, left: -18, bottom: 20 }}>
      <CartesianGrid stroke={theme.grid} vertical={false} />
      <XAxis dataKey="title" tick={{ fontSize: 11, fill: theme.muted }} angle={-15} textAnchor="end" interval={0} />
      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: theme.muted }} />
      <Tooltip {...chartTooltip(theme)} /><Legend wrapperStyle={{ color: theme.text }} />
      <Bar dataKey="confirmed" name="Confirmed" fill={teal} radius={[2, 2, 0, 0]} />
      <Bar dataKey="pending" name="Pending" fill={amber} radius={[2, 2, 0, 0]} />
    </BarChart>
  </ResponsiveContainer>;
}

export function StatusDonutChart({ data, total }) {
  const { dark } = useTheme();
  const theme = dark ? darkChartTheme : lightChartTheme;
  return <div className="relative h-52">
    <ResponsiveContainer width="100%" height="100%">
      <PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={56} outerRadius={78} paddingAngle={2}>
        {data.map((item) => <Cell key={item.name} fill={item.color} />)}
      </Pie><Tooltip {...chartTooltip(theme)} /></PieChart>
    </ResponsiveContainer>
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
      <span className="text-xl font-semibold tabular-nums text-gray-900">{total}</span><span className="text-xs text-gray-500">submissions</span>
    </div>
  </div>;
}

export function GroupPerformanceChart({ data }) {
  const { dark } = useTheme();
  const theme = dark ? darkChartTheme : lightChartTheme;
  return <ResponsiveContainer width="100%" height="100%">
    <BarChart data={data} layout="vertical" margin={{ left: 18, right: 15 }}>
      <CartesianGrid stroke={theme.grid} horizontal={false} />
      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: theme.muted }} />
      <YAxis type="category" dataKey="name" width={95} tick={{ fontSize: 11, fill: theme.muted }} />
      <Tooltip {...chartTooltip(theme)} formatter={(value) => `${value}%`} />
      <Bar dataKey="completion_percentage" name="Completed" fill={teal} barSize={18} radius={[0, 3, 3, 0]} />
    </BarChart>
  </ResponsiveContainer>;
}
