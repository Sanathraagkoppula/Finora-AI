import { useState } from "react";
import { BrowserRouter, Routes, Route, Outlet, useLocation, Navigate } from "react-router-dom";
import { FinanceProvider, useFinance } from "./context/FinanceContext";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import Dashboard from "./pages/Dashboard";
import Transactions from "./pages/Transactions";
import Analytics from "./pages/Analytics";
import AIInsights from "./pages/AIInsights";
import Budgets from "./pages/Budgets";
import Settings from "./pages/Settings";
import { greeting } from "./utils/format";
import "./App.css";

const PAGE_TITLES = {
  "/transactions": ["Transactions", "Search, filter and manage every rupee you've tracked."],
  "/analytics": ["Analytics", "See where your money comes from and where it goes."],
  "/ai-insights": ["AI Insights", "Personalised tips based on your spending habits."],
  "/budgets": ["Budgets", "Set monthly limits and stay on track."],
  "/settings": ["Settings", "Manage your profile, notifications and data."],
};

function Layout() {
  const { pathname } = useLocation();
  const { profile } = useFinance();
  const [menuOpen, setMenuOpen] = useState(false);

  const [title, subtitle] = PAGE_TITLES[pathname] || [
    <>{greeting()}, {profile.name} <span className="wave">👋</span></>,
    "Understand your money. Manage your future with Finora AI.",
  ];

  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <main className="main">
        <Topbar title={title} subtitle={subtitle} onMenu={() => setMenuOpen(true)} />
        <div className="page" key={pathname}>
          <Outlet />
        </div>
      </main>
      <div className="corner-glow" aria-hidden />
    </div>
  );
}

export default function App() {
  return (
    <FinanceProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/ai-insights" element={<AIInsights />} />
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </FinanceProvider>
  );
}
