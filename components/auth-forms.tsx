'use client'

import { useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { api, saveLogin } from '@/lib/api'
import { useAct, useMe } from '@/lib/hooks'
import type { Me } from '@/lib/types'
import { cn, safeNext } from '@/lib/utils'
import { Button, Card, Field, Input, PageHeader } from './kit'
import { ROLE_HOME } from './shell'

/** A saved link to another role's page would only show an error, so that person goes home instead. */
const landing = (me: Me, next: string | null) => {
  const area = next?.startsWith('/admin') ? 'admin' : next?.startsWith('/vendor') ? 'vendor' : 'customer'
  return next && area === me.role ? next : ROLE_HOME[me.role]
}
function useEnter() {
  const qc = useQueryClient()
  const router = useRouter()
  const next = safeNext(useSearchParams().get('next'))
  return async (login: unknown) => {
    await saveLogin(login)
    const me = await api.get<Me>('/auth/me')
    qc.clear()
    qc.setQueryData(['/auth/me'], me)
    router.replace(landing(me, next))
  }
}
const useNextParam = () => { const n = safeNext(useSearchParams().get('next')); return n ? `?next=${encodeURIComponent(n)}` : '' }
/** People who are already signed in have nothing to do here. */
function useSkipIfSignedIn(paused = false) {
  const { me } = useMe()
  const router = useRouter()
  const next = safeNext(useSearchParams().get('next'))
  useEffect(() => { if (me && !paused) router.replace(landing(me, next)) }, [me, paused, next, router])
}
const Shell = ({ title, description, children }: { title: string; description: string; children: React.ReactNode }) => (
  <div className="mx-auto flex w-full max-w-md flex-col gap-6"><PageHeader title={title} description={description} /><Card className="p-5">{children}</Card></div>
)

function CodeForm({ email, password, onBack }: { email: string; password: string; onBack: () => void }) {
  const { run, busy, fields } = useAct()
  const enter = useEnter()
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(60)
  useEffect(() => { if (!wait) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t) }, [wait])
  return (
    <Shell title="Enter your code" description={`We emailed a 6-digit code to ${email}. It works for 10 minutes.`}>
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); run('verify', async () => enter(await api.post('/auth/verify-otp', { email, code, password }))) }}>
        <Field label="6-digit code" htmlFor="code" error={fields.code} hint="Not there? Check your spam folder.">
          <Input id="code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="text-center font-mono tracking-[0.5em]" />
        </Field>
        <Button type="submit" size="lg" loading={busy === 'verify'} disabled={code.length !== 6}>Verify and continue</Button>
        <div className="flex justify-between gap-2 text-sm">
          <button type="button" className="font-medium text-primary" onClick={onBack}>Change email</button>
          <button type="button" className="font-medium text-primary disabled:text-muted-foreground" disabled={!!wait || !!busy} onClick={async () => { if ((await run('resend', () => api.post('/auth/resend-otp', { email }), 'New code sent')).ok) setWait(60) }}>{wait ? `Send again in ${wait}s` : 'Send a new code'}</button>
        </div>
      </form>
    </Shell>
  )
}

export function LoginForm() {
  const { run, busy } = useAct()
  const enter = useEnter()
  const next = useNextParam()
  const [d, set] = useState({ email: '', password: '' })
  const [code, setCode] = useState(false)
  useSkipIfSignedIn(!!busy)
  if (code) return <CodeForm email={d.email.trim()} password={d.password} onBack={() => setCode(false)} />
  return (
    <Shell title="Sign in" description="For customers, vendors and the platform team.">
      <form className="flex flex-col gap-4" onSubmit={async (e) => { e.preventDefault(); const r = await run('login', async () => enter(await api.post('/auth/login', d))); if (!r.ok && r.error.code === 'otp_required') setCode(true) }}>
        <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" required value={d.email} onChange={(e) => set({ ...d, email: e.target.value })} /></Field>
        <Field label="Password" htmlFor="password"><Input id="password" type="password" autoComplete="current-password" required value={d.password} onChange={(e) => set({ ...d, password: e.target.value })} /></Field>
        <Button type="submit" size="lg" loading={busy === 'login'}>Sign in</Button>
        <div className="flex flex-wrap justify-between gap-2 text-sm"><Link href="/forgot-password" className="inline-flex items-center font-medium text-primary">Forgot password?</Link><Link href={`/signup${next}`} className="inline-flex items-center font-medium text-primary">Create an account</Link></div>
      </form>
    </Shell>
  )
}

