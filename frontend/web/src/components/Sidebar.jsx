import { NavLink } from "react-router-dom";
import { useToast } from "../context/ToastContext";
import {
  IconHome, IconTransfer, IconAnalytics, IconSparkle, IconWallet, IconSettings,
  IconCrown, IconArrowRight, LogoBars, IconX, IconUpload,
} from "./Icons";

const links = [
  { to: "/", label: "Dashboard", icon: IconHome, end: true },
  { to: "/transactions", label: "Transactions", icon: IconTransfer },
  { to: "/analytics", label: "Analytics", icon: IconAnalytics },
  { to: "/ai-insights", label: "AI Insights", icon: IconSparkle },
  { to: "/budgets", label: "Budgets", icon: IconWallet },
  { to: "/import", label: "Import", icon: IconUpload },
  { to: "/settings", label: "Settings", icon: IconSettings },
];

export default function Sidebar({ open, onClose }) {
  const toast = useToast();
  return (
    <>
      <div className={`sidebar-backdrop ${open ? "show" : ""}`} onClick={onClose} />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <LogoBars />
          <span>Finora AI</span>
          <button className="icon-btn close-sidebar" onClick={onClose} aria-label="Close menu">
            <IconX />
          </button>
        </div>

        <nav className="nav">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={onClose} title={label}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              <Icon size={22} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-wave" aria-hidden>
          <svg viewBox="0 0 260 160" preserveAspectRatio="none">
            <defs>
              <linearGradient id="wg" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#16d97a" stopOpacity=".35" />
                <stop offset="1" stopColor="#16d97a" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M0 110 C60 100 90 40 150 50 S230 20 260 10 V160 H0Z" fill="url(#wg)" />
            <path d="M0 110 C60 100 90 40 150 50 S230 20 260 10" stroke="#16d97a" strokeOpacity=".6" fill="none" strokeWidth="1.5" />
          </svg>
        </div>

        <div className="pro-card">
          <div className="pro-title">
            <span className="crown"><IconCrown size={20} /></span>
            <strong>Finora AI Pro</strong>
          </div>
          <p>Unlock AI insights, advanced analytics &amp; more.</p>
          <button className="btn btn-primary" onClick={() => toast("Finora AI Pro is coming soon ✨")}>Upgrade Now <IconArrowRight size={16} /></button>
        </div>
      </aside>
    </>
  );
}
