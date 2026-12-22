'use client'

import { useState } from 'react'
import { api } from '@/lib/api'
import { useAct, useApi } from '@/lib/hooks'
import { Button, Card, Field, Input, PageHeader } from './kit'
import { LoadError, Loading } from './shell'

export type Profile = { companyName: string; contactName: string; phone: string; gstin: string; address: string }
export function Account() {
  const q = useApi<Profile>('/customer/profile')
  if (q.error) return <LoadError message={q.error.message} />
  return q.data ? <Form start={q.data} /> : <Loading />
}
function Form({ start }: { start: Profile }) {
  const { run, busy, fields } = useAct()
  const [d, set] = useState(start)
  const input = (k: keyof Profile, label: string, p: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} htmlFor={k} error={fields[k]}><Input id={k} value={d[k]} aria-invalid={!!fields[k]} onChange={(e) => set({ ...d, [k]: k === 'gstin' ? e.target.value.toUpperCase() : e.target.value })} {...p} /></Field>
  )
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <PageHeader title="My details" description="Used to fill in new bookings. Existing bookings do not change." />
      <Card className="p-5">
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); run('save', () => api.patch('/customer/profile', d), 'Details saved') }}>
          {input('companyName', 'Company name')}
          {input('contactName', 'Contact name')}
          {input('phone', 'Mobile number', { inputMode: 'numeric', maxLength: 10 })}
          {input('gstin', 'GSTIN (optional)', { maxLength: 15 })}
          {input('address', 'Usual site address (optional)')}
          <Button type="submit" loading={busy === 'save'} className="self-start">Save</Button>
        </form>
      </Card>
    </div>
  )
}
