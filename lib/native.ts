/** What the phone app does differently from the website. Loaded only when IS_APP is true. */
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { SecureStorage } from '@aparajita/capacitor-secure-storage'
import type { Tokens, TokenStore } from './api'

const KEY = 'login'
/** Login tokens, encrypted with the phone's own key store. */
export const secureStore: TokenStore = {
  // A login that can no longer be read (for example after a phone restore) means signing in again.
  load: async () => ((await SecureStorage.get(KEY).catch(() => null)) as Tokens | null) ?? null,
  save: async (t) => { if (t) await SecureStorage.set(KEY, { ...t }); else await SecureStorage.remove(KEY) },
}

const base64 = (b: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1])
  r.onerror = () => no(r.error)
  r.readAsDataURL(b)
})
/** Phones have no download bar, so the file is offered to other apps: open, save or send. */
export async function shareFile(blob: Blob, filename: string) {
  const { uri } = await Filesystem.writeFile({ path: filename, data: await base64(blob), directory: Directory.Cache })
  await Share.share({ title: filename, files: [uri] }).catch((e: Error) => { if (!/cancel/i.test(e.message)) throw e })
}
export const openLink = (url: string) => Browser.open({ url })

export type RazorpayOptions = { key: string; order_id: string } & Record<string, unknown>
export type RazorpayAnswer = { paid: true; orderId: string; paymentId: string; signature: string } | { paid: false; message: string }
/** android/app/src/main/java/in/buildyourvision/hvac/RazorpayPlugin.java */
export const RazorpayCheckout = registerPlugin<{ open(o: { options: RazorpayOptions }): Promise<RazorpayAnswer> }>('RazorpayCheckout')

/** The phone's Back button closes what is open, then goes back a page, then leaves the app. */
export function onBackButton() {
  const sub = App.addListener('backButton', ({ canGoBack }) => {
    if (document.querySelector('[role=dialog], [role=menu], [role=combobox][aria-expanded=true]')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    else if (canGoBack) window.history.back()
    else void App.minimizeApp()
  })
  return () => { void sub.then((s) => s.remove()) }
}
/** Keeps the clock and battery icons readable on the light and dark themes. */
export function followTheme() {
  const set = () => { void SystemBars.setStyle({ style: document.documentElement.classList.contains('dark') ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {}) }
  set()
  const seen = new MutationObserver(set)
  seen.observe(document.documentElement, { attributeFilter: ['class'] })
  return () => seen.disconnect()
}
