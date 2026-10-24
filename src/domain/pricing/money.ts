/** Money is held as integer cents; EUR decimals only exist at the configuration boundary. */
export const eurosToCents = (eur: number): number => Math.round(eur * 100)
export const centsToEuros = (cents: number): number => cents / 100

export function applyMarkup(costCents: number, percent: number, method: 'on-cost' | 'margin-on-price'): number {
  if (method === 'on-cost') return Math.round(costCents * (1 + percent / 100))
  if (percent >= 100) throw new RangeError('Il margine sul prezzo deve essere inferiore al 100%')
  return Math.round(costCents / (1 - percent / 100))
}
