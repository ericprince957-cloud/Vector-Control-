'use client';

import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell
} from 'recharts';

const GOLD = 'var(--color-gold)';
const GRID = 'var(--color-line)';
const TEXT = 'var(--color-muted)';
const SERIES = ['#d4af37', '#7dd3fc', '#34d399', '#fbbf24', '#f87171', '#a1a1aa', '#8a7420', '#4b5563'];

const axis = { stroke: TEXT, fontSize: 11 };
const tooltipStyle = { backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-line-strong)', borderRadius: 12, fontSize: 12, color: 'var(--color-text)' };
const tooltipLabel = { color: 'var(--color-text)' };

function naira(v: number) {
  return '₦' + Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
}
function nairaFull(v: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(v);
}

function CountFooter({ items, total, money = false }: { items: number; total: number; money?: boolean }) {
  return <div className="mt-2 flex items-center justify-between border-t border-line/60 pt-2 text-[11px] text-muted"><span>{items} data point{items === 1 ? '' : 's'}</span><strong className="tabular-nums text-text">{money ? nairaFull(total) : total.toLocaleString('en-NG')} total</strong></div>;
}

function NoData({ text = 'No data yet' }: { text?: string }) {
  return <p className="flex h-full min-h-40 items-center justify-center text-sm text-muted">{text}</p>;
}

export function MonthlyBars({ data, height = 260, revenueName = 'Revenue received' }: { data: { month: string; revenue: number; completed?: number; expenses: number; revenueCount?: number; completedCount?: number; expenseCount?: number }[]; height?: number; revenueName?: string }) {
  if (!data.some((d) => d.revenue || d.completed || d.expenses)) return <NoData text="No revenue or expenses recorded in this period" />;
  const totalRevenue = data.reduce((s, d) => s + d.revenue, 0);
  const totalCompleted = data.reduce((s, d) => s + Number(d.completed ?? 0), 0);
  const totalExpenses = data.reduce((s, d) => s + d.expenses, 0);
  return (
    <div>
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="month" {...axis} tickLine={false} axisLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} tickFormatter={naira} width={56} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabel} cursor={{ fill: 'rgba(255,255,255,0.04)' }} formatter={(v: number) => nairaFull(v)} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="revenue" name="Deal payments received" fill={GOLD} radius={[3, 3, 0, 0]} />
        <Bar dataKey="completed" name="Completed project value" fill="#7dd3fc" radius={[3, 3, 0, 0]} />
        <Bar dataKey="expenses" name="Expenses" fill="#52525b" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
    <CountFooter items={data.reduce((s, d) => s + (d.revenueCount ?? 0) + (d.completedCount ?? 0) + (d.expenseCount ?? 0), 0) || data.filter((d) => d.revenue || d.completed || d.expenses).length} total={totalRevenue + totalCompleted - totalExpenses} money />
    <p className="mt-1 text-[10px] text-muted">Deal payments {nairaFull(totalRevenue)} · completed project value {nairaFull(totalCompleted)} · expenses {nairaFull(totalExpenses)}</p>
    </div>
  );
}

export function TrendLine({ data, dataKey, name, height = 220, color = GOLD }: { data: Record<string, unknown>[]; dataKey: string; name: string; height?: number; color?: string }) {
  if (!data.some((d) => Number(d[dataKey]))) return <NoData />;
  const total = data.reduce((s, d) => s + Number(d[dataKey] ?? 0), 0);
  return (
    <div>
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="month" {...axis} tickLine={false} axisLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} width={44} allowDecimals={false} tickFormatter={(v: number) => (v >= 1000 ? Intl.NumberFormat('en', { notation: 'compact' }).format(v) : String(v))} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabel} />
        <Line type="monotone" dataKey={dataKey} name={name} stroke={color} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
      </LineChart>
    </ResponsiveContainer>
    <CountFooter items={data.filter((d) => Number(d[dataKey] ?? 0) !== 0).length} total={total} money={dataKey.toLowerCase().includes('revenue') || dataKey.toLowerCase().includes('profit')} />
    </div>
  );
}

export function DonutChart({ data, height = 240 }: { data: { name: string; value: number }[]; height?: number }) {
  const filtered = data.filter((d) => d.value > 0);
  if (filtered.length === 0) return <NoData />;
  const total = filtered.reduce((s, d) => s + d.value, 0);
  return (
    <div>
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={filtered} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={2} stroke="var(--color-surface)">
          {filtered.map((_, i) => <Cell key={i} fill={SERIES[i % SERIES.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabel} itemStyle={{ color: '#fff' }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
    <CountFooter items={filtered.length} total={total} />
    </div>
  );
}

export function HorizontalBars({ data, height = 240, money = false }: { data: { name: string; value: number }[]; height?: number; money?: boolean }) {
  if (!data.some((d) => d.value)) return <NoData />;
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div>
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" {...axis} tickLine={false} axisLine={false} tickFormatter={money ? naira : undefined} allowDecimals={false} />
        <YAxis type="category" dataKey="name" {...axis} tickLine={false} axisLine={false} width={110} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabel} cursor={{ fill: 'rgba(255,255,255,0.04)' }} formatter={(v: number) => (money ? nairaFull(v) : v)} />
        <Bar dataKey="value" name={money ? 'Value' : 'Count'} fill={GOLD} radius={[0, 3, 3, 0]} />
      </BarChart>
    </ResponsiveContainer>
    <CountFooter items={data.filter((d) => d.value !== 0).length} total={total} money={money} />
    </div>
  );
}

export function ProfitLine({ data, height = 240 }: { data: { month: string; profit: number }[]; height?: number }) {
  if (!data.some((d) => d.profit)) return <NoData text="No profitability data in this period" />;
  const total = data.reduce((s, d) => s + d.profit, 0);
  return (
    <div>
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="month" {...axis} tickLine={false} axisLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} tickFormatter={naira} width={56} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabel} formatter={(v: number) => nairaFull(v)} />
        <Line type="monotone" dataKey="profit" name="Net result" stroke={GOLD} strokeWidth={2} dot={{ r: 2, fill: GOLD }} />
      </LineChart>
    </ResponsiveContainer>
    <CountFooter items={data.filter((d) => d.profit !== 0).length} total={total} money />
    </div>
  );
}
