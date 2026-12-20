/** Round a currency amount to the smallest supported unit (two decimals). */
export function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/** Calculate a demo hourly charge and round before it reaches the ledger. */
export function hourlyCharge(hourlyRate: number, minutes: number): number {
  return roundMoney((hourlyRate * minutes) / 60);
}
