import type { StorefrontMoney } from "./types";

const formatters = new Map<string, Intl.NumberFormat>();

export function formatPrice(money: StorefrontMoney): string {
  const key = money.currencyCode;
  if (!formatters.has(key)) {
    formatters.set(
      key,
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: key,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })
    );
  }
  return formatters.get(key)!.format(parseFloat(money.amount));
}
