'use client'

import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell, ChevronDown, CircleHelp, LogOut, Map, Menu, Moon, Snowflake, Sun, UserRound,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api, clearLogin } from '@/lib/api'
import { APP_NAME } from '@/lib/config'
import { useApi, useMe } from '@/lib/hooks'
import type { Role } from '@/lib/types'
import { cn, setCookie, timeAgo } from '@/lib/utils'
import { Badge, Button, ButtonLink, Card, Drawer, EmptyState, Skeleton } from './kit'
import { useTour } from './tour/tour'

export const ROLE_LABEL: Record<Role, string> = { customer: 'Customer', vendor: 'Vendor', admin: 'Super Admin' }
export const ROLE_HOME: Record<Role, string> = { customer: '/my-bookings', vendor: '/vendor', admin: '/admin' }

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-lg font-heading font-bold">
      <span className="flex size-8 items-center justify-center rounded-xl bg-brand text-primary-foreground shadow-sm">
        <Snowflake className="size-4" aria-hidden />
      </span>
      <span className="hidden text-sm leading-tight sm:block">{APP_NAME}</span>
    </Link>
  )
}

export function ThemeToggle() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setDark(document.documentElement.classList.contains('dark')))
    return () => clearTimeout(t)
  }, [])
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => {
        const next = !dark
        setDark(next)
        document.documentElement.classList.toggle('dark', next)
        setCookie('hvac_theme', next ? 'dark' : 'light')
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  )
}

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && close()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close])
  return ref
}

