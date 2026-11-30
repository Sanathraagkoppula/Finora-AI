import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as api from "../api/axios";
import { useAuth } from "./AuthContext";

const FinanceContext = createContext(null);

// Map the backend document into the shape the UI uses
const normalizeTx = (t) => ({
  id: t._id || t.id,
  amount: Number(t.amount) || 0,
  type: String(t.type || "expense").toLowerCase(),
  category: t.category || "Others",
  description: t.description || "",
  paymentMethod: t.paymentMethod || "Other",
  currency: t.currency || "INR",
  source: t.source || "manual",
  referenceId: t.referenceId || null,
  date: t.transactionDate || t.createdAt || new Date().toISOString(),
});

const normalizeBudget = (b) => ({ id: b._id || b.id, category: b.category, limit: Number(b.limit) || 0 });

// UI field names -> backend field names
const toApi = (data) => {
  const out = {
    amount: Number(data.amount),
    type: data.type,
    category: data.category,
    description: data.description || "",
    paymentMethod: data.paymentMethod,
  };
  if (data.date) out.transactionDate = data.date;
  if (data.currency) out.currency = data.currency;
  return out;
};

export function FinanceProvider({ children }) {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const fetchAll = useCallback(
    () => Promise.all([api.getTransactions(), api.getBudgets()]).then(([tx, bd]) => {
      setTransactions((tx.data.data || []).map(normalizeTx));
      setBudgets((bd.data.data || []).map(normalizeBudget));
      setError("");
    }),
    []
  );

  // Load data whenever the logged-in user changes
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchAll()
      .catch((e) => !cancelled && setError(api.errorMessage(e, "Could not load your data")))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [userId, fetchAll]);

  // "Try again" button
  const load = useCallback(() => {
    setLoading(true);
    return fetchAll()
      .catch((e) => setError(api.errorMessage(e, "Could not load your data")))
      .finally(() => setLoading(false));
  }, [fetchAll]);

  // ---- Transactions (each throws a readable Error on failure) ----
  const wrap = (fn, fallback) => async (...args) => {
    try { return await fn(...args); }
    catch (e) { throw new Error(api.errorMessage(e, fallback), { cause: e }); }
  };

  const addTransaction = wrap(async (data) => {
    const res = await api.createTransaction(toApi({ ...data, currency: user?.currency }));
    setTransactions((p) => [normalizeTx(res.data.data), ...p]);
  }, "Could not add transaction");

  const editTransaction = wrap(async (id, data) => {
    const res = await api.updateTransaction(id, toApi(data));
    const updated = normalizeTx(res.data.data);
    setTransactions((p) => p.map((t) => (t.id === id ? updated : t)));
  }, "Could not update transaction");

  const removeTransaction = wrap(async (id) => {
    await api.deleteTransaction(id);
    setTransactions((p) => p.filter((t) => t.id !== id));
  }, "Could not delete transaction");

  // ---- Budgets ----
  const addBudget = wrap(async (category, limit) => {
    const res = await api.createBudget({ category, limit: Number(limit) });
    setBudgets((p) => [...p, normalizeBudget(res.data.data)]);
  }, "Could not create budget");

  const editBudget = wrap(async (id, limit) => {
    const res = await api.updateBudget(id, { limit: Number(limit) });
    const updated = normalizeBudget(res.data.data);
    setBudgets((p) => p.map((b) => (b.id === id ? updated : b)));
  }, "Could not update budget");

  const removeBudget = wrap(async (id) => {
    await api.deleteBudget(id);
    setBudgets((p) => p.filter((b) => b.id !== id));
  }, "Could not delete budget");

  const sorted = useMemo(
    () => [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date)),
    [transactions]
  );

  const totals = useMemo(() => {
    const income = transactions.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const expense = transactions.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    return { income, expense, balance: income - expense };
  }, [transactions]);

  const value = {
    transactions: sorted, totals, loading, error, reload: load,
    addTransaction, editTransaction, removeTransaction,
    budgets, addBudget, editBudget, removeBudget,
    profile: user || {},
    search, setSearch,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useFinance = () => useContext(FinanceContext);
