const PH_MOBILE_REGEX = /^\+63\s?9\d{2}\s?\d{3}\s?\d{4}$/;

/** Accepts +63 9XX XXX XXXX as well as the local forms 09XX XXX XXXX and 639XXXXXXXXX. */
export function isValidPhMobile(input: string): boolean {
  return PH_MOBILE_REGEX.test(normalizePhMobile(input));
}

export function normalizePhMobile(input: string): string {
  const digits = input.replace(/\D/g, "");
  const normalized = digits.startsWith("09") && digits.length === 11
    ? `63${digits.slice(1)}`
    : digits;

  if (normalized.length === 12 && normalized.startsWith("639")) {
    return `+${normalized.slice(0, 2)} ${normalized.slice(2, 5)} ${normalized.slice(5, 8)} ${normalized.slice(8, 12)}`;
  }
  return input.trim();
}

