const eur = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })
const dateTime = new Intl.DateTimeFormat('it-IT', { dateStyle: 'long', timeStyle: 'short' })

export const formatEUR = (cents: number): string => eur.format(cents / 100)

export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat('it-IT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value)
}

export const formatM = (v: number, decimals = 2): string => `${formatNumber(v, decimals)} m`
export const formatM2 = (v: number, decimals = 2): string => `${formatNumber(v, decimals)} m²`
export const formatDateTime = (d: Date): string => dateTime.format(d)

/** Parses a user-typed decimal ("5,5" or "5.5"). Returns NaN when it is not a plain number. */
export function parseDecimal(text: string): number {
  const s = text.trim().replace(',', '.')
  if (!/^-?\d+(\.\d+)?$|^-?\.\d+$/.test(s)) return Number.NaN
  return Number(s)
}
