# Security

## What this site is
A static site: HTML, CSS, JavaScript and JSON files. No server code, no database, no login, no forms, no user accounts. Nothing is sent anywhere. Reading position, settings and stats stay in the reader's own browser (localStorage).

Because there is no backend, there is nothing to break into: no passwords to steal, no database to dump, no admin page.

## Protections in the code
- **Content Security Policy** (meta tag in `index.html`, real header in `_headers`): only scripts from this site run, so injected scripts are blocked. No inline scripts, no inline styles, no `eval`.
- **No dynamic HTML from data**: chapter text and titles are written with `textContent`, never `innerHTML`.
- **Anti-framing** (`assets/js/guard.js` + `frame-ancestors` in `_headers`): other sites cannot put this site in a hidden frame.
- **No referrer, no third-party scripts**: the only outside request is Google Fonts (styles and font files).
- **Safe storage reads**: every `localStorage` value is parsed inside try/catch and range-checked before use.
- **`robots.txt` and `noai` tags** ask search and AI crawlers to stay out of `/library/`.

## What a static site cannot do (be honest)
- Anyone who can open the page can download the chapter files. A reader's browser must receive the text, so it cannot be fully hidden. `robots.txt` only stops polite bots.
- GitHub Pages cannot send custom HTTP headers, so the `_headers` file has no effect there; the meta CSP covers most of it. `frame-ancestors`, HSTS and `X-Frame-Options` only work as real headers.

## For stronger protection: put Cloudflare in front (free plan)
1. Add your domain to Cloudflare and point it at the GitHub Pages site (or host on Cloudflare Pages, which reads `_headers`).
2. Security > Bots: turn on **Bot Fight Mode**.
3. Security > WAF > Rate limiting: limit `/library/*` (for example 60 requests per minute per IP).
4. SSL/TLS: Full (strict), Always Use HTTPS, turn on HSTS.
5. Security > Settings: Security Level Medium or High.

## Keeping your GitHub account safe
- Turn on two-factor authentication (use an authenticator app or a passkey).
- Settings > Code security: turn on Dependabot alerts and secret scanning.
- Never commit tokens or passwords. This repo needs none.
- Branch protection on `main` so nobody can push directly.

## Reporting a problem
Contact speyvenerable on Discord.