type Note = { id: string; title: string; body: string; href: string; readAt: string | null; createdAt: string }
export function NotificationBell() {
  const { me } = useMe()
  const qc = useQueryClient()
  const router = useRouter()
  const { data } = useApi<{ items: Note[]; unread: number }>(me ? '/notifications' : null, 15_000)
  const [open, setOpen] = useState(false)
  const ref = useOutside(open, () => setOpen(false))
  const mine = data?.items ?? []
  const unread = data?.unread ?? 0
  const read = (ids?: string[]) => api.post('/notifications/read', ids ? { ids } : {}).then(() => qc.invalidateQueries({ queryKey: ['/notifications'] })).catch(() => {})
  if (!me) return null
  return (
    <div className="relative" ref={ref}>
      <Button data-tour="bell" variant="ghost" size="icon" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="relative">
        <Bell />
        {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">{unread > 9 ? '9+' : unread}</span>}
      </Button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="bg-popover text-popover-foreground fixed inset-x-4 top-16 z-50 mt-2 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:w-[22rem] overflow-hidden rounded-2xl border border-border shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-semibold">Notifications</span>
              <button type="button" className="text-xs font-medium text-primary disabled:opacity-50" disabled={!unread} onClick={() => read()}>
                Mark all as read
              </button>
            </div>
            <ul className="max-h-96 overflow-y-auto">
              {mine.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">You are all caught up.</li>}
              {mine.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.readAt) read([n.id])
                      setOpen(false)
                      if (n.href) router.push(n.href)
                    }}
                    className="flex w-full gap-3 border-b border-border px-4 py-3 text-left last:border-0 hover:bg-muted/60"
                  >
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-primary')} aria-hidden />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm font-medium">{n.title}</span>
                      <span className="text-pretty text-xs text-muted-foreground">{n.body}</span>
                      <span className="text-[11px] text-muted-foreground">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function HelpButton() {
  const { start } = useTour()
  return <Button data-tour="help" variant="ghost" size="icon" aria-label="Show me how this works" title="Show me how this works" onClick={start}><CircleHelp /></Button>
}

export function RoleMenu() {
  const { me, loading } = useMe()
  const qc = useQueryClient()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const ref = useOutside(open, () => setOpen(false))
  if (loading) return <Skeleton className="h-9 w-20" />
  if (!me)
    return (
      <Link href="/login" data-tour="signin" className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl bg-brand px-3 text-sm font-medium text-primary-foreground">
        <UserRound className="size-4" /> Sign in
      </Link>
    )
  const signOut = async () => {
    setOpen(false)
    await api.post('/auth/logout').catch(() => {})
    await clearLogin()
    router.push('/')
    qc.clear()
    qc.setQueryData(['/auth/me'], null)
  }
  const item = 'flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm hover:bg-muted'
  const profile = me.role === 'customer' ? '/account' : me.role === 'vendor' ? '/vendor/profile' : null
  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-label="Account menu" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)} className="flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-2 text-left hover:bg-muted">
        <UserRound className="size-4 sm:hidden" />
        <Badge className="hidden sm:inline-flex" tone={me.role === 'admin' ? 'info' : me.role === 'vendor' ? 'accent' : 'primary'}>{ROLE_LABEL[me.role]}</Badge>
        <span className="hidden max-w-36 truncate text-sm font-medium md:block">{me.name}</span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="bg-popover text-popover-foreground absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-border p-1.5 shadow-xl">
            <p className="flex flex-col px-3 py-2"><span className="truncate text-sm font-semibold">{me.name}</span><span className="truncate text-xs text-muted-foreground">{me.email}</span></p>
            <Link role="menuitem" href={ROLE_HOME[me.role]} onClick={() => setOpen(false)} className={item}>{me.role === 'customer' ? 'My bookings' : 'Dashboard'}</Link>
            {profile && <Link role="menuitem" href={profile} onClick={() => setOpen(false)} className={item}><UserRound className="size-4" /> My details</Link>}
            <Link role="menuitem" href="/help" onClick={() => setOpen(false)} className={item}><Map className="size-4" /> How it works</Link>
            <button role="menuitem" type="button" onClick={signOut} className={cn(item, 'text-destructive')}><LogOut className="size-4" /> Sign out</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function RoleGuard({ role, children }: { role: Role; children: ReactNode }) {
  const { me, loading, error } = useMe()
  const router = useRouter()
  useEffect(() => {
    if (!loading && !error && !me) router.replace(`/login?next=${encodeURIComponent(location.pathname + location.search)}`)
  }, [me, loading, error, router])
  if (error) return <LoadError message={error.message} />
  if (!me) return <Loading />
  if (me.role !== role) return <Card><EmptyState title={`This page is for ${ROLE_LABEL[role].toLowerCase()} accounts`} description={`You are signed in as ${me.email}.`} action={<ButtonLink href={ROLE_HOME[me.role]}>Go to my home</ButtonLink>} /></Card>
  return <>{children}</>
}
export const Loading = () => <div className="flex flex-col gap-4" role="status" aria-label="Loading"><Skeleton className="h-10 w-2/3 max-w-sm" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
export function LoadError({ message }: { message: string }) {
  const qc = useQueryClient()
  return <Card><EmptyState title="This could not be loaded" description={message} action={<Button onClick={() => qc.invalidateQueries()}>Try again</Button>} /></Card>
}

export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  return (
    <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="flex flex-col gap-6">
      {children}
    </motion.div>
  )
}

/** The app build adds a slash to the end of addresses. */
const path = (p: string) => p.replace(/(.)\/$/, '$1')
export type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }

