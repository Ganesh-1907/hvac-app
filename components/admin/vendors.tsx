'use client'

import { FileText } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { api, fileUrl, IS_APP, qs } from '@/lib/api'
import { VERIFY_CHECKLIST } from '@/lib/config'
import { useAct, useApi, useCities, useSectors } from '@/lib/hooks'
import type { Service, Vendor, VendorRow } from '@/lib/types'
import { fmtDateTime } from '@/lib/utils'
import { DataTable } from '../data-table'
import { Badge, Button, ButtonLink, Card, CardHeader, Check, Dialog, Field, PageHeader, Select, Stat, Textarea } from '../kit'
import { Performance } from '../performance'
import { LoadError, Loading } from '../shell'
import { VENDOR_STATUS } from '../status'

export function VendorRequests() {
  const id = useSearchParams().get('id')
  const router = useRouter()
  const q = useApi<VendorRow[]>('/admin/vendors?status=pending', 20_000)
  if (id) return <VendorDetail id={id} back="/admin/vendor-requests" />
  if (q.error) return <LoadError message={q.error.message} />
  return (
    <>
      <PageHeader title="Vendor requests" description="Check each vendor before they can receive orders." />
      <Card data-tour="requests"><DataTable loading={!q.data} rows={q.data ?? []} rowKey={(v) => v.id} onRowClick={(v) => router.push(`/admin/vendor-requests?id=${v.id}`)} empty="No vendors are waiting for approval." columns={[
        { key: 'n', header: 'Business', cell: (v) => v.name }, { key: 'c', header: 'City', cell: (v) => v.city }, { key: 'p', header: 'Contact', cell: (v) => `${v.contactName}, ${v.mobile}` }, { key: 's', header: 'Sent', cell: (v) => (v.submittedAt ? fmtDateTime(v.submittedAt) : '–'), sort: (v) => v.submittedAt ?? '' }, { key: 't', header: 'Status', cell: (v) => <Badge tone={v.infoRequest ? 'neutral' : 'warning'}>{v.infoRequest ? 'Waiting for vendor' : 'To review'}</Badge> },
      ]} /></Card>
    </>
  )
}
export function Vendors() {
  const id = useSearchParams().get('id')
  const router = useRouter()
  const cities = useCities()
  const [f, setF] = useState({ status: '', cityId: '' })
  const q = useApi<VendorRow[]>(`/admin/vendors${qs(f)}`)
  if (id) return <VendorDetail id={id} back="/admin/vendors" />
  if (q.error) return <LoadError message={q.error.message} />
  return (
    <>
      <PageHeader title="Vendors" description="Every vendor on the platform." />
      <Card><DataTable loading={!q.data} rows={q.data ?? []} rowKey={(v) => v.id} search={(v) => `${v.name} ${v.contactName} ${v.mobile}`} onRowClick={(v) => router.push(`/admin/vendors?id=${v.id}`)}
        toolbar={<><Select aria-label="Status" className="w-auto" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All statuses</option>{['pending', 'approved', 'rejected', 'suspended'].map((s) => <option key={s}>{s}</option>)}</Select><Select aria-label="City" className="w-auto" value={f.cityId} onChange={(e) => setF({ ...f, cityId: e.target.value })}><option value="">All cities</option>{cities?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></>}
        columns={[
          { key: 'n', header: 'Business', cell: (v) => v.name, sort: (v) => v.name }, { key: 'c', header: 'City', cell: (v) => v.city }, { key: 's', header: 'Status', cell: (v) => <Badge tone={VENDOR_STATUS[v.status]}>{v.status}{v.status === 'approved' && !v.active ? ', offline' : ''}</Badge> },
          { key: 'r', header: 'Rating', cell: (v) => (v.ratingCount ? `${v.rating.toFixed(1)} (${v.ratingCount})` : 'New'), sort: (v) => v.rating }, { key: 'a', header: 'Acceptance', cell: (v) => `${v.acceptanceRate}%`, sort: (v) => v.acceptanceRate }, { key: 'j', header: 'Jobs', cell: (v) => v.jobsCompleted, sort: (v) => v.jobsCompleted },
        ]} /></Card>
    </>
  )
}

function VendorDetail({ id, back }: { id: string; back: string }) {
  const q = useApi<Vendor>(`/admin/vendors/${encodeURIComponent(id)}`)
  const services = useApi<Service[]>('/admin/services')
  const sectors = useSectors()
  const { run, busy } = useAct()
  const [ask, setAsk] = useState<'reject' | 'request-info' | 'suspend' | null>(null)
  const [text, setText] = useState('')
  const v = q.data
  if (!v) return q.error ? <LoadError message={q.error.message} /> : <Loading />
  const url = `/admin/vendors/${v.id}`
  const ready = Object.keys(VERIFY_CHECKLIST).every((k) => v.checklist[k])
  const send = async (path: string, body: object, done: string) => { if ((await run(path, () => api.post(`${url}/${path}`, body), done)).ok) { setAsk(null); setText('') } }
  const view = (docId: string) => {
    if (IS_APP) return run(docId, async () => { const { url: link } = await api.get<{ url: string }>(`/admin/vendor-documents/${docId}/url`); await (await import('@/lib/native')).openLink(fileUrl(link)) })
    // Opened before the request, or phones block it as a pop-up.
    const tab = window.open('', '_blank')
    run(docId, async () => {
      try { const { url: link } = await api.get<{ url: string }>(`/admin/vendor-documents/${docId}/url`); if (tab) { tab.opener = null; tab.location.href = fileUrl(link) } } catch (e) { tab?.close(); throw e }
    })
  }
  return (
    <>
      <PageHeader title={v.name} description={<Badge tone={VENDOR_STATUS[v.status]}>{v.status}</Badge>} action={<>
        <ButtonLink href={back} variant="ghost">Back</ButtonLink>
        {v.status === 'approved' && <Button variant="danger" onClick={() => setAsk('suspend')}>Suspend</Button>}
        {v.status === 'suspended' && <Button loading={busy === 'reactivate'} onClick={() => send('reactivate', {}, 'Vendor reactivated')}>Reactivate</Button>}
      </>} />
      {(v.infoRequest || v.rejectionReason) && <Card className="p-4 text-sm">{v.infoRequest ? `Asked the vendor: ${v.infoRequest}` : `Rejected: ${v.rejectionReason}`}</Card>}
      <Card className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Contact" value={<>{v.contactName}<br /><a className="text-primary" href={`tel:+91${v.mobile}`}>{v.mobile}</a></>} /><Stat label="Email" value={<span className="break-all">{v.email}</span>} /><Stat label="GSTIN" value={v.gstin || '–'} /><Stat label="Aadhaar" value={v.aadhaarLast4 ? `XXXX XXXX ${v.aadhaarLast4}` : '–'} />
        <Stat label="Address" value={`${v.address}, ${v.locality}, ${v.city}`} /><Stat label="Radius" value={`${v.radiusKm} km`} /><Stat label="Technicians" value={v.employees.filter((e) => e.active).length} /><Stat label="Jobs, rating, acceptance" value={`${v.jobsCompleted}, ${v.ratingCount ? v.rating.toFixed(1) : 'new'}, ${v.acceptanceRate}%`} />
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Documents" description="Each time you open one, it is recorded." /><ul className="p-2">{v.documents.map((d) => <li key={d.id} className="flex items-center justify-between gap-3 p-3"><span className="flex min-w-0 items-center gap-2 text-sm"><FileText className="size-4 shrink-0 text-primary" /><span className="min-w-0"><span className="font-medium">{{ gst: 'GST certificate', aadhaar: 'Aadhaar', other: 'Other' }[d.kind]}</span><span className="block break-all text-xs text-muted-foreground">{d.filename}</span></span></span><Button size="sm" variant="outline" loading={busy === d.id} onClick={() => view(d.id)}>Open</Button></li>)}{!v.documents.length && <li className="p-3 text-sm text-muted-foreground">No documents.</li>}</ul></Card>
        <Card><CardHeader title="Sectors and services" /><div className="flex flex-wrap gap-2 p-5">{v.sectorIds.map((s) => <Badge key={s} tone="primary">{sectors?.find((x) => x.id === s)?.short ?? s}</Badge>)}{v.serviceIds.map((s) => <Badge key={s}>{services.data?.find((x) => x.id === s)?.name ?? s}</Badge>)}</div></Card>
      </div>
      {v.status === 'pending' && <Card><CardHeader title="Verification" description="Tick all 5 checks to approve." /><div className="flex flex-col gap-4 p-5">
        {Object.entries(VERIFY_CHECKLIST).map(([k, label]) => <Check key={k} label={label} checked={!!v.checklist[k]} disabled={!!busy} onChange={(on) => run(k, () => api.patch(`${url}/checklist`, { [k]: on }))} />)}
        <div className="flex flex-wrap gap-2"><Button variant="success" disabled={!ready} loading={busy === 'approve'} onClick={() => send('approve', {}, 'Vendor approved')}>Approve vendor</Button><Button variant="outline" onClick={() => setAsk('request-info')}>Ask for information</Button><Button variant="danger" onClick={() => setAsk('reject')}>Reject</Button></div>
      </div></Card>}
      {['approved', 'suspended'].includes(v.status) && <Performance vendorId={v.id} />}
      <Dialog open={ask === 'reject' || ask === 'request-info'} onClose={() => setAsk(null)} title={ask === 'reject' ? 'Reject this vendor?' : 'Ask for information'} description="The vendor sees this message and gets it by email." footer={<><Button variant="outline" onClick={() => setAsk(null)}>Close</Button><Button variant={ask === 'reject' ? 'danger' : 'primary'} disabled={text.trim().length < 3} loading={!!busy} onClick={() => (ask === 'reject' ? send('reject', { reason: text }, 'Vendor rejected') : send('request-info', { message: text }, 'Request sent'))}>{ask === 'reject' ? 'Reject vendor' : 'Send'}</Button></>}><Field label={ask === 'reject' ? 'Reason' : 'What do you need?'} htmlFor="vm"><Textarea id="vm" value={text} onChange={(e) => setText(e.target.value)} /></Field></Dialog>
      <Dialog open={ask === 'suspend'} onClose={() => setAsk(null)} title={`Suspend ${v.name}?`} size="sm" footer={<><Button variant="outline" onClick={() => setAsk(null)}>Keep active</Button><Button variant="danger" loading={busy === 'suspend'} onClick={() => send('suspend', {}, 'Vendor suspended')}>Suspend vendor</Button></>}><p className="text-sm">They become read-only. Jobs that have not started move to other vendors now. Jobs in progress are marked for you to decide.</p></Dialog>
    </>
  )
}
