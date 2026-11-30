import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as api from "../api/axios";
import { setCurrency } from "../utils/format";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => !!api.getToken()); // validating a saved token

  const applyUser = useCallback((u) => {
    setUser(u);
    setCurrency(u?.currency || "INR");
  }, []);

  const logout = useCallback(() => {
    api.setToken(null);
    applyUser(null);
  }, [applyUser]);

  // On first load, if we have a saved token, check it's still valid
  useEffect(() => {
    if (!api.getToken()) return;
    api
      .getMe()
      .then((res) => applyUser(res.data.user))
      .catch(() => logout())
      .finally(() => setChecking(false));
  }, [applyUser, logout]);

  // The axios interceptor fires this when the server rejects our token
  useEffect(() => {
    const onLogout = () => applyUser(null);
    window.addEventListener("finora:logout", onLogout);
    return () => window.removeEventListener("finora:logout", onLogout);
  }, [applyUser]);

  const login = async (email, password) => {
    const res = await api.loginUser({ email, password });
    api.setToken(res.data.token);
    applyUser(res.data.user);
  };

  const register = async (name, email, password) => {
    const res = await api.registerUser({ name, email, password });
    api.setToken(res.data.token);
    applyUser(res.data.user);
  };

  const updateProfile = async (data) => {
    const res = await api.updateMe(data);
    applyUser(res.data.user);
  };

  const changePassword = async (currentPassword, newPassword) => {
    const res = await api.changePassword({ currentPassword, newPassword });
    api.setToken(res.data.token); // old tokens are revoked, keep this device logged in
  };

  const logoutEverywhere = async () => {
    try { await api.logoutAll(); } finally { logout(); }
  };

  return (
    <AuthContext.Provider value={{ user, checking, login, register, logout, logoutEverywhere, updateProfile, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
