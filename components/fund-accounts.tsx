"use client";
import { useState } from "react";
import type { Project } from "@/lib/model";
import { addFundAccount, fundSummary } from "@/lib/fund-accounts";
export default function FundAccounts({
  project,
  fmt,
  onSave,
  busy,
}: {
  project: Project;
  fmt: (n: number) => string;
  onSave: (p: Project) => Promise<void>;
  busy: boolean;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <section className="fund-panel">
      <h2>Your fund accounts</h2>
      <p>
        Keep Self, Wife, Parents or other funds separate. All account balances
        add up to your available money.
      </p>
      <div className="fund-cards">
        {fundSummary(project).map((a) => (
          <article key={a.name}>
            <div className="spread">
              <strong>
                {a.name}
                {a.name === "Owner" && <small>Default account</small>}
              </strong>
              <strong className={a.balance < 0 ? "fund-negative" : ""}>
                {fmt(a.balance)}
                <small>Available</small>
              </strong>
            </div>
            <dl>
              <dt>Money in</dt>
              <dd>{fmt(a.added)}</dd>
              <dt>Spent</dt>
              <dd>{fmt(a.spent)}</dd>
              {(a.transferredIn > 0 || a.transferredOut > 0) && (
                <>
                  <dt>Transfers in / out</dt>
                  <dd>
                    {fmt(a.transferredIn)} / {fmt(a.transferredOut)}
                  </dd>
                </>
              )}
            </dl>
            {a.balance < 0 && (
              <small>
                Spending exceeds recorded funds. Check money-in entries or
                reassign expenses.
              </small>
            )}
          </article>
        ))}
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (saving || busy) return;
          setError("");
          setSaving(true);
          try {
            await onSave(addFundAccount(project, name));
            setName("");
          } catch (e) {
            setError(e instanceof Error ? e.message : "Unable to add account.");
          } finally {
            setSaving(false);
          }
        }}
      >
        <label>
          New fund account
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={60}
            placeholder="e.g. Wife or Parents"
            disabled={busy || saving}
          />
        </label>
        <button className="button" disabled={busy || saving}>
          {saving ? "Adding…" : "Add account"}
        </button>
      </form>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      <p className="field-hint">
        Older entries without an account use Owner. Open any ledger entry and
        choose “Change fund account” to correct it. Transfers don’t count as
        income or spending.
      </p>
    </section>
  );
}
