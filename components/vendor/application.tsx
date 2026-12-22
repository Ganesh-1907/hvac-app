'use client'

import { CheckCircle2, Clock, FileUp } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { useAct } from '@/lib/hooks'
import type { Vendor } from '@/lib/types'
import { BusinessFields, businessOf } from '../business-form'
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader } from '../kit'
import { useVendor } from './shell'

export function Application() {
  const v = useVendor()
  const waiting = v.status === 'pending' && !v.infoRequest
  if (waiting) return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title="Your application is being reviewed" description="We check your details and email you as soon as there is a decision. You do not need to do anything now." />
      <Card className="flex items-start gap-3 p-5"><Clock className="size-5 text-warning" /><div className="flex flex-col gap-1"><span className="font-semibold">{v.name}</span><span className="text-sm text-muted-foreground">{v.locality}, {v.city} · {v.serviceIds.length} services · {v.documents.length} documents</span></div></Card>
    </div>
  )
  return <Form v={v} />
}
function Form({ v }: { v: Vendor }) {
  const { run, busy, fields } = useAct()
  const [d, set] = useState(() => ({ ...businessOf(v), name: v.name, contactName: v.contactName, gstin: v.gstin, aadhaarLast4: v.aadhaarLast4 }))
  const text = (k: 'name' | 'contactName', label: string) => <Field label={label} htmlFor={k} error={fields[k]}><Input id={k} value={d[k]} onChange={(e) => set({ ...d, [k]: e.target.value })} /></Field>
  const upload = (kind: 'gst' | 'aadhaar' | 'other', label: string, hint: string) => {
    const docs = v.documents.filter((x) => x.kind === kind)
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{label}</span>{docs.length > 0 && <Badge tone="success"><CheckCircle2 className="size-3.5" /> Uploaded</Badge>}</div>
        <p className="text-xs text-muted-foreground">{hint}</p>
        {docs.map((x) => <span key={x.id} className="break-all text-xs">{x.filename}</span>)}
        <label className="relative inline-flex h-10 cursor-pointer items-center justify-center gap-2 self-start rounded-xl border border-border bg-card px-4 text-sm font-medium focus-within:ring-4 focus-within:ring-ring/20 hover:bg-muted">
          <FileUp className="size-4" /> {busy === kind ? 'Uploading…' : docs.length ? 'Add another' : 'Choose file'}
          <input type="file" aria-label={label} accept="application/pdf,image/jpeg,image/png" disabled={!!busy} className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(kind, () => api.upload('/vendor/documents', f, { kind }), 'Document uploaded') }} />
        </label>
        {fields[`${kind}Document`] && <p role="alert" className="text-xs font-medium text-destructive">{fields[`${kind}Document`]}</p>}
      </div>
    )
  }
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title={v.status === 'draft' ? 'Vendor application' : 'Update your application'} description="Upload your documents, fill in your details and send them for approval." />
      {(v.rejectionReason || v.infoRequest) && <div role="alert" className="rounded-2xl border border-warning/50 bg-warning/10 p-4 text-sm"><span className="font-semibold">{v.infoRequest ? 'We need more information: ' : 'Not approved: '}</span>{v.infoRequest ?? v.rejectionReason} <span className="text-muted-foreground">Make the changes, then send it again.</span></div>}
      <Card data-tour="app-documents"><CardHeader title="Documents" description="PDF, JPG or PNG, up to 10 MB each." /><div className="grid gap-3 p-5 sm:grid-cols-2">
        {upload('gst', 'GST certificate', 'Required.')}
        {upload('aadhaar', 'Aadhaar (masked copy)', 'Required. Upload the masked version, which shows only the last 4 digits.')}
        {upload('other', 'Other documents', 'Optional, for example trade licence or certificates.')}
      </div></Card>
      <form className="flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); run('send', () => api.put('/vendor/application', d), 'Application sent') }}>
        <Card data-tour="app-form"><CardHeader title="Business details" /><div className="flex flex-col gap-5 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {text('name', 'Business name')}{text('contactName', 'Contact name')}
            <Field label="GSTIN" htmlFor="gstin" error={fields.gstin}><Input id="gstin" maxLength={15} value={d.gstin} onChange={(e) => set({ ...d, gstin: e.target.value.toUpperCase() })} placeholder="36AABCW1234F1Z5" /></Field>
            <Field label="Aadhaar, last 4 digits only" htmlFor="aad" error={fields.aadhaarLast4}><Input id="aad" inputMode="numeric" maxLength={4} value={d.aadhaarLast4} onChange={(e) => set({ ...d, aadhaarLast4: e.target.value.replace(/\D/g, '') })} /></Field>
          </div>
          <BusinessFields d={d} set={(p) => set((x) => ({ ...x, ...p }))} errors={fields} />
        </div></Card>
        <Button data-tour="app-submit" type="submit" size="lg" className="self-start" loading={busy === 'send'}>Send for approval</Button>
      </form>
    </div>
  )
}
