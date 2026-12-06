# Design brief
## Brand
Original repository logo (`frontend/public/umrah-link-logo.png`) unchanged; use existing original/transparent trimmed derivative (`frontend/public/umrah-link-logo-transparent.png`, removing only external blank background and excess padding so the logo blends naturally into `#FFFFFF` and `#F5F5F7` without a white square or border), never redraw or distort. Apple-inspired restraint, Airbnb discovery, Stripe financial clarity, Linear precision; do not copy layouts verbatim.
Approved palette:
- White: `#FFFFFF`
- Soft grey: `#F5F5F7`
- Graphite: `#1D1D1F`
- Forest green: `#06452F`
- Gold: `#C69A29`

Typography: Native Apple system font stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`) for English, and `IBM Plex Sans Arabic` for Arabic. Restrained weights (500–600 ordinary headings, 600 display), natural sentence case, and **no trailing full stops** on headlines, section titles, slogans, nav labels, buttons, category names, or short descriptions. Light theme, generous whitespace, borderless editorial presentation (avoid decorative card borders, heavy shadows, and card-within-card nesting), restrained motion, authentic photography. No decorative gradients, glassmorphism, generic AI imagery or fabricated trust metrics.

## Main homepage
Slim navigation with prominent transparent original logo, three divisions (Umrah Services, Link Learn, Link Requests), About, Help, minimal language switch, simple Sign In and forest green Become a Provider. Balanced editorial hero with rich Makkah photography (avoiding excessive wash-out) and no promotional eyebrow.
- Approved main homepage headline: **"Connecting you to what matters"**
- Approved division headlines: Link Learn — **"Knowledge without borders"**; Link Requests — **"One request, endless possibilities"**; Umrah Services retains its pilgrimage-focused identity.
- Provider recruitment headline: **"Share your expertise with the world"**
Three clear borderless division entry points (without overlapping icon badges), restrained horizontal trust strip, Umrah Services editorial showcase, Link Learn & Link Requests borderless category sections (`Coming soon` text, no clickable button styling for unavailable categories), support and soft-grey footer. No Explore/Shop. No public admin links.

## Page inventory
- **Umrah Services:** existing marketplace, provider profile, service detail, booking, payment, customer/provider dashboards.
- **Link Learn:** landing, six categories, horizontal teacher cards, basic profile, slot/package selection (no fixed package expiration), booking, lesson workspace, parent/student dashboard, basic teacher dashboard.
- **Link Requests (Fixed-Price):** landing, four categories, service grid and provider directory, professional profile/image portfolio, service details/custom packages, quotation form, checkout, project workspace (milestones for progress, deliverables, revisions, explicit approval / 7-day intervention), basic dashboards. *(No hourly timesheet UI at launch.)*
- **Shared:** authentication, notifications, messaging, support, account settings, financial history.
- **Private staff portal (`admin.linkumrah.com`):** separate interface (excluded from public Next.js routes/nav) for queues, verification, finance, disputes, stalled-approval intervention, moderation, audit, mandatory 2FA.

## Interaction and accessibility
Responsive mobile-first layouts; desktop max-width and consistent spacing; visible keyboard focus, semantic labels, WCAG 2.2 AA target, contrast checks, reduced motion, accessible error summaries. RTL logical CSS properties, mirrored directional icons where appropriate, localized numbers/dates and mixed-direction text. Show loading, empty, error, offline/retry, expired, rejected and pending states. Display transparent checkout breakdown: **Service Price**, **separately disclosed Stripe Processing Fee (where permitted)**, and **Total** before payment (and show providers their 92% net after 8% commission). Do not promise unsupported protection or claim Google Meet recording prevention. Use real data only; mockups explicitly labeled.

## Design acceptance
Review desktop/mobile and Arabic/English screenshots before implementation approval. Logo must match source asset. No loss of existing functionality. Avoid excessive cards, badges, shadows and animation.

## Governing decisions (latest approved)
- Three divisions only: Umrah Services, Link Learn, Link Requests. No Explore or Shop.
- Public roles: customer and provider only. Private privileged staff identities operate separately via `admin.linkumrah.com` with **mandatory 2FA**; no public admin registration or login link.
- Providers set all prices and discounts without platform minimum or maximum; payment processor limits still apply. Snapshot accepted prices.
- Unified **8% commission deducted from provider service price** (92% net to provider); separately disclosed customer Stripe processing fees where permitted. USD for new divisions.
- Preserve existing logo, users, bookings, routes, payment history, working features, and iOS application (out of scope). English/Arabic with full RTL. No implementation or deployment of a phase until explicitly authorized.

## Mandatory Global Islamic Imagery Policy
Permanent website-wide requirement across all divisions (Homepage, Umrah Services, Link Learn, Link Requests, categories, heroes, banners, marketing, and teacher/provider profile photography):
- Every woman or girl depicted in website imagery must wear a hijab and appropriate modest clothing (hair, neck, and shoulders covered; modest, loose-fitting, non-transparent clothing).
- Male subjects must dress modestly.
- Natural, respectful, and professional photography; avoid artificial-looking AI imagery; avoid inaccurate Qur'an text or Arabic lettering in generated images; do not use images of real individuals without usage rights.
- User-uploaded profile photographs: provide clear onboarding guidance and enforce manual staff moderation; never digitally alter existing users' photos without consent and never use automated facial analysis to infer religious identity.
- Preserve the original Umrah Link logo (`umrah-link-logo.png` / `umrah-link-logo-transparent.png`) unchanged.


## Phase 11 Update
- Added `/support-us`, `DirectPaymentNotice`, and `TwoFactorSetupCard` (QR + recovery codes) using the approved Umrah Link brand palette and EN/AR RTL standards.
