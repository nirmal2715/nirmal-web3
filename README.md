# Nirmal Baig — Web3 Portfolio

A privacy-safe, single-page portfolio for a Web3 Business Development Strategist. The site is static-first and keeps its image, font, carousel, and animation dependencies local.

## Local preview

Serve the repository root with any static server, then open the printed local URL. For example:

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

## Validation

```powershell
npm run build
npm run lint
npm test
```

The checks are intentionally dependency-free. They validate required content, unique IDs, local asset references, privacy-sensitive filenames, banned legacy content, JavaScript syntax, and the contact API's method, origin, payload, honeypot, validation, and unconfigured-delivery paths.

## Motion and performance

- Lenis is driven by GSAP's ticker and synchronized with ScrollTrigger; it does not run a second animation-frame loop.
- The reference-inspired spiral uses Simplex Noise and ScrollTrigger, is capped at 420 elements, and is disabled below 992px and for reduced motion.
- Swiper 11 powers the track-record rail on phones; desktop keeps the pinned GSAP rail, while reduced motion falls back to native horizontal scrolling.
- SplitText is used selectively for heading reveals. The other requested GSAP plugins are vendored and registered but not instantiated unless an interaction needs them. ScrollSmoother is intentionally not run alongside Lenis.
- Motion 13 is not loaded because no interaction uses it; omitting the duplicate animation runtime saves roughly 140KB raw.

The display and body faces are self-hosted Space Grotesk and Inter under their SIL Open Font Licenses in `licenses/`.

## Contact and CV requests

Forms first post to `/api/contact`. On a plain static host or when email delivery is not configured, they safely fall back to a prefilled email draft. On Vercel, copy `.env.example` to the deployment settings and configure:

- `RESEND_API_KEY`
- `CONTACT_TO_EMAIL`
- `CONTACT_FROM_EMAIL` using a verified sender domain

The serverless handler performs same-origin checks, validation, length limits, a honeypot check, basic rate limiting, and sends no private form values to analytics. The CV itself is not present in this repository and is never returned automatically.
