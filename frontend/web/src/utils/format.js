export const CATEGORY_COLORS = {
  Food: "#16d97a",
  Transport: "#a855f7",
  Shopping: "#f59e0b",
  Bills: "#ef4444",
  Entertainment: "#ec4899",
  Health: "#14b8a6",
  Education: "#6366f1",
  Rent: "#f97316",
  Salary: "#22c55e",
  Freelancing: "#06b6d4",
  Business: "#eab308",
  Other: "#2f8cff",
  Others: "#2f8cff",
};

// Same list the server's auto-categoriser uses, plus Health & Rent for manual entries
export const CATEGORIES = [
  "Food", "Shopping", "Transport", "Education", "Entertainment",
  "Bills", "Salary", "Freelancing", "Business", "Health", "Rent", "Other",
];

// Must match the paymentMethod enum in backend/models/Transaction.js
export const PAYMENT_METHODS = [
  "UPI", "Cash", "Debit Card", "Credit Card", "Net Banking", "Bank Transfer", "Other",
];

export const colorFor = (cat) => CATEGORY_COLORS[cat] || CATEGORY_COLORS.Others;

// Currency used for display; set from the user's profile by AuthContext
let CURRENCY = "INR";
const LOCALES = { INR: "en-IN", USD: "en-US", EUR: "de-DE" };
export const setCurrency = (c) => { CURRENCY = LOCALES[c] ? c : "INR"; };
export const currencySymbol = () => ({ INR: "₹", USD: "$", EUR: "€" })[CURRENCY];

export const formatINR = (n, decimals = 2) =>
  Number(n || 0).toLocaleString(LOCALES[CURRENCY], {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export const formatShort = (n) => {
  const v = Math.abs(n);
  if (v >= 1e7) return (n / 1e7).toFixed(1) + "Cr";
  if (v >= 1e5) return (n / 1e5).toFixed(1) + "L";
  if (v >= 1e3) return (n / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "K";
  return String(Math.round(n));
};

export const formatDate = (d) =>
  new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
};

// Last `count` months of expense totals, ending at the current month
export const monthlyTotals = (transactions, count = 6, type = "expense") => {
  const now = new Date();
  const buckets = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTHS[d.getMonth()], value: 0 });
  }
  transactions.forEach((t) => {
    if (type && t.type !== type) return;
    const d = new Date(t.date);
    const b = buckets.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (b) b.value += t.amount;
  });
  return buckets;
};

export const categoryTotals = (transactions) => {
  const map = {};
  transactions
    .filter((t) => t.type === "expense")
    .forEach((t) => (map[t.category] = (map[t.category] || 0) + t.amount));
  const total = Object.values(map).reduce((a, b) => a + b, 0);
  return Object.entries(map)
    .map(([name, value]) => ({ name, value, pct: total ? (value / total) * 100 : 0, color: colorFor(name) }))
    .sort((a, b) => b.value - a.value);
};

export const isThisMonth = (date) => {
  const d = new Date(date), n = new Date();
  return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
};
