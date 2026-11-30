import { useState } from "react";
import { useFinance } from "../context/FinanceContext";
import { useToast } from "../context/ToastContext";
import { CATEGORIES, PAYMENT_METHODS } from "../utils/format";
import { IconPlus, IconRupee, IconTransfer, IconChevron, IconTag, IconText, IconCard, IconCheck, IconX, IconCalendar } from "./Icons";

// yyyy-mm-dd in the user's LOCAL timezone (toISOString() would give the UTC date)
const localDate = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
const today = () => localDate(new Date());
const EMPTY = { amount: "", type: "income", category: "", description: "", paymentMethod: "UPI", date: "" };

/**
 * Add form (default) or edit form when `editing` (a transaction) is passed.
 * `showDate` adds a date picker (always shown when editing).
 */
export default function TransactionForm({ editing, onDone, onCancel, showDate = false }) {
  const { addTransaction, editTransaction } = useFinance();
  const toast = useToast();
  const [form, setForm] = useState(() =>
    editing
      ? { ...editing, amount: String(editing.amount), date: localDate(editing.date) }
      : EMPTY
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!form.amount || !(amount >= 0.01)) return setError("Enter an amount of at least 0.01");
    if (amount > 1e9) return setError("That amount is too large");
    if (!form.category.trim()) return setError("Enter a category");
    if (form.date && form.date > today()) return setError("Date can't be in the future");

    setError("");
    setSaving(true);
    const data = {
      ...form,
      amount,
      category: capitalize(form.category.trim()),
      description: form.description.trim(),
      // keep the current time when the date is today/not chosen, so ordering stays correct
      date: pickDate(form.date, editing),
    };
    try {
      if (editing) {
        await editTransaction(editing.id, data);
        toast("Transaction updated");
      } else {
        await addTransaction(data);
        toast(`${data.type === "income" ? "Income" : "Expense"} added`);
        setForm(EMPTY);
      }
      onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const withDate = showDate || !!editing;

  return (
    <form className="card tx-form" onSubmit={submit} noValidate>
      <div className="card-head between">
        <div className="card-head">
          <span className="head-icon solid">{editing ? <IconCheck size={22} /> : <IconPlus size={22} />}</span>
          <h2>{editing ? "Edit Transaction" : "Add New Transaction"}</h2>
        </div>
        {onCancel && (
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close form"><IconX /></button>
        )}
      </div>

      <div className="form-grid">
        <Field label="Amount" icon={IconRupee}>
          <input type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="Enter amount" value={form.amount} onChange={set("amount")} />
        </Field>
        <Field label="Type" icon={IconTransfer} select>
          <select value={form.type} onChange={set("type")}>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
        </Field>
        <Field label="Category" icon={IconTag} accent>
          <input list="category-list" maxLength={40} placeholder="e.g., Food, Salary" value={form.category} onChange={set("category")} />
          <datalist id="category-list">
            {CATEGORIES.map((c) => <option key={c} value={c} />)}
          </datalist>
        </Field>
      </div>

      <div className={`form-grid ${withDate ? "meta" : "two"}`}>
        <Field label="Description" icon={IconText}>
          <input maxLength={200} placeholder="Transaction description" value={form.description} onChange={set("description")} />
        </Field>
        <Field label="Payment Method" icon={IconCard} select>
          <select value={form.paymentMethod} onChange={set("paymentMethod")}>
            {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        {withDate && (
          <Field label="Date" icon={IconCalendar}>
            <input type="date" max={today()} value={form.date} onChange={set("date")} />
          </Field>
        )}
      </div>

      <div className="form-foot">
        {error ? <span className="form-error" role="alert">{error}</span> : <span />}
        <div className="row-gap">
          {editing && onCancel && <button type="button" className="btn btn-ghost btn-lg" onClick={onCancel}>Cancel</button>}
          <button className="btn btn-primary btn-lg" disabled={saving}>
            {editing ? <IconCheck size={20} /> : <IconPlus size={20} />}
            {saving ? "Saving..." : editing ? "Save Changes" : "Add Transaction"}
          </button>
        </div>
      </div>
    </form>
  );
}

function Field({ label, icon: Icon, children, select, accent }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <div className={`input-wrap ${select ? "is-select" : ""} ${accent ? "accent" : ""}`}>
        <Icon size={20} />
        {children}
        {select && <IconChevron size={18} className="chev" />}
      </div>
    </label>
  );
}

// Keep the original time if the day didn't change; use "now" for today; noon local otherwise
function pickDate(day, editing) {
  if (editing && day === localDate(editing.date)) return editing.date;
  if (!day || day === today()) return new Date().toISOString();
  return new Date(`${day}T12:00:00`).toISOString();
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
