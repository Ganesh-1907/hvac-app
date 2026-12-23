import { Building2, Factory, FlaskConical, HeartPulse, Hotel, Server, ShoppingBag, Snowflake } from 'lucide-react'

const ICONS = { Factory, Building2, ShoppingBag, Hotel, Snowflake, HeartPulse, FlaskConical, Server }

/** The pictures an admin can choose. The backend accepts the same names (SECTOR_ICONS in reference-data.ts). */
export const SECTOR_ICONS: [keyof typeof ICONS, string][] = [['Building2', 'Building'], ['Factory', 'Factory'], ['ShoppingBag', 'Shopping'], ['Hotel', 'Hotel'], ['Snowflake', 'Cold'], ['HeartPulse', 'Health'], ['FlaskConical', 'Lab'], ['Server', 'Server']]

export function SectorIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name as keyof typeof ICONS] ?? Building2
  return <Icon className={className} aria-hidden />
}
