import { useState, type FormEvent } from "react";
import { CalendarDays } from "lucide-react";
import { api, apiErrorMessage } from "../api";
import type { User } from "../types";

export default function Login({
  onLogin,
  notice,
}: {
  onLogin: (token: string, user: User) => void;
  notice?: string;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post<{ token: string; user: User }>(
        "/auth/login",
        { username, password },
      );
      onLogin(data.token, data.user);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "Unable to sign in"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-wrap">
      <div className="login-card">
        <div className="brand-mark">
          <CalendarDays size={23} />
        </div>
        <p className="eyebrow">EVENT MANAGEMENT</p>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to manage your events and categories.</p>
        {notice && <div className="notice login-notice" role="status">{notice}</div>}
        <form onSubmit={submit}>
          <label>
            Username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              autoComplete="username"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              autoComplete="current-password"
            />
          </label>
          {error && <div className="alert" role="alert">{error}</div>}
          <button className="primary full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="demo-hint">
          Demo admin: <b>admin</b> / <b>Admin@12345</b>
        </div>
      </div>
    </main>
  );
}
