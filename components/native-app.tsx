'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { IS_APP } from '@/lib/api'
import { useMe } from '@/lib/hooks'
import { ROLE_HOME } from './shell'

/** Phone app only: Back button, status bar, and opening on the person's own screen. */
export function NativeApp() { return IS_APP ? <Running /> : null }
function Running() {
  const router = useRouter()
  const { me, loading } = useMe()
  const opened = useRef(false)
  useEffect(() => {
    let stop: (() => void)[] = [], gone = false
    void import('@/lib/native').then((n) => { if (!gone) stop = [n.onBackButton(), n.followTheme()] })
    return () => { gone = true; stop.forEach((f) => f()) }
  }, [])
  useEffect(() => {
    if (opened.current || loading) return
    opened.current = true
    const { pathname, search } = window.location
    // The app always loads index.html, so any other address has to be opened by the router.
    if (pathname !== '/') router.replace(pathname + search)
    else if (me) router.replace(ROLE_HOME[me.role])
  }, [me, loading, router])
  return null
}
