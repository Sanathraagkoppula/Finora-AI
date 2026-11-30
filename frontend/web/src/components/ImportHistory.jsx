import { useEffect, useState } from "react";
import * as api from "../api/axios";
import { useToast } from "../context/ToastContext";
import { ConfirmDialog } from "./Modal";
import { IconFile, IconTrash, IconArrowRight } from "./Icons";
import { formatDate } from "../utils/format";

const STATUS = {
  completed: ["Imported", "ok"],
  undone: ["Undone", "muted"],
  preview: ["Waiting for review", "warn"],
  importing: ["Importing…", "warn"],
};

export default function ImportHistory({ refreshKey, onResume, activeId, onChanged }) {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [undoing, setUndoing] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getImports()
      .then((res) => !cancelled && (setItems(res.data.data), setError("")))
      .catch((e) => !cancelled && setError(api.errorMessage(e, "Could not load import history")));
    return () => { cancelled = true; };
  }, [refreshKey]);

  const confirmUndo = async () => {
    setBusy(true);
    try {
      const res = await api.deleteImport(undoing.id);
      toast(`Import undone · ${res.data.removed} transaction${res.data.removed === 1 ? "" : "s"} removed`);
      setUndoing(null);
      onChanged?.();
    } catch (e) {
      toast(api.errorMessage(e, "Could not undo this import"), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <div className="card-head"><span className="head-icon plain"><IconFile size={24} /></span><h2>Import History</h2></div>
      {error && <p className="form-error">{error}</p>}
      {items === null && !error && <div className="skeleton-list"><div className="skeleton" /><div className="skeleton" /></div>}
      {items?.length === 0 && <p className="empty">No imports yet. Your uploaded statements will appear here.</p>}
      <ul className="history-list">
        {items?.map((b) => {
          const [label, tone] = STATUS[b.status] || [b.status, "muted"];
          return (
            <li key={b.id} className={b.status === "undone" ? "faded" : ""}>
              <span className="file-icon"><IconFile size={20} /></span>
              <div className="h-main">
                <strong title={b.fileName}>{b.fileName}</strong>
                <small>
                  {b.bank} · {formatDate(b.createdAt)}
                  {b.periodFrom && <> · {formatDate(b.periodFrom)} – {formatDate(b.periodTo)}</>}
                </small>
              </div>
              <div className="h-count">
                <strong>{b.status === "completed" ? b.stats.imported : b.status === "undone" ? b.stats.removed : b.stats.found}</strong>
                <small>{b.status === "preview" ? "found" : b.status === "undone" ? "removed" : "imported"}</small>
              </div>
              <span className={`status-pill ${tone}`}>{label}</span>
              <div className="h-actions">
                {b.status === "completed" && (
                  <button className="btn btn-ghost sm" onClick={() => setUndoing(b)}><IconTrash size={16} /> Undo</button>
                )}
                {b.status === "preview" && b.id !== activeId && (
                  <button className="btn btn-ghost sm" onClick={() => onResume(b.id)}>Review <IconArrowRight size={16} /></button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={!!undoing}
        title="Undo this import?"
        message={undoing && `This removes the ${undoing.stats.imported} transactions imported from “${undoing.fileName}”. Transactions you added yourself are not affected.`}
        confirmLabel="Undo import"
        onConfirm={confirmUndo}
        onCancel={() => setUndoing(null)}
        busy={busy}
      />
    </section>
  );
}
