'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { useAct, useApi, useSectors } from '@/lib/hooks'
import type { City, Service } from '@/lib/types'
import { cn, inr, toPaise } from '@/lib/utils'
import { DataTable } from '../data-table'
import { Badge, Button, Card, Dialog, EmptyState, Field, Input, PageHeader, Switch, Tabs, Textarea } from '../kit'
import { SectorIcon, SECTOR_ICONS } from '../sector-icon'
import { LoadError, Loading } from '../shell'

export function Catalog() {
  const [tab, setTab] = useState<'services' | 'sectors' | 'cities'>('services')
  return <><PageHeader title="Services and cities" description="Changes apply to new bookings only." /><div data-tour="services" className="max-w-full self-start"><Tabs value={tab} onChange={setTab} tabs={[{ id: 'services', label: 'Services and prices' }, { id: 'sectors', label: 'Sectors' }, { id: 'cities', label: 'Cities' }]} /></div>{tab === 'services' ? <Services /> : tab === 'sectors' ? <Sectors /> : <Cities />}</>
}
type Edit = { id?: string; name: string; unit: string; price: string; qtyLabel: string; equipment: string; sizes: string; sectorIds: string[]; active: boolean }
const blank: Edit = { name: '', unit: 'per unit', price: '', qtyLabel: 'Number of units', equipment: '', sizes: '', sectorIds: [], active: true }
/** "Small=1, Large=1.9" */
const parseSizes = (t: string) => {
  if (!t.trim()) return null
  const rows = t.split(',').map((x) => x.split('=').map((y) => y.trim()))
  return rows.every(([n, f]) => n && Number(f) > 0) ? Object.fromEntries(rows.map(([n, f]) => [n, Number(f)])) : undefined
}
function Services() {
  const q = useApi<Service[]>('/admin/services')
  const sectors = useSectors()
  const { run, busy, fields } = useAct()
  const [e, setE] = useState<Edit | null>(null)
  if (q.error) return <LoadError message={q.error.message} />
  const price = toPaise(e?.price ?? ''), sizes = parseSizes(e?.sizes ?? '')
  const save = async () => {
    const d = { name: e!.name, unit: e!.unit, price, qtyLabel: e!.qtyLabel, equipment: e!.equipment.split(',').map((x) => x.trim()).filter(Boolean), sizes, sectorIds: e!.sectorIds, active: e!.active }
    if ((await run('save', () => (e!.id ? api.patch(`/admin/services/${e!.id}`, d) : api.post('/admin/services', d)), 'Service saved')).ok) setE(null)
  }
  const text = (k: 'name' | 'unit' | 'qtyLabel' | 'equipment' | 'sizes' | 'price', label: string, hint?: string, error?: string) => <Field label={label} htmlFor={`s-${k}`} hint={hint} error={fields[k] ?? error}><Input id={`s-${k}`} inputMode={k === 'price' ? 'decimal' : undefined} value={e?.[k] ?? ''} onChange={(x) => setE({ ...e!, [k]: x.target.value })} /></Field>
  return (
    <Card>
      <DataTable loading={!q.data} rows={q.data ?? []} rowKey={(s) => s.id} pageSize={20} search={(s) => s.name} toolbar={<Button onClick={() => setE(blank)}><Plus /> Add service</Button>} onRowClick={(s) => setE({ ...s, price: String(s.price / 100), equipment: s.equipment.join(', '), sizes: Object.entries(s.sizes ?? {}).sort((a, b) => a[1] - b[1]).map(([k, v]) => `${k}=${v}`).join(', ') })} columns={[
        { key: 'n', header: 'Service', cell: (s) => s.name, sort: (s) => s.name }, { key: 'p', header: 'Price', cell: (s) => `${inr(s.price)} ${s.unit}`, sort: (s) => s.price }, { key: 's', header: 'Sectors', cell: (s) => s.sectorIds.length }, { key: 'a', header: 'Status', cell: (s) => <Badge tone={s.active ? 'success' : 'neutral'}>{s.active ? 'On' : 'Off'}</Badge> },
      ]} />
      <Dialog open={!!e} onClose={() => setE(null)} title={e?.id ? 'Edit service' : 'Add service'} footer={<><Button variant="outline" onClick={() => setE(null)}>Close</Button><Button disabled={!price || sizes === undefined} loading={busy === 'save'} onClick={save}>Save</Button></>}>
        <div className="flex flex-col gap-4">
          {text('name', 'Name')}
          <div className="grid gap-4 sm:grid-cols-2">{text('price', 'Base price (₹, before GST)')}{text('unit', 'Unit', 'For example: per unit, per TR')}</div>
          {text('qtyLabel', 'Quantity question', 'For example: Number of units')}{text('equipment', 'Equipment types', 'Separate with commas')}{text('sizes', 'Sizes and price multipliers (optional)', 'For example: Small=1, Medium=1.4, Large=1.9', sizes === undefined ? 'Write it like Small=1, Large=1.9' : undefined)}
          <Field label="Sectors" error={fields.sectorIds}>{sectors && !sectors.length && <p className="text-sm text-warning">Add a sector first, in the Sectors tab.</p>}<div className="flex flex-wrap gap-2">{sectors?.map((s) => { const on = !!e?.sectorIds.includes(s.id); return <button key={s.id} type="button" aria-pressed={on} onClick={() => setE({ ...e!, sectorIds: on ? e!.sectorIds.filter((x) => x !== s.id) : [...e!.sectorIds, s.id] })} className={cn('rounded-full border px-3 py-1.5 text-sm', on ? 'border-primary bg-primary/10 text-primary' : 'border-border')}>{s.short}</button> })}</div></Field>
          <div className="flex items-center justify-between"><span className="text-sm font-medium">Customers can book this</span><Switch label="Customers can book this" checked={!!e?.active} onChange={(active) => setE({ ...e!, active })} /></div>
        </div>
      </Dialog>
    </Card>
  )
}
type SectorEdit = { id?: string; name: string; short: string; icon: string; factor: string; description: string; exclusion: string; enabled: boolean }
function Sectors() {
  const list = useSectors()
  const { run, busy, fields } = useAct()
  const [e, setE] = useState<SectorEdit | null>(null)
  if (!list) return <Loading />
  const add = <Button className="self-start" onClick={() => setE({ name: '', short: '', icon: 'Building2', factor: '1', description: '', exclusion: '', enabled: true })}><Plus /> Add sector</Button>
  const save = async () => {
    const { id, ...x } = e!
    const d = { ...x, short: x.short.trim() || x.name.trim().slice(0, 30), factor: Number(x.factor), exclusion: x.exclusion.trim() || null }
    if ((await run('save', () => (id ? api.patch(`/admin/sectors/${id}`, d) : api.post('/admin/sectors', d)), id ? 'Sector saved' : 'Sector added')).ok) setE(null)
  }
  return (
    <div className="flex flex-col gap-3">
      {!list.length ? <Card><EmptyState title="No sectors yet" description="A sector is a kind of customer site, such as offices or hotels. Add one first, then add its services." action={add} /></Card> : add}
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((s) => <Card key={s.id} className="flex flex-col gap-3 p-4"><div className="flex items-start justify-between gap-3"><span className="flex items-center gap-2 font-semibold"><SectorIcon name={s.icon} className="size-5 shrink-0 text-primary" />{s.name}</span><Switch label={`${s.name} open for booking`} checked={s.enabled} disabled={!!busy} onChange={(enabled) => run('on', () => api.patch(`/admin/sectors/${s.id}`, { enabled }), enabled ? `${s.short} is open` : `${s.short} is closed`)} /></div><p className="text-sm text-muted-foreground">{s.description}</p>{s.exclusion && <p className="text-xs text-warning">{s.exclusion}</p>}<div className="flex items-center justify-between text-sm"><span>Price multiplier: {s.factor}</span><Button size="sm" variant="outline" onClick={() => setE({ id: s.id, name: s.name, short: s.short, icon: s.icon, factor: String(s.factor), description: s.description, exclusion: s.exclusion ?? '', enabled: s.enabled })}>Edit</Button></div></Card>)}
      </div>
      <Dialog open={!!e} onClose={() => setE(null)} title={e?.id ? 'Edit sector' : 'Add sector'} footer={<><Button variant="outline" onClick={() => setE(null)}>Close</Button><Button disabled={!e?.name.trim() || !e.description.trim() || !(Number(e.factor) > 0)} loading={busy === 'save'} onClick={save}>Save</Button></>}>
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="x-n" hint="For example: Commercial offices" error={fields.name}><Input id="x-n" maxLength={80} value={e?.name ?? ''} onChange={(x) => setE({ ...e!, name: x.target.value })} /></Field>
            <Field label="Short name (optional)" htmlFor="x-s" hint="For example: Offices" error={fields.short}><Input id="x-s" maxLength={30} value={e?.short ?? ''} onChange={(x) => setE({ ...e!, short: x.target.value })} /></Field>
          </div>
          <Field label="Description" htmlFor="x-d" hint="Customers see this when they choose a sector." error={fields.description}><Textarea id="x-d" maxLength={300} value={e?.description ?? ''} onChange={(x) => setE({ ...e!, description: x.target.value })} /></Field>
          <Field label="Picture" error={fields.icon}><div role="radiogroup" aria-label="Picture" className="flex flex-wrap gap-2">{SECTOR_ICONS.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={e?.icon === id} aria-label={label} title={label} onClick={() => setE({ ...e!, icon: id })} className={cn('flex size-11 items-center justify-center rounded-xl border', e?.icon === id ? 'border-primary bg-primary/10 text-primary' : 'border-border')}><SectorIcon name={id} className="size-5" /></button>)}</div></Field>
          <Field label="Price multiplier" htmlFor="x-f" hint="1 = base price, 1.1 = 10% more" error={fields.factor}><Input id="x-f" inputMode="decimal" value={e?.factor ?? ''} onChange={(x) => setE({ ...e!, factor: x.target.value })} /></Field>
          <Field label="Not covered (optional)" htmlFor="x-e" error={fields.exclusion}><Textarea id="x-e" maxLength={500} value={e?.exclusion ?? ''} onChange={(x) => setE({ ...e!, exclusion: x.target.value })} /></Field>
          <div className="flex items-center justify-between"><span className="text-sm font-medium">Open for booking</span><Switch label="Open for booking" checked={!!e?.enabled} onChange={(enabled) => setE({ ...e!, enabled })} /></div>
        </div>
      </Dialog>
    </div>
  )
}
function Cities() {
  const q = useApi<City[]>('/admin/cities')
  const { run, busy, fields } = useAct()
  const [add, setAdd] = useState<{ cityId?: string; name: string; state: string; stateCode: string; lat: string; lng: string } | null>(null)
  if (!q.data) return q.error ? <LoadError message={q.error.message} /> : <Loading />
  const start = (cityId?: string) => setAdd({ cityId, name: '', state: '', stateCode: '', lat: '', lng: '' })
  const save = async () => {
    const { cityId, name, state, stateCode } = add!, at = { name, lat: Number(add!.lat), lng: Number(add!.lng) }
    if ((await run('save', () => (cityId ? api.post(`/admin/cities/${cityId}/localities`, at) : api.post('/admin/cities', { ...at, state, stateCode })), 'Saved')).ok) setAdd(null)
  }
  const text = (k: 'name' | 'state' | 'stateCode' | 'lat' | 'lng', label: string, hint?: string) => <Field label={label} htmlFor={`c-${k}`} hint={hint} error={fields[k]}><Input id={`c-${k}`} value={add?.[k] ?? ''} onChange={(e) => setAdd({ ...add!, [k]: e.target.value })} /></Field>
  return (
    <div className="flex flex-col gap-3">
      <Button className="self-start" onClick={() => start()}><Plus /> Add city</Button>
      <div className="grid gap-3 md:grid-cols-2">{q.data.map((c) => <Card key={c.id} className="flex flex-col gap-3 p-4"><div className="flex items-center justify-between gap-3"><span className="font-semibold">{c.name}<span className="block text-xs font-normal text-muted-foreground">{c.state}, GST code {c.stateCode}</span></span><Switch label={`${c.name} open`} checked={c.active} disabled={!!busy} onChange={(active) => run('on', () => api.patch(`/admin/cities/${c.id}`, { active }), active ? `${c.name} is open` : `${c.name} is closed`)} /></div><div className="flex flex-wrap gap-1.5">{c.localities.map((l) => <Badge key={l.id}>{l.name}</Badge>)}</div><Button size="sm" variant="outline" className="self-start" onClick={() => start(c.id)}>Add locality</Button></Card>)}</div>
      <Dialog open={!!add} onClose={() => setAdd(null)} title={add?.cityId ? 'Add locality' : 'Add city'} description="To find the map position: open Google Maps, press and hold on the place, and copy the two numbers." footer={<><Button variant="outline" onClick={() => setAdd(null)}>Close</Button><Button loading={busy === 'save'} disabled={!add?.name || !Number(add.lat) || !Number(add.lng)} onClick={save}>Save</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">{text('name', 'Name')}{!add?.cityId && <>{text('state', 'State')}{text('stateCode', 'GST state code', 'Telangana is 36')}</>}{text('lat', 'Latitude (first number)')}{text('lng', 'Longitude (second number)')}</div>
      </Dialog>
    </div>
  )
}
