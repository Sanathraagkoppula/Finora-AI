import { useState } from "react";
import { BrowserRouter, Routes, Route, Outlet, useLocation, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { FinanceProvider, useFinance } from "./context/FinanceContext";
import { ToastProvider } from "./context/ToastContext";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import BottomNav from "./components/BottomNav";
import Dashboard from "./pages/Dashboard";
import Transactions from "./pages/Transactions";
import Analytics from "./pages/Analytics";
import AIInsights from "./pages/AIInsights";
import Budgets from "./pages/Budgets";
import Settings from "./pages/Settings";
import AuthPage from "./pages/AuthPage";
import Import from "./pages/Import";
import { LogoBars } from "./components/Icons";
import { greeting } from "./utils/format";
import "./App.css";

const PAGE_TITLES = {
  "/transactions": ["Transactions", "Search, filter and manage every rupee you've tracked."],
  "/analytics": ["Analytics", "See where your money comes from and where it goes."],
  "/ai-insights": ["AI Insights", "Personalised tips based on your spending habits."],
  "/budgets": ["Budgets", "Set monthly limits and stay on track."],
  "/settings": ["Settings", "Manage your profile, security and preferences."],
  "/import": ["Import Statement", "Upload a bank statement and import transactions automatically."],
};

function Splash() {
  return (
    <div className="splash"><LogoBars /><span>Loading Finora AI…</span></div>
  );
}

// Only logged-in users can see the app
function RequireAuth() {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return (
    <FinanceProvider>
      <Layout />
    </FinanceProvider>
  );
}

function Layout() {
  const { pathname } = useLocation();
  const { profile, error, reload } = useFinance();
  const [menuOpen, setMenuOpen] = useState(false);
  const firstName = (profile.name || "").split(" ")[0];

  const [title, subtitle] = PAGE_TITLES[pathname] || [
    <>{greeting()}, {firstName} <span className="wave">👋</span></>,
    "Understand your money. Manage your future with Finora AI.",
  ];

  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <main className="main">
        <Topbar title={title} subtitle={subtitle} onMenu={() => setMenuOpen(true)} />
        {error && (
          <div className="banner error" role="alert">
            <span>{error}</span>
            <button className="btn btn-ghost" onClick={reload}>Try again</button>
          </div>
        )}
        <div className="page" key={pathname}>
          <Outlet />
        </div>
      </main>
      <BottomNav />
      <div className="corner-glow" aria-hidden />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route element={<RequireAuth />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/ai-insights" element={<AIInsights />} />
              <Route path="/budgets" element={<Budgets />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/import" element={<Import />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
