import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useFinance } from "../context/FinanceContext";
import { useToast } from "../context/ToastContext";
import { IconUser, IconBell, IconLock, IconDownload, IconLogout, IconChevron } from "../components/Icons";

export default function Settings() {
  const { user, updateProfile, changePassword, logout, logoutEverywhere } = useAuth();
  const { transactions, budgets } = useFinance();
  const toast = useToast();

  const [form, setForm] = useState({
    name: user.name,
    currency: user.currency,
    monthlyIncomeGoal: user.monthlyIncomeGoal || 0,
    preferences: { budgetAlerts: true, weeklyReport: true, aiTips: true, ...user.preferences },
  });
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setPref = (k) => (e) => setForm({ ...form, preferences: { ...form.preferences, [k]: e.target.checked } });

  const saveProfile = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast("Name must be at least 2 characters", "error");
    setSaving(true);
    try {
      await updateProfile({ ...form, name: form.name.trim(), monthlyIncomeGoal: Number(form.monthlyIncomeGoal) || 0 });
      toast("Settings saved");
    } catch (err) {
      toast(err.response?.data?.message || "Could not save settings", "error");
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwError("");
    if (pw.next.length < 8 || !/[A-Za-z]/.test(pw.next) || !/\d/.test(pw.next))
      return setPwError("New password must be at least 8 characters with a letter and a number");
    if (pw.next !== pw.confirm) return setPwError("New passwords don't match");
    setPwSaving(true);
    try {
      await changePassword(pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      toast("Password changed. Other devices have been logged out.");
    } catch (err) {
      setPwError(err.response?.data?.message || "Could not change password");
    } finally {
      setPwSaving(false);
    }
  };

  const exportJSON = () => {
    const data = { exportedAt: new Date().toISOString(), profile: { name: user.name, email: user.email, currency: user.currency }, transactions, budgets };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `finora-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="page-stack settings">
      <form className="card" onSubmit={saveProfile}>
        <div className="card-head"><span className="head-icon plain"><IconUser size={24} /></span><h2>Profile</h2></div>
        <div className="profile-row">
          <div className="avatar xl">{user.name?.[0]?.toUpperCase() || "U"}</div>
          <div className="form-grid two grow">
            <label className="field"><span className="field-label">Full name</span>
              <div className="input-wrap"><input maxLength={60} value={form.name} onChange={set("name")} /></div></label>
            <label className="field"><span className="field-label">Email</span>
              <div className="input-wrap disabled"><input value={user.email} disabled /></div></label>
            <label className="field"><span className="field-label">Currency</span>
              <div className="input-wrap is-select"><select value={form.currency} onChange={set("currency")}>
                <option value="INR">INR (₹)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option>
              </select><IconChevron size={18} className="chev" /></div></label>
            <label className="field"><span className="field-label">Monthly income goal</span>
              <div className="input-wrap"><input type="number" min="0" value={form.monthlyIncomeGoal} onChange={set("monthlyIncomeGoal")} /></div></label>
          </div>
        </div>

        <div className="divider" />
        <div className="card-head"><span className="head-icon plain"><IconBell size={24} /></span><h2>Notifications</h2></div>
        <Toggle label="Budget alerts" hint="Show an alert in the bell menu when a budget crosses 80%" checked={form.preferences.budgetAlerts} onChange={setPref("budgetAlerts")} />
        <Toggle label="Weekly report" hint="Summary of income and spending every Monday" checked={form.preferences.weeklyReport} onChange={setPref("weeklyReport")} />
        <Toggle label="AI tips" hint="Show smart saving suggestions on AI Insights" checked={form.preferences.aiTips} onChange={setPref("aiTips")} />

        <div className="form-foot" style={{ marginTop: 16 }}>
          <span />
          <button className="btn btn-primary btn-lg" disabled={saving}>{saving ? "Saving…" : "Save Changes"}</button>
        </div>
      </form>

      <form className="card" onSubmit={savePassword}>
        <div className="card-head"><span className="head-icon plain"><IconLock size={24} /></span><h2>Change Password</h2></div>
        <div className="form-grid">
          <label className="field"><span className="field-label">Current password</span>
            <div className="input-wrap"><input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div></label>
          <label className="field"><span className="field-label">New password</span>
            <div className="input-wrap"><input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div></label>
          <label className="field"><span className="field-label">Confirm new password</span>
            <div className="input-wrap"><input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></div></label>
        </div>
        <div className="form-foot">
          {pwError ? <span className="form-error" role="alert">{pwError}</span> : <span />}
          <button className="btn btn-primary btn-lg" disabled={pwSaving || !pw.current}>{pwSaving ? "Updating…" : "Update Password"}</button>
        </div>
      </form>

      <section className="card">
        <div className="card-head"><span className="head-icon plain"><IconDownload size={24} /></span><h2>Data & Sessions</h2></div>
        <p className="muted small" style={{ marginBottom: 16 }}>
          Signed in as <strong>{user.email}</strong> · {transactions.length} transactions · {budgets.length} budgets
        </p>
        <div className="row-gap wrap">
          <button type="button" className="btn btn-ghost" onClick={exportJSON}><IconDownload size={18} /> Export my data</button>
          <button type="button" className="btn btn-ghost" onClick={logout}><IconLogout size={18} /> Log out</button>
          <button type="button" className="btn btn-danger" onClick={logoutEverywhere}><IconLogout size={18} /> Log out of all devices</button>
        </div>
      </section>
    </div>
  );
}

function Toggle({ label, hint, checked, onChange }) {
  return (
    <label className="toggle-row">
      <div><strong>{label}</strong><p className="muted small">{hint}</p></div>
      <span className="switch">
        <input type="checkbox" checked={!!checked} onChange={onChange} />
        <span className="slider" />
      </span>
    </label>
  );
}
