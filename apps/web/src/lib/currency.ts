/**
 * Format Philippine Peso amounts consistently (e.g., ₱94,990).
 */
export function formatPhp(amount: number, showDecimals = false): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
}

/**
 * Format monthly installment estimate (e.g., ₱7,916/mo for 12 mos).
 */
export function formatInstallment(totalPhp: number, months = 12): string {
  const monthly = Math.round(totalPhp / months);
  return `${formatPhp(monthly)}/mo for ${months} mos`;
}

