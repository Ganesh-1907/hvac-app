'use client'

import { useCallback, useState } from 'react'
import { api, IS_APP } from '@/lib/api'
import { useAct } from '@/lib/hooks'
import { inr } from '@/lib/utils'
import { Button, Dialog } from './kit'
import { useToast } from './providers'

type Order = { provider: 'razorpay' | 'fake'; key: string; orderId: string; amount: number; currency: string; number: string; title: string; contactName: string; contactPhone: string }
type RazorpayResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
declare global { interface Window { Razorpay?: new (o: object) => { open(): void } } }

const loadRazorpay = () => new Promise<void>((ok, no) => {
  if (window.Razorpay) return ok()
  const s = document.createElement('script')
  s.src = 'https://checkout.razorpay.com/v1/checkout.js'
  s.onload = () => ok()
  s.onerror = () => { s.remove(); no(new Error('blocked')) }
  document.head.append(s)
})

/** Opens the payment window for whatever is due on a booking. */
export function usePay(onPaid?: (number: string) => void) {
  const { run, busy } = useAct()
  const toast = useToast()
  const [test, setTest] = useState<Order | null>(null)
  const verify = useCallback(async (d: { orderId: string; paymentId: string; signature: string }, number: string) => {
    if ((await run('pay', () => api.post('/payments/verify', d), 'Payment received')).ok) { setTest(null); onPaid?.(number) }
  }, [run, onPaid])
  const pay = async (number: string) => {
    const r = await run('pay', () => api.post<Order>(`/bookings/${number}/payments`))
    if (!r.ok) return
    const o = r.data
    if (o.provider === 'fake') return setTest(o)
    const options = { key: o.key, order_id: o.orderId, amount: o.amount, currency: o.currency, name: 'HVAC Services Platform', description: `${o.number}: ${o.title}`, prefill: { name: o.contactName, contact: `+91${o.contactPhone}` }, theme: { color: '#0e7490' } }
    if (IS_APP) {
      // Razorpay's own phone screen, so UPI apps such as PhonePe and Google Pay can open.
      try {
        const x = await (await import('@/lib/native')).RazorpayCheckout.open({ options })
        if (x.paid) return verify(x, o.number)
        if (x.message) toast(x.message, 'error')
      } catch { toast('The payment window could not open. Check your internet and try again.', 'error') }
      return
    }
    try { await loadRazorpay() } catch { return toast('The payment window could not open. Check your internet and try again.', 'error') }
    new window.Razorpay!({
      ...options,
      handler: (x: RazorpayResult) => verify({ orderId: x.razorpay_order_id, paymentId: x.razorpay_payment_id, signature: x.razorpay_signature }, o.number),
    }).open()
  }
  const dialog = (
    <Dialog open={!!test} onClose={() => setTest(null)} title="Test payment" description="No real money moves on this test server." size="sm"
      footer={<><Button variant="outline" onClick={() => setTest(null)}>Not now</Button><Button loading={busy === 'pay'} onClick={() => test && verify({ orderId: test.orderId, paymentId: `pay_test_${crypto.getRandomValues(new Uint32Array(2)).join('')}`, signature: 'fake-ok' }, test.number)}>Pay {inr(test?.amount ?? 0)}</Button></>}>
      <p className="text-sm">{test?.number}: {test?.title}</p>
    </Dialog>
  )
  return { pay, paying: busy === 'pay', dialog, testing: !!test }
}
