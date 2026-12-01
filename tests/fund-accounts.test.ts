import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyProject,
  finances,
  accountBalances,
  settlePayment,
} from "../lib/model";
import {
  addFundAccount,
  normalizeFunds,
  fundSummary,
  reassignFundAccount,
} from "../lib/fund-accounts";
import { projectSchema } from "../lib/validation";
import { stampReviews } from "../lib/owner-review";
import { visibleProject } from "../lib/access";
function fixture() {
  let p = addFundAccount(emptyProject(), "Wife");
  p = addFundAccount(p, "Parents");
  p.transactions = [
    {
      id: "a",
      kind: "Contribution",
      amount: 1000,
      to: "Owner",
      from: "",
      party: "Self",
      date: "2026-12-01",
    },
    {
      id: "b",
      kind: "Contribution",
      amount: 500,
      to: "Wife",
      from: "",
      party: "Wife",
      date: "2026-12-01",
    },
    {
      id: "c",
      kind: "Expense",
      amount: 200,
      from: "Wife",
      to: "",
      party: "Cement",
      date: "2026-12-01",
    },
    {
      id: "d",
      kind: "Transfer",
      amount: 100,
      from: "Owner",
      to: "Parents",
      party: "Parents",
      date: "2026-12-01",
    },
  ];
  return p;
}
test("fund accounts sum to available funds and transfers do not inflate money in or spending", () => {
  const p = fixture();
  assert.deepEqual(accountBalances(p), { Owner: 900, Wife: 300, Parents: 100 });
  assert.equal(
    fundSummary(p).reduce((n, a) => n + a.balance, 0),
    finances(p).available,
  );
  assert.equal(finances(p).contributed, 1500);
  assert.equal(finances(p).spent, 200);
  assert.ok(projectSchema.safeParse(p).success);
});
test("legacy blank and House fund entries become Owner without changing money totals", () => {
  const p = emptyProject();
  p.transactions = [
    { id: "a", kind: "Contribution", amount: 100, to: "House fund" },
    { id: "b", kind: "Expense", amount: 20, from: "" },
    { id: "c", kind: "Expense", amount: 10, from: " Wife " },
  ];
  const next = normalizeFunds(p);
  assert.deepEqual(next.fundAccounts, ["Owner", "Wife"]);
  assert.equal(next.transactions[1].from, "Owner");
  assert.equal(next.transactions[2].from, "Wife");
  assert.equal(finances(next).available, finances(p).available);
  assert.deepEqual(normalizeFunds(next), next);
});
test("accounts reject duplicates and unsafe names; registered accounts are required", () => {
  const p = fixture();
  for (const name of [" wife ", "OWNER", "house fund", "__proto__", ""])
    assert.throws(() => addFundAccount(p, name));
  const invalid = structuredClone(p);
  invalid.transactions[2].from = "Missing";
  assert.equal(projectSchema.safeParse(invalid).success, false);
  invalid.transactions[2].from = "";
  assert.equal(projectSchema.safeParse(invalid).success, false);
});
test("reassign old money-in and expenses changes balances only and keeps audit history", () => {
  const p = fixture();
  const next = stampReviews(
    p,
    reassignFundAccount(p, "c", "Owner", ""),
    "owner",
  );
  assert.equal(finances(next).spent, finances(p).spent);
  assert.equal(finances(next).available, finances(p).available);
  assert.deepEqual(accountBalances(next), {
    Owner: 700,
    Wife: 500,
    Parents: 100,
  });
  assert.equal(next.history?.at(-1)?.actor, "owner");
  assert.match(String(next.history?.at(-1)?.before), /Wife/);
  assert.deepEqual(
    accountBalances(reassignFundAccount(next, "a", "", "Parents")),
    { Owner: -300, Wife: 500, Parents: 1100 },
  );
});
test("settled expense account correction synchronizes its request but cannot edit amount", () => {
  let p = fixture();
  p.payments = [
    {
      id: "claim",
      status: "Approved",
      amount: 50,
      party: "Architect",
      title: "Bill",
      account: "Owner",
    },
  ];
  p = settlePayment(p, "claim");
  const expense = p.transactions.find((t) => t.paymentId === "claim")!;
  const next = reassignFundAccount(p, expense.id, "Parents", "");
  const checked = stampReviews(p, next, "owner");
  assert.equal(checked.payments[0].account, "Parents");
  assert.equal(
    checked.transactions.find((t) => t.id === expense.id)?.from,
    "Parents",
  );
  const tampered = structuredClone(next);
  tampered.transactions.find((t) => t.id === expense.id)!.amount = 999;
  assert.throws(() => stampReviews(p, tampered, "owner"));
  const mismatch = structuredClone(p);
  mismatch.transactions.find((t) => t.id === expense.id)!.from = "Wife";
  assert.throws(() => stampReviews(p, mismatch, "owner"));
});
test("removal reverses the correct account and team roles cannot see fund accounts", () => {
  const p = fixture();
  const next = stampReviews(
    p,
    { ...p, transactions: p.transactions.filter((t) => t.id !== "c") },
    "owner",
    undefined,
    "Duplicate",
  );
  assert.equal(accountBalances(next).Wife, 500);
  assert.equal(next.archivedTransactions?.[0].from, "Wife");
  for (const role of ["architect", "contractor", "family", "friend"]) {
    const view = visibleProject(p, role, "worker");
    assert.equal(view.fundAccounts, undefined);
    assert.ok(view.transactions.every((t) => !t.from && !t.to));
  }
});
