import type { City, Sector, Service } from './types'

export const APP_NAME = 'HVAC Services Platform'
export const APP_SHORT = 'HVAC Platform'
export const STORAGE_KEY = 'hvac_platform_v1'
export const SESSION_KEY = 'hvac_platform_session_v1'
export const DRAFT_KEY = 'hvac_platform_booking_draft_v1'
export const PRICE_NOTE = 'Indicative price, final rate card pending'

export const SECTORS: Sector[] = [
  { id: 'industrial', name: 'Industrial & manufacturing', short: 'Industrial', icon: 'Factory', description: 'Factories, plants and warehouses with AHUs, chillers and cooling towers.' },
  { id: 'offices', name: 'Commercial offices & IT parks', short: 'Offices', icon: 'Building2', description: 'Office towers and tech parks running VRF, FCU and central plants.' },
  { id: 'retail', name: 'Shopping malls & supermarkets', short: 'Retail', icon: 'ShoppingBag', description: 'Malls and supermarkets with chillers, AHUs and display cold rooms.' },
  { id: 'hotels', name: 'Hotels & hospitality', short: 'Hotels', icon: 'Hotel', description: 'Guest-room ACs, kitchen hoods, walk-in freezers and plant rooms.' },
  { id: 'cold', name: 'Cold storage & food processing', short: 'Cold chain', icon: 'Snowflake', description: 'Cold rooms, freezers and condenser / evaporator coils.' },
  { id: 'hospitals', name: 'Hospitals & healthcare', short: 'Hospitals', icon: 'HeartPulse', description: 'General-area AHUs, FCUs, chillers and exhaust systems.', exclusion: 'Operating theatres, ICUs and isolation rooms are excluded from Phase 1. Only general areas are serviced.' },
  { id: 'pharma', name: 'Pharma & biotechnology', short: 'Pharma', icon: 'FlaskConical', description: 'Non-cleanroom AHUs, chillers, cooling towers and admin-area ACs.', exclusion: 'Cleanrooms, HEPA systems and validation work are excluded from Phase 1.' },
  { id: 'datacentres', name: 'Data centres', short: 'Data centres', icon: 'Server', description: 'CRAC / CRAH units, precision ACs, chillers and cooling towers.' },
]

export const SECTOR_FACTOR: Record<string, number> = {
  industrial: 1, offices: 1, retail: 1.05, hotels: 1.05, cold: 1.1, hospitals: 1.15, pharma: 1.15, datacentres: 1.2,
}

const SIZE3 = ['Small', 'Medium', 'Large']

export const SERVICES: Service[] = [
  { id: 'split', name: 'Split / VRF indoor unit servicing', unit: 'per unit', price: 950, sectors: ['industrial', 'offices', 'hotels', 'pharma'], active: true, equipment: ['Split AC', 'VRF cassette', 'VRF ducted', 'Packaged AC'], qtyLabel: 'Number of units' },
  { id: 'fcu', name: 'FCU servicing', unit: 'per unit', price: 1250, sectors: ['offices', 'retail', 'hotels', 'hospitals'], active: true, equipment: ['Ceiling FCU', 'Floor FCU', 'Ducted FCU'], qtyLabel: 'Number of FCUs' },
  { id: 'ahu', name: 'AHU servicing', unit: 'per AHU', price: 4200, sectors: ['industrial', 'offices', 'retail', 'hotels', 'hospitals', 'pharma'], active: true, equipment: ['Single-skin AHU', 'Double-skin AHU', 'Treated fresh air unit'], sizes: SIZE3, qtyLabel: 'Number of AHUs' },
  { id: 'chiller', name: 'Chiller preventive maintenance', unit: 'per TR', price: 185, sectors: ['industrial', 'offices', 'retail', 'hotels', 'hospitals', 'pharma', 'datacentres'], active: true, equipment: ['Water-cooled screw', 'Water-cooled centrifugal', 'Air-cooled scroll', 'Air-cooled screw'], qtyLabel: 'Total capacity (TR)' },
  { id: 'tower', name: 'Cooling tower cleaning', unit: 'per tower', price: 6800, sectors: ['industrial', 'offices', 'retail', 'hospitals', 'pharma', 'datacentres'], active: true, equipment: ['Induced draft', 'Forced draft', 'Cross flow'], qtyLabel: 'Number of towers' },
  { id: 'filter', name: 'Filter replacement (standard)', unit: 'per filter', price: 480, sectors: ['industrial', 'offices', 'retail', 'hotels', 'cold', 'hospitals', 'pharma', 'datacentres'], active: true, equipment: ['Pre-filter', 'Fine filter (non-HEPA)', 'Bag filter'], sizes: SIZE3, qtyLabel: 'Number of filters' },
  { id: 'coil', name: 'Condenser / evaporator coil cleaning', unit: 'per unit', price: 2100, sectors: ['offices', 'cold', 'datacentres'], active: true, equipment: ['Condenser coil', 'Evaporator coil'], qtyLabel: 'Number of coils' },
  { id: 'duct', name: 'Duct cleaning', unit: 'per sq ft', price: 18, sectors: ['industrial', 'offices', 'retail', 'hospitals'], active: true, equipment: ['GI supply duct', 'Return duct', 'Fresh air duct'], qtyLabel: 'Duct surface area (sq ft)' },
  { id: 'exhaust', name: 'Exhaust fan servicing', unit: 'per fan', price: 850, sectors: ['industrial', 'retail', 'hospitals', 'pharma'], active: true, equipment: ['Axial fan', 'Centrifugal fan', 'Inline fan'], qtyLabel: 'Number of fans' },
  { id: 'kitchen', name: 'Kitchen hood and duct cleaning', unit: 'per hood', price: 4900, sectors: ['hotels'], active: true, equipment: ['Wall canopy hood', 'Island hood'], qtyLabel: 'Number of hoods' },
  { id: 'crac', name: 'CRAC / CRAH & precision AC maintenance', unit: 'per unit', price: 5400, sectors: ['datacentres'], active: true, equipment: ['CRAC (DX)', 'CRAH (chilled water)', 'In-row precision AC'], qtyLabel: 'Number of units' },
  { id: 'coldroom', name: 'Cold room / walk-in freezer maintenance', unit: 'per unit', price: 3600, sectors: ['retail', 'hotels', 'cold'], active: true, equipment: ['Walk-in chiller', 'Walk-in freezer', 'Display case'], sizes: SIZE3, qtyLabel: 'Number of rooms' },
  { id: 'amc', name: 'AMC bundle', unit: 'per equipment', price: 720, sectors: ['industrial', 'offices', 'retail', 'hotels', 'cold', 'hospitals', 'pharma', 'datacentres'], active: true, equipment: ['Annual maintenance contract'], qtyLabel: 'Equipment count', isBundle: true },
]

