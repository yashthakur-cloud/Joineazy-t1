import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';

const teal = '#0F766E';
const amber = '#D97706';
const rose = '#BE123C';
const grid = '#E5E7EB';
const muted = '#6B7280';

export function AssignmentCompletionChart({ data }) {
  const chartData = data.map((item) => ({ ...item, pending: item.expected - item.confirmed }));
  return <ResponsiveContainer width="100%" height="100%">
    <BarChart data={chartData} margin={{ top: 5, right: 12, left: -18, bottom: 20 }}>
      <CartesianGrid stroke={grid} vertical={false} />
      <XAxis dataKey="title" tick={{ fontSize: 11, fill: muted }} angle={-15} textAnchor="end" interval={0} />
      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: muted }} />
      <Tooltip /><Legend />
      <Bar dataKey="confirmed" name="Confirmed" fill={teal} radius={[2, 2, 0, 0]} />
      <Bar dataKey="pending" name="Pending" fill={amber} radius={[2, 2, 0, 0]} />
    </BarChart>
  </ResponsiveContainer>;
}

export function StatusDonutChart({ data, total }) {
  return <div className="relative h-52">
    <ResponsiveContainer width="100%" height="100%">
      <PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={56} outerRadius={78} paddingAngle={2}>
        {data.map((item) => <Cell key={item.name} fill={item.color} />)}
      </Pie><Tooltip /></PieChart>
    </ResponsiveContainer>
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
      <span className="text-xl font-semibold tabular-nums text-gray-900">{total}</span><span className="text-xs text-gray-500">submissions</span>
    </div>
  </div>;
}

export function GroupPerformanceChart({ data }) {
  return <ResponsiveContainer width="100%" height="100%">
    <BarChart data={data} layout="vertical" margin={{ left: 18, right: 15 }}>
      <CartesianGrid stroke={grid} horizontal={false} />
      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: muted }} />
      <YAxis type="category" dataKey="name" width={95} tick={{ fontSize: 11, fill: muted }} />
      <Tooltip formatter={(value) => `${value}%`} />
      <Bar dataKey="completion_percentage" name="Completed" fill={teal} barSize={18} radius={[0, 3, 3, 0]} />
    </BarChart>
  </ResponsiveContainer>;
}
