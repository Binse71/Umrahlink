---
name: "Umrah Link 2.0"
description: "Restrained, premium light-mode design system for Umrah Link 2.0 across Umrah Services, Link Learn, and Link Requests in English (LTR) and Arabic (RTL)."
---

## Overview

Umrah Link 2.0 is a restrained, premium, light-mode web marketplace connecting Customers (including adult learners and parents) with verified Providers across three distinct divisions: **Umrah Services**, **Link Learn**, and **Link Requests**. Administration operates in a separate private portal.

The visual direction combines Apple editorial restraint, Airbnb marketplace discovery, Preply horizontal teacher listings, Stripe financial clarity, and Linear dashboard precision. It extends the existing web product with crisp surfaces, clear hierarchy, and transparent financial breakdowns.

## Original Assets

- **Primary logo:** `uploads/umrah-link-logo-ecaaaa.png` (relative from `components/`: `../uploads/umrah-link-logo-ecaaaa.png`; relative from `screens/<id>/`: `../../uploads/umrah-link-logo-ecaaaa.png`).
- Preserve proportions, lettering, and colors unchanged. Never redraw, recolor, distort, mirror in RTL, or generate a replacement logo.

## Colors

The palette is strictly light-mode, anchored on pure white `#FFFFFF` primary surfaces, soft grey `#F5F5F7` secondary grouping, graphite `#1D1D1F` main text, deep forest green `#06452F` primary brand/action, and sparse restrained gold `#C69A29` decorative accent.

- **Primary (`#06452F`):** Used for primary actions, active division indicators, and key brand emphasis, paired with `#FFFFFF` text (`on-primary`).
- **Accent (`#C69A29`):** Sparse decorative accent only. Never use `#C69A29` for small text on white backgrounds; use `accent-text` (`#5B4300`) on `accent-container` (`#FFEFD3`) when gold-toned text contrast is required.
- **Semantic Status:** Restrained accessible variants (`success`, `warning`, `error`, `info`) always paired with text labels and icons—never color alone.

```yaml
colors:
  surface: "#FFFFFF"
  on-surface: "#1D1D1F"
  surface-secondary: "#F5F5F7"
  on-surface-variant: "#5D5E60"
  primary: "#06452F"
  on-primary: "#FFFFFF"
  primary-container: "#EAF3EB"
  on-primary-container: "#002114"
  accent: "#C69A29"
  accent-container: "#FFEFD3"
  on-accent-container: "#3F2E00"
  accent-text: "#5B4300"
  outline: "#E2E2E4"
  outline-variant: "#F0F0F2"
  success: "#175039"
  on-success: "#FFFFFF"
  success-container: "#EAF3EB"
  on-success-container: "#002114"
  warning: "#785A00"
  on-warning: "#FFFFFF"
  warning-container: "#FFEFD3"
  on-warning-container: "#3F2E00"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-container: "#FFEDEA"
  on-error-container: "#410002"
  info: "#2F3132"
  on-info: "#FFFFFF"
  info-container: "#F0F0F2"
  on-info-container: "#1A1C1D"
```

## Typography

**Inter** is used for English interfaces and **IBM Plex Sans Arabic** for Arabic interfaces, with **IBM Plex Mono** reserved for booking/order reference IDs and tabular codes.

- Headings use weights `500`–`600`; ordinary body text uses `400`.
- Arabic text (`dir="rtl"`) uses `IBM Plex Sans Arabic` with comfortable line height (`1.6`–`1.8`) and no Latin letter-spacing assumptions.
- Financial amounts and supporting labels must remain legible (minimum `14px` for ordinary supporting/finance labels; avoid unreadable `10–12px` finance text).
- No trailing full stops on headings, slogans, navigation items, buttons, or short labels. Full explanatory sentences may use punctuation.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 64px
    letterSpacing: -1.1px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.7px
  headline-lg-mobile:
    fontFamily: "Inter"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.4px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  arabic-headline:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: 0px
  arabic-body:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  arabic-label:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a fluid mobile grid and a fixed-max-width (`1200px`–`1280px`) desktop container, with readable prose capped at `65–75ch`.

