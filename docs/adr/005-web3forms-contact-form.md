# ADR-005: Web3Forms for Zero-Backend Contact Form Delivery

**Status:** Accepted  
**Date:** 2026-12-02  
**Deciders:** Bhargava A  

---

## Context

The personal portfolio (`apps/web`) is a static-first Astro site deployed on Cloudflare. A core requirement is providing visitors with a direct, interactive contact form (`ContactBeacon.astro`) that delivers inquiries reliably to the portfolio owner's inbox without:
1. Provisioning, securing, or maintaining an SMTP server or custom email-sending backend.
2. Adding SSR runtime routes or API endpoints solely to relay contact submissions.
3. Incurring recurring server or mail-relay infrastructure costs on a personal portfolio.

At the same time, the contact form must remain hardened against automated spam, credential leakage, XSS/CSP violations, and client-side memory leaks.

---

## Decision

Adopt **Web3Forms** (`https://api.web3forms.com/submit`) as the form submission endpoint for `apps/web/src/components/sections/ContactBeacon.astro`, replacing `mailto:`-only form submission while keeping `mailto:` and social links alongside it as zero-JS fallbacks.

```
[Visitor Browser (ContactBeacon.astro)]
        │
        │ HTTPS POST FormData (name, email, message, access_key, subject, botcheck)
        ▼
[https://api.web3forms.com/submit]
        │
        │ Validates access_key + honeypot + delivers email
        ▼
[Owner Inbox]
```

---

## Alternatives Considered

| Alternative | Why It Was Rejected |
| :--- | :--- |
| **`mailto:`-only links / form builder** | Relies on the visitor having a locally configured desktop or mobile mail client; fails silently or causes friction in browsers without a default mail handler, and provides no in-page delivery confirmation. |
| **SSR Astro Actions + Resend (or Nodemailer/SMTP)** | Requires server-side runtime execution, managing a mail provider API key at runtime, domain DNS/DKIM setup, and handling rate-limiting/abuse protection ourselves—unnecessary operational overhead for a single portfolio contact form. |
| **Web3Forms (Chosen)** | Zero-backend static integration via `fetch` + `FormData`, built-in spam filtering and honeypot support, no custom server or SMTP maintenance, and generous free-tier delivery for static sites. |

---

## Credential & Security Model

1. **Environment-Injected Access Key (Never Hardcoded):**
   - `WEB3FORMS_ACCESS_KEY` is read at build time from `.env` locally or Cloudflare Pages / Workers environment variables in deployment (`import.meta.env.WEB3FORMS_ACCESS_KEY ?? ""`).
   - No access key is ever committed to Git; `.env.example` documents the variable with an empty placeholder.
2. **Honeypot Spam Protection:**
   - The form includes a hidden `botcheck` checkbox (`tabindex="-1"`, `autocomplete="off"`, visually hidden) to trap automated form-filling bots without adding CAPTCHA friction for human visitors.
3. **Strict Content Security Policy (`apps/web/public/_headers`):**
   - The static `_headers` security policy explicitly allowlists Web3Forms only for form/fetch targets:
     - `connect-src 'self' https://api.web3forms.com`
     - `form-action 'self' https://api.web3forms.com`
   - All other restrictive directives (`object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`) remain enforced.
4. **Safe DOM Updates & Lifecycle Cleanup:**
   - Error and status messages are rendered via `textContent` (never `innerHTML` or `set:html`).
   - Event listeners, `Escape`-key dismissal, and the appreciation toast auto-dismiss timer (`6000ms`) are managed through `createSingletonLifecycle("contact-composer")` (`apps/web/src/scripts/lifecycle.ts`) using `AbortController` so navigation or re-initialization leaves zero leaked listeners or timers.

---

## Consequences

### Positive
- **Zero Runtime Server Cost:** Submissions go directly from the visitor's browser to Web3Forms over HTTPS without invoking a Cloudflare Worker or database.
- **Instant Spam Filtering:** Built-in Web3Forms filtering combined with the `botcheck` honeypot blocks automated abuse with zero CAPTCHA UI overhead.
- **Improved Visitor UX:** Visitors receive immediate in-page loading state (`Sending...`), inline validation/error feedback, and an accessible appreciation toast (`role="status"`, `aria-live="polite"`) without leaving the page.

### Negative / Trade-offs & Rollback Path
- **External SaaS Dependency:** Contact form delivery depends on Web3Forms availability and free-tier quotas.
- **Easy Rollback / Swap:** Because the integration is isolated inside `ContactBeacon.astro`, switching to another form backend (e.g., Formspree, Cloudflare Worker + Resend, or reverting to `mailto:`-only) requires modifying only `ContactBeacon.astro` and updating the two CSP origins in `apps/web/public/_headers`.
