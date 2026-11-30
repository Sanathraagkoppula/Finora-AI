import { NavLink } from "react-router-dom";
import { IconHome, IconTransfer, IconAnalytics, IconSparkle, IconWallet } from "./Icons";

// Phone-style tab bar, shown only on small screens (see App.css)
const tabs = [
  { to: "/", label: "Home", icon: IconHome, end: true },
  { to: "/transactions", label: "Activity", icon: IconTransfer },
  { to: "/analytics", label: "Analytics", icon: IconAnalytics },
  { to: "/budgets", label: "Budgets", icon: IconWallet },
  { to: "/ai-insights", label: "Insights", icon: IconSparkle },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main">
      {tabs.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `bn-item ${isActive ? "active" : ""}`}>
          <Icon size={22} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
