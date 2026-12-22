export const APP_NAME = 'HVAC Services Platform'
export const PRICE_NOTE = 'Indicative price, final rate card pending'
export const SLOTS = [
  { id: 0, label: '8 AM – 11 AM', start: 8 },
  { id: 1, label: '11 AM – 2 PM', start: 11 },
  { id: 2, label: '2 PM – 5 PM', start: 14 },
]
export const DECLINE_REASONS = ['No technician available', 'Outside our service area', 'Equipment not supported', 'Slot clashes with another job', 'Other']
export const CANCEL_REASONS = ['Plans changed', 'Booked by mistake', 'Found another provider', 'Vendor delayed', 'Price adjustment not acceptable', 'Other']
export const FEEDBACK_TAGS = ['Punctual', 'Professional', 'Clean work', 'Explained the work', 'Good value', 'Needs improvement']
export const ADJUST_REASONS = ['More units found on site', 'Fewer units found on site', 'Equipment larger than booked', 'Extra cleaning needed', 'Access or height work needed', 'Other']
export const VERIFY_CHECKLIST: Record<string, string> = { gst: 'GST number format verified', aadhaar: 'Aadhaar identity verified', address: 'Business address confirmed', documents: 'Documents reviewed', capability: 'Service capability confirmed' }
