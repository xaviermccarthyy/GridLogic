import { useState } from "react";
import { apiRequest } from "../utils/api";

interface LoginProps {
  onLogin: (username: string, password: string) => Promise<boolean>;
  onRegister: (name: string, username: string, password: string) => Promise<boolean>;
}

export default function Login({ onLogin, onRegister }: LoginProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [resetCurrent, setResetCurrent] = useState("");
  const [resetNew, setResetNew] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === "reset") {
      try {
        await apiRequest(
          "/api/auth/reset-public",
          {
            method: "POST",
            body: JSON.stringify({
              username: username.trim(),
              currentPassword: resetCurrent.trim(),
              newPassword: resetNew.trim(),
            }),
          }
        );
        setError("");
        setMode("login");
        setPassword("");
        setResetCurrent("");
        setResetNew("");
      } catch {
        setError("Password reset failed.");
      }
      return;
    }

    const ok =
      mode === "login"
        ? await onLogin(username.trim(), password.trim())
        : await onRegister(name.trim(), username.trim(), password.trim());
    if (!ok) {
      setError(mode === "login" ? "Login failed. Check credentials or server connection." : "Unable to register.");
      return;
    }
    setError("");
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <p className="eyebrow">UAS Pilot Console</p>
        <h1>Secure Access</h1>
        <p className="muted">Role-based access for pilots, admins, and owners.</p>

        <form className="login-form" onSubmit={handleSubmit}>
          {mode === "register" ? (
            <label>
              Full name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Alex Rivera"
                autoComplete="name"
              />
            </label>
          ) : null}
          <label>
            Username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="pilot"
              autoComplete="username"
            />
          </label>
          {mode === "reset" ? (
            <>
              <label>
                Current password
                <input
                  type="password"
                  value={resetCurrent}
                  onChange={(event) => setResetCurrent(event.target.value)}
                  autoComplete="current-password"
                />
              </label>
              <label>
                New password
                <input
                  type="password"
                  value={resetNew}
                  onChange={(event) => setResetNew(event.target.value)}
                  autoComplete="new-password"
                />
              </label>
            </>
          ) : (
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="pilot123"
                autoComplete="current-password"
              />
            </label>
          )}
          {error ? <p className="error-text">{error}</p> : null}
          <button type="submit">
            {mode === "login" ? "Sign in" : mode === "register" ? "Create account" : "Reset password"}
          </button>
        </form>
        <button
          className="link-btn"
          type="button"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "Create an account" : "Back to sign in"}
        </button>
        <button
          className="link-btn"
          type="button"
          onClick={() => setMode(mode === "reset" ? "login" : "reset")}
        >
          {mode === "reset" ? "Back to sign in" : "Reset password"}
        </button>
      </div>
    </div>
  );
}
