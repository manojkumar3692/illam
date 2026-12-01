"use client";
import { useState } from "react";
import { fundName } from "@/lib/fund-accounts";
import { quickItems } from "@/lib/quick-items";
import { day, type Row } from "@/lib/model";
export default function QuickMoneyForm({
  row,
  defaults,
  currency,
  accounts,
}: {
  row?: Row;
  defaults?: Partial<Row>;
  currency: string;
  accounts: string[];
}) {
  const [quickChoice, setQuickChoice] = useState("");
  const [kind, setKind] = useState(
    String(row?.kind || defaults?.kind || "Expense"),
  );
  const accountOptions = Array.from(new Set(["Owner", ...accounts]));
  return (
    <div className="quick-money-form">
      <div className="entry-kind" role="group" aria-label="Entry type">
        {["Expense", "Contribution", "Transfer"].map((k) => (
          <button
            type="button"
            key={k}
            className={kind === k ? "selected" : ""}
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
          >
            {k === "Contribution" ? "Money in" : k}
          </button>
        ))}
      </div>
      <input type="hidden" name="kind" value={kind} />
      {kind === "Expense" && !row && (
        <div className="quick-presets" aria-label="Common site costs">
          {quickItems.map((item) => (
            <button
              type="button"
              key={item.title}
              onClick={(e) => {
                const form = e.currentTarget.form;
                if (!form) return;
                const category = form.elements.namedItem(
                  "category",
                ) as HTMLSelectElement;
                const note = form.elements.namedItem(
                  "note",
                ) as HTMLTextAreaElement;
                if (category) category.value = item.category;
                if (note) note.value = item.title;
                setQuickChoice(item.title);
              }}
            >
              {item.title}
            </button>
          ))}
        </div>
      )}
      {quickChoice && kind === "Expense" && (
        <p className="field-hint">
          Selected: {quickChoice}. Enter the amount and who you paid.
        </p>
      )}
      <label className="amount-input">
        Amount <span>{currency}</span>
        <input
          name="amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          placeholder="0"
          defaultValue={row?.amount}
          required
          autoComplete="off"
        />
      </label>
      <label>
        {kind === "Expense"
          ? "Who did you pay?"
          : kind === "Contribution"
            ? "Who added the money?"
            : "Who is receiving it?"}
        <input
          name="party"
          required
          defaultValue={row?.party}
          placeholder={kind === "Expense" ? "e.g. Cement supplier" : "Name"}
          maxLength={500}
        />
      </label>
      {kind === "Expense" ? (
        <label>
          What was it for?
          <select name="category" defaultValue={row?.category || "Materials"}>
            {[
              "Materials",
              "Labour",
              "Contractor",
              "Design",
              "Permits",
              "Equipment",
              "Other",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      ) : (
        <input
          name="category"
          type="hidden"
          value={kind === "Contribution" ? "Funding" : "Transfer"}
        />
      )}
      <div className="form-two" key={kind}>
        {kind !== "Contribution" && (
          <label>
            Paid from fund account
            <select
              name="from"
              required
              defaultValue={row ? fundName(row.from) : ""}
            >
              <option value="" disabled>
                Choose an account
              </option>
              {accountOptions.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        )}
        {kind !== "Expense" && (
          <label>
            {kind === "Transfer"
              ? "Transfer to account"
              : "Add money to account"}
            <select
              name="to"
              required
              defaultValue={row ? fundName(row.to) : ""}
            >
              <option value="" disabled>
                Choose an account
              </option>
              {accountOptions.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        )}
        {kind !== "Transfer" && (
          <input
            type="hidden"
            name={kind === "Expense" ? "to" : "from"}
            value=""
          />
        )}
      </div>
      <p className="field-hint">
        Need another account? Add it under Money → Your fund accounts.
      </p>
      <details className="entry-extra">
        <summary>Date & note</summary>
        <label>
          Date
          <input
            type="date"
            name="date"
            required
            defaultValue={row?.date || day()}
          />
        </label>
        <label>
          Note (optional)
          <textarea
            name="note"
            rows={2}
            defaultValue={row?.note}
            placeholder="Bill number or a short note"
            maxLength={3000}
          />
        </label>
      </details>
      <datalist id="money-accounts">
        {accountOptions.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
    </div>
  );
}
