'use client'

import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Button, EmptyState, Input, Skeleton } from './kit'

export type Column<T> = { key: string; header: string; cell: (row: T) => ReactNode; sort?: (row: T) => string | number; className?: string }

export function DataTable<T>({
  rows, columns, search, pageSize = 10, onRowClick, empty = 'No records match your filters.', toolbar, rowKey, initialSort, loading,
}: {
  rows: T[]; columns: Column<T>[]; search?: (row: T) => string; pageSize?: number; onRowClick?: (row: T) => void
  empty?: string; toolbar?: ReactNode; rowKey: (row: T) => string; initialSort?: { key: string; dir: 'asc' | 'desc' }; loading?: boolean
}) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState(initialSort)
  const filtered = useMemo(() => {
    let list = rows
    if (search && q.trim()) list = list.filter((r) => search(r).toLowerCase().includes(q.trim().toLowerCase()))
    const col = columns.find((c) => c.key === sort?.key)
    if (col?.sort) {
      const f = col.sort
      list = [...list].sort((a, b) => {
        const x = f(a), y = f(b)
        const v = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
        return sort!.dir === 'asc' ? v : -v
      })
    }
    return list
  }, [rows, q, sort, columns, search])
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const p = Math.min(page, pages - 1)
  const view = filtered.slice(p * pageSize, p * pageSize + pageSize)

  return (
    <div className="flex flex-col">
      {(search || toolbar) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          {search && (
            <div className="relative min-w-48 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Search…" aria-label="Search table" className="pl-9" />
            </div>
          )}
          {toolbar}
        </div>
      )}
      {/* Phones get one card per row, so nothing scrolls sideways. */}
      <ul className="flex flex-col md:hidden">
        {loading && [0, 1, 2].map((i) => <li key={i} className="border-b border-border p-4"><Skeleton className="h-16" /></li>)}
        {!loading && view.map((r) => {
          const [first, ...rest] = columns
          const body = (
            <>
              <div className="font-medium">{first.cell(r)}</div>
              <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-sm">
                {rest.map((c) => <div key={c.key} className="contents">{c.header && <dt className="text-xs text-muted-foreground">{c.header}</dt>}<dd className={cn('min-w-0 break-words text-right', !c.header && 'col-span-2')}>{c.cell(r)}</dd></div>)}
              </dl>
            </>
          )
          const cls = 'flex w-full flex-col gap-2.5 p-4 text-left'
          return <li key={rowKey(r)} className="border-b border-border last:border-0">{onRowClick ? <div role="button" tabIndex={0} className={cn(cls, 'cursor-pointer active:bg-muted/60')} onClick={() => onRowClick(r)} onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onRowClick(r)}>{body}</div> : <div className={cls}>{body}</div>}</li>
        })}
      </ul>
      {!loading && !view.length && <div className="md:hidden"><EmptyState title="Nothing here yet" description={empty} /></div>}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn('whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground', c.className)}>
                  {c.sort ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                      onClick={() => setSort((s) => ({ key: c.key, dir: s?.key === c.key && s.dir === 'desc' ? 'asc' : 'desc' }))}
                      aria-label={`Sort by ${c.header}`}
                    >
                      {c.header}
                      {sort?.key === c.key ? sort.dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-50" />}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: Math.min(pageSize, 5) }).map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    {columns.map((c) => (
                      <td key={c.key} className="px-4 py-3">
                        <Skeleton className="h-4 w-full max-w-32" />
                      </td>
                    ))}
                  </tr>
                ))
              : view.map((r) => (
                  <tr
                    key={rowKey(r)}
                    onClick={onRowClick ? () => onRowClick(r) : undefined}
                    onKeyDown={onRowClick ? (e) => e.key === 'Enter' && e.target === e.currentTarget && onRowClick(r) : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    className={cn('border-b border-border last:border-0', onRowClick && 'cursor-pointer transition hover:bg-muted/50 focus-visible:bg-muted/50')}
                  >
                    {columns.map((c) => (
                      <td key={c.key} className={cn('px-4 py-3 align-middle', c.className)}>
                        {c.cell(r)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
        {!loading && !view.length && <EmptyState title="Nothing here yet" description={empty} />}
      </div>
      {filtered.length > pageSize && (
        <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm text-muted-foreground">
          <span>
            {p * pageSize + 1}–{Math.min(filtered.length, (p + 1) * pageSize)} of {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" onClick={() => setPage(p - 1)} disabled={p === 0} aria-label="Previous page">
              <ChevronLeft />
            </Button>
            <span className="px-2 tabular-nums">
              {p + 1} / {pages}
            </span>
            <Button size="sm" variant="outline" onClick={() => setPage(p + 1)} disabled={p >= pages - 1} aria-label="Next page">
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