export const SIZE_FACTOR: Record<string, number> = { Small: 1, Medium: 1.4, Large: 1.9 }

export const SLOTS = [
  { id: 0, label: '8 AM – 11 AM', start: 8 },
  { id: 1, label: '11 AM – 2 PM', start: 11 },
  { id: 2, label: '2 PM – 5 PM', start: 14 },
]

export const CITIES: City[] = [
  { name: 'Hyderabad', lat: 17.4065, lng: 78.4772, localities: [
    { name: 'HITEC City', lat: 17.4474, lng: 78.3762 }, { name: 'Gachibowli', lat: 17.4401, lng: 78.3489 }, { name: 'Madhapur', lat: 17.4483, lng: 78.3915 },
    { name: 'Kondapur', lat: 17.47, lng: 78.357 }, { name: 'Banjara Hills', lat: 17.4156, lng: 78.4347 }, { name: 'Jubilee Hills', lat: 17.4319, lng: 78.4073 },
    { name: 'Secunderabad', lat: 17.4399, lng: 78.4983 }, { name: 'Patancheru', lat: 17.5326, lng: 78.2649 } ] },
  { name: 'Bangalore', lat: 12.9716, lng: 77.5946, localities: [
    { name: 'Whitefield', lat: 12.9698, lng: 77.75 }, { name: 'Electronic City', lat: 12.8452, lng: 77.6602 }, { name: 'Koramangala', lat: 12.9352, lng: 77.6245 },
    { name: 'Peenya', lat: 13.0285, lng: 77.5197 }, { name: 'Hebbal', lat: 13.0358, lng: 77.597 }, { name: 'Indiranagar', lat: 12.9784, lng: 77.6408 }, { name: 'Marathahalli', lat: 12.9569, lng: 77.7011 } ] },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707, localities: [
    { name: 'Guindy', lat: 13.0067, lng: 80.2206 }, { name: 'Ambattur', lat: 13.1143, lng: 80.1548 }, { name: 'Sholinganallur', lat: 12.901, lng: 80.2279 },
    { name: 'T Nagar', lat: 13.0418, lng: 80.2341 }, { name: 'Sriperumbudur', lat: 12.9675, lng: 79.9419 }, { name: 'Porur', lat: 13.0382, lng: 80.1565 } ] },
  { name: 'Coimbatore', lat: 11.0168, lng: 76.9558, localities: [
    { name: 'Peelamedu', lat: 11.03, lng: 77.02 }, { name: 'RS Puram', lat: 11.0089, lng: 76.95 }, { name: 'Saravanampatti', lat: 11.079, lng: 76.999 },
    { name: 'Gandhipuram', lat: 11.0168, lng: 76.9674 }, { name: 'Singanallur', lat: 10.999, lng: 77.03 }, { name: 'Kurichi', lat: 10.96, lng: 76.96 } ] },
  { name: 'Mumbai', lat: 19.076, lng: 72.8777, localities: [
    { name: 'Andheri East', lat: 19.1136, lng: 72.8697 }, { name: 'Powai', lat: 19.1176, lng: 72.906 }, { name: 'BKC', lat: 19.066, lng: 72.865 },
    { name: 'Lower Parel', lat: 18.995, lng: 72.83 }, { name: 'Thane (Wagle Estate)', lat: 19.2, lng: 72.96 }, { name: 'Vashi', lat: 19.0771, lng: 72.9986 }, { name: 'Bhiwandi', lat: 19.2813, lng: 73.0483 } ] },
]

export const DECLINE_REASONS = ['No technician available', 'Outside our service area', 'Equipment not supported', 'Slot clashes with another job', 'Other']
export const CANCEL_REASONS = ['Plans changed', 'Booked by mistake', 'Found another provider', 'Vendor delayed', 'Price adjustment not acceptable', 'Other']
export const FEEDBACK_TAGS = ['Punctual', 'Professional', 'Clean work', 'Explained the work', 'Good value', 'Needs improvement']
export const COMPLETION_CHECKLIST = ['Equipment isolated safely before work', 'Service performed as per scope', 'Area cleaned after work', 'Readings recorded and shared', 'Customer walkthrough done']
export const VERIFY_CHECKLIST = ['GST number format verified', 'Aadhaar identity verified (masked)', 'Business address confirmed', 'Documents reviewed', 'Service capability confirmed']