export function SignupForm() {
  const params = useSearchParams()
  const { run, busy, fields } = useAct()
  const next = useNextParam()
  const [role, setRole] = useState(params.get('role') === 'vendor' ? 'vendor' : 'customer')
  const [d, set] = useState({ companyName: '', contactName: '', phone: '', email: '', password: '' })
  const [code, setCode] = useState(false)
  useSkipIfSignedIn(code)
  if (code) return <CodeForm email={d.email.trim()} password={d.password} onBack={() => setCode(false)} />
  const input = (k: keyof typeof d, label: string, p: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <Field label={label} htmlFor={k} error={fields[k]} hint={hint}><Input id={k} required aria-invalid={!!fields[k]} value={d[k]} onChange={(e) => set({ ...d, [k]: e.target.value })} {...p} /></Field>
  )
  return (
    <Shell title="Create an account" description={role === 'vendor' ? 'Next you will upload documents and choose your services.' : 'Book and track HVAC services for your site.'}>
      <form className="flex flex-col gap-4" onSubmit={async (e) => { e.preventDefault(); if ((await run('signup', () => api.post(`/auth/register/${role}`, d))).ok) setCode(true) }}>
        <div role="radiogroup" aria-label="Account type" className="grid grid-cols-2 gap-2">
          {[['customer', 'I need service'], ['vendor', 'I provide service']].map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={role === id} onClick={() => setRole(id)} className={cn('rounded-xl border p-3 text-sm font-medium', role === id ? 'ring-brand' : 'border-border')}>{label}</button>
          ))}
        </div>
        {input('companyName', role === 'vendor' ? 'Business name' : 'Company name', { autoComplete: 'organization' })}
        {input('contactName', 'Your name', { autoComplete: 'name' })}
        {input('phone', 'Mobile number', { inputMode: 'numeric', autoComplete: 'tel-national', maxLength: 10, onChange: (e) => set({ ...d, phone: e.target.value.replace(/\D/g, '') }) })}
        {input('email', 'Email', { type: 'email', autoComplete: 'email' }, 'We will send a code to this address.')}
        {input('password', 'Password', { type: 'password', autoComplete: 'new-password', minLength: 10 }, 'At least 10 characters.')}
        <Button type="submit" size="lg" loading={busy === 'signup'}>Create account</Button>
        <p className="text-center text-sm">Already registered? <Link href={`/login${next}`} className="inline-flex items-center font-medium text-primary">Sign in</Link></p>
      </form>
    </Shell>
  )
}

export function ForgotForm() {
  const { run, busy, fields } = useAct()
  const router = useRouter()
  const [sent, setSent] = useState(false)
  const [d, set] = useState({ email: '', code: '', password: '' })
  return (
    <Shell title="Reset your password" description={sent ? `If ${d.email} has an account, we emailed it a 6-digit code.` : 'We will email you a code.'}>
      <form className="flex flex-col gap-4" onSubmit={async (e) => {
        e.preventDefault()
        if (!sent) { if ((await run('send', () => api.post('/auth/forgot-password', { email: d.email }))).ok) setSent(true) }
        else if ((await run('reset', () => api.post('/auth/reset-password', d), 'Password changed. Please sign in.')).ok) router.push('/login')
      }}>
        <Field label="Email" htmlFor="email" error={fields.email}><Input id="email" type="email" autoComplete="email" required disabled={sent} value={d.email} onChange={(e) => set({ ...d, email: e.target.value })} /></Field>
        {sent && <>
          <Field label="6-digit code" htmlFor="code" error={fields.code}><Input id="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={d.code} onChange={(e) => set({ ...d, code: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="New password" htmlFor="password" error={fields.password} hint="At least 10 characters. You will be signed out everywhere."><Input id="password" type="password" autoComplete="new-password" required minLength={10} value={d.password} onChange={(e) => set({ ...d, password: e.target.value })} /></Field>
        </>}
        <Button type="submit" size="lg" loading={!!busy}>{sent ? 'Change password' : 'Send code'}</Button>
        <Link href="/login" className="inline-flex items-center justify-center text-sm font-medium text-primary">Back to sign in</Link>
      </form>
    </Shell>
  )
}
