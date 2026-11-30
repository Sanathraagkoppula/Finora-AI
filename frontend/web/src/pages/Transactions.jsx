import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useFinance } from "../context/FinanceContext";
import { useToast } from "../context/ToastContext";
import TransactionItem from "../components/TransactionItem";
import TransactionForm from "../components/TransactionForm";
import { Modal, ConfirmDialog } from "../components/Modal";
import { IconPlus, IconSearch, IconDownload, IconUpload } from "../components/Icons";
import { CATEGORIES, PAYMENT_METHODS, formatINR, formatDate } from "../utils/format";

const PAGE_SIZE = 20;

export default function Transactions() {
  const { transactions, removeTransaction, search, setSearch, loading } = useFinance();
  const toast = useToast();
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("all");
  const [method, setMethod] = useState("all");
  const [sort, setSort] = useState("newest");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((t) =>
      (type === "all" || t.type === type) &&
      (category === "all" || t.category === category) &&
      (method === "all" || t.paymentMethod === method) &&
      (!q || [t.description, t.category, t.paymentMethod].join(" ").toLowerCase().includes(q))
    );
    const sorters = {
      newest: (a, b) => new Date(b.date) - new Date(a.date),
      oldest: (a, b) => new Date(a.date) - new Date(b.date),
      high: (a, b) => b.amount - a.amount,
      low: (a, b) => a.amount - b.amount,
    };
    return [...list].sort(sorters[sort]);
  }, [transactions, type, category, method, sort, search]);

  const sumIn = filtered.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const sumOut = filtered.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  const exportCSV = () => {
    if (!filtered.length) return toast("Nothing to export", "error");
    const rows = [["Date", "Type", "Category", "Description", "Payment Method", "Amount"]];
    filtered.forEach((t) => rows.push([new Date(t.date).toLocaleDateString(), t.type, t.category, t.description, t.paymentMethod, t.amount]));
    // Prefix cells starting with = + - @ so Excel/Sheets treat them as text, not formulas
    const safe = (c) => {
      const s = String(c ?? "");
      return typeof c !== "number" && /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
    };
    const csv = rows.map((r) => r.map((c) => `"${safe(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `finora-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await removeTransaction(deleting.id);
      toast("Transaction deleted");
      setDeleting(null);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const resetFilters = () => { setType("all"); setCategory("all"); setMethod("all"); setSearch(""); };
  const allCategories = [...new Set([...CATEGORIES, ...transactions.map((t) => t.category)])].sort();
  const filtersOn = type !== "all" || category !== "all" || method !== "all" || search;

  return (
    <div className="page-stack">
      {adding && <TransactionForm showDate onDone={() => setAdding(false)} onCancel={() => setAdding(false)} />}

      <section className="card">
        <div className="card-head between wrap">
          <h2>All Transactions <span className="muted small">({filtered.length})</span></h2>
          <div className="row-gap">
            <Link to="/import" className="btn btn-ghost"><IconUpload size={18} /> Import</Link>
            <button className="btn btn-ghost" onClick={exportCSV}><IconDownload size={18} /> Export CSV</button>
            {!adding && <button className="btn btn-primary" onClick={() => setAdding(true)}><IconPlus size={18} /> New</button>}
          </div>
        </div>

        <div className="filters">
          <label className="search inline">
            <IconSearch size={18} />
            <input placeholder="Search description, category…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search transactions" />
          </label>
          <div className="seg" role="group" aria-label="Type">
            {["all", "income", "expense"].map((v) => (
              <button key={v} className={type === v ? "on" : ""} onClick={() => setType(v)}>
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <select className="pill-select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="all">All categories</option>
            {allCategories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="pill-select" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Payment method">
            <option value="all">All methods</option>
            {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
          <select className="pill-select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="high">Amount: high to low</option>
            <option value="low">Amount: low to high</option>
          </select>
          {filtersOn && <button className="btn btn-ghost" onClick={resetFilters}>Clear filters</button>}
        </div>

        <div className="summary-strip">
          <span>Income <strong className="pos">{formatINR(sumIn)}</strong></span>
          <span>Expenses <strong className="neg">{formatINR(sumOut)}</strong></span>
          <span>Net <strong className={sumIn - sumOut >= 0 ? "pos" : "neg"}>{formatINR(sumIn - sumOut)}</strong></span>
        </div>

        <div className="tx-list">
          {loading && transactions.length === 0 && <div className="skeleton-list">{[1, 2, 3].map((i) => <div key={i} className="skeleton" />)}</div>}
          {!loading && filtered.length === 0 && (
            <p className="empty">{transactions.length ? "No transactions match these filters." : "No transactions yet. Click “New” to add one."}</p>
          )}
          {filtered.slice(0, visible).map((t) => (
            <TransactionItem key={t.id} t={t} onEdit={setEditing} onDelete={setDeleting} />
          ))}
        </div>
        {filtered.length > visible && (
          <div className="center" style={{ marginTop: 16 }}>
            <button className="btn btn-ghost" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
              Show more ({filtered.length - visible} left)
            </button>
          </div>
        )}
      </section>

      <Modal open={!!editing} onClose={() => setEditing(null)} width={900}>
        {editing && <TransactionForm key={editing.id} editing={editing} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete transaction?"
        message={deleting && `“${deleting.description || deleting.category}” · ${formatINR(deleting.amount)} on ${formatDate(deleting.date)}. This can't be undone.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
        busy={busy}
      />
    </div>
  );
}
