"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

import { getErrorMessage, requestPasswordReset } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const response = await requestPasswordReset(email);
      setMessage(response.detail);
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
            <h1 className="page-title">Forgot your password?</h1>
            <p className="page-sub">
              Enter your account email and we will send you a link to reset your password.
            </p>

            <label className="field">
              Email
              <input
                className="input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>

            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Sending..." : "Send reset link"}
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
