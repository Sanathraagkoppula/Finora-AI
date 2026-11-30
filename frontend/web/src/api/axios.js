import axios from "axios";

// Set VITE_API_URL in frontend/web/.env, e.g.  VITE_API_URL=http://localhost:5000/api
const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
});

const TOKEN_KEY = "finora_token";

export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const setToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* storage unavailable */ }
};

// Attach the login token to every request
API.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the server says the session is invalid, log out everywhere in the app
API.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = error.config?.url || "";
    if (error.response?.status === 401 && !url.includes("/auth/login") && !url.includes("/auth/password")) {
      setToken(null);
      window.dispatchEvent(new Event("finora:logout"));
    }
    return Promise.reject(error);
  }
);

// Turn any axios error into a readable message
export const errorMessage = (error, fallback = "Something went wrong") => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === "ECONNABORTED") return "The server took too long to respond";
  if (error?.request && !error.response) return "Can't reach the server. Is the backend running?";
  return fallback;
};

// Auth
export const registerUser = (data) => API.post("/auth/register", data);
export const loginUser = (data) => API.post("/auth/login", data);
export const getMe = () => API.get("/auth/me");
export const updateMe = (data) => API.put("/auth/me", data);
export const changePassword = (data) => API.put("/auth/password", data);
export const logoutAll = () => API.post("/auth/logout-all");

// Transactions
export const getTransactions = () => API.get("/transactions");
export const createTransaction = (data) => API.post("/transactions", data);
export const updateTransaction = (id, data) => API.put(`/transactions/${id}`, data);
export const deleteTransaction = (id) => API.delete(`/transactions/${id}`);

// Budgets
export const getBudgets = () => API.get("/budgets");
export const createBudget = (data) => API.post("/budgets", data);
export const updateBudget = (id, data) => API.put(`/budgets/${id}`, data);
export const deleteBudget = (id) => API.delete(`/budgets/${id}`);

// Statement import
// The file is sent as raw bytes (no multipart) and validated on the server by its content.
export const previewImport = (file, onUploadProgress) =>
  API.post("/imports/preview", file, {
    headers: {
      "Content-Type": "application/octet-stream",
      "X-File-Name": encodeURIComponent(file.name),
      "X-Import-Consent": "yes",
    },
    timeout: 120000,
    onUploadProgress,
  });
export const getImport = (id) => API.get(`/imports/${id}`);
export const commitImport = (id, body) => API.post(`/imports/${id}/commit`, body, { timeout: 120000 });
export const getImports = () => API.get("/imports");
export const deleteImport = (id) => API.delete(`/imports/${id}`);

export default API;
