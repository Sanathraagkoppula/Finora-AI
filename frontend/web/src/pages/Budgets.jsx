import { useMemo, useState } from "react";
import { useFinance } from "../context/FinanceContext";
import { useToast } from "../context/ToastContext";
import { ConfirmDialog } from "../components/Modal";
import { IconPlus, IconTrash, IconWallet } from "../components/Icons";
import { CATEGORIES, categoryTotals, colorFor, formatINR, isThisMonth } from "../utils/format";

export default function Budgets() {
  const { transactions, budgets, addBudget, editBudget, removeBudget } = useFinance();
  const toast = useToast();
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const spent = useMemo(() => {
    const map = {};
    categoryTotals(transactions.filter((t) => isThisMonth(t.date))).forEach((c) => (map[c.name] = c.value));
    return map;
  }, [transactions]);

  const totalLimit = budgets.reduce((s, b) => s + b.limit, 0);
  const totalSpent = budgets.reduce((s, b) => s + (spent[b.category] || 0), 0);
  // Offer standard categories plus any the user has used for expenses
  const used = transactions.filter((t) => t.type === "expense").map((t) => t.category);
  const available = [...new Set([...CATEGORIES, ...used])]
    .filter((c) => c !== "Salary" && !budgets.some((b) => b.category === c))
    .sort();

  const add = async (e) => {
    e.preventDefault();
    if (!category) return toast("Choose a category", "error");
    if (!(Number(limit) >= 1)) return toast("Enter a monthly limit of at least 1", "error");
    setSaving(true);
    try {
      await addBudget(category, limit);
      toast(`${category} budget created`);
      setCategory(""); setLimit("");
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const saveLimit = async (b, value) => {
    const n = Number(value);
    if (n === b.limit) return;
    if (!(n >= 1)) return toast("Limit must be at least 1", "error");
    try { await editBudget(b.id, n); toast(`${b.category} limit updated`); }
    catch (err) { toast(err.message, "error"); }
  };

  const confirmDelete = async () => {
    try { await removeBudget(deleting.id); toast("Budget deleted"); }
    catch (err) { toast(err.message, "error"); }
    finally { setDeleting(null); }
  };

  const daysLeft = (() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate() - n.getDate();
  })();

  return (
    <div className="page-stack">
      <div className="stats-row">
        <div className="stat-card stat-blue">
          <div className="stat-icon"><IconWallet size={24} /></div>
          <div className="stat-body"><span className="stat-label">Total Budget</span><strong className="stat-value" style={{ color: "#2f8cff" }}>{formatINR(totalLimit, 0)}</strong></div>
        </div>
        <div className="stat-card stat-red">
          <div className="stat-icon"><IconWallet size={24} /></div>
          <div className="stat-body"><span className="stat-label">Spent This Month</span><strong className="stat-value" style={{ color: "#ff4d5e" }}>{formatINR(totalSpent, 0)}</strong></div>
        </div>
        <div className="stat-card stat-green">
          <div className="stat-icon"><IconWallet size={24} /></div>
          <div className="stat-body"><span className="stat-label">Remaining · {daysLeft} day{daysLeft === 1 ? "" : "s"} left</span><strong className="stat-value" style={{ color: "#16d97a" }}>{formatINR(Math.max(totalLimit - totalSpent, 0), 0)}</strong></div>
        </div>
      </div>

      <section className="card">
        <div className="card-head"><span className="head-icon solid"><IconPlus size={20} /></span><h2>Create Budget</h2></div>
        <form className="budget-form" onSubmit={add}>
          <select className="pill-select big" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="">Select category</option>
            {available.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input className="pill-input" type="number" min="1" placeholder="Monthly limit" value={limit} onChange={(e) => setLimit(e.target.value)} aria-label="Monthly limit" />
          <button className="btn btn-primary btn-lg" disabled={saving}><IconPlus size={18} /> {saving ? "Adding…" : "Add Budget"}</button>
        </form>
      </section>

      <div className="budget-grid">
        {budgets.map((b) => {
          const s = spent[b.category] || 0;
          const pct = b.limit ? (s / b.limit) * 100 : 0;
          const state = s > b.limit ? "over" : pct >= 80 ? "near" : "ok";
          return (
            <section key={b.id} className={`card budget-card ${state}`}>
              <div className="row-between">
                <div className="row-gap">
                  <span className="legend-dot lg" style={{ background: colorFor(b.category) }} />
                  <h3>{b.category}</h3>
                </div>
                <button className="icon-btn danger" onClick={() => setDeleting(b)} aria-label={`Delete ${b.category} budget`}><IconTrash size={18} /></button>
              </div>
              <div className="budget-nums">
                <strong>{formatINR(s, 0)}</strong>
                <span>of
                  <input className="inline-input" type="number" min="1" defaultValue={b.limit} key={b.limit}
                    aria-label={`${b.category} limit`}
                    onBlur={(e) => saveLimit(b, e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                </span>
              </div>
              <div className="progress big"><div style={{ width: `${Math.min(pct, 100)}%` }} /></div>
              <div className="row-between small">
                <span className="muted">{pct.toFixed(0)}% used</span>
                <span className={state === "over" ? "neg" : "muted"}>
                  {state === "over" ? `Over by ${formatINR(s - b.limit, 0)}` : s === b.limit ? "Limit reached" : `${formatINR(b.limit - s, 0)} left`}
                </span>
              </div>
            </section>
          );
        })}
        {budgets.length === 0 && <p className="empty">No budgets yet. Create one above to start tracking limits.</p>}
      </div>

      <ConfirmDialog
        open={!!deleting}
        title="Delete budget?"
        message={deleting && `Remove the ${deleting.category} budget? Your transactions won't be affected.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
