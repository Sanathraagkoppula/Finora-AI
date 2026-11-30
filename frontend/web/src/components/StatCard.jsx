import { Sparkline } from "./Charts";
import { formatINR } from "../utils/format";

const VARIANTS = {
  green: "#16d97a",
  red: "#ff4d5e",
  blue: "#2f8cff",
  purple: "#a855f7",
};

export default function StatCard({ label, value, icon: Icon, variant = "green", raw = false }) {
  const color = VARIANTS[variant];
  return (
    <div className={`stat-card stat-${variant}`}>
      <div className="stat-icon"><Icon size={24} /></div>
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <strong className="stat-value" style={{ color }}>{raw ? value : formatINR(value)}</strong>
      </div>
      <Sparkline color={color} />
    </div>
  );
}
