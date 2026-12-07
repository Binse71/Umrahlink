"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";

import { clearAuth, getAuthToken, saveAuth } from "@/lib/auth-client";
import { CountrySelector } from "@/components/intl/CountrySelector";
import { TwoFactorSetupCard } from "@/components/TwoFactorSetupCard";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");

type StaffTab =
  | "overview"
  | "memberships"
  | "withdrawals"
  | "payout_availability"
  | "contributions"
  | "interventions"
  | "disputes"
  | "settings"
  | "audit";

export default function PrivateStaffPortalPage() {
  const [token, setToken] = useState<string | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [memberships, setMemberships] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [interventions, setInterventions] = useState<any[]>([]);
  const [disputes, setDisputes] = useState<any[]>([]);
  const [settingsData, setSettingsData] = useState<Record<string, any> | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [contributions, setContributions] = useState<any[]>([]);
  const [tab, setTab] = useState<StaffTab>("overview");
  const [errorMsg, setErrorMsg] = useState("");
  const [needs2FA, setNeeds2FA] = useState(false);
  const [needs2FASetup, setNeeds2FASetup] = useState(false);
  const [mainMarketplaceHref, setMainMarketplaceHref] = useState("/");

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hostname.startsWith("admin.")) {
      const rootHost = window.location.hostname.slice(6);
      const port = window.location.port ? `:${window.location.port}` : "";
      setMainMarketplaceHref(`${window.location.protocol}//${rootHost}${port}/`);
    }
  }, []);

  // Staff sign-in + 2FA state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authErr, setAuthErr] = useState("");
  const [wdDivFilter, setWdDivFilter] = useState("");
  const [wdStatusFilter, setWdStatusFilter] = useState("");
  const [wdMethodFilter, setWdMethodFilter] = useState("");
  const [membershipFilter, setMembershipFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("ALL");
  const [txRefs, setTxRefs] = useState<Record<string, string>>({});
  const [wdTransferMeta, setWdTransferMeta] = useState<
    Record<
      string,
      {
        external_provider?: string;
        transferred_amount?: string;
        destination_currency?: string;
        exchange_rate?: string;
        transfer_fee?: string;
      }
    >
  >({});

  // Payout availability admin state
  const [payoutConfigs, setPayoutConfigs] = useState<any[]>([]);
  const [cfgCountry, setCfgCountry] = useState("SA");
  const [cfgBankStatus, setCfgBankStatus] = useState("AVAILABLE");
  const [cfgMpesaStatus, setCfgMpesaStatus] = useState("UNAVAILABLE");
  const [cfgMpesaOp, setCfgMpesaOp] = useState("");
  const [cfgMpesaCode, setCfgMpesaCode] = useState("");
  const [cfgUsdtStatus, setCfgUsdtStatus] = useState("AVAILABLE");
  const [cfgNotes, setCfgNotes] = useState("");
  const [cfgBusy, setCfgBusy] = useState(false);
  const [cfgMsg, setCfgMsg] = useState("");

  const loadPortal = useCallback(async (tk: string) => {
    setErrorMsg("");
    setNeeds2FA(false);
    setNeeds2FASetup(false);
    const headers = { Authorization: `Token ${tk}` };
    try {
      const ovRes = await fetch(`${API_BASE}/v2/staff/overview/`, { headers, cache: "no-store" });
      if (!ovRes.ok) {
        const d = await ovRes.json().catch(() => ({}));
        const detail = String(d?.detail || `Staff 2FA access denied (${ovRes.status})`);
        if (ovRes.status === 403 && /2fa|two-factor/i.test(detail)) {
          setNeeds2FA(true);
          const statusRes = await fetch(`${API_BASE}/v2/auth/2fa/status/`, { headers, cache: "no-store" }).catch(() => null);
          if (statusRes && statusRes.ok) {
            const st = await statusRes.json().catch(() => ({}));
            setNeeds2FASetup(!Boolean(st?.is_enabled));
          }
        }
        throw new Error(detail);
      }
      setOverview(await ovRes.json());
      const [m, w, i, disp, stg, a, pa, contrib] = await Promise.all([
        fetch(`${API_BASE}/v2/staff/memberships/`, { headers, cache: "no-store" }).then((r) => r.json()),
        fetch(`${API_BASE}/v2/staff/withdrawals/`, { headers, cache: "no-store" }).then((r) => r.json()),
        fetch(`${API_BASE}/v2/staff/interventions/`, { headers, cache: "no-store" }).then((r) => r.json()),
        fetch(`${API_BASE}/v2/staff/disputes/`, { headers, cache: "no-store" }).then((r) => r.json()),
        fetch(`${API_BASE}/v2/staff/settings/`, { headers, cache: "no-store" }).then((r) => r.json()),
        fetch(`${API_BASE}/v2/staff/audit/`, { headers, cache: "no-store" }).then((r) => r.json()),
        fetch(`${API_BASE}/v2/staff/payout-availability/`, { headers, cache: "no-store" }).then((r) => r.json()),
        fetch(`${API_BASE}/v2/staff/contributions/`, { headers, cache: "no-store" }).then((r) => r.json()),
      ]);
      setMemberships(Array.isArray(m) ? m : []);
      setWithdrawals(Array.isArray(w) ? w : []);
      setInterventions(Array.isArray(i) ? i : []);
      setDisputes(Array.isArray(disp) ? disp : []);
      setSettingsData(stg && typeof stg === "object" && !Array.isArray(stg) ? stg : null);
      setAuditLogs(Array.isArray(a) ? a : []);
      setPayoutConfigs(Array.isArray(pa) ? pa : []);
      setContributions(Array.isArray(contrib) ? contrib : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unauthorized");
    }
  }, []);

  useEffect(() => {
    const tk = getAuthToken();
    setToken(tk);
    if (tk) loadPortal(tk);
  }, [loadPortal]);

  async function handleStaffLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthErr("");
    setAuthBusy(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username_or_email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) {
        throw new Error(data?.detail || data?.non_field_errors?.[0] || `Sign-in failed (${res.status})`);
      }
      saveAuth(data, true);
      setToken(data.token);
      await loadPortal(data.token);
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleVerify2FA(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setAuthErr("");
    setAuthBusy(true);
    try {
      const res = await fetch(`${API_BASE}/v2/auth/2fa/verify/`, {
        method: "POST",
        headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ code: totpCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.detail || `2FA verification failed (${res.status})`);
      }
      setTotpCode("");
      await loadPortal(token);
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : "2FA verification failed");
    } finally {
      setAuthBusy(false);
    }
  }

  function handleSignOut() {
    clearAuth();
    setToken(null);
    setOverview(null);
    setErrorMsg("");
    setNeeds2FA(false);
  }

  return (
    <div style={{ minHeight: "100vh", background: "#F5F5F7", color: "#1D1D1F" }}>
      <header
        style={{
          background: "#FFFFFF",
          borderBottom: "1px solid #E5E7EB",
          padding: "14px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <a href={mainMarketplaceHref} aria-label="Back to Umrah Link marketplace" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>
            <Image src="/umrah-link-logo-transparent.png" alt="Umrah Link" width={110} height={36} style={{ objectFit: "contain" }} />
          </a>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#06452F", letterSpacing: "0.06em" }}>
              PRIVATE STAFF PORTAL · ADMIN.LINKUMRAH.COM
            </div>
            <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Operations &amp; Safeguarding Console</h1>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <a
            href={mainMarketplaceHref}
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              border: "1px solid #D1D5DB",
              background: "#FFFFFF",
              color: "#1D1D1F",
              fontSize: 13,
              fontWeight: 600,
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            ← Back to marketplace
          </a>
          <span style={{ padding: "6px 12px", borderRadius: 999, background: "#EEF5F1", color: "#06452F", border: "1px solid #B7E1CD", fontSize: 12, fontWeight: 600 }}>
            2FA Enforced
          </span>
          {token && (
            <button
              type="button"
              onClick={handleSignOut}
              style={{ padding: "8px 14px", borderRadius: 10, border: "1px solid #D1D5DB", background: "#FFFFFF", color: "#1D1D1F", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
            >
              Sign out
            </button>
          )}
        </div>
      </header>

      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "28px 24px 64px" }}>
        {!token ? (
          <div style={{ background: "#FFFFFF", padding: 28, borderRadius: 16, border: "1px solid #E5E7EB", maxWidth: 440, margin: "40px auto" }}>
            <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Private Staff Sign In</h2>
            <p style={{ margin: "0 0 18px", fontSize: 14, color: "#52525B", lineHeight: 1.5 }}>
              Restricted administration environment. Sign in with an authorised staff account.
            </p>
            {authErr && (
              <div style={{ padding: 12, borderRadius: 10, background: "#FEF2F2", border: "1px solid #FCA5A5", color: "#991B1B", fontSize: 13, marginBottom: 14 }}>
                {authErr}
              </div>
            )}
            <form onSubmit={handleStaffLogin} style={{ display: "grid", gap: 14 }}>
              <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                Staff Email
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@linkumrah.com"
                  style={{ height: 48, boxSizing: "border-box", padding: "10px 14px", borderRadius: 10, border: "1px solid #D1D5DB", fontSize: 14 }}
                />
              </label>
              <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                Password
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ height: 48, boxSizing: "border-box", padding: "10px 14px", borderRadius: 10, border: "1px solid #D1D5DB", fontSize: 14 }}
                />
              </label>
              <button
                type="submit"
                disabled={authBusy}
                style={{ height: 48, padding: "10px 16px", borderRadius: 10, background: "#06452F", color: "#FFFFFF", border: "none", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
              >
                {authBusy ? "Signing in..." : "Sign in to Staff Portal"}
              </button>
              <a
                href={mainMarketplaceHref}
                style={{ textAlign: "center", fontSize: 13, fontWeight: 600, color: "#06452F", textDecoration: "none", marginTop: 4 }}
              >
                ← Back to marketplace
              </a>
            </form>
          </div>
        ) : needs2FA ? (
          needs2FASetup ? (
            <div style={{ maxWidth: 520, margin: "40px auto", display: "grid", gap: 16 }}>
              <div style={{ background: "#FFFFFF", padding: "20px 24px", borderRadius: 16, border: "1px solid #E5E7EB" }}>
                <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Administrator 2FA Setup Required</h2>
                <p style={{ margin: 0, fontSize: 14, color: "#52525B", lineHeight: 1.5 }}>
                  Scan the QR code below with Google Authenticator or another authenticator app and enter the 6-digit code to complete your enrollment.
                </p>
              </div>
              <TwoFactorSetupCard
                locale="en"
                autoStartSetup
                onVerified={() => {
                  if (token) void loadPortal(token);
                }}
              />
            </div>
          ) : (
          <div style={{ background: "#FFFFFF", padding: 28, borderRadius: 16, border: "1px solid #E5E7EB", maxWidth: 440, margin: "40px auto" }}>
            <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Two-Factor Verification Required</h2>
            <p style={{ margin: "0 0 18px", fontSize: 14, color: "#52525B", lineHeight: 1.5 }}>
              {errorMsg || "Enter your 6-digit TOTP authenticator code to unlock staff operations."}
            </p>
            {authErr && (
              <div style={{ padding: 12, borderRadius: 10, background: "#FEF2F2", border: "1px solid #FCA5A5", color: "#991B1B", fontSize: 13, marginBottom: 14 }}>
                {authErr}
              </div>
            )}
            <form onSubmit={handleVerify2FA} style={{ display: "grid", gap: 14 }}>
              <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                Authenticator Code
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  style={{ height: 48, boxSizing: "border-box", padding: "10px 14px", borderRadius: 10, border: "1px solid #D1D5DB", fontSize: 16, letterSpacing: "0.2em" }}
                />
              </label>
              <button
                type="submit"
                disabled={authBusy}
                style={{ height: 48, padding: "10px 16px", borderRadius: 10, background: "#06452F", color: "#FFFFFF", border: "none", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
              >
                {authBusy ? "Verifying..." : "Verify 2FA & Enter"}
              </button>
            </form>
          </div>
          )
        ) : errorMsg ? (
          <div style={{ background: "#FFFFFF", padding: 24, borderRadius: 14, border: "1px solid #FCA5A5", color: "#991B1B" }}>
            {errorMsg}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 250px) minmax(0, 1fr)", gap: 24, alignItems: "start" }}>
            <aside style={{ background: "#FFFFFF", borderRadius: 14, border: "1px solid #E5E7EB", padding: 14, display: "grid", gap: 14 }}>
              {[
                {
                  group: "Platform",
                  items: [
                    { id: "overview" as const, label: "Overview" },
                    { id: "memberships" as const, label: "Provider applications" },
                  ],
                },
                {
                  group: "Trust & safety",
                  items: [
                    { id: "disputes" as const, label: "Disputes" },
                    { id: "interventions" as const, label: "Interventions" },
                  ],
                },
                {
                  group: "Business operations",
                  items: [
                    { id: "contributions" as const, label: "Contributions" },
                    { id: "withdrawals" as const, label: "Historical withdrawals" },
                    { id: "payout_availability" as const, label: "Historical payout rails" },
                  ],
                },
                {
                  group: "System",
                  items: [
                    { id: "audit" as const, label: "Audit logs" },
                    { id: "settings" as const, label: "Settings" },
                  ],
                },
              ].map((section) => (
                <div key={section.group} style={{ display: "grid", gap: 4 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.06em", padding: "4px 10px" }}>
                    {section.group}
                  </div>
                  {section.items.map((item) => {
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        style={{
                          textAlign: "start",
                          padding: "9px 12px",
                          borderRadius: 10,
                          border: "none",
                          background: active ? "#EEF5F1" : "transparent",
                          color: active ? "#06452F" : "#1D1D1F",
                          fontWeight: active ? 600 : 500,
                          fontSize: 14,
                          cursor: "pointer",
                        }}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              ))}
            </aside>
            <div style={{ minWidth: 0 }}>

            {tab === "overview" && (
              <div style={{ display: "grid", gap: 18 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
                  <div style={{ background: "#FFFFFF", padding: 18, borderRadius: 14, border: "1px solid #E5E7EB" }}>
                    <div style={{ fontSize: 12, color: "#6B7280", fontWeight: 600 }}>Pending applications</div>
                    <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>
                      {overview?.pending_memberships ?? memberships.filter((m) => m.status === "PENDING").length}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("memberships")}
                      style={{ marginTop: 8, background: "none", border: "none", padding: 0, color: "#06452F", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                    >
                      Review applications ›
                    </button>
                  </div>
                  <div style={{ background: "#FFFFFF", padding: 18, borderRadius: 14, border: "1px solid #E5E7EB" }}>
                    <div style={{ fontSize: 12, color: "#6B7280", fontWeight: 600 }}>Open disputes</div>
                    <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>
                      {overview?.open_disputes ?? disputes.filter((d) => !d.resolved_at).length}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("disputes")}
                      style={{ marginTop: 8, background: "none", border: "none", padding: 0, color: "#06452F", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                    >
                      Open mediation queue ›
                    </button>
                  </div>
                  <div style={{ background: "#FFFFFF", padding: 18, borderRadius: 14, border: "1px solid #E5E7EB" }}>
                    <div style={{ fontSize: 12, color: "#6B7280", fontWeight: 600 }}>Voluntary contributions</div>
                    <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>
                      {overview?.contributions_count ?? contributions.length}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("contributions")}
                      style={{ marginTop: 8, background: "none", border: "none", padding: 0, color: "#06452F", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                    >
                      View contributions ›
                    </button>
                  </div>
                  <div style={{ background: "#FFFFFF", padding: 18, borderRadius: 14, border: "1px solid #E5E7EB" }}>
                    <div style={{ fontSize: 12, color: "#6B7280", fontWeight: 600 }}>Historical withdrawals</div>
                    <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>
                      {overview?.pending_withdrawals ?? withdrawals.filter((w) => w.status === "PENDING").length}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("withdrawals")}
                      style={{ marginTop: 8, background: "none", border: "none", padding: 0, color: "#06452F", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                    >
                      View historical queue ›
                    </button>
                  </div>
                </div>

                {overview && (
                  <div style={{ background: "#FFFFFF", padding: 18, borderRadius: 14, border: "1px solid #E5E7EB", display: "grid", gap: 10 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: "#111827" }}>Platform summary</div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                      {Object.entries(overview).map(([k, v]) => (
                        <div key={k} style={{ padding: 12, borderRadius: 10, background: "#F9FAFB", border: "1px solid #F3F4F6" }}>
                          <div style={{ fontSize: 12, color: "#6B7280" }}>
                            {k
                              .replaceAll("_", " ")
                              .replace(/\b\w/g, (c) => c.toUpperCase())}
                          </div>
                          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{String(v)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === "memberships" && (
              <div style={{ display: "grid", gap: 12 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {(["ALL", "PENDING", "APPROVED", "REJECTED"] as const).map((statusOpt) => (
                    <button
                      key={statusOpt}
                      type="button"
                      onClick={() => setMembershipFilter(statusOpt)}
                      style={{
                        padding: "6px 14px",
                        borderRadius: 999,
                        border: "1px solid #D1D5DB",
                        background: membershipFilter === statusOpt ? "#06452F" : "#FFFFFF",
                        color: membershipFilter === statusOpt ? "#FFFFFF" : "#374151",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {statusOpt === "ALL" ? "All" : statusOpt.charAt(0) + statusOpt.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
                {memberships.filter((m) => membershipFilter === "ALL" || m.status === membershipFilter).length === 0 && (
                  <div style={{ background: "#FFFFFF", padding: 16, borderRadius: 12, border: "1px solid #E5E7EB" }}>
                    No provider applications match the selected filter.
                  </div>
                )}
                {memberships
                  .filter((m) => membershipFilter === "ALL" || m.status === membershipFilter)
                  .map((m) => (
                    <div
                      key={m.id}
                      style={{
                        background: "#FFFFFF",
                        padding: 16,
                        borderRadius: 12,
                        border: "1px solid #E5E7EB",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "grid", gap: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <strong>{m.user_email}</strong>
                          <span style={{ fontSize: 12, padding: "2px 8px", borderRadius: 999, background: "#F3F4F6", color: "#374151", fontWeight: 600 }}>
                            {m.division}
                          </span>
                          <span
                            style={{
                              fontSize: 12,
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: m.status === "APPROVED" ? "#ECFDF5" : m.status === "REJECTED" ? "#FEF2F2" : "#FFFBEB",
                              color: m.status === "APPROVED" ? "#065F46" : m.status === "REJECTED" ? "#991B1B" : "#B45309",
                              fontWeight: 600,
                            }}
                          >
                            {m.status}
                          </span>
                        </div>
                        {m.created_at && (
                          <div style={{ fontSize: 12, color: "#6B7280" }}>
                            Submitted {new Date(m.created_at).toLocaleDateString()}
                          </div>
                        )}
                        {m.notes && <div style={{ fontSize: 13, color: "#4B5563", marginTop: 2 }}>{m.notes}</div>}
                      </div>
                      {m.status === "PENDING" && (
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`${API_BASE}/v2/staff/memberships/${m.id}/decide/`, {
                                method: "POST",
                                headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                                body: JSON.stringify({ status: "APPROVED" }),
                              });
                              loadPortal(token);
                            }}
                            style={{ padding: "8px 14px", borderRadius: 8, background: "#06452F", color: "#FFFFFF", border: "none", fontWeight: 600, cursor: "pointer" }}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`${API_BASE}/v2/staff/memberships/${m.id}/decide/`, {
                                method: "POST",
                                headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                                body: JSON.stringify({ status: "REJECTED" }),
                              });
                              loadPortal(token);
                            }}
                            style={{ padding: "8px 14px", borderRadius: 8, background: "#991B1B", color: "#FFFFFF", border: "none", fontWeight: 600, cursor: "pointer" }}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            )}

            {tab === "withdrawals" && (
              <div style={{ display: "grid", gap: 12 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <select value={wdDivFilter} onChange={(e) => setWdDivFilter(e.target.value)} style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}>
                    <option value="">All divisions</option>
                    <option value="UMRAH">Umrah Services</option>
                    <option value="LEARN">Link Learn</option>
                    <option value="REQUESTS">Link Requests</option>
                  </select>
                  <select value={wdStatusFilter} onChange={(e) => setWdStatusFilter(e.target.value)} style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}>
                    <option value="">All statuses</option>
                    <option value="PENDING">Pending</option>
                    <option value="APPROVED">Approved</option>
                    <option value="PAID">Paid</option>
                    <option value="REJECTED">Rejected</option>
                    <option value="FAILED">Failed</option>
                  </select>
                  <select value={wdMethodFilter} onChange={(e) => setWdMethodFilter(e.target.value)} style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}>
                    <option value="">All methods</option>
                    <option value="STRIPE_CONNECT">Stripe Connect</option>
                    <option value="BANK_TRANSFER">Bank transfer</option>
                    <option value="SAUDI_BANK">Bank transfer (Saudi legacy)</option>
                    <option value="INTL_BANK">Bank transfer (Intl legacy)</option>
                    <option value="MPESA">M-Pesa</option>
                    <option value="USDT">USDT</option>
                  </select>
                </div>

                {withdrawals
                  .filter((w) => (!wdDivFilter || w.division === wdDivFilter) && (!wdStatusFilter || w.status === wdStatusFilter) && (!wdMethodFilter || w.payout_method === wdMethodFilter))
                  .map((w) => (
                    <div key={w.id} style={{ background: "#FFFFFF", padding: 16, borderRadius: 12, border: "1px solid #E5E7EB", display: "grid", gap: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                        <div>
                          <strong>{w.provider_email}</strong> · {w.division} · ${w.amount} {w.currency} · <span>{w.status}</span>
                          <div style={{ fontSize: 12, color: "#6B7280", marginTop: 4 }}>
                            Method: {w.payout_method || "—"} ({w.payout_country || "—"})
                            {w.payout_reference ? ` · Ref: ${w.payout_reference}` : ""}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                          {w.status === "PENDING" && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch(`${API_BASE}/v2/staff/withdrawals/${w.id}/decide/`, {
                                    method: "POST",
                                    headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                                    body: JSON.stringify({ action: "APPROVE" }),
                                  });
                                  loadPortal(token);
                                }}
                                style={{ padding: "6px 12px", borderRadius: 8, background: "#06452F", color: "#FFFFFF", border: "none", cursor: "pointer" }}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch(`${API_BASE}/v2/staff/withdrawals/${w.id}/decide/`, {
                                    method: "POST",
                                    headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                                    body: JSON.stringify({ action: "REJECT" }),
                                  });
                                  loadPortal(token);
                                }}
                                style={{ padding: "6px 12px", borderRadius: 8, background: "#991B1B", color: "#FFFFFF", border: "none", cursor: "pointer" }}
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {w.status === "APPROVED" && (
                            <div style={{ display: "grid", gap: 6, width: "100%", marginTop: 8 }}>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <input
                                  type="text"
                                  placeholder="External provider (e.g. Wise / Manual Bank)"
                                  value={wdTransferMeta[w.id]?.external_provider || ""}
                                  onChange={(e) =>
                                    setWdTransferMeta((prev) => ({
                                      ...prev,
                                      [w.id]: { ...prev[w.id], external_provider: e.target.value },
                                    }))
                                  }
                                  style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                                />
                                <input
                                  type="text"
                                  placeholder="Transferred amount"
                                  value={wdTransferMeta[w.id]?.transferred_amount || ""}
                                  onChange={(e) =>
                                    setWdTransferMeta((prev) => ({
                                      ...prev,
                                      [w.id]: { ...prev[w.id], transferred_amount: e.target.value },
                                    }))
                                  }
                                  style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13, width: 140 }}
                                />
                                <input
                                  type="text"
                                  placeholder="Dest currency (e.g. SAR)"
                                  value={wdTransferMeta[w.id]?.destination_currency || ""}
                                  onChange={(e) =>
                                    setWdTransferMeta((prev) => ({
                                      ...prev,
                                      [w.id]: { ...prev[w.id], destination_currency: e.target.value.toUpperCase() },
                                    }))
                                  }
                                  style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13, width: 140 }}
                                />
                                <input
                                  type="text"
                                  placeholder="FX rate"
                                  value={wdTransferMeta[w.id]?.exchange_rate || ""}
                                  onChange={(e) =>
                                    setWdTransferMeta((prev) => ({
                                      ...prev,
                                      [w.id]: { ...prev[w.id], exchange_rate: e.target.value },
                                    }))
                                  }
                                  style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13, width: 100 }}
                                />
                                <input
                                  type="text"
                                  placeholder="Transfer fee"
                                  value={wdTransferMeta[w.id]?.transfer_fee || ""}
                                  onChange={(e) =>
                                    setWdTransferMeta((prev) => ({
                                      ...prev,
                                      [w.id]: { ...prev[w.id], transfer_fee: e.target.value },
                                    }))
                                  }
                                  style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13, width: 110 }}
                                />
                                <input
                                  type="text"
                                  placeholder="Transaction reference / hash"
                                  value={txRefs[w.id] || ""}
                                  onChange={(e) => setTxRefs((prev) => ({ ...prev, [w.id]: e.target.value }))}
                                  style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                                />
                              </div>
                              <div style={{ display: "flex", gap: 8 }}>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const meta = wdTransferMeta[w.id] || {};
                                    await fetch(`${API_BASE}/v2/staff/withdrawals/${w.id}/decide/`, {
                                      method: "POST",
                                      headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                                      body: JSON.stringify({
                                        action: "MARK_PAID",
                                        transaction_reference: txRefs[w.id] || "",
                                        external_provider: meta.external_provider || "",
                                        transferred_amount: meta.transferred_amount || "",
                                        destination_currency: meta.destination_currency || "",
                                        exchange_rate: meta.exchange_rate || "",
                                        transfer_fee: meta.transfer_fee || "",
                                      }),
                                    });
                                    loadPortal(token);
                                  }}
                                  style={{ padding: "6px 12px", borderRadius: 8, background: "#06452F", color: "#FFFFFF", border: "none", cursor: "pointer" }}
                                >
                                  Mark Paid
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await fetch(`${API_BASE}/v2/staff/withdrawals/${w.id}/decide/`, {
                                      method: "POST",
                                      headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                                      body: JSON.stringify({ action: "MARK_FAILED", note: "Manual transfer failed" }),
                                    });
                                    loadPortal(token);
                                  }}
                                  style={{ padding: "6px 12px", borderRadius: 8, background: "#991B1B", color: "#FFFFFF", border: "none", cursor: "pointer" }}
                                >
                                  Mark Failed
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {tab === "payout_availability" && (
              <div style={{ display: "grid", gap: 16 }}>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!token || !cfgCountry) return;
                    setCfgBusy(true);
                    setCfgMsg("");
                    try {
                      const res = await fetch(`${API_BASE}/v2/staff/payout-availability/`, {
                        method: "POST",
                        headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                        body: JSON.stringify({
                          country_code: cfgCountry,
                          bank_transfer_status: cfgBankStatus,
                          mpesa_status: cfgMpesaStatus,
                          mpesa_operator: cfgMpesaOp,
                          mpesa_calling_code: cfgMpesaCode,
                          usdt_status: cfgUsdtStatus,
                          operational_notes: cfgNotes,
                        }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (!res.ok) throw new Error(data?.detail || "Unable to update payout availability");
                      setCfgMsg(`Saved payout availability for ${cfgCountry}.`);
                      await loadPortal(token);
                    } catch (err) {
                      setCfgMsg(err instanceof Error ? err.message : "Failed to save");
                    } finally {
                      setCfgBusy(false);
                    }
                  }}
                  style={{ background: "#FFFFFF", padding: 18, borderRadius: 12, border: "1px solid #E5E7EB", display: "grid", gap: 12 }}
                >
                  <div style={{ fontWeight: 700, fontSize: 15 }}>Configure Country Payout Availability</div>
                  <div style={{ fontSize: 12, color: "#6B7280" }}>
                    Stripe Connect remains controlled by platform configuration and cannot be overridden here.
                  </div>
                  {cfgMsg ? (
                    <div style={{ fontSize: 13, color: "#06452F", fontWeight: 600 }}>{cfgMsg}</div>
                  ) : null}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Country</div>
                      <CountrySelector
                        value={cfgCountry}
                        locale="en"
                        allowClear={false}
                        valueMode="code"
                        onChange={async (code) => {
                          setCfgCountry(code);
                          setCfgMsg("");
                          if (!token || !code) return;
                          const r = await fetch(`${API_BASE}/v2/staff/payout-availability/?country=${encodeURIComponent(code)}`, {
                            headers: { Authorization: `Token ${token}` },
                            cache: "no-store",
                          });
                          if (r.ok) {
                            const d = await r.json();
                            const c = d.config || {};
                            setCfgBankStatus(c.bank_transfer_status || "UNAVAILABLE");
                            setCfgMpesaStatus(c.mpesa_status || "UNAVAILABLE");
                            setCfgMpesaOp(c.mpesa_operator || "");
                            setCfgMpesaCode(c.mpesa_calling_code || "");
                            setCfgUsdtStatus(c.usdt_status || "UNAVAILABLE");
                            setCfgNotes(c.operational_notes || "");
                          }
                        }}
                      />
                    </div>
                    <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                      Bank transfer
                      <select value={cfgBankStatus} onChange={(e) => setCfgBankStatus(e.target.value)} style={{ height: 44, padding: "0 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}>
                        <option value="AVAILABLE">Available</option>
                        <option value="UNAVAILABLE">Unavailable</option>
                        <option value="PENDING_CONFIG">Pending configuration</option>
                        <option value="SUSPENDED">Temporarily suspended</option>
                      </select>
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                      M-Pesa
                      <select value={cfgMpesaStatus} onChange={(e) => setCfgMpesaStatus(e.target.value)} style={{ height: 44, padding: "0 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}>
                        <option value="AVAILABLE">Available</option>
                        <option value="UNAVAILABLE">Unavailable</option>
                        <option value="PENDING_CONFIG">Pending configuration</option>
                        <option value="SUSPENDED">Temporarily suspended</option>
                      </select>
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                      USDT
                      <select value={cfgUsdtStatus} onChange={(e) => setCfgUsdtStatus(e.target.value)} style={{ height: 44, padding: "0 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}>
                        <option value="AVAILABLE">Available</option>
                        <option value="UNAVAILABLE">Unavailable</option>
                        <option value="PENDING_CONFIG">Pending configuration</option>
                        <option value="SUSPENDED">Temporarily suspended</option>
                      </select>
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                      M-Pesa operator
                      <input value={cfgMpesaOp} onChange={(e) => setCfgMpesaOp(e.target.value)} placeholder="Safaricom M-Pesa" style={{ height: 44, padding: "0 10px", borderRadius: 8, border: "1px solid #D1D5DB" }} />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                      M-Pesa calling code
                      <input value={cfgMpesaCode} onChange={(e) => setCfgMpesaCode(e.target.value)} placeholder="+254" style={{ height: 44, padding: "0 10px", borderRadius: 8, border: "1px solid #D1D5DB" }} />
                    </label>
                  </div>
                  <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                    Operational notes
                    <input value={cfgNotes} onChange={(e) => setCfgNotes(e.target.value)} placeholder="Compliance / corridor notes" style={{ height: 40, padding: "0 10px", borderRadius: 8, border: "1px solid #D1D5DB" }} />
                  </label>
                  <div>
                    <button type="submit" disabled={cfgBusy} style={{ padding: "8px 16px", borderRadius: 8, background: "#06452F", color: "#FFFFFF", border: "none", fontWeight: 600, cursor: "pointer" }}>
                      {cfgBusy ? "Saving..." : "Save Country Config"}
                    </button>
                  </div>
                </form>

                <div style={{ display: "grid", gap: 8 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Configured Country Overrides</div>
                  {payoutConfigs.length === 0 ? (
                    <div style={{ background: "#FFFFFF", padding: 14, borderRadius: 12, border: "1px solid #E5E7EB", fontSize: 13 }}>
                      No custom country overrides saved yet (default platform rules apply).
                    </div>
                  ) : (
                    payoutConfigs.map((cfg) => (
                      <div key={cfg.country_code} style={{ background: "#FFFFFF", padding: 14, borderRadius: 12, border: "1px solid #E5E7EB", fontSize: 13 }}>
                        <strong>{cfg.country_code}</strong> · Bank: {cfg.bank_transfer_status} · M-Pesa: {cfg.mpesa_status}
                        {cfg.mpesa_operator ? ` (${cfg.mpesa_operator} ${cfg.mpesa_calling_code})` : ""} · USDT: {cfg.usdt_status}
                        {cfg.operational_notes ? <div style={{ color: "#6B7280", marginTop: 4 }}>{cfg.operational_notes}</div> : null}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === "contributions" && (
              <div style={{ display: "grid", gap: 10 }}>
                <div style={{ fontSize: 13, color: "#6B7280" }}>
                  Voluntary platform contributions are tracked separately from provider payouts and service bookings.
                </div>
                {contributions.length === 0 ? (
                  <div style={{ background: "#FFFFFF", padding: 16, borderRadius: 12 }}>No voluntary contributions recorded.</div>
                ) : (
                  contributions.map((c) => (
                    <div key={c.id} style={{ background: "#FFFFFF", padding: 16, borderRadius: 12, border: "1px solid #E5E7EB" }}>
                      <strong>{c.user_email}</strong> · ${c.amount_usd} {c.currency} · {c.contribution_type} · <span>{c.status}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "interventions" && (
              <div style={{ display: "grid", gap: 10 }}>
                {interventions.length === 0 && <div style={{ background: "#FFFFFF", padding: 16, borderRadius: 12 }}>No intervention requests.</div>}
                {interventions.map((i) => (
                  <div key={i.id} style={{ background: "#FFFFFF", padding: 16, borderRadius: 12, border: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                    <div>
                      <strong>{i.order_title}</strong> ({i.provider_name}) · ${i.amount_usd} · {i.status}
                      <div style={{ fontSize: 13, color: "#52525B", marginTop: 4 }}>{i.reason}</div>
                    </div>
                    {i.status === "OPEN" && (
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`${API_BASE}/v2/staff/interventions/${i.id}/resolve/`, {
                              method: "POST",
                              headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                              body: JSON.stringify({ decision: "RESOLVED_RELEASE" }),
                            });
                            loadPortal(token);
                          }}
                          style={{ padding: "6px 12px", borderRadius: 8, background: "#06452F", color: "#FFFFFF", border: "none", cursor: "pointer" }}
                        >
                          Release to Provider
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`${API_BASE}/v2/staff/interventions/${i.id}/resolve/`, {
                              method: "POST",
                              headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                              body: JSON.stringify({ decision: "RESOLVED_REFUND" }),
                            });
                            loadPortal(token);
                          }}
                          style={{ padding: "6px 12px", borderRadius: 8, background: "#991B1B", color: "#FFFFFF", border: "none", cursor: "pointer" }}
                        >
                          Refund Customer
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === "disputes" && (
              <div style={{ display: "grid", gap: 14 }}>
                <div style={{ background: "#F9FAFB", padding: 14, borderRadius: 12, border: "1px solid #E5E7EB", fontSize: 13, color: "#4B5563" }}>
                  <strong>Dispute mediation policy:</strong> New bookings use direct customer-to-provider payments (mediated without platform escrow). Legacy platform-held bookings retain historical settlement controls.
                </div>
                {disputes.length === 0 && (
                  <div style={{ background: "#FFFFFF", padding: 16, borderRadius: 12, border: "1px solid #E5E7EB" }}>
                    No Link Learn disputes recorded.
                  </div>
                )}
                {disputes.map((d) => {
                  const isDirect = !d.settlement_status || d.settlement_status === "DIRECT" || d.settlement_status === "NONE";
                  return (
                    <div key={d.id} style={{ background: "#FFFFFF", padding: 16, borderRadius: 12, border: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <strong>{d.offer_title}</strong>
                          <span style={{ fontSize: 12, color: "#6B7280" }}>(Booking #{d.booking_id})</span>
                          <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 999, background: isDirect ? "#EFF6FF" : "#FEF3C7", color: isDirect ? "#1D4ED8" : "#92400E", fontWeight: 600 }}>
                            {isDirect ? "Direct-payment mediation" : `Historical settlement (${d.settlement_status})`}
                          </span>
                        </div>
                        <div style={{ fontSize: 13, color: "#6B7280", marginTop: 4 }}>
                          Opened by {d.opened_by_email} · Status: {d.dispute_status}
                        </div>
                        <div style={{ fontSize: 13, color: "#374151", marginTop: 4 }}>{d.reason}</div>
                      </div>
                      {!d.resolved_at && (
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`${API_BASE}/v2/staff/disputes/${d.id}/resolve/`, {
                                method: "POST",
                                headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                                body: JSON.stringify({ decision: "RESOLVED_TEACHER" }),
                              });
                              loadPortal(token);
                            }}
                            style={{ padding: "8px 12px", borderRadius: 8, background: "#06452F", color: "#FFFFFF", border: "none", fontWeight: 600, cursor: "pointer" }}
                          >
                            Resolve for Teacher
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`${API_BASE}/v2/staff/disputes/${d.id}/resolve/`, {
                                method: "POST",
                                headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
                                body: JSON.stringify({ decision: "RESOLVED_STUDENT" }),
                              });
                              loadPortal(token);
                            }}
                            style={{ padding: "8px 12px", borderRadius: 8, background: "#991B1B", color: "#FFFFFF", border: "none", fontWeight: 600, cursor: "pointer" }}
                          >
                            Resolve for Student
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "settings" && settingsData && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
                {Object.entries(settingsData).map(([k, v]) => {
                  const labels: Record<string, { title: string; desc: string }> = {
                    FREE_MARKETPLACE_DIRECT_PAYMENTS: {
                      title: "Free marketplace (direct payments)",
                      desc: "0% commission; customers and providers settle directly.",
                    },
                    STRIPE_CONNECT_ENABLED: {
                      title: "Stripe Connect payouts",
                      desc: "Automated provider payout onboarding & transfers.",
                    },
                    CONTRIBUTIONS_LIVE_ENABLED: {
                      title: "Live voluntary contributions",
                      desc: "Accept live Stripe contributions on /support-us.",
                    },
                    ENABLE_LINK_LEARN: {
                      title: "Link Learn division",
                      desc: "Public teacher discovery and online classroom.",
                    },
                    ENABLE_LINK_REQUESTS: {
                      title: "Link Requests division",
                      desc: "Custom service requests and direct proposals.",
                    },
                    CHILD_BOOKINGS_ENABLED: {
                      title: "Child learner bookings",
                      desc: "Parent-managed child profiles and safeguarded lessons.",
                    },
                  };
                  const meta = labels[k];
                  const title = meta?.title || k.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
                  const formattedValue = typeof v === "boolean" ? (v ? "Enabled" : "Disabled") : String(v);
                  return (
                    <div key={k} style={{ background: "#FFFFFF", padding: 16, borderRadius: 12, border: "1px solid #E5E7EB", display: "grid", gap: 4 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>{title}</div>
                      {meta?.desc && <div style={{ fontSize: 12, color: "#6B7280" }}>{meta.desc}</div>}
                      <div style={{ fontSize: 15, fontWeight: 700, marginTop: 6, color: v === true ? "#065F46" : v === false ? "#6B7280" : "#111827" }}>
                        {formattedValue}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "audit" && (
              <div style={{ display: "grid", gap: 8 }}>
                {auditLogs.map((a) => (
                  <div key={a.id} style={{ background: "#FFFFFF", padding: 12, borderRadius: 10, border: "1px solid #E5E7EB", fontSize: 13 }}>
                    <strong>{a.event_type}</strong> · {a.actor_email} · {new Date(a.created_at).toLocaleString()}
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
