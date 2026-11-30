import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useFinance } from "../context/FinanceContext";
import { useAuth } from "../context/AuthContext";
import { IconSearch, IconBell, IconMenu, IconAlert, IconCheck, IconSettings, IconLogout } from "./Icons";
import { categoryTotals, formatINR, isThisMonth } from "../utils/format";

// Closes a dropdown when clicking outside of it
function useOutside(ref, onOutside) {
  useEffect(() => {
    const handler = (e) => ref.current && !ref.current.contains(e.target) && onOutside();
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [ref, onOutside]);
}

export default function Topbar({ title, subtitle, onMenu }) {
  const { search, setSearch, transactions, budgets } = useFinance();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [openBell, setOpenBell] = useState(false);
  const [openUser, setOpenUser] = useState(false);
  const bellRef = useRef(null);
  const userRef = useRef(null);
  useOutside(bellRef, () => setOpenBell(false));
  useOutside(userRef, () => setOpenUser(false));

  // Budget alerts for this month
  const alerts = useMemo(() => {
    if (user?.preferences?.budgetAlerts === false) return [];
    const spent = {};
    categoryTotals(transactions.filter((t) => isThisMonth(t.date))).forEach((c) => (spent[c.name] = c.value));
    return budgets
      .map((b) => ({ ...b, spent: spent[b.category] || 0, pct: ((spent[b.category] || 0) / b.limit) * 100 }))
      .filter((b) => b.pct >= 80)
      .sort((a, b) => b.pct - a.pct);
  }, [transactions, budgets, user]);

  const onKeyDown = (e) => {
    if (e.key === "Enter") navigate("/transactions");
  };

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenu} aria-label="Open menu"><IconMenu /></button>
      <div className="topbar-title">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="topbar-actions">
        <label className={`search ${pathname === "/" ? "" : "hide-mobile"}`}>
          <IconSearch size={20} />
          <input placeholder="Search transactions..." value={search} aria-label="Search transactions"
            onChange={(e) => setSearch(e.target.value)} onKeyDown={onKeyDown} />
        </label>

        <div className="dropdown-wrap" ref={bellRef}>
          <button className="icon-btn bell" aria-label={`Notifications (${alerts.length})`} aria-expanded={openBell}
            onClick={() => setOpenBell((o) => !o)}>
            <IconBell size={24} />
            {alerts.length > 0 && <span className="dot" />}
          </button>
          {openBell && (
            <div className="dropdown wide">
              <div className="dropdown-head">Notifications</div>
              {alerts.length === 0 && (
                <div className="dropdown-empty"><IconCheck size={18} /> You're all caught up</div>
              )}
              {alerts.map((a) => (
                <Link key={a.id} to="/budgets" className="notice" onClick={() => setOpenBell(false)}>
                  <span className={`notice-icon ${a.spent >= a.limit ? "over" : "near"}`}><IconAlert size={16} /></span>
                  <span>
                    <strong>{a.category} budget {a.spent > a.limit ? "exceeded" : a.spent === a.limit ? "limit reached" : `at ${Math.round(a.pct)}%`}</strong>
                    <small>{formatINR(a.spent, 0)} of {formatINR(a.limit, 0)} spent this month</small>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="dropdown-wrap" ref={userRef}>
          <button className="avatar" title={user?.name} aria-label="Account menu" aria-expanded={openUser}
            onClick={() => setOpenUser((o) => !o)}>
            {user?.name?.[0]?.toUpperCase() || "U"}
          </button>
          {openUser && (
            <div className="dropdown">
              <div className="dropdown-head">
                <strong>{user?.name}</strong>
                <small>{user?.email}</small>
              </div>
              <Link to="/settings" className="dropdown-item" onClick={() => setOpenUser(false)}><IconSettings size={18} /> Settings</Link>
              <button className="dropdown-item" onClick={logout}><IconLogout size={18} /> Log out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