- **Breakpoints:** Compact `<768px` (`16–20px` gutters), Medium `768–1023px` (`24px` gutters), Wide `>=1024px` (`32–48px` gutters). Validate at `390x844`, `768x1024`, `1440x1000`, and `320px` reflow.
- **Shells:**
  - *Public:* Slim horizontal navigation (`Logo -> Home`, `Umrah Services`, `Link Learn`, `Link Requests`, `About`, `Help`, visible language switch `English / العربية`, `Sign in`, `Become a provider`). Mobile uses an accessible menu sheet.
  - *Customer:* Persistent sidebar on desktop (`Overview`, `Bookings / Orders`, `Learning`, `Messages`, `Payments`, `Notifications`, `Settings`, `Help`); compact menu + labelled current section on mobile.
  - *Provider:* Persistent sidebar with division switcher for approved memberships (`Overview`, `Applications`, `Profile`, `Offers / Services`, `Bookings / Orders`, `Availability`, `Messages`, `Earnings`, `Withdrawals`, `Reviews`, `Settings`, `Help`, plus division-specific items).
  - *Staff (Admin):* Completely separate private shell (`admin.linkumrah.com`) with mandatory 2FA, queue-first layout, and role-scoped access. Never linked from public navigation.
- **RTL Contract:** Use logical `start`/`end` spacing (`ms-`, `me-`, `ps-`, `pe-`, `text-start`). Mirror navigation order, sidebar placement, chevrons, and sequential progress direction. Never mirror logos, photographs, play icons, currency codes (`USD 100.00`), reference IDs, URLs, or phone digits.

```yaml
spacing:
  space-1: 4px
  space-2: 8px
  space-3: 12px
  space-4: 16px
  space-6: 24px
  space-8: 32px
  space-12: 48px
  space-16: 64px
  space-24: 96px
```

## Elevation & Depth

Hierarchy is achieved through clean tonal layering (`#FFFFFF` on `#F5F5F7` or vice versa) and crisp `1px` hairline borders (`#E2E2E4`), never heavy drop shadows, glassmorphism, or gradient surfaces. Modals and popovers may use a subtle `1px` border with minimal elevation only to separate from the backdrop. Avoid nested cards.

## Shapes

Corner radii are restrained and consistent with an Apple-inspired editorial and dashboard aesthetic: `8px` default for buttons and inputs, `12px` for cards and panels, `16px` for large feature containers and dialogs, and `9999px` for pills and avatars.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is restrained (`120–200ms`) and strictly functional for interactive state feedback (hover, focus, button press, disclosure). Respect `prefers-reduced-motion`. Avoid auto-advancing carousels, parallax, or decorative animations.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, trustworthy, clear, and transparent. Never hype, fabricate urgency, or invent trust metrics.
- **Approved Copy:** "Connecting you to what matters", "Knowledge without borders", "One request, endless possibilities", "Share your expertise with the world".
- **Action Labels:** Specific verb phrases naming the outcome (e.g., `Book a lesson`, `Request review`, `Submit application`), never generic `OK` or `Submit`.
- **Sample Bilingual Labels:** `Sign in` / `تسجيل الدخول`, `Book a lesson` / `احجز درسًا`, `Awaiting payment` / `بانتظار الدفع`, `Messages` / `الرسائل`, `Request review` / `طلب مراجعة`.
- **Prototype Fixtures:** Use synthetic names (`Demo customer`, `Demo teacher`, `Demo professional`, `Demo parent`, `Demo learner`) and mark prototype boundaries with a clear demo banner.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

## Do's and Don'ts

- **Do:** Preserve `umrah-link-logo-ecaaaa.png` unchanged; use `#FFFFFF`, `#F5F5F7`, `#1D1D1F`, `#06452F`, and sparse `#C69A29`; maintain WCAG 2.2 AA contrast (4.5:1 ordinary text, 3:1 large text/UI) and `44x44px` minimum touch targets.
- **Do:** Pair every status color with an icon and text label; display explicit viewer and provider timezones for scheduled services; keep Customer fee, Provider 8% commission, and net earnings distinct.
- **Do:** Ensure all women and girls in platform-controlled imagery wear hijab covering hair, neck, and shoulders plus loose, non-transparent modest clothing; men dress modestly.
- **Don't:** Add gradients, glassmorphism, excessive shadows, decorative borders, or nested clickable cards.
- **Don't:** Invent Link Shop, Link Explore, hourly Requests freelancing, a third public role, or public admin links.
- **Don't:** Invent business policies, financial rules, fake ratings, customer counts, or automatic payout/completion claims.
