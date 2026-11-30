import { useMemo, useState } from "react";
import { CATEGORIES, colorFor, formatINR, formatDate } from "../utils/format";
import { IconCheck, IconAlert, IconSparkle, IconArrowUp, IconArrowDown, IconFile } from "./Icons";

const FILTERS = [
  ["all", "All"],
  ["new", "New"],
  ["possible", "Possible duplicates"],
  ["exact", "Already imported"],
];

/**
 * Preview table for an import.
 * data = { batch, rows, warnings } from POST /api/imports/preview
 * onImport(body, count) – body is { rows:[{rowId, category, type}] } or { all:true }
 */
export default function ImportPreview({ data, onImport, onCancel }) {
  const { batch, rows, warnings = [] } = data;
  const stats = batch.stats;

  // Per-row edits and selection. New rows are selected by default; duplicates are not.
  const [edits, setEdits] = useState({});
  const [selected, setSelected] = useState(() => new Set(rows.filter((r) => r.duplicate === "none").map((r) => r.rowId)));
  const [filter, setFilter] = useState("all");

  const row = (r) => ({ ...r, ...edits[r.rowId] });
  const visible = useMemo(
    () => rows.filter((r) => filter === "all" || (filter === "new" ? r.duplicate === "none" : r.duplicate === filter)),
    [rows, filter]
  );
  const selectable = visible.filter((r) => r.duplicate !== "exact");
  const allVisibleSelected = selectable.length > 0 && selectable.every((r) => selected.has(r.rowId));

  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  const toggleAll = () =>
    setSelected((s) => {
      const n = new Set(s);
      selectable.forEach((r) => (allVisibleSelected ? n.delete(r.rowId) : n.add(r.rowId)));
      return n;
    });
  const edit = (id, patch) => setEdits((e) => ({ ...e, [id]: { ...e[id], ...patch } }));

  const chosen = rows.filter((r) => selected.has(r.rowId) && r.duplicate !== "exact");
  const chosenIncome = chosen.map(row).filter((r) => r.type === "income").reduce((s, r) => s + r.amount, 0);
  const chosenExpense = chosen.map(row).filter((r) => r.type === "expense").reduce((s, r) => s + r.amount, 0);

  const confidence = useMemo(() => {
    const c = { high: 0, medium: 0, low: 0, learned: 0 };
    rows.forEach((r) => { c[r.confidence] = (c[r.confidence] || 0) + 1; if (r.categorySource === "user-rule") c.learned++; });
    return c;
  }, [rows]);

  const importSelected = () => {
    const body = {
      rows: chosen.map((r) => {
        const e = edits[r.rowId] || {};
        return { rowId: r.rowId, ...(e.category && { category: e.category }), ...(e.type && { type: e.type }) };
      }),
    };
    onImport(body, chosen.length);
  };

  const importAllNew = () => {
    const anyEdits = Object.keys(edits).length > 0;
    const news = rows.filter((r) => r.duplicate === "none");
    if (!anyEdits) return onImport({ all: true }, news.length);
    onImport({ rows: news.map((r) => ({ rowId: r.rowId, ...(edits[r.rowId] || {}) })) }, news.length);
  };

  return (
    <section className="card import-preview">
      <div className="card-head between wrap">
        <div className="card-head">
          <span className="head-icon solid"><IconFile size={20} /></span>
          <div>
            <h2>Review transactions</h2>
            <p className="muted small">{batch.bank} · {batch.fileName} · {formatDate(batch.periodFrom)} – {formatDate(batch.periodTo)}</p>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="preview-stats">
        <Stat label="Found" value={stats.found} />
        <Stat label="New" value={stats.new} tone="pos" />
        <Stat label="Possible duplicates" value={stats.possibleDuplicates} tone={stats.possibleDuplicates ? "warn" : ""} />
        <Stat label="Already imported" value={stats.duplicates} tone={stats.duplicates ? "neg" : ""} />
      </div>

      {/* Categorisation status */}
      <div className="cat-status">
        <IconSparkle size={18} />
        <span>
          <strong>Auto-categorised {rows.length - confidence.low} of {rows.length}</strong>
          {confidence.learned > 0 && <> · {confidence.learned} from your past corrections</>}
          {confidence.low > 0 && <> · <span className="warn-text">{confidence.low} need a check</span> (marked “Check”)</>}
        </span>
      </div>

      {(stats.duplicates > 0 || stats.possibleDuplicates > 0) && (
        <div className="dup-banner" role="status">
          <IconAlert size={18} />
          <span>
            {stats.duplicates > 0 && <><strong>{stats.duplicates} already in your account</strong> – these can't be imported again. </>}
            {stats.possibleDuplicates > 0 && <><strong>{stats.possibleDuplicates} look like transactions you already have</strong> – they're unticked; tick them only if they're really new.</>}
          </span>
        </div>
      )}
      {warnings.length > 0 && <p className="muted small">{warnings.join(" · ")}</p>}

      {/* Filters */}
      <div className="preview-toolbar">
        <div className="seg" role="group" aria-label="Filter rows">
          {FILTERS.map(([key, label]) => (
            <button key={key} className={filter === key ? "on" : ""} onClick={() => setFilter(key)}>
              {label}
            </button>
          ))}
        </div>
        <label className="check-all">
          <input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} disabled={!selectable.length} />
          <span>Select all{filter !== "all" ? " shown" : ""}</span>
        </label>
      </div>

      {/* Rows */}
      <div className="preview-table" role="table" aria-label="Transactions to import">
        <div className="pt-head" role="row">
          <span />
          <span>Date</span>
          <span>Description</span>
          <span>Category</span>
          <span>Type</span>
          <span className="right">Amount</span>
        </div>
        {visible.length === 0 && <p className="empty">Nothing here.</p>}
        {visible.map((orig) => {
          const r = row(orig);
          const blocked = r.duplicate === "exact";
          const isSel = selected.has(r.rowId) && !blocked;
          return (
            <div key={r.rowId} role="row" className={`pt-row ${blocked ? "blocked" : ""} ${r.duplicate === "possible" ? "maybe" : ""} ${isSel ? "sel" : ""}`}>
              <label className="pt-check">
                <input type="checkbox" checked={isSel} disabled={blocked} onChange={() => toggle(r.rowId)} aria-label={`Import ${r.description}`} />
              </label>
              <span className="pt-date">{formatDate(r.date)}</span>
              <span className="pt-desc">
                <strong title={r.rawDescription}>{r.description}</strong>
                <small>
                  {r.paymentMethod}
                  {r.referenceId && <> · Ref {r.referenceId}</>}
                </small>
                {r.duplicate !== "none" && (
                  <em className={`dup-tag ${r.duplicate}`}>
                    <IconAlert size={13} /> {r.duplicate === "exact" ? "Already imported" : "Possible duplicate"}
                    {r.duplicateReason && r.duplicateReason !== "Already imported" && <span> · {r.duplicateReason}</span>}
                  </em>
                )}
              </span>
              <span className="pt-cat">
                <span className="cat-select" style={{ "--dot": colorFor(r.category) }}>
                  <select value={r.category} disabled={blocked} onChange={(e) => edit(r.rowId, { category: e.target.value })} aria-label="Category">
                    {[...new Set([...CATEGORIES, r.category])].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </span>
                <CatBadge r={r} edited={!!edits[r.rowId]?.category} />
              </span>
              <span className="pt-type">
                <button
                  className={`type-pill ${r.type}`}
                  disabled={blocked}
                  onClick={() => edit(r.rowId, { type: r.type === "income" ? "expense" : "income" })}
                  title="Tap to switch income / expense"
                >
                  {r.type === "income" ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />}
                  {r.type === "income" ? "Income" : "Expense"}
                </button>
              </span>
              <span className={`pt-amt ${r.type === "income" ? "pos" : "neg"}`}>
                {r.type === "income" ? "+" : "-"}{formatINR(r.amount)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="preview-foot">
        <div className="muted small">
          <strong className="sel-count">{chosen.length}</strong> selected · <span className="pos">{formatINR(chosenIncome)}</span> in · <span className="neg">{formatINR(chosenExpense)}</span> out
        </div>
        <div className="row-gap wrap">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn btn-ghost" onClick={importAllNew} disabled={!stats.new}>Import All New ({stats.new})</button>
          <button className="btn btn-primary" onClick={importSelected} disabled={!chosen.length}>
            <IconCheck size={18} /> Import Selected ({chosen.length})
          </button>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value, tone = "" }) {
  return (
    <div className={`p-stat ${tone}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function CatBadge({ r, edited }) {
  if (edited) return <i className="cat-badge edited">Edited</i>;
  if (r.categorySource === "user-rule") return <i className="cat-badge learned">Learned</i>;
  if (r.confidence === "low") return <i className="cat-badge low">Check</i>;
  return <i className="cat-badge auto">Auto</i>;
}
