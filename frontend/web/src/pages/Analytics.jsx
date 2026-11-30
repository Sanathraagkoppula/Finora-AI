import { useMemo, useState } from "react";
import { useFinance } from "../context/FinanceContext";
import StatCard from "../components/StatCard";
import CategoryBreakdown from "../components/CategoryBreakdown";
import { GroupedBarChart, LineChart } from "../components/Charts";
import { IconTrend, IconArrowDown, IconWallet, IconAnalytics } from "../components/Icons";
import { monthlyTotals, categoryTotals, formatINR, PAYMENT_METHODS } from "../utils/format";

export default function Analytics() {
  const { transactions } = useFinance();
  const [months, setMonths] = useState(6);

  const income = useMemo(() => monthlyTotals(transactions, months, "income"), [transactions, months]);
  const expense = useMemo(() => monthlyTotals(transactions, months, "expense"), [transactions, months]);
  const grouped = income.map((m, i) => ({ label: m.label, income: m.value, expense: expense[i].value }));
  const savings = grouped.map((g) => ({ label: g.label, value: g.income - g.expense }));
  const categories = useMemo(() => categoryTotals(transactions), [transactions]);

  const totalIn = income.reduce((s, m) => s + m.value, 0);
  const totalOut = expense.reduce((s, m) => s + m.value, 0);
  const savingsRate = totalIn ? ((totalIn - totalOut) / totalIn) * 100 : 0;
  const avgSpend = totalOut / months;

  const expenses = transactions.filter((t) => t.type === "expense");
  const byMethod = PAYMENT_METHODS.map((m) => ({
    name: m,
    value: expenses.filter((t) => t.paymentMethod === m).reduce((s, t) => s + t.amount, 0),
  })).filter((m) => m.value > 0).sort((a, b) => b.value - a.value);
  const methodMax = Math.max(...byMethod.map((m) => m.value), 1);
  const biggest = [...expenses].sort((a, b) => b.amount - a.amount).slice(0, 5);

  return (
    <div className="page-stack">
      <div className="row-between">
        <p className="muted">Showing the last {months} months</p>
        <div className="seg">
          {[3, 6, 12].map((m) => (
            <button key={m} className={months === m ? "on" : ""} onClick={() => setMonths(m)}>{m}M</button>
          ))}
        </div>
      </div>

      <div className="stats-row four">
        <StatCard label="Income" value={totalIn} icon={IconTrend} variant="green" />
        <StatCard label="Expenses" value={totalOut} icon={IconArrowDown} variant="red" />
        <StatCard label="Avg. Monthly Spend" value={avgSpend} icon={IconWallet} variant="blue" />
        <StatCard label="Savings Rate" value={`${savingsRate.toFixed(1)}%`} raw icon={IconAnalytics} variant="purple" />
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head between">
            <h2>Income vs Expenses</h2>
            <div className="chart-legend">
              <span><i style={{ background: "#16d97a" }} /> Income</span>
              <span><i style={{ background: "#ff4d5e" }} /> Expenses</span>
            </div>
          </div>
          <GroupedBarChart data={grouped} />
        </section>
        <section className="card">
          <div className="card-head"><h2>Net Savings Trend</h2></div>
          <LineChart data={savings} />
        </section>
      </div>

      <div className="grid-3">
        <section className="card">
          <div className="card-head"><h2>Spending by Category</h2></div>
          <CategoryBreakdown items={categories} max={5} />
        </section>

        <section className="card">
          <div className="card-head"><h2>By Payment Method</h2></div>
          {byMethod.length === 0 && <p className="empty">No expenses yet.</p>}
          <ul className="hbar-list">
            {byMethod.map((m) => (
              <li key={m.name}>
                <div className="row-between"><span>{m.name}</span><strong>{formatINR(m.value, 0)}</strong></div>
                <div className="progress"><div style={{ width: `${(m.value / methodMax) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <div className="card-head"><h2>Largest Expenses</h2></div>
          {biggest.length === 0 && <p className="empty">No expenses yet.</p>}
          <ol className="rank-list">
            {biggest.map((t, i) => (
              <li key={t.id}>
                <span className="rank">{i + 1}</span>
                <div className="tx-info"><strong>{t.description || t.category}</strong><span>{t.category}</span></div>
                <strong className="neg">{formatINR(t.amount, 0)}</strong>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
