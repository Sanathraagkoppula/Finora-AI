import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { useFinance } from "../context/FinanceContext";
import TransactionForm from "../components/TransactionForm";
import TransactionItem from "../components/TransactionItem";
import StatCard from "../components/StatCard";
import CategoryBreakdown from "../components/CategoryBreakdown";
import { BarChart } from "../components/Charts";
import { IconUpload, IconArrowDown, IconWallet, IconFile, IconArrowRight, IconAnalytics, IconPie, IconChevron } from "../components/Icons";
import { monthlyTotals, categoryTotals, isThisMonth } from "../utils/format";

export default function Dashboard() {
  const { transactions, totals, loading } = useFinance();
  const [range, setRange] = useState("month");

  const monthly = useMemo(() => monthlyTotals(transactions, 6), [transactions]);
  const catTx = range === "month" ? transactions.filter((t) => isThisMonth(t.date)) : transactions;
  const categories = useMemo(() => categoryTotals(catTx), [catTx]);

  return (
    <div className="dashboard-grid">
      <div className="dash-main">
        <TransactionForm />

        <div className="stats-row">
          <StatCard label="Total Income" value={totals.income} icon={IconUpload} variant="green" />
          <StatCard label="Total Expenses" value={totals.expense} icon={IconArrowDown} variant="red" />
          <StatCard label="Available Balance" value={totals.balance} icon={IconWallet} variant="blue" />
        </div>

        <section className="card">
          <div className="card-head between">
            <div className="card-head">
              <span className="head-icon ghost"><IconFile size={26} /></span>
              <h2>Recent Transactions <span className="count-chip" title="Total transactions">{transactions.length}</span></h2>
            </div>
            <div className="row-gap">
              <Link to="/import" className="btn btn-ghost sm import-btn"><IconUpload size={16} /> Import Statement</Link>
              <Link to="/transactions" className="link">View All <IconArrowRight size={18} /></Link>
            </div>
          </div>
          <div className="tx-list">
            {loading && transactions.length === 0 && <div className="skeleton-list">{[1, 2].map((i) => <div key={i} className="skeleton" />)}</div>}
            {!loading && transactions.length === 0 && (
              <div className="empty-cta">
                <p className="empty">No transactions yet. Add one above, or import them from your bank statement.</p>
                <Link to="/import" className="btn btn-primary"><IconUpload size={18} /> Import Bank Statement</Link>
              </div>
            )}
            {transactions.slice(0, 5).map((t) => <TransactionItem key={t.id} t={t} />)}
          </div>
        </section>
      </div>

      <div className="dash-side">
        <section className="card">
          <div className="card-head between">
            <div className="card-head">
              <span className="head-icon plain"><IconAnalytics size={26} /></span>
              <h2>Monthly Spending</h2>
            </div>
            <div className="select-pill">
              <select value={range} onChange={(e) => setRange(e.target.value)}>
                <option value="month">This Month</option>
                <option value="all">All Time</option>
              </select>
              <IconChevron size={14} />
            </div>
          </div>
          <BarChart data={monthly} />
        </section>

        <section className="card">
          <div className="card-head">
            <span className="head-icon plain"><IconPie size={26} /></span>
            <h2>Expense by Category</h2>
          </div>
          <CategoryBreakdown items={categories} size={170} />
        </section>
      </div>
    </div>
  );
}
