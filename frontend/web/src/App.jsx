
import { useEffect, useState } from "react";
import API from "../api/axios.js";

function App() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch transactions when the page loads
  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        const response = await API.get("/transactions");

        setTransactions(response.data.data);
      } catch (err) {
        console.error(err);
        setError("Unable to fetch transactions");
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-white p-8">
      <h1 className="text-3xl font-bold mb-6">
        Finora AI
      </h1>

      <h2 className="text-xl font-semibold mb-4">
        Recent Transactions
      </h2>

      {loading && <p>Loading transactions...</p>}

      {error && <p className="text-red-400">{error}</p>}

      {!loading && !error && transactions.length === 0 && (
        <p>No transactions found.</p>
      )}

      <div className="space-y-4">
        {transactions.map((transaction) => (
          <div
            key={transaction._id}
            className="bg-slate-800 p-5 rounded-xl"
          >
            <h3 className="text-lg font-semibold">
              {transaction.description}
            </h3>

            <p className="text-slate-400">
              {transaction.category}
            </p>

            <p className="text-lg font-bold mt-2">
              {transaction.type === "income" ? "+" : "-"}
              ₹{transaction.amount}
            </p>

            <p className="text-sm text-slate-400">
              {transaction.paymentMethod}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
