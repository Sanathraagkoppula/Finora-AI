import { useEffect, useMemo, useRef, useState } from "react";
import { useFinance } from "../context/FinanceContext";
import { IconSparkle, IconAlert, IconCheck, IconBulb, IconTrend, IconSend } from "../components/Icons";
import { categoryTotals, monthlyTotals, formatINR, isThisMonth } from "../utils/format";

// Rule-based "AI" insights computed in the browser.
// Later you can replace buildInsights() with a call to your backend / an LLM API.
function buildInsights(transactions, budgets) {
  const out = [];
  const month = transactions.filter((t) => isThisMonth(t.date));
  const inc = month.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const exp = month.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const cats = categoryTotals(month);
  const trend = monthlyTotals(transactions, 2);
  const [prev, curr] = [trend[0].value, trend[1].value];

  if (!transactions.length) {
    out.push({ kind: "tip", title: "Start tracking", text: "Add a few income and expense transactions and Finora will start spotting patterns for you." });
    return out;
  }

  if (inc > 0) {
    const rate = ((inc - exp) / inc) * 100;
    if (rate >= 20) out.push({ kind: "good", title: `You're saving ${rate.toFixed(0)}% this month`, text: "That's above the recommended 20%. Consider moving the surplus into a SIP or fixed deposit." });
    else if (rate >= 0) out.push({ kind: "warn", title: `Savings rate is ${rate.toFixed(0)}%`, text: `Try to keep at least 20% of income. Cutting ${formatINR(inc * 0.2 - (inc - exp), 0)} in spending gets you there.` });
    else out.push({ kind: "alert", title: "You're spending more than you earn", text: `Expenses exceed income by ${formatINR(exp - inc, 0)} this month.` });
  }

  if (cats[0]) out.push({ kind: "tip", title: `${cats[0].name} is your biggest expense`, text: `${cats[0].pct.toFixed(0)}% of this month's spending (${formatINR(cats[0].value, 0)}) went to ${cats[0].name}.` });

  if (prev > 0) {
    const change = ((curr - prev) / prev) * 100;
    if (change > 10) out.push({ kind: "warn", title: `Spending up ${change.toFixed(0)}% vs last month`, text: `You've spent ${formatINR(curr, 0)} so far compared to ${formatINR(prev, 0)} last month.` });
    else if (change < -10) out.push({ kind: "good", title: `Spending down ${Math.abs(change).toFixed(0)}%`, text: "Nice work — you're spending less than last month." });
  }

  budgets.forEach((b) => {
    const spent = cats.find((c) => c.name === b.category)?.value || 0;
    const pct = (spent / b.limit) * 100;
    if (spent > b.limit) out.push({ kind: "alert", title: `${b.category} budget exceeded`, text: `Spent ${formatINR(spent, 0)} of ${formatINR(b.limit, 0)} (${pct.toFixed(0)}%).` });
    else if (pct >= 80) out.push({ kind: "warn", title: `${b.category} budget at ${pct.toFixed(0)}%`, text: `Only ${formatINR(b.limit - spent, 0)} left for the rest of the month.` });
  });

  const small = month.filter((t) => t.type === "expense" && t.amount < 200);
  if (small.length >= 5) out.push({ kind: "tip", title: "Small purchases add up", text: `${small.length} small expenses this month totalling ${formatINR(small.reduce((s, t) => s + t.amount, 0), 0)}.` });

  return out;
}

function healthScore(transactions, budgets) {
  const month = transactions.filter((t) => isThisMonth(t.date));
  const inc = month.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const exp = month.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  if (!inc && !exp) return 0;
  const rate = inc ? (inc - exp) / inc : -1;
  let score = 50 + Math.max(-50, Math.min(40, rate * 100));
  const cats = categoryTotals(month);
  const over = budgets.filter((b) => (cats.find((c) => c.name === b.category)?.value || 0) > b.limit).length;
  score -= over * 8;
  return Math.round(Math.max(0, Math.min(100, score)));
}

const ICONS = { good: IconCheck, warn: IconAlert, alert: IconAlert, tip: IconBulb };

