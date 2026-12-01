import type { Project } from "./model";
export const DEFAULT_FUND_ACCOUNT = "Owner";
export function fundName(value: unknown): string {
  const name = String(value || "")
    .trim()
    .replace(/\s+/g, " ");
  return !name || ["owner", "house fund"].includes(name.toLowerCase())
    ? DEFAULT_FUND_ACCOUNT
    : name;
}
export function fundNames(p: Project): string[] {
  const names = [DEFAULT_FUND_ACCOUNT, ...(p.fundAccounts || [])];
  for (const t of [...p.transactions, ...(p.archivedTransactions || [])]) {
    if (t.kind !== "Contribution") names.push(fundName(t.from));
    if (t.kind !== "Expense") names.push(fundName(t.to));
  }
  for (const t of p.payments) if (t.account) names.push(fundName(t.account));
  const seen = new Set<string>();
  return names.map(fundName).filter((n) => {
    const key = n.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function normalizeFunds(p: Project): Project {
  const names = fundNames(p),
    canonical = (v: unknown) =>
      names.find((n) => n.toLowerCase() === fundName(v).toLowerCase()) ||
      fundName(v);
  return {
    ...p,
    fundAccounts: names,
    transactions: p.transactions.map((t) => ({
      ...t,
      from:
        t.kind === "Contribution" ? String(t.from || "") : canonical(t.from),
      to: t.kind === "Expense" ? String(t.to || "") : canonical(t.to),
    })),
    payments: p.payments.map((t) =>
      t.account ? { ...t, account: canonical(t.account) } : t,
    ),
  };
}
export function addFundAccount(p: Project, value: string): Project {
  const name = fundName(value);
  if (
    !value.trim() ||
    name.length > 60 ||
    ["__proto__", "constructor", "prototype"].includes(name.toLowerCase())
  )
    throw new Error("Enter an account name between 1 and 60 characters.");
  const names = fundNames(p);
  if (names.some((n) => n.toLowerCase() === name.toLowerCase()))
    throw new Error("That fund account already exists.");
  if (names.length >= 50)
    throw new Error("You can have up to 50 fund accounts.");
  return { ...normalizeFunds(p), fundAccounts: [...names, name] };
}
export function fundSummary(p: Project) {
  const normalized = normalizeFunds(p);
  return fundNames(normalized).map((name) => {
    let added = 0,
      spent = 0,
      transferredIn = 0,
      transferredOut = 0;
    for (const t of normalized.transactions) {
      const amount = Number(t.amount);
      if (t.kind === "Contribution" && t.to === name) added += amount;
      if (t.kind === "Expense" && t.from === name) spent += amount;
      if (t.kind === "Transfer") {
        if (t.to === name) transferredIn += amount;
        if (t.from === name) transferredOut += amount;
      }
    }
    return {
      name,
      added,
      spent,
      transferredIn,
      transferredOut,
      balance: added + transferredIn - spent - transferredOut,
    };
  });
}
export function reassignFundAccount(
  p: Project,
  id: string,
  from: string,
  to: string,
): Project {
  const normalized = normalizeFunds(p),
    row = normalized.transactions.find((t) => t.id === id);
  if (!row) throw new Error("This entry is no longer available.");
  const names = fundNames(normalized);
  if (
    (row.kind !== "Contribution" && !names.includes(from)) ||
    (row.kind !== "Expense" && !names.includes(to))
  )
    throw new Error("Choose an existing fund account.");
  if (row.kind === "Transfer" && from === to)
    throw new Error("Choose two different accounts for a transfer.");
  return {
    ...normalized,
    transactions: normalized.transactions.map((t) =>
      t.id === id
        ? {
            ...t,
            from: t.kind === "Contribution" ? String(t.from || "") : from,
            to: t.kind === "Expense" ? String(t.to || "") : to,
          }
        : t,
    ),
    payments: normalized.payments.map((t) =>
      row.paymentId === t.id ? { ...t, account: from } : t,
    ),
  };
}
