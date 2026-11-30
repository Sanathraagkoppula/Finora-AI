import { useEffect } from "react";
import { createPortal } from "react-dom";
import { IconX } from "./Icons";

export function Modal({ open, onClose, title, children, width = 560 }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Lock page scroll behind the dialog
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;
  // Render on <body> so "position: fixed" is relative to the screen, not an animated parent
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}>
        {title && (
          <div className="card-head between">
            <h2>{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Close"><IconX /></button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({ open, title = "Are you sure?", message, confirmLabel = "Delete", onConfirm, onCancel, busy }) {
  return (
    <Modal open={open} onClose={onCancel} title={title} width={440}>
      {message && <p className="muted" style={{ marginBottom: 22 }}>{message}</p>}
      <div className="row-gap" style={{ justifyContent: "flex-end", width: "100%" }}>
        <button className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className="btn btn-danger-solid" onClick={onConfirm} disabled={busy}>{busy ? "Deleting…" : confirmLabel}</button>
      </div>
    </Modal>
  );
}