export default function AIInsights() {
  const { transactions, budgets, profile } = useFinance();
  const tipsOn = profile.preferences?.aiTips !== false;
  const insights = useMemo(() => buildInsights(transactions, budgets), [transactions, budgets]);
  const score = useMemo(() => healthScore(transactions, budgets), [transactions, budgets]);
  const [messages, setMessages] = useState([
    { from: "ai", text: "Hi! Ask me things like “how much did I spend on food?”, “what's my balance?” or “biggest expense”." },
  ]);
  const [q, setQ] = useState("");
  const chatRef = useRef(null);
  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages]);

  const ask = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    const answer = answerQuestion(q, transactions);
    setMessages((m) => [...m, { from: "me", text: q }, { from: "ai", text: answer }]);
    setQ("");
  };

  const label = score >= 75 ? "Excellent" : score >= 55 ? "Good" : score >= 35 ? "Fair" : "Needs attention";
  const C = 2 * Math.PI * 54;

  return (
    <div className="page-stack">
      <div className="grid-ai">
        <section className="card score-card">
          <div className="card-head"><span className="head-icon plain"><IconSparkle size={24} /></span><h2>Financial Health</h2></div>
          <div className="score-ring">
            <svg viewBox="0 0 140 140" width="170" height="170">
              <circle cx="70" cy="70" r="54" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="12" />
              <circle cx="70" cy="70" r="54" fill="none" stroke="url(#sg)" strokeWidth="12" strokeLinecap="round"
                strokeDasharray={`${(score / 100) * C} ${C}`} transform="rotate(-90 70 70)" />
              <defs>
                <linearGradient id="sg" x1="0" x2="1"><stop offset="0" stopColor="#16d97a" /><stop offset="1" stopColor="#2f8cff" /></linearGradient>
              </defs>
            </svg>
            <div className="score-center"><strong>{score}</strong><span>/100</span></div>
          </div>
          <p className="score-label">{label}</p>
          <p className="muted small center">Based on this month's savings rate and budget adherence.</p>
        </section>

        <section className="card">
          <div className="card-head"><span className="head-icon plain"><IconTrend size={24} /></span><h2>Smart Insights</h2></div>
          <div className="insight-list">
            {!tipsOn && <p className="empty">AI tips are turned off. You can turn them on in Settings.</p>}
            {tipsOn && insights.map((i, idx) => {
              const Icon = ICONS[i.kind];
              return (
                <div key={idx} className={`insight ${i.kind}`}>
                  <span className="insight-icon"><Icon size={20} /></span>
                  <div><strong>{i.title}</strong><p>{i.text}</p></div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="card chat-card">
        <div className="card-head"><span className="head-icon solid"><IconSparkle size={20} /></span><h2>Ask Finora</h2></div>
        <div className="chat" ref={chatRef}>
          {messages.map((m, i) => <div key={i} className={`bubble ${m.from}`}>{m.text}</div>)}
        </div>
        <form className="chat-input" onSubmit={ask}>
          <input maxLength={200} aria-label="Ask Finora" placeholder="Ask about your money…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn-primary"><IconSend size={18} /></button>
        </form>
      </section>
    </div>
  );
}

function answerQuestion(question, tx) {
  const s = question.toLowerCase();
  const exp = tx.filter((t) => t.type === "expense");
  const inc = tx.filter((t) => t.type === "income");
  const sum = (l) => l.reduce((a, t) => a + t.amount, 0);
  const cat = [...new Set(tx.map((t) => t.category))].find((c) => s.includes(c.toLowerCase()));

  if (cat) return `You've spent ${formatINR(sum(exp.filter((t) => t.category === cat)))} on ${cat} in total.`;
  if (s.includes("balance") || s.includes("left")) return `Your available balance is ${formatINR(sum(inc) - sum(exp))}.`;
  if (s.includes("income") || s.includes("earn")) return `Your total income is ${formatINR(sum(inc))}.`;
  if (s.includes("biggest") || s.includes("largest") || s.includes("highest")) {
    const b = [...exp].sort((a, b) => b.amount - a.amount)[0];
    return b ? `Your biggest expense is “${b.description || b.category}” at ${formatINR(b.amount)}.` : "No expenses recorded yet.";
  }
  if (s.includes("spend") || s.includes("expense")) return `Total expenses so far: ${formatINR(sum(exp))}. This month: ${formatINR(sum(exp.filter((t) => isThisMonth(t.date))))}.`;
  if (s.includes("save") || s.includes("saving")) {
    const i = sum(inc), e = sum(exp);
    return i ? `You've saved ${formatINR(i - e)} — a ${(((i - e) / i) * 100).toFixed(1)}% savings rate.` : "Add some income to calculate savings.";
  }
  return "I can answer questions about spending by category, balance, income, savings and your biggest expense.";
}
