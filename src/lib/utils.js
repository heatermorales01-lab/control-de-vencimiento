export const LOCATIONS = ['Refrigerador', 'Congelador', 'Despensa', 'Alacena', 'Otro']
export const UNITS = ['unidad', 'paquete', 'lata', 'botella', 'kg', 'g', 'L', 'ml', 'caja', 'bolsa']

const MS_DAY = 86400000

export function startOfToday() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function parseDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toISO(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(iso, days) {
  const d = iso ? parseDate(iso) : startOfToday()
  d.setDate(d.getDate() + days)
  return toISO(d)
}

export function daysLeft(expiryISO) {
  return Math.round((parseDate(expiryISO) - startOfToday()) / MS_DAY)
}

export function freshness(item, alertDays) {
  const days = daysLeft(item.expiry_date)
  const state = days < 0 ? 'expired' : days <= alertDays ? 'soon' : 'fresh'
  const total = Math.max(1, Math.round((parseDate(item.expiry_date) - parseDate(item.entry_date)) / MS_DAY))
  const ratio = Math.min(1, Math.max(0, days / total))
  return { days, state, ratio }
}

export function daysText(days) {
  if (days < -1) return `Venció hace ${Math.abs(days)} días`
  if (days === -1) return 'Venció ayer'
  if (days === 0) return 'Vence hoy'
  if (days === 1) return 'Vence mañana'
  return `Vence en ${days} días`
}

export function formatDate(iso) {
  return parseDate(iso).toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatQty(q) {
  const n = Number(q)
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '')
}