function NavLinks({ items, onNavigate, exact }: { items: NavItem[]; onNavigate?: () => void; exact: string }) {
  const pathname = usePathname()
  return (
    <nav className="flex flex-col gap-1" aria-label="Section navigation">
      {items.map((i) => {
        const active = i.href === exact ? path(pathname) === i.href : pathname.startsWith(i.href)
        return (
          <Link key={i.href} href={i.href} onClick={onNavigate} aria-current={active ? 'page' : undefined} className={cn('relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition', active ? 'text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
            {active && <motion.span layoutId="side-active" className="absolute inset-0 rounded-xl bg-primary/10" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
            <i.icon className="relative size-4" />
            <span className="relative flex-1">{i.label}</span>
            {!!i.badge && <span className="relative rounded-full bg-destructive px-1.5 text-[11px] font-bold text-destructive-foreground">{i.badge}</span>}
          </Link>
        )
      })}
    </nav>
  )
}

export function SidebarShell({ items, title, children, home, banner, bottomNav }: { items: NavItem[]; title: string; children: ReactNode; home: string; banner?: ReactNode; bottomNav?: boolean }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  return (
    <div className="flex min-h-screen">
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-border bg-card px-4 py-5 lg:flex">
        <Logo href={home} />
        <div className="flex flex-col gap-2">
          <span className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</span>
          <NavLinks items={items} exact={home} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass no-print sticky top-0 z-40 flex min-h-16 items-center gap-1 border-b border-border px-3 pt-[env(safe-area-inset-top)] md:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setOpen(true)}>
            <Menu />
          </Button>
          <div className="lg:hidden">
            <Logo href={home} />
          </div>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <HelpButton />
            <ThemeToggle />
            <NotificationBell />
            <RoleMenu />
          </div>
        </header>
        {banner}
        <main className={cn('flex-1 px-4 py-6 md:px-8', bottomNav && 'pb-24 lg:pb-6')}>
          <div className="mx-auto w-full max-w-7xl">
            <PageTransition>{children}</PageTransition>
          </div>
        </main>
        {bottomNav && (
          <nav className="glass no-print fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-border px-1 pb-[calc(0.375rem+env(safe-area-inset-bottom))] pt-1.5 lg:hidden" aria-label="Quick navigation">
            {items.slice(0, 4).map((i) => {
              const active = i.href === home ? path(pathname) === i.href : pathname.startsWith(i.href)
              return (
                <Link key={i.href} href={i.href} className={cn('flex flex-col items-center gap-0.5 min-w-14 rounded-xl px-2 py-1 text-[11px] font-medium', active ? 'text-primary' : 'text-muted-foreground')}>
                  <i.icon className="size-5" />
                  {i.label.split(' ')[0]}
                </Link>
              )
            })}
            <button type="button" onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium text-muted-foreground">
              <Menu className="size-5" /> More
            </button>
          </nav>
        )}
      </div>
      <Drawer open={open} onClose={() => setOpen(false)} title={title} side="left">
        <NavLinks items={items} exact={home} onNavigate={() => setOpen(false)} />
      </Drawer>
    </div>
  )
}

export function TopNavShell({ children, links, wide }: { children: ReactNode; links: { href: string; label: string }[]; wide?: boolean }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  return (
    <div className="flex min-h-screen flex-col">
      <header className="glass no-print sticky top-0 z-40 border-b border-border pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3 md:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={pathname === l.href ? 'page' : undefined} className={cn('rounded-xl px-3 py-2 text-sm font-medium transition', pathname.startsWith(l.href) && l.href !== '/' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground')}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <HelpButton />
            <ThemeToggle />
            <NotificationBell />
            <RoleMenu />
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
              <Menu />
            </Button>
          </div>
        </div>
      </header>
      <main className={cn('flex-1', !wide && 'px-4 py-6 md:px-6 md:py-10')}>
        {wide ? children : <div className="mx-auto w-full max-w-6xl"><PageTransition>{children}</PageTransition></div>}
      </main>
      <Drawer open={open} onClose={() => setOpen(false)} title="Menu" side="right">
        <nav className="flex flex-col gap-1" aria-label="Mobile">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted">
              {l.label}
            </Link>
          ))}
        </nav>
      </Drawer>
    </div>
  )
}

export const CUSTOMER_LINKS = [
  { href: '/book', label: 'Book a service' },
  { href: '/my-bookings', label: 'My bookings' },
  { href: '/signup?role=vendor', label: 'Become a vendor' },
  { href: '/help', label: 'How it works' },
]
