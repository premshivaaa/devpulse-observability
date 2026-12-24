import { createContext, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("devpulse_token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const verifyToken = async () => {
      if (!token) {
        if (active) setLoading(false);
        return;
      }

      try {
        const { data } = await api.get("/auth/me");
        if (active) setUser(data);
      } catch {
        if (active) {
          localStorage.removeItem("devpulse_token");
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    verifyToken();
    return () => {
      active = false;
    };
  }, []);

  const applySession = ({ token: nextToken, user: nextUser }) => {
    localStorage.setItem("devpulse_token", nextToken);
    setToken(nextToken);
    setUser(nextUser);
  };

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    applySession(data);
    return data.user;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post("/auth/register", { name, email, password });
    applySession(data);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem("devpulse_token");
    setToken(null);
    setUser(null);
  };

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout }),
    [user, token, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
