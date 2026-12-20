import { Building2, Factory, FlaskConical, HeartPulse, Hotel, Server, ShoppingBag, Snowflake } from 'lucide-react'

const ICONS = { Factory, Building2, ShoppingBag, Hotel, Snowflake, HeartPulse, FlaskConical, Server }

export function SectorIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name as keyof typeof ICONS] ?? Building2
  return <Icon className={className} aria-hidden />
}
