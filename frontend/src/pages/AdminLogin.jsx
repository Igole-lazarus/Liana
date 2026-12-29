import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Invalid credentials");
      }
      if (!data.token) {
        throw new Error("Login response did not include an authentication token");
      }

      localStorage.setItem("baliana_token", data.token);
      localStorage.setItem("baliana_admin", JSON.stringify(data.admin || {}));
      navigate("/admin/dashboard");
    } catch (err) {
      setError(err.message || "Could not reach the server. Check that your backend is running.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-6 text-[var(--text)]">
      <div className="w-full max-w-md border border-[var(--border)] bg-[var(--surface)] p-8 md:p-10">
        <div className="mb-8 text-center">
          <Link to="/" className="font-serif-editorial text-3xl tracking-[0.14em] uppercase">
            Baliana
          </Link>
          <p className="mt-2 text-xs tracking-[0.2em] uppercase text-[var(--muted)]">
            Studio Admin Access
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-2 block text-[11px] tracking-[0.18em] uppercase text-[var(--muted)]"
            >
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@baliana.studio"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-2 block text-[11px] tracking-[0.18em] uppercase text-[var(--muted)]"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="border border-red-500/30 bg-red-950/30 px-3 py-2 text-xs text-red-300"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer border border-[var(--accent)] bg-[var(--accent)] px-4 py-3 text-xs font-medium tracking-[0.2em] uppercase text-[#0d0d0c] transition hover:bg-transparent hover:text-[var(--accent)] disabled:opacity-50"
          >
            {submitting ? "Signing in…" : "Enter Studio"}
          </button>
        </form>

        <div className="mt-8 text-center">
          <Link
            to="/"
            className="text-xs tracking-[0.16em] uppercase text-[var(--muted)] transition hover:text-[var(--text)]"
          >
            ← Back to Portfolio
          </Link>
        </div>
      </div>
    </div>
  );
}
