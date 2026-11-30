import { DonutChart } from "./Charts";
import { formatINR } from "../utils/format";

export default function CategoryBreakdown({ items, max = 4, size = 190 }) {
  // Keep top N, fold the rest into "Others" so it matches the design
  let rows = items;
  if (items.length > max) {
    const top = items.slice(0, max - 1);
    const rest = items.slice(max - 1);
    const value = rest.reduce((s, r) => s + r.value, 0);
    const pct = rest.reduce((s, r) => s + r.pct, 0);
    rows = [...top, { name: "Others", value, pct, color: "#2f8cff" }];
  }
  const total = items.reduce((s, r) => s + r.value, 0);

  if (!items.length) return <p className="empty">No expenses yet. Add one to see the breakdown.</p>;

  return (
    <div className="category-wrap">
      <DonutChart data={rows} total={total} size={size} />
      <ul className="legend">
        {rows.map((r) => (
          <li key={r.name}>
            <span className="legend-dot" style={{ background: r.color }} />
            <span className="legend-name">{r.name}</span>
            <span className="legend-pct">{Math.round(r.pct)}%</span>
            <span className="legend-val">{formatINR(r.value, 0)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
