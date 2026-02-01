import { useEffect, useMemo, useState } from "react";
import { readProfiles, writeProfiles } from "../utils/storage";
import { apiRequest } from "../utils/api";

const AUTH_KEY = "uas-pilot-auth";
const TOKEN_KEY = "uas-pilot-token";

export type UserRole = "pilot" | "admin" | "owner";

export interface AuthUser {
  id: string;
  username?: string;
  name: string;
  role: UserRole;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
}

const decodeToken = (token: string) => {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json) as { exp?: number };
  } catch {
    return null;
  }
};

function loadAuth(): AuthState {
  const raw = readProfiles();
  if (!raw) return { user: null, token: null };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed[AUTH_KEY] === "string") {
      const user = JSON.parse(parsed[AUTH_KEY] as string) as AuthUser;
      const token = typeof parsed[TOKEN_KEY] === "string" ? (parsed[TOKEN_KEY] as string) : null;
      if (!token) {
        return { user: null, token: null };
      }
      const decoded = decodeToken(token);
      if (decoded?.exp && Date.now() >= decoded.exp * 1000) {
        return { user: null, token: null };
      }
      return { user, token };
    }
    return { user: null, token: null };
  } catch (error) {
    console.error("[Storage] Failed to parse auth data, using defaults:", error);
    return { user: null, token: null };
  }
}

function saveAuth(user: AuthUser | null, token: string | null) {
  const raw = readProfiles();
  const data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  if (!user) {
    delete data[AUTH_KEY];
    delete data[TOKEN_KEY];
  } else {
    data[AUTH_KEY] = JSON.stringify(user);
    if (token) {
      data[TOKEN_KEY] = token;
    }
  }
  writeProfiles(JSON.stringify(data));
}

export function useAuth() {
  const [state, setState] = useState<AuthState>(loadAuth);

  useEffect(() => {
    const handleInvalid = () => {
      setState({ user: null, token: null });
      saveAuth(null, null);
    };
    window.addEventListener("auth:invalid", handleInvalid);
    return () => window.removeEventListener("auth:invalid", handleInvalid);
  }, []);

  useEffect(() => {
    if (!state.token) return;
    const decoded = decodeToken(state.token);
    if (!decoded?.exp) return;
    const msUntilExpiry = decoded.exp * 1000 - Date.now();
    if (msUntilExpiry <= 0) {
      setState({ user: null, token: null });
      saveAuth(null, null);
      return;
    }
    const timeout = window.setTimeout(() => {
      setState({ user: null, token: null });
      saveAuth(null, null);
    }, msUntilExpiry);
    return () => window.clearTimeout(timeout);
  }, [state.token]);

  const login = async (username: string, password: string) => {
    try {
      const result = await apiRequest<{ token: string; user: AuthUser }>(
        "/api/auth/login",
        { method: "POST", body: JSON.stringify({ username, password }) }
      );
      setState({ user: result.user, token: result.token });
      saveAuth(result.user, result.token);
      return true;
    } catch {
      return false;
    }
  };

  const logout = async () => {
    if (state.token) {
      try {
        await apiRequest("/api/auth/logout", { method: "POST" }, state.token);
      } catch {
        // ignore
      }
    }
    setState({ user: null, token: null });
    saveAuth(null, null);
  };

  const register = async (name: string, username: string, password: string) => {
    try {
      const result = await apiRequest<{ token: string; user: AuthUser }>(
        "/api/auth/register",
        { method: "POST", body: JSON.stringify({ name, username, password }) }
      );
      setState({ user: result.user, token: result.token });
      saveAuth(result.user, result.token);
      return true;
    } catch {
      return false;
    }
  };

  const roleLabel = useMemo(() => state.user?.role ?? "pilot", [state.user]);

  return {
    user: state.user,
    token: state.token,
    login,
    register,
    logout,
    roleLabel,
  };
}
