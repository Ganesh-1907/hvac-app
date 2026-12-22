import { describe, expect, it } from 'vitest'
import { TOURS } from '../components/tour/steps'
import { addDays, GST_RE, inr, inrShort, safeNext, slotStart, today, toPaise } from './utils'

describe('money', () => {
  it('shows paise as rupees', () => { expect(inr(1883300)).toBe('₹18,833'); expect(inr(12345678)).toBe('₹1,23,456.78'); expect(inr(50)).toBe('₹0.50'); expect(inrShort(15000000)).toBe('₹1.5L') })
  it('reads only valid amounts', () => { expect(toPaise('1250.5')).toBe(125050); expect(toPaise('0.29')).toBe(29); for (const x of ['', '-5', '1e5', '1.234', 'abc']) expect(toPaise(x)).toBeUndefined() })
})
describe('dates follow India, not the phone', () => {
  it('changes day at midnight IST', () => { expect(today(new Date('2026-12-22T18:29:59Z'))).toBe('2026-12-22'); expect(today(new Date('2026-12-22T18:30:00Z'))).toBe('2026-12-23') })
  it('adds days and finds slot starts', () => { expect(addDays('2026-12-31', 1)).toBe('2027-01-01'); expect(slotStart('2026-12-24', 0)).toBe(Date.parse('2026-12-24T02:30:00Z')) })
})
it('only follows links inside the site after login', () => {
  expect(safeNext('/book?sector=offices')).toBe('/book?sector=offices')
  for (const x of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/a b', 'javascript:alert(1)']) expect(safeNext(x)).toBeNull()
})
it('checks GSTIN format', () => { expect(GST_RE.test('36AABCW1234F1Z5')).toBe(true); expect(GST_RE.test('36aabcw1234f1z5')).toBe(false) })
it('every guide step says what it does and what comes next', () => { for (const s of Object.values(TOURS).flat()) expect([s.page, s.target, s.title, s.does, s.next].every(Boolean)).toBe(true) })
