export type FinancialEntry = { amountCents: number; status: "pending" | "confirmed" | "voided"; reversed?: boolean };

const effective = (entries: FinancialEntry[]) => entries
  .filter((entry) => entry.status === "confirmed")
  .reduce((total, entry) => total + (entry.reversed ? -entry.amountCents : entry.amountCents), 0);

export function calculateFinancials(input: {
  agreedValueCents: number;
  budgetCents: number | null;
  incomes: FinancialEntry[];
  expenses: FinancialEntry[];
}) {
  const totalReceivedCents = effective(input.incomes);
  const totalSpentCents = effective(input.expenses);
  const budgetUsagePercent = input.budgetCents && input.budgetCents > 0
    ? Math.round((totalSpentCents * 10_000) / input.budgetCents) / 100
    : null;
  return {
    totalReceivedCents,
    totalSpentCents,
    receivableBalanceCents: input.agreedValueCents - totalReceivedCents,
    availableCashCents: totalReceivedCents - totalSpentCents,
    estimatedProfitCents: input.budgetCents === null ? null : input.agreedValueCents - input.budgetCents,
    actualProfitCents: totalReceivedCents - totalSpentCents,
    projectedProfitCents: input.agreedValueCents - totalSpentCents,
    budgetUsagePercent,
  };
}

export function decimalToCents(value: string): number {
  const raw = value.trim().replace(/\s/g, "").replace(/^\$/, "");
  let normalized: string;
  if (raw.includes(",")) {
    if (!/^(?:\d{1,3}(?:\.\d{3})*|\d+),\d{1,2}$/.test(raw)) throw new Error("Valor monetario inválido");
    normalized = raw.replace(/\./g, "").replace(",", ".");
  } else {
    if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error("Valor monetario inválido");
    normalized = raw;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) throw new Error("Valor monetario inválido");
  const [whole, fraction = ""] = normalized.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) throw new Error("Valor fuera de rango");
  return cents;
}
