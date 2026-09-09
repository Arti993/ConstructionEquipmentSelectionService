export function decimalUnits(value: string | number, scale: number): number {
  const text = String(value).trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(text))
    throw new Error("Expected a positive decimal");
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > scale) throw new Error("Too many decimal places");
  const result = Number(
    BigInt(whole) * 10n ** BigInt(scale) +
      BigInt(fraction.padEnd(scale, "0") || "0"),
  );
  if (!Number.isSafeInteger(result))
    throw new Error("Amount exceeds safe range");
  return result;
}
export function lineTotal(priceKopecks: number, quantityMilli: number): number {
  if (
    !Number.isSafeInteger(priceKopecks) ||
    priceKopecks < 0 ||
    !Number.isSafeInteger(quantityMilli) ||
    quantityMilli <= 0
  )
    throw new Error("Invalid line amount");
  const value = Number(
    (BigInt(priceKopecks) * BigInt(quantityMilli) + 500n) / 1000n,
  );
  if (!Number.isSafeInteger(value))
    throw new Error("Amount exceeds safe range");
  return value;
}
function basisPoints(amount: number, points: number) {
  return Number((BigInt(amount) * BigInt(points) + 5000n) / 10000n);
}
export function totals(
  lines: number[],
  discountBps = 0,
  vatBps = 0,
  deliveryKopecks = 0,
) {
  if (
    ![discountBps, vatBps].every(
      (v) => Number.isInteger(v) && v >= 0 && v <= 10000,
    )
  )
    throw new Error("Invalid percentage");
  if (
    !Number.isSafeInteger(deliveryKopecks) ||
    deliveryKopecks < 0 ||
    lines.some((v) => !Number.isSafeInteger(v) || v < 0)
  )
    throw new Error("Invalid amount");
  const subtotal = lines.reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(subtotal) || subtotal < 0)
    throw new Error("Invalid subtotal");
  const discount = basisPoints(subtotal, discountBps);
  const net = subtotal - discount;
  const delivery = deliveryKopecks;
  if (!Number.isSafeInteger(net + delivery))
    throw new Error("Invalid delivery total");
  const vat = basisPoints(net + delivery, vatBps);
  const total = net + delivery + vat;
  if (!Number.isSafeInteger(total)) throw new Error("Invalid total");
  return { subtotal, discount, net, delivery, vat, total };
}
export function money(value: number, locale = "ru-RU") {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "RUB",
  }).format(value / 100);
}
