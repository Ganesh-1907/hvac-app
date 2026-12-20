'use client'

import { Building, ShieldCheck, Wrench } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import type { Role } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Badge, Button, Card, Field, PageHeader, Select } from './kit'
import { ROLE_HOME } from './shell'
import { VENDOR_STATUS } from './status'

const ROLES = [
  { id: 'customer' as Role, title: 'Customer', body: 'Facility managers booking HVAC work for their site.', icon: Building },
  { id: 'vendor' as Role, title: 'Vendor', body: 'Service companies accepting jobs and managing technicians.', icon: Wrench },
  { id: 'admin' as Role, title: 'Super Admin', body: 'Platform team approving vendors and running operations.', icon: ShieldCheck },
]

export function LoginPicker() {
  const { data, setSession, toast } = useStore()
  const router = useRouter()
  const params = useSearchParams()
  const [role, setRole] = useState<Role>((params.get('role') as Role) || 'customer')
  const [customerId, setCustomerId] = useState(data.customers[0].id)
  const [vendorId, setVendorId] = useState('v-1')
  const next = params.get('next')

  const enter = () => {
    setSession(role === 'customer' ? { role, customerId } : role === 'vendor' ? { role, vendorId } : { role })
    toast('Signed in', 'success')
    router.push(next && next.startsWith(role === 'customer' ? '/my-bookings' : `/${role}`) ? next : role === 'customer' && next === '/book' ? '/book' : ROLE_HOME[role])
  }
  const vendor = data.vendors.find((v) => v.id === vendorId)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader eyebrow="Prototype sign in" title="Choose how you want to enter" description="No passwords in this prototype. Pick a role and a demo account to explore that side of the platform." />
      <div role="radiogroup" aria-label="Role" className="grid gap-3 md:grid-cols-3">
        {ROLES.map((r) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={role === r.id}
            onClick={() => setRole(r.id)}
            className={cn('flex flex-col gap-3 rounded-2xl border bg-card p-5 text-left transition', role === r.id ? 'ring-brand shadow-lg' : 'border-border hover:border-primary/40')}
          >
            <span className={cn('flex size-10 items-center justify-center rounded-xl', role === r.id ? 'bg-brand text-primary-foreground' : 'bg-secondary text-primary')}>
              <r.icon className="size-5" />
            </span>
            <span className="font-semibold">{r.title}</span>
            <span className="text-pretty text-sm text-muted-foreground">{r.body}</span>
          </button>
        ))}
      </div>
      <Card className="flex flex-col gap-4 p-5">
        {role === 'customer' && (
          <Field label="Customer account" htmlFor="cust">
            <Select id="cust" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              {data.customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} · {data.sectors.find((s) => s.id === c.sectorId)?.short} · {c.city}</option>
              ))}
            </Select>
          </Field>
        )}
        {role === 'vendor' && (
          <>
            <Field label="Vendor account" htmlFor="ven" hint="Pending and rejected vendors see their application status instead of the panel.">
              <Select id="ven" value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
                {data.vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name} · {v.city} · {v.status}{!v.active ? ' (inactive)' : ''}</option>
                ))}
              </Select>
            </Field>
            {vendor && <div className="flex items-center gap-2 text-sm text-muted-foreground">Status <Badge tone={VENDOR_STATUS[vendor.status]}>{vendor.status}</Badge></div>}
          </>
        )}
        {role === 'admin' && <p className="text-sm text-muted-foreground">You will enter the operations console with full access to vendors, bookings, finance and settings.</p>}
        <Button size="lg" onClick={enter} className="self-start">Continue</Button>
      </Card>
    </div>
  )
}
