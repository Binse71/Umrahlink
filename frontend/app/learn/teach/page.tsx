"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Globe, ShieldCheck, Wallet } from "lucide-react";
import { useEffect } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getStoredUser } from "@/lib/auth-client";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import { withLocale } from "@/lib/i18n";
import styles from "../learn.module.css";

export default function TeachWithLinkLearnPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  useEffect(() => {
    const user = getStoredUser();
    if (user?.capabilities?.approved_divisions?.includes("LEARN")) {
      router.replace("/dashboard/learn/teacher");
    }
  }, [router]);

  if (!ENABLE_LINK_LEARN) {
    return (
      <div className={styles.page}>
        <AppTopNav />
        <main className={styles.section}>
          <div className="ul-container">
            <div className={styles.emptyEditorial}>
              <h1 className={styles.sectionTitle}>{t("Link Learn is opening soon", "قسم لينك للتعلّم سيُفتَح قريباً")}</h1>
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
      <main>
        <section className={styles.hero}>
          <div className="ul-container">
            <div className={styles.heroGrid}>
              <div>
                <span className={styles.eyebrow}>{t("TEACH ON LINK LEARN", "درّس في لينك للتعلّم")}</span>
                <h1 className={styles.heroTitle}>
                  {t("Share your knowledge. Shape someone's future.", "شارك علمك. واصنع أثراً في حياة متعلم.")}
                </h1>
                <p className={styles.heroLead}>
                  {t(
                    "Teach the subjects you love, choose your schedule and connect with learners around the world.",
                    "درّس المواد التي تتقنها، واختر جدولك بنفسك، وتواصل مع طلاب حول العالم."
                  )}
                </p>
                <div className={styles.heroActions}>
                  <Link href="/learn/apply" className={styles.btnPrimary}>
                    {t("Apply to teach", "قدّم بطلب للتدريس")}
                  </Link>
                  <Link href="/dashboard/learn/teacher" className={styles.btnSecondary}>
                    {t("Teacher dashboard", "لوحة المعلم")}
                  </Link>
                </div>
              </div>
              <div className={styles.heroMedia}>
                <Image
                  src="/images/learn/learn-recruit.jpg"
                  alt={t("Online educator preparing lesson materials in a sunlit study", "معلم يحضّر مواد الدرس عبر الإنترنت في مكتب هادئ")}
                  width={1200}
                  height={900}
                  priority
                  className={styles.heroImg}
                />
              </div>
            </div>
          </div>
        </section>

        <section className={styles.sectionSoft}>
          <div className="ul-container">
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>{t("Transparent terms for educators", "شروط واضحة وعادلة للمعلمين")}</h2>
              <p className={styles.sectionLead}>
                {t(
                  "Every application undergoes manual verification. International participation depends on supported countries and applicable requirements.",
                  "تخضع جميع الطلبات للمراجعة اليدوية، وتعتمد المشاركة الدولية على الدول المدعومة والمتطلبات النظامية."
                )}
              </p>
            </div>

            <div className={styles.stepsGrid}>
              <div className={styles.stepCard}>
                <Wallet size={22} color="#06452F" aria-hidden="true" />
                <h3 className={styles.stepTitle} style={{ marginTop: 12 }}>
                  {t("Keep 92% of your service price", "احتفظ بنسبة 92% من سعر الدرس")}
                </h3>
                <p className={styles.stepBody}>
                  {t(
                    "Set your own prices for individual lessons and packages with 0% platform commission. Students and teachers arrange payment directly.",
                    "حدّد أسعارك للدروس الفردية والباقات بعمولة منصة 0% وترتيب الدفع مباشرة بين الطالب والمعلم."
                  )}
                </p>
              </div>

              <div className={styles.stepCard}>
                <Globe size={22} color="#06452F" aria-hidden="true" />
                <h3 className={styles.stepTitle} style={{ marginTop: 12 }}>
                  {t("Manage your own schedule", "أدر جدولك وأوقاتك بحرية")}
                </h3>
                <p className={styles.stepBody}>
                  {t(
                    "Define weekly recurring hours in your timezone, block holidays, and review lesson requests manually before accepting.",
                    "حدّد ساعات عملك الأسبوعية حسب منطقتك الزمنية، وأغلق أيام الإجازات، وراجع طلبات الدروس قبل قبولها."
                  )}
                </p>
              </div>

              <div className={styles.stepCard}>
                <ShieldCheck size={22} color="#06452F" aria-hidden="true" />
                <h3 className={styles.stepTitle} style={{ marginTop: 12 }}>
                  {t("Manual verification & 2FA security", "توثيق يدوي وحماية ثنائية")}
                </h3>
                <p className={styles.stepBody}>
                  {t(
                    "Protected document uploads, mandatory two-factor authentication, and manual staff approval protect teachers and learners. Approval is not instant and student volume is not guaranteed.",
                    "رفع مستندات محمي ومصادقة ثنائية إلزامية ومراجعة يدوية لحماية المعلمين والطلاب. الاعتماد ليس فورياً ولا نضمن عدداً محدداً من الطلاب."
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className="ul-container">
            <div className={styles.compactEmpty}>
              <div>
                <h2 className={styles.categoryTitle}>{t("Already have an Umrah Link account?", "هل لديك حساب في عمرة لينك مسبقاً؟")}</h2>
                <p className={styles.categoryDesc}>
                  {t(
                    "Sign in with your existing Umrah Link account and apply for Link Learn without creating a duplicate account",
                    "سجّل الدخول بحسابك الحالي في عمرة لينك وقدّم لعضوية لينك للتعلّم دون إنشاء حساب مكرر"
                  )}
                </p>
              </div>
              <div className={styles.heroActions}>
                <Link href="/signin?next=/learn/apply" className={styles.btnSecondary}>
                  {t("Sign in to apply", "سجّل الدخول للتقديم")}
                </Link>
                <Link href="/learn/apply" className={styles.btnPrimary}>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  {t("Start new application", "ابدأ طلباً جديداً")}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
