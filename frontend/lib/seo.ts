import type { Metadata } from "next";

export const SITE_ORIGIN = "https://linkumrah.com";

const HOME_TITLE = "Umrah Link | Connecting you to what matters";
const HOME_DESCRIPTION =
  "Pilgrimage support, personal learning and professional expertise — all in one trusted place";

/**
 * Public page metadata. `title` is the page name only; the root layout appends " | Umrah Link".
 * Canonicals are absolute and never include a query string.
 */
export function publicPageMetadata(page: { title: string; description: string; path: string }): Metadata {
  return {
    title: page.path === "/" ? { absolute: HOME_TITLE } : page.title,
    description: page.path === "/" ? HOME_DESCRIPTION : page.description,
    alternates: { canonical: absoluteCanonical(page.path) },
  };
}

/** Private and auth pages are kept out of the index and do not declare a canonical. */
export function privatePageMetadata(title: string): Metadata {
  return {
    title,
    description: `${title} on Umrah Link.`,
    robots: {
      index: false,
      follow: true,
      googleBot: {
        index: false,
        follow: true,
      },
    },
  };
}

export function absoluteCanonical(path: string): string {
  const withoutQuery = (path.split("?")[0] || "/").split("#")[0] || "/";
  if (withoutQuery === "/") return SITE_ORIGIN;
  const withSlash = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
  return `${SITE_ORIGIN}${withSlash.replace(/\/+$/, "")}`;
}

export function canonicalIdPath(prefix: string, id: string): string {
  const segment = id.split("/")[0]?.split("?")[0]?.split("#")[0] ?? "";
  if (!/^[1-9]\d*$/.test(segment)) return prefix;
  return `${prefix}/${segment}`;
}

export const publicMetadata = {
  home: publicPageMetadata({
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    path: "/",
  }),
  umrah: publicPageMetadata({
    title: "Umrah Services",
    description:
      "Trusted support for your spiritual journey in Makkah and Madinah, with verified providers and provider-set pricing.",
    path: "/umrah",
  }),
  marketplace: publicPageMetadata({
    title: "Umrah Marketplace",
    description: "Find the right support for your journey. Connect with trusted providers in Makkah and Madinah.",
    path: "/marketplace",
  }),
  learn: publicPageMetadata({
    title: "Link Learn",
    description:
      "Learn from verified teachers around the world. Personalised online lessons in Qur'an, Arabic, English and Islamic studies.",
    path: "/learn",
  }),
  teachers: publicPageMetadata({
    title: "Find a Teacher",
    description:
      "Find the right teacher for you. Browse approved Link Learn teachers by subject, price, language and rating.",
    path: "/learn/teachers",
  }),
  teach: publicPageMetadata({
    title: "Teach on Link Learn",
    description: "Teach the subjects you love, choose your schedule, and connect with learners around the world.",
    path: "/learn/teach",
  }),
  requests: publicPageMetadata({
    title: "Link Requests",
    description: "Find verified professionals worldwide in technology, design, writing and digital marketing.",
    path: "/requests",
  }),
  becomeProvider: publicPageMetadata({
    title: "Become a Provider",
    description:
      "Use one Umrah Link account to apply across Umrah Services, Link Learn and Link Requests. Each division is reviewed independently.",
    path: "/become-provider",
  }),
  guide: publicPageMetadata({
    title: "Help & Platform Guide",
    description:
      "Umrah Link connects you directly with independent providers across Umrah Services, Link Learn, and Link Requests.",
    path: "/guide",
  }),
  supportUs: publicPageMetadata({
    title: "Support Us",
    description:
      "Your voluntary contribution helps us maintain and improve Umrah Link, keeping the platform accessible to everyone.",
    path: "/support-us",
  }),
  terms: publicPageMetadata({
    title: "Terms of Service",
    description:
      "These Terms of Service govern your access to and use of Umrah Link. Using the platform means you agree to these Terms and the Privacy Policy.",
    path: "/terms",
  }),
  privacy: publicPageMetadata({
    title: "Privacy Policy",
    description:
      "How Umrah Link collects, uses, stores, and protects personal data across Umrah Services, Link Learn, and Link Requests.",
    path: "/privacy",
  }),
} as const;

function detailMetadata(page: { title: string; description: string; prefix: string; id: string }): Metadata {
  const path = canonicalIdPath(page.prefix, page.id);
  if (path === page.prefix) return privatePageMetadata(page.title);
  return publicPageMetadata({ title: page.title, description: page.description, path });
}

export function providerMetadata(id: string): Metadata {
  return detailMetadata({
    title: "Umrah Provider",
    description: "View a verified Umrah Link provider, including services, languages, and reviews.",
    prefix: "/providers",
    id,
  });
}

export function serviceMetadata(id: string): Metadata {
  return detailMetadata({
    title: "Umrah Service",
    description: "View an Umrah service, including the provider, location, duration, and what is included.",
    prefix: "/services",
    id,
  });
}

export function teacherMetadata(id: string): Metadata {
  return detailMetadata({
    title: "Teacher Profile",
    description: "View a verified Link Learn teacher, including subjects, lessons, and availability.",
    prefix: "/learn/teachers",
    id,
  });
}

export function requestProviderMetadata(id: string): Metadata {
  return detailMetadata({
    title: "Professional Profile",
    description: "View a verified Link Requests professional and the services they offer.",
    prefix: "/requests/providers",
    id,
  });
}

export function requestServiceMetadata(id: string): Metadata {
  return detailMetadata({
    title: "Professional Service",
    description:
      "View a Link Requests service from a verified professional in technology, design, writing, or digital marketing.",
    prefix: "/requests/services",
    id,
  });
}

export const privateMetadata = {
  signIn: privatePageMetadata("Sign in"),
  signUp: privatePageMetadata("Sign up"),
  account: privatePageMetadata("Account"),
  password: privatePageMetadata("Reset password"),
  dashboard: privatePageMetadata("Dashboard"),
  bookings: privatePageMetadata("Bookings"),
  messages: privatePageMetadata("Messages"),
  notifications: privatePageMetadata("Notifications"),
  settings: privatePageMetadata("Settings"),
  finances: privatePageMetadata("Finances"),
  disputes: privatePageMetadata("Disputes"),
  staff: privatePageMetadata("Staff portal"),
  admin: privatePageMetadata("Admin"),
  umrahApply: privatePageMetadata("Provider application"),
  learnApply: privatePageMetadata("Teacher application"),
  learnBookings: privatePageMetadata("Lesson bookings"),
  lesson: privatePageMetadata("Lesson"),
  payment: privatePageMetadata("Payment"),
  requestsApply: privatePageMetadata("Professional application"),
  requestOrder: privatePageMetadata("Project"),
} as const;

export const SITEMAP_PAGES: Array<{
  path: string;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
}> = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/umrah", changeFrequency: "weekly", priority: 0.9 },
  { path: "/marketplace", changeFrequency: "weekly", priority: 0.9 },
  { path: "/learn", changeFrequency: "weekly", priority: 0.9 },
  { path: "/learn/teachers", changeFrequency: "weekly", priority: 0.8 },
  { path: "/learn/teach", changeFrequency: "monthly", priority: 0.7 },
  { path: "/requests", changeFrequency: "weekly", priority: 0.9 },
  { path: "/become-provider", changeFrequency: "monthly", priority: 0.7 },
  { path: "/guide", changeFrequency: "monthly", priority: 0.5 },
  { path: "/support-us", changeFrequency: "monthly", priority: 0.4 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
];
