'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { SeriesPoint } from '@/lib/types'
import { fmtDate, inr, inrShort } from '@/lib/utils'
import { Card, CardHeader, EmptyState } from './kit'

/** One measure per chart, so nothing needs a second axis or a colour key. */
export function SeriesChart({ title, description, data, field, money }: { title: string; description?: string; data: SeriesPoint[]; field: Exclude<keyof SeriesPoint, 'period'>; money?: boolean }) {
  const total = data.reduce((n, d) => n + d[field], 0)
  const show = money ? inr : (n: number) => n.toLocaleString('en-IN')
  return (
    <Card>
      <CardHeader title={title} description={description} action={<span className="font-heading text-lg font-bold tabular-nums">{show(total)}</span>} />
      {total === 0 ? <EmptyState title="Nothing in this period" /> : (
        <div className="h-60 p-3" role="img" aria-label={`${title}: ${show(total)} in total. The figures are in the table on this page.`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="period" tickFormatter={fmtDate} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={{ stroke: 'var(--border)' }} minTickGap={28} />
              <YAxis width={52} allowDecimals={false} tickFormatter={money ? inrShort : undefined} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: 'var(--muted)' }} content={({ active, payload }) => active && payload?.[0] ? (
                <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-lg"><div className="text-muted-foreground">{fmtDate(payload[0].payload.period)}</div><div className="font-semibold">{show(Number(payload[0].value))}</div></div>
              ) : null} />
              <Bar dataKey={field} fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}
