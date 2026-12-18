# YourDay Public Privacy Policy & Support Site

This folder contains a zero-dependency, zero-tracker static website ready to host your mandatory Google Play Store Privacy Policy (`privacy.html`) and app support page (`index.html`).

## Before Publishing Live
1. Replace `support@yourday.app` in `docs/privacy.html`, `docs/index.html`, and `src/constants/legal.ts` with your public Play Console developer contact email.
2. After hosting this folder, update `LEGAL_CONFIG.privacyPolicyUrl` and `LEGAL_CONFIG.supportUrl` in `src/constants/legal.ts` to your live HTTPS URL (for example `https://<your-username>.github.io/<repo>/privacy.html` or `https://yourday.vercel.app/privacy.html`).

## Fast Free Hosting Options

### Option A: GitHub Pages (Free HTTPS)
1. Push this repository to GitHub (public repository, or a small dedicated public `yourday-site` repo with just `docs/`).
2. Open **Repository Settings > Pages**.
3. Set **Source** to `Deploy from a branch`, choose `main` and folder `/docs`, and save.
4. Your Privacy Policy URL will be live at `https://<username>.github.io/<repo>/privacy.html`.

### Option B: Cloudflare Pages or Vercel (Free HTTPS)
1. Deploy the `docs/` directory directly as a static site.
2. Paste the resulting `https://<site>/privacy.html` URL into **Google Play Console > Policy and programs > App content > Privacy policy**.
