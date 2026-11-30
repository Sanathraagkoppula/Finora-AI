
import { useEffect, useState } from "react";
import API from "../api/axios";

function App() {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpenses: 0,
    balance: 0,
    totalTransactions: 0,
  });
  // Transaction form states
const [amount, setAmount] = useState("");
const [type, setType] = useState("expense");
const [category, setCategory] = useState("");
const [description, setDescription] = useState("");
const [paymentMethod, setPaymentMethod] = useState("UPI");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        // Fetch transactions
        const transactionResponse =
          await API.get("/transactions");

        setTransactions(transactionResponse.data.data);

        // Fetch financial summary
        const summaryResponse =
          await API.get("/transactions/summary");

        setSummary(summaryResponse.data.summary);

      } catch (err) {
        console.error(err);
        setError("Unable to load dashboard data");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount);
  };

  // Add new transaction
const handleSubmit = async (e) => {
  e.preventDefault();

  try {
    const newTransaction = {
      amount: Number(amount),
      type,
      category,
      description,
      paymentMethod,
      currency: "INR",
    };

    await API.post("/transactions", newTransaction);

    // Clear form
    setAmount("");
    setType("expense");
    setCategory("");
    setDescription("");
    setPaymentMethod("UPI");

    // Refresh dashboard data
    const transactionResponse = await API.get("/transactions");
    setTransactions(transactionResponse.data.data);

    const summaryResponse = await API.get("/transactions/summary");
    setSummary(summaryResponse.data.summary);

    alert("Transaction added successfully!");
  } catch (err) {
    console.error(err);
    alert("Failed to add transaction");
  }
};

  return (
    <div className="min-h-screen bg-slate-950 text-white p-8">

      <h1 className="text-3xl font-bold mb-2">
        Finora AI
      </h1>

      <p className="text-slate-400 mb-8">
        Understand your money. Manage your future.
      </p>

      {/* Add Transaction Form */}
<div className="bg-slate-800 p-6 rounded-xl mb-8">

  <h2 className="text-xl font-bold mb-5">
    Add New Transaction
  </h2>

  <form onSubmit={handleSubmit} className="space-y-4">

    {/* Amount */}
    <input
      type="number"
      placeholder="Enter Amount"
      value={amount}
      onChange={(e) => setAmount(e.target.value)}
      required
      min="0.01"
      step="0.01"
      className="w-full p-3 rounded-lg bg-slate-700"
    />

    {/* Transaction Type */}
    <select
      value={type}
      onChange={(e) => setType(e.target.value)}
      className="w-full p-3 rounded-lg bg-slate-700"
    >
      <option value="income">Income</option>
      <option value="expense">Expense</option>
    </select>

    {/* Category */}
    <input
      type="text"
      placeholder="Category (Food, Salary, Shopping)"
      value={category}
      onChange={(e) => setCategory(e.target.value)}
      required
      className="w-full p-3 rounded-lg bg-slate-700"
    />

    {/* Description */}
    <input
      type="text"
      placeholder="Description"
      value={description}
      onChange={(e) => setDescription(e.target.value)}
      className="w-full p-3 rounded-lg bg-slate-700"
    />

    {/* Payment Method */}
    <select
      value={paymentMethod}
      onChange={(e) => setPaymentMethod(e.target.value)}
      className="w-full p-3 rounded-lg bg-slate-700"
    >
      <option value="UPI">UPI</option>
      <option value="Cash">Cash</option>
      <option value="Card">Card</option>
    </select>

    {/* Submit */}
    <button
      type="submit"
      className="w-full bg-emerald-500 hover:bg-emerald-600 p-3 rounded-lg font-bold"
    >
      Add Transaction
    </button>

  </form>
</div>

      {loading && <p>Loading dashboard...</p>}

      {error && (
        <p className="text-red-400">{error}</p>
      )}

      {!loading && !error && (
        <>
          {/* Financial Summary */}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">

            <div className="bg-slate-800 p-6 rounded-xl">
              <p className="text-slate-400">
                Total Income
              </p>

              <h2 className="text-2xl font-bold text-green-400 mt-3">
                {formatCurrency(summary.totalIncome)}
              </h2>
            </div>

            <div className="bg-slate-800 p-6 rounded-xl">
              <p className="text-slate-400">
                Total Expenses
              </p>

              <h2 className="text-2xl font-bold text-red-400 mt-3">
                {formatCurrency(summary.totalExpenses)}
              </h2>
            </div>

            <div className="bg-slate-800 p-6 rounded-xl">
              <p className="text-slate-400">
                Available Balance
              </p>

              <h2 className="text-2xl font-bold text-blue-400 mt-3">
                {formatCurrency(summary.balance)}
              </h2>
            </div>

          </div>

          {/* Transaction Count */}

          <div className="bg-slate-800 p-5 rounded-xl mb-8">
            <p className="text-slate-400">
              Total Transactions
            </p>

            <h2 className="text-2xl font-bold mt-2">
              {summary.totalTransactions}
            </h2>
          </div>

          {/* Recent Transactions */}

          <h2 className="text-xl font-semibold mb-5">
            Recent Transactions
          </h2>

          <div className="space-y-4">

            {transactions.map((transaction) => (

              <div
                key={transaction._id}
                className="bg-slate-800 p-5 rounded-xl flex justify-between items-center"
              >

                <div>
                  <h3 className="font-semibold">
                    {transaction.description}
                  </h3>

                  <p className="text-sm text-slate-400">
                    {transaction.category} · {transaction.paymentMethod}
                  </p>
                </div>

                <p className={`font-bold ${
                  transaction.type === "income"
                    ? "text-green-400"
                    : "text-red-400"
                }`}>
                  {transaction.type === "income" ? "+" : "-"}
                  {formatCurrency(transaction.amount)}
                </p>

              </div>

            ))}

            {transactions.length === 0 && (
              <p className="text-slate-400">
                No transactions found.
              </p>
            )}

          </div>
        </>
      )}

    </div>
  );
}

export default App;
