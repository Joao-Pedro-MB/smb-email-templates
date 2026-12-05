# SMB Email Marketing Studio & Responsive HTML Templates

[![CI](https://github.com/Joao-Pedro-MB/smb-email-templates/actions/workflows/ci.yml/badge.svg)](https://github.com/Joao-Pedro-MB/smb-email-templates/actions/workflows/ci.yml)
[![Live Studio](https://img.shields.io/badge/Live_Studio-GitHub_Pages-2563EB.svg)](https://joao-pedro-mb.github.io/smb-email-templates/)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![TypeScript 7](https://img.shields.io/badge/TypeScript-7.x-3178C6.svg)](./tsconfig.json)
[![Vite 8](https://img.shields.io/badge/Vite-8.x-646CFF.svg)](./vite.config.ts)
[![Node >=22.12](https://img.shields.io/badge/Node-%3E%3D22.12-339933.svg)](./package.json)

**An inspiration gallery, live Brand & Typography Studio, and CLI for small and medium business (SMB) email marketing.**  
Browse **8 production-ready, dark-mode-compatible HTML email templates** spanning the full SMB customer lifecycle, customize your **brand colors, email-safe font pairings, W3C Design Tokens, and campaign copy** live in the browser, verify deliverability with a **12-point 2026/2027 readiness audit**, and export ready-to-send HTML, ESP merge tags, plain-text fallbacks, and RFC 8058 headers.

[![SMB Email Marketing Studio — Light Mode Workspace](./assets/studio-hero.png)](https://joao-pedro-mb.github.io/smb-email-templates/)

**[Launch Live SMB Brand Studio →](https://joao-pedro-mb.github.io/smb-email-templates/)**

> **Live Dark Mode Email Simulation:** Switch any template into simulated `prefers-color-scheme: dark` client rendering, Mobile `375px` viewport, or "Blocked Images" preview without leaving the Studio.
>
> ![SMB Email Marketing Studio — Email Dark Mode Simulation](./assets/studio-dark-email.png)

---

## 8 SMB Email Marketing Templates (Full Customer Lifecycle)

Every template is engineered with **600px fluid-hybrid tables**, inline styles, **Dark Mode (`color-scheme: light dark` + `@media (prefers-color-scheme: dark)` + Outlook `[data-ogsc]`)**, **Hybrid MSO VML `v:roundrect` + WebView2 Outlook CTA buttons**, and **CAN-SPAM / GDPR / LGPD** compliant footers.

| Preview | Campaign Template | Target SMB Vertical | Customize & Files |
| :---: | :--- | :--- | :--- |
| <img src="./assets/previews/welcome-onboarding.png" alt="Welcome & Brand Story preview" width="150" /> | **Welcome & Brand Story**<br/>3-step onboarding + welcome gift voucher | Specialty Cafe, Roastery & Local Retail | **[Customize in Studio →](https://joao-pedro-mb.github.io/smb-email-templates/#template=welcome-onboarding)**<br/>[Template (`{{tokens}}`)](./templates/welcome-onboarding.html)<br/>[Rendered HTML](./examples/rendered/welcome-onboarding.html) · [Plain Text](./examples/rendered/welcome-onboarding.txt) |
| <img src="./assets/previews/seasonal-promo-sale.png" alt="Seasonal Sale & Promo preview" width="150" /> | **Seasonal Sale & Promo**<br/>Urgency bar + 2-col mobile-stacking picks + coupon | Home Goods, Apparel & Boutiques | **[Customize in Studio →](https://joao-pedro-mb.github.io/smb-email-templates/#template=seasonal-promo-sale)**<br/>[Template (`{{tokens}}`)](./templates/seasonal-promo-sale.html)<br/>[Rendered HTML](./examples/rendered/seasonal-promo-sale.html) · [Plain Text](./examples/rendered/seasonal-promo-sale.txt) |
| <img src="./assets/previews/monthly-newsletter.png" alt="Monthly Digest & Tips preview" width="150" /> | **Monthly Digest & Tips**<br/>Editorial lead + 3 numbered tips + benchmark stat | Accounting, Agencies & B2B Advisory | **[Customize in Studio →](https://joao-pedro-mb.github.io/smb-email-templates/#template=monthly-newsletter)**<br/>[Template (`{{tokens}}`)](./templates/monthly-newsletter.html)<br/>[Rendered HTML](./examples/rendered/monthly-newsletter.html) · [Plain Text](./examples/rendered/monthly-newsletter.txt) |
| <img src="./assets/previews/appointment-booking-reminder.png" alt="Appointment Confirmation preview" width="150" /> | **Appointment Confirmation & Prep**<br/>2x2 itinerary grid + prep checklist + reschedule link | Clinics, Salons, Studios & Physio | **[Customize in Studio →](https://joao-pedro-mb.github.io/smb-email-templates/#template=appointment-booking-reminder)**<br/>[Template (`{{tokens}}`)](./templates/appointment-booking-reminder.html)<br/>[Rendered HTML](./examples/rendered/appointment-booking-reminder.html) · [Plain Text](./examples/rendered/appointment-booking-reminder.txt) |
| <img src="./assets/previews/product-service-launch.png" alt="New Product or Menu Launch preview" width="150" /> | **New Product or Menu Launch**<br/>Editorial banner + 3 highlights + subscriber early perk | Bakeries, Restaurants & Craft Brands | **[Customize in Studio →](https://joao-pedro-mb.github.io/smb-email-templates/#template=product-service-launch)**<br/>[Template (`{{tokens}}`)](./templates/product-service-launch.html)<br/>[Rendered HTML](./examples/rendered/product-service-launch.html) · [Plain Text](./examples/rendered/product-service-launch.txt) |
| <img src="./assets/previews/review-referral-request.png" alt="Thank You, Review & Referral preview" width="150" /> | **Thank You, Review & Referral**<br/>5-star rating bar + "Give $25, Get $25" neighbor card | Home Care, Trades & Local Services | **[Customize in Studio →](https://joao-pedro-mb.github.io/smb-email-templates/#template=review-referral-request)**<br/>[Template (`{{tokens}}`)](./templates/review-referral-request.html)<br/>[Rendered HTML](./examples/rendered/review-referral-request.html) · [Plain Text](./examples/rendered/review-referral-request.txt) |
| <img src="./assets/previews/event-workshop-invite.png" alt="Local Workshop & Event Invite preview" width="150" /> | **Local Workshop & Event Invite**<br/>Speaker spotlight + logistics grid + 3 takeaways | Coworking, Bookstores & Training | **[Customize in Studio →](https://joao-pedro-mb.github.io/smb-email-templates/#template=event-workshop-invite)**<br/>[Template (`{{tokens}}`)](./templates/event-workshop-invite.html)<br/>[Rendered HTML](./examples/rendered/event-workshop-invite.html) · [Plain Text](./examples/rendered/event-workshop-invite.txt) |
| <img src="./assets/previews/winback-reengagement.png" alt="Customer Win-Back preview" width="150" /> | **Customer Win-Back ("We Miss You")**<br/>3 recent upgrades + comeback credit + frequency opt-down | Markets, Delivery & Subscriptions | **[Customize in Studio →](https://joao-pedro-mb.github.io/smb-email-templates/#template=winback-reengagement)**<br/>[Template (`{{tokens}}`)](./templates/winback-reengagement.html)<br/>[Rendered HTML](./examples/rendered/winback-reengagement.html) · [Plain Text](./examples/rendered/winback-reengagement.txt) |

---

## Customize Your Branding, Fonts & Message

The template engine separates every email into **three composable token layers** so SMBs can configure their brand identity once and try it across all 8 campaign layouts:

1. **Brand Identity & W3C Design Tokens (`*.tokens.json`)**
   - Pick from **6 curated SMB Brand Presets** (*Artisan Warmth*, *Modern Advisory*, *Botanical Wellness*, *Bold Retail Sale*, *Luxury Atelier*, *Neighborhood Fresh*) or enter custom hex colors and corner radii.
   - Automatic **WCAG 2.2 AA contrast calculation** selects `#FFFFFF` or `#111827` CTA button foreground text for any primary color (even bright yellow).
   - Export or import your brand kit in the official **W3C Design Tokens Community Group (DTCG)** format ([`examples/sample-brand.tokens.json`](./examples/sample-brand.tokens.json)).
2. **Email-Safe Typography Pairings (6 Curated Stacks)**
   - Switch between *Modern Sans (Inter)*, *Editorial Serif (Playfair Display + Sans)*, *Warm Humanist (DM Sans)*, *Classic Trust (Merriweather + Georgia)*, *Geometric Bold (Plus Jakarta Sans)*, and *Clean Plex (IBM Plex Sans)*.
   - Progressive Google Fonts `<link>` tags are wrapped in `<!--[if !mso]><!--> ... <!--<![endif]-->` so Apple Mail / iOS render web fonts while Outlook Windows falls back cleanly to system fonts.
3. **Campaign Copy, Custom Templates & Multi-ESP Export**
   - Edit Subject, Inbox Preheader, Headlines, Multiline Copy, Offers, and CTAs live, or edit raw HTML directly in **CodeMirror 6** (custom `{{tokens}}` are discovered automatically; uploaded legacy `{single_brace}` templates are upgraded safely without touching `<style>` blocks).
   - Export as **Static HTML**, **Handlebars / Resend / SendGrid (`{{token}}`)**, **Mailchimp (`*|FNAME|*`, `*|UNSUB|*`)**, **Brevo (`{{ contact.FIRSTNAME }}`, `{{ unsubscribe }}`)**, **Plain-Text `.txt`**, **RFC 8058 One-Click Unsubscribe Headers**, or ready-to-paste **Resend / AWS SES v2 TypeScript SDK** snippets.

---

## 2026/2027 Industry Standards & Engineering Stack

### Email Engineering & Deliverability
- **True Email Dark Mode:** `<meta name="color-scheme" content="light dark">`, `@media (prefers-color-scheme: dark)`, and Outlook `[data-ogsc]` selectors verified for WCAG 2.2 AA contrast in both light and dark surfaces.
- **Hybrid Outlook Compatibility:** Classic MSO VML `v:roundrect` + Office `PixelsPerInch` XML paired with modern WebView2 CSS buttons (`min-height: 44px` touch target for WCAG 2.2).
- **2024–2027 Bulk Sender Compliance:** Built-in **RFC 8058 One-Click `List-Unsubscribe`** header generator and `multipart/alternative` plain-text compiler.
- **Gmail Promotions & Event Structured Data:** Optional `<script type="application/ld+json">` (`schema.org/DiscountOffer` & `schema.org/Event`) annotations, cleanly separated from executable JS in the security audit.
- **12-Point Automated Readiness Audit (EAA / WCAG 2.2 / Gmail 102 KB):** Every template × preset × font pairing (**288 combinations**) is verified automatically in CI.

### Modern Developer Stack
- **TypeScript 7** (`strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `erasableSyntaxOnly`)
- **Vite 8** (static production bundle with lazy-loaded **CodeMirror 6** chunk)
- **Vitest 5** (unit, 288-combination template compliance matrix, W3C DTCG round-trip & CLI tests)
- **Biome 2** (unified fast Rust linter & formatter)
- **Modern CSS** (`@layer`, native CSS nesting, `oklch()` UI tokens, `color-mix()`, container queries)
- **Node 22.12+ / 24 / 26 Native TypeScript CLI** (`node bin/render-email.ts` runs directly without a build step)

---

## Quickstart

### 1. Launch the Interactive Brand Studio Locally
```bash
npm install
npm run dev
```
Open the local Vite URL in your browser to browse templates, customize branding/fonts/copy, toggle **Email Dark Mode** and **Mobile 375px**, inspect **CodeMirror 6**, and export HTML or W3C Design Tokens.

### 2. Render & Audit Emails from the CLI (Node 22.12+ / 24 / 26)
```bash
# List all 8 templates, 6 brand presets, and 6 font pairings
node bin/render-email.ts --list

# Render a branded seasonal promo with Gmail JSON-LD, plain-text fallback, RFC 8058 headers & 12-point audit
node bin/render-email.ts \
  --template seasonal-promo-sale \
  --preset bold-retail \
  --font modern-sans \
  --lang pt-BR \
  --gmail-schema \
  --set brand_name="Padaria Sol" \
  --set coupon_code="SOL25" \
  --out ./out/promo.html \
  --text-out ./out/promo.txt \
  --headers-out ./out/headers.txt \
  --tokens-out ./out/padaria-sol.tokens.json \
  --audit
```

### 3. Run the Full Verification Suite
```bash
npm run lint           # Biome 2 lint & format check
npm run typecheck      # TypeScript 7 strict typecheck
npm test               # Vitest 5 (engine + 288 template matrix + CLI)
npm run check:examples # Verify examples/rendered/ & sample tokens match templates/
npm run build          # Production Vite 8 build into dist/
```

---

## Project Structure

```text
├── templates/                # 8 standalone, dark-mode & MSO-VML ready HTML email templates
├── examples/
│   ├── rendered/             # Deterministically compiled .html + .txt outputs for all 8 templates
│   └── sample-brand.tokens.json  # W3C Design Tokens (DTCG) sample brand kit
├── src/
│   ├── types.ts              # Strict TypeScript domain & audit interfaces
│   ├── data/
│   │   ├── presets.ts        # 6 SMB brand presets, dark tokens, corner styles & 6 font pairings
│   │   ├── catalog.ts        # Metadata, SMB verticals, field schemas & conversion tips
│   │   └── templatesBundle.ts # Vite raw template loader
│   ├── engine/
│   │   ├── templateEngine.ts # Core compiler, WCAG 2.2 contrast, dark preview, JSON-LD & 12-pt audit
│   │   ├── designTokens.ts   # W3C DTCG brand kit import/export
│   │   └── exporters.ts      # RFC 8058 headers, Resend SDK & AWS SES v2 snippets
│   ├── styles/studio.css     # Modern CSS (@layer, oklch(), color-mix(), nesting)
│   └── ui/
│       ├── app.ts            # Interactive Studio controller
│       └── codeEditor.ts     # Lazy-loaded CodeMirror 6 HTML editor
├── bin/
│   ├── render-email.ts       # Native TypeScript CLI
│   └── build-examples.ts     # Example & design-token generator (--check for CI)
├── tests/                    # Vitest 5 unit, 288-combination matrix & CLI integration tests
└── .github/workflows/        # CI & GitHub Pages deployment workflows
```

---

## Acknowledgments & License

Originally inspired by the 2020 HTML placeholder editor prototype ([`brenorobazza/html-templates`](https://github.com/brenorobazza/html-templates)), fully rebuilt and expanded for modern SMB email marketing.

Released under the [MIT License](./LICENSE).
