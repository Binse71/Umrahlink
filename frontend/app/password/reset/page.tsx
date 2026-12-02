"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

import { confirmPasswordReset, getErrorMessage } from "@/lib/api";

export default function ResetPasswordPage() {
  const [uid, setUid] = useState("");
  const [token, setToken] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setUid(params.get("uid") || "");
    setToken(params.get("token") || "");
  }, []);

  const hasResetParams = uid.length > 0 && token.length > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    if (!hasResetParams) {
      setError("Reset link is invalid or incomplete.");
      setLoading(false);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    try {
      const response = await confirmPasswordReset({ uid, token, new_password: password });
      setMessage(response.detail);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <div className="container page-container narrow">
        <section className="panel auth-panel">
          <form className="form-grid" onSubmit={handleSubmit}>
            <h1 className="page-title">Reset password</h1>
            <p className="page-sub">Set your new password below.</p>

            {!hasResetParams ? (
              <p className="notice error">The reset link is missing required parameters.</p>
            ) : null}

            <label className="field">
              New password
              <input
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                required
              />
            </label>

            <label className="field">
              Confirm new password
              <input
                className="input"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                required
              />
            </label>

            <button className="btn btn-primary" type="submit" disabled={loading || !hasResetParams}>
              {loading ? "Resetting..." : "Reset password"}
            </button>

            <p className="page-sub mini">
              <Link href="/signin" className="inline-link">
                Back to sign in
              </Link>
            </p>

            {message ? <p className="notice success">{message}</p> : null}
            {error ? <p className="notice error">{error}</p> : null}
          </form>
        </section>
      </div>
    </main>
  );
}
