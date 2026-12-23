'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useCities, useSectors, useSectorServices } from '@/lib/hooks'
import type { Service, Vendor } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Field, Input, Select } from './kit'

export type Business = Pick<Vendor, 'email' | 'mobile' | 'address' | 'radiusKm' | 'sectorIds' | 'serviceIds'> & { cityId: string; localityId: string }
export const businessOf = (v: Vendor): Business => ({ email: v.email, mobile: v.mobile, address: v.address, radiusKm: v.radiusKm, sectorIds: v.sectorIds, serviceIds: v.serviceIds, cityId: v.cityId ?? '', localityId: v.localityId ?? '' })
const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={cn('rounded-full border px-3 py-1.5 text-left text-sm transition', on ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/40')}>{children}</button>
)
function SectorServices({ id, name, picked, onPick }: { id: string; name: string; picked: string[]; onPick: (ids: string[]) => void }) {
  const list = useSectorServices(id)
  return <div className="flex flex-col gap-2"><span className="text-xs font-semibold text-muted-foreground">{name}</span><div className="flex flex-wrap gap-2">{list?.map((s) => <Chip key={s.id} on={picked.includes(s.id)} onClick={() => onPick(toggle(picked, s.id))}>{s.name}</Chip>)}</div></div>
}
/** Shared by the application form and the approved vendor's profile. */
export function BusinessFields({ d, set, errors }: { d: Business; set: (p: Partial<Business>) => void; errors: Record<string, string> }) {
  const cities = useCities()
  const sectors = useSectors()
  const city = cities?.find((c) => c.id === d.cityId)
  const qc = useQueryClient()
  /** Leaving a sector also drops the services that only it had, since they are no longer on screen to untick. */
  const pickSector = (id: string) => {
    const sectorIds = toggle(d.sectorIds, id)
    const lists = sectorIds.map((s) => qc.getQueryData<Service[]>([`/sectors/${s}/services`]))
    const known = !d.sectorIds.includes(id) || lists.some((l) => !l) ? null : new Set(lists.flatMap((l) => l!.map((s) => s.id)))
    set({ sectorIds, serviceIds: known ? d.serviceIds.filter((s) => known.has(s)) : d.serviceIds })
  }
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business email" htmlFor="b-email" error={errors.email}><Input id="b-email" type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} /></Field>
        <Field label="Mobile number" htmlFor="b-mobile" error={errors.mobile}><Input id="b-mobile" inputMode="numeric" maxLength={10} value={d.mobile} onChange={(e) => set({ mobile: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="City" htmlFor="b-city" error={errors.cityId}><Select id="b-city" value={d.cityId} onChange={(e) => set({ cityId: e.target.value, localityId: '' })}><option value="" disabled>Choose a city</option>{cities?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Locality" htmlFor="b-loc" error={errors.localityId}><Select id="b-loc" disabled={!city} value={d.localityId} onChange={(e) => set({ localityId: e.target.value })}><option value="" disabled>{city ? 'Choose a locality' : 'Choose a city first'}</option>{city?.localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
        <Field label="Business address" htmlFor="b-addr" error={errors.address} className="sm:col-span-2"><Input id="b-addr" value={d.address} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label="How far will you travel? (km)" htmlFor="b-km" error={errors.radiusKm} hint="Orders beyond this distance are not sent to you."><Input id="b-km" type="number" inputMode="numeric" min={1} max={500} value={d.radiusKm || ''} onChange={(e) => set({ radiusKm: Number(e.target.value) })} /></Field>
      </div>
      <Field label="Sectors you serve" error={errors.sectorIds}>{sectors && !sectors.length && <p className="text-sm text-muted-foreground">No sectors are open yet. Please check back soon.</p>}<div className="flex flex-wrap gap-2">{sectors?.map((s) => <Chip key={s.id} on={d.sectorIds.includes(s.id)} onClick={() => pickSector(s.id)}>{s.name}</Chip>)}</div></Field>
      {d.sectorIds.length > 0 && <Field label="Services you offer" error={errors.serviceIds}><div className="flex flex-col gap-4">{sectors?.filter((s) => d.sectorIds.includes(s.id)).map((s) => <SectorServices key={s.id} id={s.id} name={s.name} picked={d.serviceIds} onPick={(serviceIds) => set({ serviceIds })} />)}</div></Field>}
    </>
  )
}
