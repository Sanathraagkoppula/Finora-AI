import { IconArrowUp, IconArrowDown, IconTrash, IconEdit } from "./Icons";
import { formatINR, formatDate } from "../utils/format";

export default function TransactionItem({ t, onDelete, onEdit }) {
  const income = t.type === "income";
  return (
    <div className="tx-item">
      <div className={`tx-icon ${income ? "in" : "out"}`}>
        {income ? <IconArrowUp size={22} /> : <IconArrowDown size={22} />}
      </div>
      <div className="tx-info">
        <strong>{t.description || t.category}</strong>
        <span className="tx-meta">{t.category} · {t.paymentMethod}{t.source === "imported" && <i className="src-tag" title="Imported from a bank statement">Imported</i>}</span>
      </div>
      <div className="tx-amount">
        <strong className={income ? "pos" : "neg"}>
          {income ? "+" : "-"}{formatINR(t.amount)}
        </strong>
        <span>{formatDate(t.date)}</span>
      </div>
      {(onEdit || onDelete) && (
        <div className="tx-actions">
          {onEdit && (
            <button className="icon-btn" onClick={() => onEdit(t)} aria-label="Edit transaction" title="Edit">
              <IconEdit size={18} />
            </button>
          )}
          {onDelete && (
            <button className="icon-btn danger" onClick={() => onDelete(t)} aria-label="Delete transaction" title="Delete">
              <IconTrash size={18} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
