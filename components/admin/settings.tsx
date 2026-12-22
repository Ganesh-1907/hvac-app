'use client'

import { useState } from 'react'
import { api } from '@/lib/api'
import { useAct, useApi } from '@/lib/hooks'
import type { Service, Settings, VendorRow } from '@/lib/types'
import { Button, Card, CardHeader, Field, Input, PageHeader, Select, Switch } from '../kit'
import { LoadError, Loading } from '../shell'

export function SettingsPage() {
  const q = useApi<Settings>('/admin/settings')
  if (!q.data) return q.error ? <LoadError message={q.error.message} /> : <Loading />
  return <Form start={q.data} />
}
type Num = 'commissionRate' | 'gstPct' | 'acceptWindowMin' | 'assignmentWindowMin' | 'unpaidHoldMin' | 'defaultRadiusKm' | 'freeCancelHours' | 'lateCancelRefundPct' | 'afterAcceptRefundPct' | 'freeRescheduleHours' | 'rescheduleFee'
function Form({ start }: { start: Settings }) {
  const { run, busy, fields } = useAct()
  const services = useApi<Service[]>('/admin/services')
  const vendors = useApi<VendorRow[]>('/admin/vendors?status=approved')
  const [d, set] = useState(start)
  const [base, setBase] = useState(start)
  // Send only what changed, so two admins do not undo each other.
  const patch = Object.fromEntries(Object.entries(d).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(base[k as keyof Settings])))
  const num = (k: Num, label: string, hint?: string) => {
    const scale = k === 'rescheduleFee' ? 100 : 1
    return <Field label={label} htmlFor={k} hint={hint} error={fields[k]}><Input id={k} type="number" inputMode="decimal" min={0} step="any" value={Number.isNaN(d[k]) ? '' : d[k] / scale} onChange={(e) => set({ ...d, [k]: e.target.value === '' ? NaN : Math.round(Number(e.target.value) * scale * 100) / 100 })} /></Field>
  }
  const rates = (k: 'serviceRates' | 'vendorRates', rows: { id: string; name: string }[] = []) => (
    <div className="grid gap-3 sm:grid-cols-2">{rows.map((r) => <Field key={r.id} label={r.name} htmlFor={`${k}-${r.id}`} error={fields[`${k}.${r.id}`]}><Input id={`${k}-${r.id}`} type="number" inputMode="decimal" min={0} max={100} placeholder={`${d.commissionRate}% (default)`} value={d[k][r.id] ?? ''} onChange={(e) => { const next = { ...d[k] }; if (e.target.value === '') delete next[r.id]; else next[r.id] = Number(e.target.value); set({ ...d, [k]: next }) }} /></Field>)}</div>
  )
  const toggle = (k: 'commissionOnRepairs' | 'ratesConfirmed', label: string, hint: string) => <div className="flex items-center justify-between gap-4"><span><span className="block text-sm font-medium">{label}</span><span className="text-xs text-muted-foreground">{hint}</span></span><Switch label={label} checked={d[k]} onChange={(v) => set({ ...d, [k]: v })} /></div>
  const bad = Object.values(patch).some((v) => typeof v === 'number' && Number.isNaN(v))
  return (
    <form className="flex flex-col gap-6" onSubmit={async (e) => { e.preventDefault(); const r = await run('save', () => api.patch<Settings>('/admin/settings', patch), 'Settings saved'); if (r.ok) { set(r.data); setBase(r.data) } }}>
      <PageHeader title="Settings" description="Changes apply to new work. Running timers and accepted jobs do not change." action={<Button type="submit" disabled={!Object.keys(patch).length || bad} loading={busy === 'save'}>Save changes</Button>} />
      <Card data-tour="settings"><CardHeader title="Commission" /><div className="flex flex-col gap-5 p-5">
        <div className="grid gap-4 sm:grid-cols-2"><Field label="How commission is set" htmlFor="mode"><Select id="mode" value={d.commissionMode} onChange={(e) => set({ ...d, commissionMode: e.target.value as Settings['commissionMode'] })}><option value="global">Same for everyone</option><option value="service">By service</option><option value="vendor">By vendor</option></Select></Field>{num('commissionRate', 'Default commission (%)', 'Calculated before GST')}</div>
        {d.commissionMode === 'service' && rates('serviceRates', services.data)}{d.commissionMode === 'vendor' && rates('vendorRates', vendors.data)}
        {toggle('commissionOnRepairs', 'Charge commission on repairs', 'Applies to approved repair quotes')}
      </div></Card>
      <Card><CardHeader title="Payment and tax" /><div className="grid gap-4 p-5 sm:grid-cols-2"><Field label="When customers pay" htmlFor="flow"><Select id="flow" value={d.paymentFlow} onChange={(e) => set({ ...d, paymentFlow: e.target.value as 'A' | 'B' })}><option value="A">Online, when booking</option><option value="B">To the vendor, after the service</option></Select></Field>{num('gstPct', 'GST (%)')}{num('unpaidHoldMin', 'Hold an unpaid booking for (minutes)')}<div className="self-center">{toggle('ratesConfirmed', 'Prices are final', 'Hides the "indicative price" note')}</div></div></Card>
      <Card><CardHeader title="Matching and timers" /><div className="grid gap-4 p-5 sm:grid-cols-3">{num('acceptWindowMin', 'Time to accept (minutes)')}{num('assignmentWindowMin', 'Time to assign a technician (minutes)')}{num('defaultRadiusKm', 'Suggested vendor radius (km)')}</div></Card>
      <Card><CardHeader title="Cancelling and rescheduling" /><div className="grid gap-4 p-5 sm:grid-cols-3">{num('freeCancelHours', 'Free cancelling until (hours before)')}{num('lateCancelRefundPct', 'Refund when later than that (%)')}{num('afterAcceptRefundPct', 'Refund after a vendor accepts (%)')}{num('freeRescheduleHours', 'Free rescheduling until (hours before)')}{num('rescheduleFee', 'Late reschedule fee (₹, before GST)')}</div></Card>
    </form>
  )
}
