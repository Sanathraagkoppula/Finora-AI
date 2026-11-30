import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../api/axios";
import { LogoBars, IconUser, IconText, IconCard, IconArrowRight, IconAnalytics, IconSparkle, IconWallet } from "../components/Icons";

export default function AuthPage({ mode = "login" }) {
  const isLogin = mode === "login";
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  if (user) return <Navigate to={location.state?.from || "/"} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!isLogin) {
      if (form.name.trim().length < 2) return setError("Please enter your name");
      if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))
        return setError("Password must be at least 8 characters with a letter and a number");
      if (form.password !== form.confirm) return setError("Passwords don't match");
    }
    setBusy(true);
    try {
      if (isLogin) await login(form.email.trim(), form.password);
      else await register(form.name.trim(), form.email.trim(), form.password);
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(errorMessage(err, isLogin ? "Login failed" : "Sign up failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <section className="auth-hero">
        <div className="brand"><LogoBars /><span>Finora AI</span></div>
        <h1>Understand your money.<br /><span>Manage your future.</span></h1>
        <ul className="auth-points">
          <li><IconAnalytics size={20} /> Track income and expenses in seconds</li>
          <li><IconWallet size={20} /> Set budgets and get alerts before you overspend</li>
          <li><IconSparkle size={20} /> Smart insights on your spending habits</li>
        </ul>
        <div className="corner-glow" aria-hidden />
      </section>

      <section className="auth-panel">
        <form className="card auth-card" onSubmit={submit} noValidate>
          <h2>{isLogin ? "Welcome back" : "Create your account"}</h2>
          <p className="muted">{isLogin ? "Log in to continue to your dashboard." : "Start tracking your money in under a minute."}</p>

          {!isLogin && (
            <label className="field">
              <span className="field-label">Full name</span>
              <div className="input-wrap"><IconUser size={20} />
                <input autoComplete="name" value={form.name} onChange={set("name")} placeholder="Your name" required />
              </div>
            </label>
          )}

          <label className="field">
            <span className="field-label">Email</span>
            <div className="input-wrap"><IconText size={20} />
              <input type="email" autoComplete="email" value={form.email} onChange={set("email")} placeholder="you@example.com" required />
            </div>
          </label>

          <label className="field">
            <span className="field-label">Password</span>
            <div className="input-wrap"><IconCard size={20} />
              <input type={show ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"}
                value={form.password} onChange={set("password")} placeholder={isLogin ? "Your password" : "At least 8 characters"} required />
              <button type="button" className="link-btn" onClick={() => setShow((s) => !s)}>{show ? "Hide" : "Show"}</button>
            </div>
          </label>

          {!isLogin && (
            <label className="field">
              <span className="field-label">Confirm password</span>
              <div className="input-wrap"><IconCard size={20} />
                <input type={show ? "text" : "password"} autoComplete="new-password" value={form.confirm} onChange={set("confirm")} placeholder="Repeat password" required />
              </div>
            </label>
          )}

          {error && <p className="form-error" role="alert">{error}</p>}

          <button className="btn btn-primary btn-lg full" disabled={busy}>
            {busy ? "Please wait…" : isLogin ? "Log In" : "Create Account"} {!busy && <IconArrowRight size={18} />}
          </button>

          <p className="muted center small">
            {isLogin ? "New to Finora? " : "Already have an account? "}
            <Link to={isLogin ? "/register" : "/login"} className="link inline">{isLogin ? "Create an account" : "Log in"}</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
