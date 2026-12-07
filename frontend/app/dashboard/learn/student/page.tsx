"use client";

import Link from "next/link";
import { BookOpen, Calendar, CheckCircle2, FileText, GraduationCap, Package, Users } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import {
  createLearnerProfile,
  fetchLearnerProfiles,
  fetchStudentWorkspace,
  submitHomework,
} from "@/lib/learn-api";
import styles from "../../../learn/learn.module.css";

type StudentTab = "overview" | "lessons" | "goals" | "homework" | "notes" | "packages" | "family";

export default function StudentLearningWorkspacePage() {
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const isArabic = locale === "ar";

  const [token, setToken] = useState<string | null>(null);
  const [tab, setTab] = useState<StudentTab>("overview");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [workspace, setWorkspace] = useState<any>(null);
  const [learners, setLearners] = useState<any[]>([]);
  const [hwDrafts, setHwDrafts] = useState<Record<number, string>>({});

  // Family learner form
  const [learnerName, setLearnerName] = useState("");
  const [learnerAgeGroup, setLearnerAgeGroup] = useState<"ADULT" | "CHILD">("CHILD");
  const [learnerBirthYear, setLearnerBirthYear] = useState("2015");
  const [guardianConsent, setGuardianConsent] = useState(false);

  const loadAll = useCallback(async (authToken: string) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [ws, lrns] = await Promise.all([
        fetchStudentWorkspace(authToken),
        fetchLearnerProfiles(authToken).catch(() => []),
      ]);
      setWorkspace(ws);
      setLearners(lrns);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to load learning workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const tk = getAuthToken();
    setToken(tk);
    if (tk) {
      loadAll(tk);
    } else {
      setLoading(false);
    }
  }, [loadAll]);

  async function handleHomeworkSubmit(homeworkId: number) {
    if (!token) return;
    const text = (hwDrafts[homeworkId] || "").trim();
    if (!text) return;
    setErrorMsg("");
    setStatusMsg("");
    try {
      await submitHomework(token, homeworkId, text);
      setStatusMsg(t("Homework submitted for teacher review.", "تم إرسال الواجب لمراجعة المعلم."));
      setHwDrafts((prev) => ({ ...prev, [homeworkId]: "" }));
      await loadAll(token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit homework.");
    }
  }

  async function handleAddLearner(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setErrorMsg("");
    setStatusMsg("");
    try {
      await createLearnerProfile(token, {
        display_name: learnerName.trim(),
        age_group: learnerAgeGroup,
        birth_year: learnerBirthYear ? Number(learnerBirthYear) : null,
        guardian_consent_accepted: guardianConsent,
      });
      setStatusMsg(t("Learner profile saved.", "تم حفظ ملف المتعلم."));
      setLearnerName("");
      setGuardianConsent(false);
      await loadAll(token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to save learner profile.");
    }
  }

  const bookings: any[] = workspace?.bookings || [];
  const packages: any[] = workspace?.packages || [];
  const goals: any[] = workspace?.goals || [];
  const homework: any[] = workspace?.homework || [];
  const resources: any[] = workspace?.resources || [];
  const notes: any[] = workspace?.notes || [];

  const navItems: { id: StudentTab; label: string; icon: any }[] = [
    { id: "overview", label: t("Overview", "نظرة عامة"), icon: GraduationCap },
    { id: "lessons", label: t("Lessons & History", "الدروس والسجل"), icon: Calendar },
    { id: "goals", label: t("Learning Goals", "أهداف التعلم"), icon: CheckCircle2 },
    { id: "homework", label: t("Homework", "الواجبات"), icon: BookOpen },
    { id: "notes", label: t("Feedback & Materials", "الملاحظات والمواد"), icon: FileText },
    { id: "packages", label: t("Packages & Credits", "الباقات والرصيد"), icon: Package },
    { id: "family", label: t("Family Profiles", "ملفات العائلة"), icon: Users },
  ];

  return (
    <div className={styles.page} dir={isArabic ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={styles.sectionCompact}>
        <div className="ul-container">
          <div className={styles.marketplaceHeader}>
            <div>
              <div style={{ marginBottom: 8 }}>
                <Link href="/dashboard/customer" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "#6b7280", textDecoration: "none" }}>
                  <span aria-hidden="true">{isArabic ? "›" : "‹"}</span>
                  <span>{t("Customer dashboard", "لوحة العميل")}</span>
                </Link>
              </div>
              <span className={styles.eyebrow}>{t("LINK LEARN STUDENT WORKSPACE", "مساحة الطالب في لينك للتعلّم")}</span>
              <h1 className={styles.marketplaceTitle}>{t("My Learning", "مساحة تعلمي")}</h1>
            </div>
            <div className={styles.heroActions}>
              <Link href="/learn/bookings" className={styles.btnSecondary}>
                {t("Manage Bookings", "إدارة الحجوزات")}
              </Link>
              <Link href="/learn/teachers" className={styles.btnPrimary}>
                {t("Find a Teacher", "ابحث عن معلم")}
              </Link>
            </div>
          </div>

          {!token ? (
            <div className={styles.noticeBanner}>
              {t("Please sign in to access your Link Learn student workspace.", "يرجى تسجيل الدخول للوصول إلى مساحة الطالب.")}{" "}
              <Link href="/signin" style={{ color: "#06452F", fontWeight: 700 }}>
                {t("Sign In", "تسجيل الدخول")}
              </Link>
            </div>
          ) : loading ? (
            <div className={styles.stepCard}>{t("Loading your learning workspace...", "جارٍ تحميل مساحة التعلم...")}</div>
          ) : (
            <>
              {errorMsg && <div className={styles.noticeBanner}>{errorMsg}</div>}
              {statusMsg && <div className={styles.noticeBanner} style={{ borderColor: "#86EFAC", color: "#06452F" }}>{statusMsg}</div>}

              <div className={styles.dashboardLayout}>
                <aside className={styles.dashboardSidebar}>
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`${styles.customSelectOption} ${tab === item.id ? styles.customSelectOptionActive : ""}`}
                        style={{ display: "flex", alignItems: "center", gap: 10 }}
                        onClick={() => setTab(item.id)}
                      >
                        <Icon size={16} aria-hidden="true" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </aside>

                <section style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  {tab === "overview" && (
                    <div className={styles.stepsGrid}>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("LESSONS", "الدروس")}</div>
                        <div className={styles.priceMain}>{bookings.length}</div>
                        <p className={styles.priceSub}>{t("Upcoming & historical", "القادمة والسابقة")}</p>
                      </div>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("ACTIVE GOALS", "الأهداف النشطة")}</div>
                        <div className={styles.priceMain}>{goals.filter((g) => g.status === "ACTIVE").length}</div>
                        <p className={styles.priceSub}>{t("Teacher-defined milestones", "أهداف محددة من المعلم")}</p>
                      </div>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("HOMEWORK", "الواجبات")}</div>
                        <div className={styles.priceMain}>{homework.filter((h) => h.status !== "APPROVED").length}</div>
                        <p className={styles.priceSub}>{t("Pending or in review", "قيد التنفيذ أو المراجعة")}</p>
                      </div>
                    </div>
                  )}

                  {tab === "lessons" && (
                    <div style={{ display: "grid", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>{t("Lessons & History", "الدروس والسجل")}</h2>
                      {bookings.length === 0 ? (
                        <p className={styles.metaText}>{t("No lessons booked yet.", "لا توجد دروس محجوزة بعد.")}</p>
                      ) : (
                        bookings.map((b) => (
                          <div key={b.id} className={styles.offerRow} style={{ flexWrap: "wrap", gap: 10 }}>
                            <div>
                              <div className={styles.filterLabel}>{b.offer_title_snapshot}</div>
                              <div className={styles.priceSub}>
                                {b.teacher_name} · {new Date(b.start_utc).toLocaleString()} · <strong>{b.booking_status}</strong>
                              </div>
                            </div>
                            {(b.booking_status === "CONFIRMED" || b.booking_status === "COMPLETED") && (
                              <Link href={`/learn/lessons/${b.id}`} className={styles.btnPrimary}>
                                {t("Open Classroom", "فتح الفصل")}
                              </Link>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {tab === "goals" && (
                    <div style={{ display: "grid", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>{t("Teacher-Defined Learning Goals", "أهداف التعلم المحددة من المعلم")}</h2>
                      {goals.length === 0 ? (
                        <p className={styles.metaText}>{t("No learning goals assigned yet.", "لم يقم المعلم بتعيين أهداف تعلم بعد.")}</p>
                      ) : (
                        goals.map((g) => (
                          <div key={g.id} className={styles.stepCard}>
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                              <strong>{g.title}</strong>
                              <span style={{ color: "#06452F", fontWeight: 700 }}>{g.progress_percent}% · {g.status}</span>
                            </div>
                            {g.description && <p className={styles.priceSub} style={{ marginTop: 6 }}>{g.description}</p>}
                            <div style={{ marginTop: 8, height: 6, borderRadius: 999, background: "#E5E7EB", overflow: "hidden" }}>
                              <div style={{ width: `${g.progress_percent}%`, height: "100%", background: "#06452F" }} />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {tab === "homework" && (
                    <div style={{ display: "grid", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>{t("Homework & Revisions", "الواجبات والمراجعات")}</h2>
                      {homework.length === 0 ? (
                        <p className={styles.metaText}>{t("No homework assigned yet.", "لا توجد واجبات معينة بعد.")}</p>
                      ) : (
                        homework.map((hw) => (
                          <div key={hw.id} className={styles.stepCard}>
                            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                              <strong>{hw.title}</strong>
                              <span style={{ fontSize: 12, fontWeight: 700, color: "#06452F" }}>{hw.status}</span>
                            </div>
                            <p className={styles.priceSub} style={{ marginTop: 6 }}>{hw.instructions}</p>
                            {hw.submissions?.length > 0 && (
                              <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: "#F5F5F7", fontSize: 13 }}>
                                <div><strong>{t("Latest Submission:", "آخر تسليم:")}</strong> {hw.submissions[0].submission_text}</div>
                                {hw.submissions[0].teacher_feedback && (
                                  <div style={{ marginTop: 4, color: "#06452F" }}>
                                    <strong>{t("Teacher Feedback:", "ملاحظات المعلم:")}</strong> {hw.submissions[0].teacher_feedback}
                                  </div>
                                )}
                              </div>
                            )}
                            {hw.status !== "APPROVED" && (
                              <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <input
                                  type="text"
                                  className={styles.input}
                                  placeholder={t("Write your homework response...", "اكتب إجابة الواجب...")}
                                  value={hwDrafts[hw.id] || ""}
                                  onChange={(e) => setHwDrafts((prev) => ({ ...prev, [hw.id]: e.target.value }))}
                                />
                                <button type="button" className={styles.btnPrimary} onClick={() => handleHomeworkSubmit(hw.id)}>
                                  {t("Submit", "إرسال")}
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {tab === "notes" && (
                    <div style={{ display: "grid", gap: 16 }}>
                      <h2 className={styles.categoryTitle}>{t("Teacher Feedback & Protected Materials", "ملاحظات المعلم والمواد المحمية")}</h2>
                      {notes.length === 0 ? (
                        <p className={styles.metaText}>{t("No student-visible lesson feedback yet.", "لا توجد ملاحظات دروس ظاهرة للطالب بعد.")}</p>
                      ) : (
                        notes.map((n) => (
                          <div key={n.id} className={styles.stepCard}>
                            <p style={{ margin: 0 }}>{n.content}</p>
                            <span className={styles.priceSub}>{new Date(n.created_at).toLocaleString()}</span>
                          </div>
                        ))
                      )}
                      <h3 className={styles.categoryTitle}>{t("Shared Learning Resources", "المواد التعليمية المشتركة")}</h3>
                      {resources.length === 0 ? (
                        <p className={styles.metaText}>{t("No learning materials shared yet.", "لم تتم مشاركة مواد تعليمية بعد.")}</p>
                      ) : (
                        resources.map((r) => (
                          <div key={r.id} className={styles.offerRow}>
                            <div>
                              <div className={styles.filterLabel}>{r.title}</div>
                              <div className={styles.priceSub}>{r.teacher_name} · {r.document_name}</div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {tab === "packages" && (
                    <div style={{ display: "grid", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>{t("Purchased Packages (No Fixed Expiration)", "الباقات المشتراة (بدون انتهاء صلاحية محدد)")}</h2>
                      {packages.length === 0 ? (
                        <p className={styles.metaText}>{t("No packages purchased yet.", "لا توجد باقات مشتراة بعد.")}</p>
                      ) : (
                        packages.map((p) => (
                          <div key={p.id} className={styles.offerRow} style={{ flexWrap: "wrap", gap: 10 }}>
                            <div>
                              <div className={styles.filterLabel}>{p.offer_title_snapshot}</div>
                              <div className={styles.priceSub}>
                                {p.teacher_name} · {t("Available:", "المتاح:")} {p.balances?.available ?? 0} / {p.total_lessons}
                              </div>
                            </div>
                            {p.status === "ACTIVE" && (p.balances?.available ?? 0) > 0 && (
                              <Link href={`/learn/teachers/${p.teacher_id}?package_id=${p.id}`} className={styles.btnPrimary}>
                                {t("Book Credit", "حجز حصة")}
                              </Link>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {tab === "family" && (
                    <div style={{ display: "grid", gap: 16 }}>
                      <div className={styles.noticeBanner}>
                        {t(
                          "Family Safeguarding Notice: Parent-managed child profiles can be prepared here. Live child bookings remain disabled until safeguarding verification and owner activation.",
                          "تنبيه حماية الأسرة: يمكنك إعداد ملفات الأبناء المدارة من ولي الأمر هنا. تظل حجوزات الأطفال المباشرة معطلة حتى استكمال التوثيق وموافقة المالك."
                        )}
                      </div>
                      <form onSubmit={handleAddLearner} className={styles.stepCard} style={{ display: "grid", gap: 12 }}>
                        <h3 className={styles.categoryTitle} style={{ margin: 0 }}>{t("Add Guardian-Managed Learner Profile", "إضافة ملف متعلم تحت إشراف ولي الأمر")}</h3>
                        <input
                          type="text"
                          required
                          className={styles.input}
                          placeholder={t("Learner display name", "الاسم المعروض للمتعلم")}
                          value={learnerName}
                          onChange={(e) => setLearnerName(e.target.value)}
                        />
                        <div className={styles.formGridBlock}>
                          <select className={styles.select} value={learnerAgeGroup} onChange={(e) => setLearnerAgeGroup(e.target.value as "ADULT" | "CHILD")}>
                            <option value="CHILD">{t("Child (Guardian-Managed)", "طفل (تحت إشراف ولي الأمر)")}</option>
                            <option value="ADULT">{t("Adult Learner", "متعلم بالغ")}</option>
                          </select>
                          <input
                            type="number"
                            className={styles.input}
                            placeholder={t("Birth year", "سنة الميلاد")}
                            value={learnerBirthYear}
                            onChange={(e) => setLearnerBirthYear(e.target.value)}
                          />
                        </div>
                        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                          <input type="checkbox" checked={guardianConsent} onChange={(e) => setGuardianConsent(e.target.checked)} />
                          {t("I confirm I am the parent or legal guardian and consent to supervised learning records.", "أقر بأنني ولي الأمر القانوني وأوافق على سجلات التعلم الخاضعة للإشراف.")}
                        </label>
                        <button type="submit" className={styles.btnPrimary}>{t("Save Learner Profile", "حفظ ملف المتعلم")}</button>
                      </form>
                      {learners.map((l) => (
                        <div key={l.id} className={styles.offerRow}>
                          <span><strong>{l.display_name}</strong> · {l.age_group}</span>
                          <span className={styles.priceSub}>{l.guardian_consent_accepted ? t("Guardian consent recorded", "موافقة ولي الأمر مسجلة") : ""}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
