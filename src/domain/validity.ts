export function expiryDate(createdAt: string, days: number): string {
  if (!Number.isInteger(days) || days < 1 || days > 90)
    throw new Error("Invalid validity period");
  const date = new Date(createdAt);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
