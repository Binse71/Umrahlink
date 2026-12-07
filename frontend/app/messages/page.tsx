"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, MessageSquare, Search, Send } from "lucide-react";
import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import ws from "@/components/workspace/workspace.module.css";
import {
  Booking,
  BookingThread,
  ChatMessage,
  createThread,
  getErrorMessage,
  getMe,
  listMessages,
  listMyBookings,
  listThreads,
  markThreadMessagesRead,
  sendMessage,
} from "@/lib/api";
import { buildSignInUrl, getAuthToken, setStoredUser } from "@/lib/auth-client";
import { resolveBookingDisplayReference } from "@/lib/booking-reference";
import { withLocale } from "@/lib/i18n";
import { isSafeInternalPath, withReturnTo } from "@/lib/navigation";

type DivisionFilter = "ALL" | "UMRAH" | "LEARN" | "REQUESTS";

function MessagesInboxContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = (enText: string, arText: string) => withLocale(locale, enText, arText);

  const bookingFromQuery = useMemo(() => Number.parseInt(searchParams.get("booking") ?? "", 10), [searchParams]);
  const threadFromQuery = useMemo(() => Number.parseInt(searchParams.get("thread") ?? "", 10), [searchParams]);
  const rawReturnTo = searchParams.get("returnTo") || searchParams.get("from");
  const returnHref = isSafeInternalPath(rawReturnTo) && rawReturnTo.split("?")[0] !== "/messages" ? rawReturnTo : null;

  const [viewerId, setViewerId] = useState<number | null>(null);
  const [threads, setThreads] = useState<BookingThread[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<DivisionFilter>("ALL");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [openingBookingId, setOpeningBookingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  async function loadInbox(silent = false) {
    if (!silent) setLoading(true);
    try {
      const token = getAuthToken();
      if (!token) {
        router.replace(buildSignInUrl());
        return;
      }
      const [me, threadRes, bookingRes] = await Promise.all([
        getMe(token),
        listThreads(token),
        listMyBookings(token),
      ]);
      setStoredUser(me);
      setViewerId(me.id);
      setThreads(threadRes.results);
      setBookings(bookingRes.results);

      if (!Number.isNaN(threadFromQuery) && threadRes.results.some((th) => th.id === threadFromQuery)) {
        setSelectedThreadId(threadFromQuery);
      } else if (!selectedThreadId && threadRes.results.length > 0 && typeof window !== "undefined" && window.innerWidth >= 900) {
        setSelectedThreadId(threadRes.results[0].id);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    void loadInbox(false);
    const interval = window.setInterval(() => void loadInbox(true), 10000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedThreadId) {
      setMessages([]);
      return;
    }
    const token = getAuthToken();
    if (!token) return;
    let active = true;
    async function loadThreadMsgs() {
      try {
        const res = await listMessages(token!, selectedThreadId!);
        if (!active) return;
        setMessages(res.results);
        await markThreadMessagesRead(token!, selectedThreadId!).catch(() => {});
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      }
    }
    void loadThreadMsgs();
    const timer = window.setInterval(() => void loadThreadMsgs(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [selectedThreadId]);

  async function handleStartBookingChat(bookingId: number) {
    const token = getAuthToken();
    if (!token) return;
    setOpeningBookingId(bookingId);
    setError(null);
    try {
      const thread = await createThread(token, bookingId);
      await loadInbox(true);
      setSelectedThreadId(thread.id);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setOpeningBookingId(null);
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    const token = getAuthToken();
    if (!body || !selectedThreadId || !token) return;
    setSending(true);
    setError(null);
    try {
      const created = await sendMessage(token, { thread: selectedThreadId, body });
      setMessages((prev) => [...prev, created]);
      setDraft("");
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  }

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((th) => {
      if (divisionFilter !== "ALL" && divisionFilter !== "UMRAH") return false;
      if (!q) return true;
      return (
        th.provider_name.toLowerCase().includes(q) ||
        th.booking_reference.toLowerCase().includes(q)
      );
    });
  }, [threads, searchQuery, divisionFilter]);

  const activeThread = useMemo(
    () => threads.find((th) => th.id === selectedThreadId) ?? null,
    [threads, selectedThreadId]
  );

  const eligibleUnopenedBookings = useMemo(() => {
    const existingBookingIds = new Set(threads.map((th) => th.booking));
    return bookings.filter(
      (b) =>
        !existingBookingIds.has(b.id) &&
        !["CANCELLED", "REJECTED"].includes(b.status) &&
        (b.pricing_policy_version === "v3_free_direct"
          ? b.status !== "REQUESTED"
          : ["PAID", "HELD", "RELEASED"].includes(b.escrow_status))
    );
  }, [bookings, threads]);

  return (
    <div className={ws.wsShell} dir={locale === "ar" ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={ws.wsMain}>
        <div style={{ marginBottom: 20 }}>
          <h1 className={ws.wsTitle}>{t("Messages", "الرسائل")}</h1>
          <p className={ws.wsSubtitle}>
            {t(
              "Communicate directly with customers and service providers after booking confirmation.",
              "تواصل مباشرة مع العملاء ومقدمي الخدمات بعد تأكيد الحجز."
            )}
          </p>
        </div>

        {error ? <div className={ws.wsAlertError}>{error}</div> : null}

        {bookingFromQuery && !Number.isNaN(bookingFromQuery) ? (
          <div className={ws.wsCardCompact} style={{ marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <span style={{ fontSize: 14 }}>
              {t("Open conversation for booking", "فتح محادثة للحجز")} #{bookingFromQuery}
            </span>
            <button
              type="button"
              className={ws.wsBtnPrimary}
              style={{ minHeight: 40, padding: "8px 16px" }}
              disabled={openingBookingId === bookingFromQuery}
              onClick={() => void handleStartBookingChat(bookingFromQuery)}
            >
              {openingBookingId === bookingFromQuery ? t("Opening...", "جاري الفتح...") : t("Open conversation", "فتح المحادثة")}
            </button>
          </div>
        ) : null}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(280px, 340px) minmax(0, 1fr)",
            gap: 20,
            alignItems: "stretch",
            minHeight: 540,
          }}
        >
          {/* Left Conversation Sidebar */}
          <aside className={ws.wsCardCompact} style={{ display: "flex", flexDirection: "column", gap: 12, padding: 16 }}>
            <div style={{ position: "relative" }}>
              <Search size={15} style={{ position: "absolute", top: 16, insetInlineStart: 12, color: "#6b7280" }} />
              <input
                type="search"
                className={ws.wsInput}
                style={{ paddingInlineStart: 36 }}
                placeholder={t("Search conversations...", "ابحث في المحادثات...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {(
                [
                  { id: "ALL", label: t("All", "الكل") },
                  { id: "UMRAH", label: t("Umrah", "العمرة") },
                  { id: "LEARN", label: t("Learn", "التعلّم") },
                  { id: "REQUESTS", label: t("Requests", "الطلبات") },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setDivisionFilter(pill.id)}
                  className={`${ws.wsTab} ${divisionFilter === pill.id ? ws.wsTabActive : ""}`}
                  style={{ fontSize: 12, padding: "6px 10px" }}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {loading ? (
              <div style={{ fontSize: 13, color: "#6b7280", padding: 12 }}>{t("Loading conversations...", "جاري تحميل المحادثات...")}</div>
            ) : filteredThreads.length === 0 ? (
              <div style={{ fontSize: 13, color: "#6b7280", padding: 12 }}>
                {divisionFilter === "LEARN" ? (
                  <span>
                    {t("Lesson chats are accessed inside each confirmed lesson.", "تتوفر محادثات الدروس داخل صفحة كل درس مؤكد.")}{" "}
                    <Link href="/learn/bookings" style={{ color: "#06452f", fontWeight: 600 }}>
                      {t("My lessons →", "دروسي ←")}
                    </Link>
                  </span>
                ) : divisionFilter === "REQUESTS" ? (
                  <span>
                    {t("Project chats are inside each active project workspace.", "تتوفر محادثات المشاريع داخل مساحة كل مشروع.")}{" "}
                    <Link href="/bookings?division=REQUESTS" style={{ color: "#06452f", fontWeight: 600 }}>
                      {t("My projects →", "مشاريعي ←")}
                    </Link>
                  </span>
                ) : (
                  t("No conversations yet.", "لا توجد محادثات بعد.")
                )}
              </div>
            ) : (
              <div style={{ display: "grid", gap: 6, overflowY: "auto" }}>
                {filteredThreads.map((th) => {
                  const active = th.id === selectedThreadId;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setSelectedThreadId(th.id)}
                      style={{
                        textAlign: "start",
                        padding: "12px 14px",
                        borderRadius: 10,
                        border: active ? "1px solid #06452f" : "1px solid #e5e7eb",
                        background: active ? "#eef5f1" : "#ffffff",
                        cursor: "pointer",
                        display: "grid",
                        gap: 4,
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: 14, color: "#1d1d1f" }}>{th.provider_name}</div>
                      <div style={{ fontSize: 12, color: "#6b7280" }}>
                        {th.booking_reference} · {th.is_closed ? t("Closed", "مغلقة") : t("Active", "نشطة")}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {eligibleUnopenedBookings.length > 0 ? (
              <div style={{ borderTop: "1px solid #e5e7eb", paddingTop: 12, display: "grid", gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#6b7280" }}>
                  {t("Confirmed bookings ready to message", "حجوزات مؤكدة جاهزة للمراسلة")}
                </div>
                {eligibleUnopenedBookings.slice(0, 4).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={ws.wsBtnSecondary}
                    style={{ minHeight: 38, justifyContent: "space-between", fontSize: 12, padding: "6px 10px" }}
                    disabled={openingBookingId === b.id}
                    onClick={() => void handleStartBookingChat(b.id)}
                  >
                    <span>{b.service_title} ({resolveBookingDisplayReference(b)})</span>
                    <span>{openingBookingId === b.id ? "..." : t("Start", "بدء")}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </aside>

          {/* Right Active Conversation Pane */}
          <section className={ws.wsCard} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 20, minHeight: 520 }}>
            {!activeThread ? (
              <div style={{ margin: "auto", textAlign: "center", maxWidth: 360, color: "#6b7280" }}>
                <MessageSquare size={28} style={{ color: "#06452f", marginBottom: 10 }} />
                <div style={{ fontWeight: 600, fontSize: 16, color: "#1d1d1f", marginBottom: 6 }}>
                  {t("Select a conversation", "اختر محادثة")}
                </div>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
                  {t(
                    "Choose a thread from the left or open chat from any confirmed booking.",
                    "اختر محادثة من القائمة أو ابدأ محادثة من أي حجز مؤكد."
                  )}
                </p>
              </div>
            ) : (
              <>
                <div style={{ borderBottom: "1px solid #e5e7eb", paddingBottom: 12, marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{activeThread.provider_name}</div>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>{activeThread.booking_reference}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={ws.wsBtnSecondary}
                      style={{ minHeight: 38, padding: "6px 12px" }}
                      onClick={() => setSelectedThreadId(null)}
                    >
                      <ArrowLeft size={14} /> {t("All conversations", "كل المحادثات")}
                    </button>
                    {returnHref && (
                      <Link href={returnHref} className={ws.wsBtnSecondary} style={{ minHeight: 38, padding: "6px 12px" }}>
                        {t("Return", "العودة للأصل")}
                      </Link>
                    )}
                    <Link
                      href={withReturnTo(`/bookings/${activeThread.booking}`, `/messages?thread=${activeThread.id}`)}
                      className={ws.wsBtnSecondary}
                      style={{ minHeight: 38, padding: "6px 12px" }}
                    >
                      {t("View booking", "عرض الحجز")}
                    </Link>
                  </div>
                </div>

                <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, padding: "6px 2px", maxHeight: 360 }}>
                  {messages.length === 0 ? (
                    <div style={{ fontSize: 13, color: "#6b7280", margin: "auto" }}>
                      {t("No messages yet. Introduce yourself and confirm service details.", "لا توجد رسائل بعد. ابدأ بالتعريف وتنسيق تفاصيل الخدمة.")}
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMine = viewerId !== null && m.sender === viewerId;
                      return (
                        <div
                          key={m.id}
                          style={{
                            alignSelf: isMine ? "flex-end" : "flex-start",
                            maxWidth: "78%",
                            background: isMine ? "#06452f" : "#f3f4f6",
                            color: isMine ? "#ffffff" : "#1d1d1f",
                            padding: "10px 14px",
                            borderRadius: 14,
                            fontSize: 14,
                            lineHeight: 1.5,
                          }}
                        >
                          <div style={{ fontSize: 11, opacity: 0.78, marginBottom: 3 }}>{m.sender_name}</div>
                          <div>{m.body}</div>
                          <div style={{ fontSize: 11, opacity: 0.7, marginTop: 4, textAlign: "end" }}>
                            {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                <form onSubmit={handleSend} style={{ borderTop: "1px solid #e5e7eb", paddingTop: 12, marginTop: 12, display: "flex", gap: 10 }}>
                  <input
                    type="text"
                    className={ws.wsInput}
                    placeholder={activeThread.is_closed ? t("Conversation closed", "المحادثة مغلقة") : t("Write a message...", "اكتب رسالة...")}
                    disabled={activeThread.is_closed || sending}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={activeThread.is_closed || sending || !draft.trim()}
                    className={ws.wsBtnPrimary}
                  >
                    <Send size={15} />
                    <span>{sending ? t("Sending...", "جاري الإرسال...") : t("Send", "إرسال")}</span>
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#f5f5f7" }} />}>
      <MessagesInboxContent />
    </Suspense>
  );
}
