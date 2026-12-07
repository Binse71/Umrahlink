"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken } from "@/lib/auth-client";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath } from "@/lib/navigation";
import {
  LearnTeacherDetail,
  PublicAvailabilitySlot,
  bookLessonWithPackage,
  createLearnBooking,
  createLearnPackagePurchase,
  fetchLearnTeacherById,
  fetchPublicTeacherAvailability,
  initiateLearnPackageCheckout,
} from "@/lib/learn-api";
import styles from "../../learn.module.css";

export default function LearnTeacherProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const activePackageId = searchParams.get("package_id") ? Number(searchParams.get("package_id")) : null;
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const isArabic = locale === "ar";

  const [teacher, setTeacher] = useState<LearnTeacherDetail | null>(null);
  const [slots, setSlots] = useState<PublicAvailabilitySlot[]>([]);
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(null);
  const [selectedSlotUtc, setSelectedSlotUtc] = useState<string>("");
  const [learningGoal, setLearningGoal] = useState<string>("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!ENABLE_LINK_LEARN || !params?.id) return;
    let active = true;
    setLoading(true);
    setErrorMsg("");

    const viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    Promise.all([
      fetchLearnTeacherById(params.id),
      fetchPublicTeacherAvailability(params.id, viewerTz).catch(() => ({ slots: [] })),
    ])
      .then(([data, avail]) => {
        if (active) {
          setTeacher(data);
          setSlots(avail.slots || []);
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err instanceof Error ? err.message : "Teacher not found");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params?.id]);

  if (!ENABLE_LINK_LEARN) {
    return (
      <div className={styles.page}>
        <AppTopNav />
        <main className={styles.section}>
          <div className="ul-container">
            <div className={styles.emptyBox}>
              <h1 className={styles.sectionTitle}>{t("Link Learn is launching soon", "قسم لينك للتعلّم سيُفتَح قريباً")}</h1>
            </div>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <AppTopNav />

      <main className={styles.section}>
        <div className="ul-container">
          <div style={{ marginBottom: 24 }}>
            <Link href={resolveReturnPath(searchParams, "/learn/teachers", "/learn", `/learn/teachers/${params?.id || ""}`)} className={styles.btnSecondary}>
              {t("Back to teachers", "العودة إلى قائمة المعلمين")}
            </Link>
          </div>

          {loading ? (
            <div className={styles.emptyBox}>
              <p className={styles.sectionLead}>{t("Loading teacher profile", "جاري تحميل ملف المعلم")}</p>
            </div>
          ) : errorMsg || !teacher ? (
            <div className={styles.emptyBox}>
              <h1 className={styles.sectionTitle}>{t("Teacher profile unavailable", "ملف المعلم غير متاح")}</h1>
              <p className={styles.sectionLead}>{errorMsg}</p>
            </div>
          ) : (
            <>
              <div className={styles.profileLayout}>
                <div>
                  <div className={styles.teacherMiniTop} style={{ marginBottom: 24 }}>
                    <Image
                      src={teacher.photo_url || "/images/learn/hero-learn.jpg"}
                      alt={teacher.display_name}
                      width={240}
                      height={240}
                      className={styles.cardPhoto}
                    />
                    <div>
                      <div className={styles.cardTitleRow}>
                        <h1 className={styles.sectionTitle} style={{ margin: 0 }}>
                          {teacher.display_name}
                        </h1>
                        {teacher.is_verified && (
                          <span className={styles.verifiedTag}>{t("Verified teacher", "معلم موثّق")}</span>
                        )}
                      </div>
                      {teacher.headline && <p className={styles.sectionLead}>{teacher.headline}</p>}
                      <p className={styles.metaText} style={{ marginTop: 8 }}>
                        {[
                          teacher.country,
                          `${teacher.years_experience} ${t("years experience", "سنوات خبرة")}`,
                          teacher.spoken_languages.length > 0
                            ? `${t("Languages", "اللغات")}: ${teacher.spoken_languages.join(", ")}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <div className={styles.tagRow}>
                        {teacher.subjects.map((s) => (
                          <span key={s.slug} className={styles.subjectTag} style={{ background: "#f5f5f7" }}>
                            {isArabic ? s.name_ar : s.name_en}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <section className={styles.profileSection}>
                    <h2 className={styles.categoryTitle}>{t("About", "نبذة عن المعلم")}</h2>
                    <p className={styles.faqA}>{teacher.bio || t("No biography provided yet", "لا توجد نبذة مضافة بعد")}</p>
                  </section>

                  {teacher.teaching_approach && (
                    <section className={styles.profileSection}>
                      <h2 className={styles.categoryTitle}>{t("Teaching approach", "منهجية التدريس")}</h2>
                      <p className={styles.faqA}>{teacher.teaching_approach}</p>
                    </section>
                  )}

                  <section className={styles.profileSection}>
                    <h2 className={styles.categoryTitle}>{t("Approved qualifications", "المؤهلات المعتمدة")}</h2>
                    {teacher.qualifications.length === 0 ? (
                      <p className={styles.faqA}>
                        {t("No public qualifications listed yet", "لا توجد مؤهلات منشورة بعد")}
                      </p>
                    ) : (
                      <ul className={styles.bulletList}>
                        {teacher.qualifications.map((q) => (
                          <li key={q.id} className={styles.bulletItem}>
                            {q.title}
                            {q.institution ? ` — ${q.institution}` : ""}
                            {q.year ? ` (${q.year})` : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className={styles.profileSection}>
                    <h2 className={styles.categoryTitle}>{t("Lesson offers & packages", "خيارات الدروس والباقات")}</h2>
                    {teacher.offers.length === 0 ? (
                      <p className={styles.faqA}>
                        {t("Lesson offers will be published soon", "ستُنشر خيارات الدروس قريباً")}
                      </p>
                    ) : (
                      <div className={styles.teacherList}>
                        {teacher.offers.map((offer) => (
                          <div key={offer.id} className={styles.offerRow} style={{ background: "#f5f5f7" }}>
                            <div>
                              <div className={styles.filterLabel}>
                                {offer.title}
                                {offer.is_trial ? ` (${t("Trial", "تجريبي")})` : ""}
                              </div>
                              <div className={styles.priceSub}>
                                {isArabic ? offer.category_name_ar : offer.category_name_en} · {offer.duration_minutes}{" "}
                                {t("min", "دقيقة")}
                                {offer.package_lessons_count
                                  ? ` · ${offer.package_lessons_count} ${t("lessons", "دروس")} (${t("No fixed expiration", "بدون انتهاء صلاحية")})`
                                  : ""}
                              </div>
                            </div>
                            <div className={styles.priceMain}>${offer.price_usd}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className={styles.profileSection}>
                    <h2 className={styles.categoryTitle}>{t("Availability & booking schedule", "الأوقات المتاحة والحجز")}</h2>
                    {slots.length === 0 ? (
                      <p className={styles.faqA}>
                        {t(
                          "No upcoming slots published yet.",
                          "لا توجد أوقات منشورة حالياً."
                        )}
                      </p>
                    ) : (
                      <div className={styles.chipsRow}>
                        {slots.slice(0, 6).map((slot) => (
                          <span key={slot.start_utc} className={styles.subjectTag}>
                            {new Date(slot.start_viewer).toLocaleString(isArabic ? "ar" : "en-US", {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className={styles.profileSection}>
                    <h2 className={styles.categoryTitle}>{t("Student reviews", "تقييمات الطلاب")}</h2>
                    <p className={styles.faqA}>
                      {teacher.total_reviews > 0 && teacher.rating_average
                        ? `${teacher.rating_average} / 5.0 (${teacher.total_reviews} ${t("reviews", "تقييم")})`
                        : t("No student reviews yet", "لا توجد تقييمات طلاب بعد")}
                    </p>
                  </section>

                  <section className={styles.profileSection} style={{ borderBottom: "none" }}>
                    <h2 className={styles.categoryTitle}>{t("Cancellation policy", "سياسة الإلغاء")}</h2>
                    <p className={styles.faqA}>{teacher.cancellation_policy}</p>
                  </section>
                </div>

                <aside className={styles.stickyBox} aria-label={t("Lesson booking summary", "ملخص حجز الدرس")}>
                  <div>
                    <div className={styles.priceSub}>{t("Starting lesson rate", "سعر الدرس يبدأ من")}</div>
                    <div className={styles.priceMain}>
                      {teacher.starting_price_usd ? `$${teacher.starting_price_usd}` : t("Trial available", "يتوفر درس تجريبي")}
                    </div>
                  </div>

                  {activePackageId ? (
                    <div style={{ padding: 10, borderRadius: 10, background: "#F5F5F7", fontSize: 13, color: "#06452F", fontWeight: 600 }}>
                      {t(`Booking using Package #${activePackageId}`, `الحجز باستخدام الباقة #${activePackageId}`)}
                    </div>
                  ) : (
                    <div>
                      <label className={styles.filterLabel} style={{ display: "block", marginBottom: 6 }}>
                        {t("Select lesson or package", "اختر الدرس أو الباقة")}
                      </label>
                      <select
                        value={selectedOfferId ?? teacher.offers[0]?.id ?? ""}
                        onChange={(e) => setSelectedOfferId(Number(e.target.value))}
                        style={{ width: "100%", padding: "9px 10px", borderRadius: 10, border: "1px solid #D1D5DB" }}
                      >
                        {teacher.offers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.title} — ${o.price_usd}
                            {o.is_trial ? ` (${t("Trial", "تجريبي")})` : ""}
                            {o.package_lessons_count && o.package_lessons_count > 1 ? ` (${o.package_lessons_count} ${t("lessons", "دروس")})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {(() => {
                    const activeOffer = teacher.offers.find((o) => o.id === (selectedOfferId ?? teacher.offers[0]?.id));
                    const isPackageOffer = !activePackageId && activeOffer && (activeOffer.package_lessons_count || 1) > 1;
                    return (
                      <>
                        {!isPackageOffer ? (
                          <>
                            <div>
                              <label className={styles.filterLabel} style={{ display: "block", marginBottom: 6 }}>
                                {t("Choose available time", "اختر الوقت المتاح")}
                              </label>
                              {slots.length === 0 ? (
                                <p className={styles.faqA} style={{ margin: 0 }}>
                                  {t("No available slots in the next 7 days.", "لا توجد أوقات متاحة خلال الأيام السبعة القادمة.")}
                                </p>
                              ) : (
                                <select
                                  value={selectedSlotUtc || slots[0]?.start_utc || ""}
                                  onChange={(e) => setSelectedSlotUtc(e.target.value)}
                                  style={{ width: "100%", padding: "9px 10px", borderRadius: 10, border: "1px solid #D1D5DB" }}
                                >
                                  {slots.slice(0, 14).map((slot) => (
                                    <option key={slot.start_utc} value={slot.start_utc}>
                                      {new Date(slot.start_viewer).toLocaleString(isArabic ? "ar" : "en-US", {
                                        weekday: "short",
                                        month: "short",
                                        day: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                            <div>
                              <label className={styles.filterLabel} style={{ display: "block", marginBottom: 6 }}>
                                {t("Learning goal (optional)", "هدف التعلم (اختياري)")}
                              </label>
                              <input
                                type="text"
                                value={learningGoal}
                                onChange={(e) => setLearningGoal(e.target.value)}
                                placeholder={t("e.g. Tajweed & Surah Al-Mulk", "مثال: التجويد وسورة الملك")}
                                style={{ width: "100%", padding: "9px 10px", borderRadius: 10, border: "1px solid #D1D5DB" }}
                              />
                            </div>
                          </>
                        ) : null}

                        {bookingFeedback ? (
                          <p style={{ margin: 0, fontSize: 13, color: "#06452F", fontWeight: 600 }}>{bookingFeedback}</p>
                        ) : null}

                        <button
                          type="button"
                          className={styles.btnPrimary}
                          disabled={bookingBusy || (!isPackageOffer && slots.length === 0)}
                          onClick={async () => {
                            const token = getAuthToken();
                            if (!token) {
                              router.push(`/signin?next=/learn/teachers/${teacher.id}`);
                              return;
                            }
                            setBookingBusy(true);
                            setBookingFeedback("");
                            try {
                              const viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
                              if (activePackageId) {
                                const slot = selectedSlotUtc || slots[0]?.start_utc;
                                await bookLessonWithPackage(token, activePackageId, {
                                  start_utc: slot,
                                  student_timezone: viewerTz,
                                  learning_goal: learningGoal,
                                });
                                setBookingFeedback(t("Lesson requested from package!", "تم طلب الدرس من الباقة!"));
                                router.push("/learn/bookings");
                              } else if (isPackageOffer && activeOffer) {
                                const pkg = await createLearnPackagePurchase(token, activeOffer.id);
                                if (pkg.payment_status === "DIRECT_PAYMENT" || pkg.pricing_policy_version === "v3_free_direct") {
                                  setBookingFeedback(t("Package request sent! Arrange payment directly with the teacher to activate.", "تم إرسال طلب الباقة! رتّب الدفع مباشرة مع المعلم لتفعيلها."));
                                  router.push("/learn/bookings");
                                } else {
                                  const chk = await initiateLearnPackageCheckout(token, pkg.id, "CARD");
                                  if (chk.checkout_url) {
                                    window.location.href = chk.checkout_url;
                                  } else {
                                    router.push("/learn/bookings");
                                  }
                                }
                              } else if (activeOffer) {
                                const slot = selectedSlotUtc || slots[0]?.start_utc;
                                await createLearnBooking(token, {
                                  offer_id: activeOffer.id,
                                  start_utc: slot,
                                  student_timezone: viewerTz,
                                  learning_goal: learningGoal,
                                });
                                setBookingFeedback(t("Booking request sent to teacher!", "تم إرسال طلب الحجز إلى المعلم!"));
                                router.push("/learn/bookings");
                              }
                            } catch (err) {
                              setBookingFeedback(err instanceof Error ? err.message : t("Booking failed.", "تعذر إرسال طلب الحجز."));
                            } finally {
                              setBookingBusy(false);
                            }
                          }}
                        >
                          {bookingBusy
                            ? t("Submitting...", "جارٍ الإرسال...")
                            : activePackageId
                              ? t("Book Credit from Package", "حجز حصة من الباقة")
                              : isPackageOffer
                                ? t("Request Package", "طلب الباقة")
                                : activeOffer?.is_trial
                                  ? Number(activeOffer.price_usd) === 0
                                    ? t("Request Free Trial", "طلب درس تجريبي مجاني")
                                    : t("Request Trial Lesson", "طلب درس تجريبي")
                                  : t("Request Lesson", "طلب الدرس")}
                        </button>
                      </>
                    );
                  })()}
                </aside>
              </div>

              <div className={styles.mobileStickyBar}>
                <div>
                  <div className={styles.priceMain} style={{ fontSize: 18 }}>
                    {teacher.starting_price_usd ? `$${teacher.starting_price_usd}` : "Link Learn"}
                  </div>
                  <div className={styles.priceSub}>{t("Book online", "احجز عبر الإنترنت")}</div>
                </div>
                <Link href="/learn/bookings" className={styles.btnPrimary}>
                  {t("My Bookings", "حجوزاتي")}
                </Link>
              </div>
            </>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
