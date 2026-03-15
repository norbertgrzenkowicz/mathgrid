# MathGrid — Deployment Guide

Everything needed to take MathGrid from this repo to a live URL.

---

## Architecture

MathGrid is a **100% static site** — HTML + CSS + JavaScript. No backend, no database, no server-side rendering. It runs entirely in the browser.

This means:
- Hosting is free (Vercel, Netlify, Cloudflare Pages, GitHub Pages)
- Zero infrastructure to maintain
- Sub-100ms load times on CDN edge
- Works offline (via service worker)

---

## Option 1: Vercel (recommended)

Vercel is the easiest option. Free tier is more than enough.

### Steps

1. **Sign up** at https://vercel.com (GitHub login works)

2. **Import repo**
   - "Add New Project" → select `mathgrid` repo
   - Framework Preset: **Other**
   - Root Directory: leave blank (repo root)
   - Build Command: leave blank (no build step)
   - Output Directory: `web`

   Or via CLI:
   ```bash
   npm i -g vercel
   vercel --prod
   # Answer: no build command, output dir = web
   ```

3. **Custom domain** (optional)
   - In Vercel dashboard → Project → Settings → Domains
   - Add `mathgrid.app` (or your domain)
   - Update DNS: add CNAME `mathgrid.app → cname.vercel-dns.com`

4. **Deployed.** Vercel auto-deploys on every push to `main`.

The `vercel.json` in the repo root handles:
- Correct cache headers (`sw.js` no-cache, assets long-lived)
- Security headers (X-Frame-Options, X-Content-Type-Options, etc.)
- Clean URLs (no `.html` extension)

---

## Option 2: GitHub Pages

1. Go to repo **Settings → Pages**
2. Source: **Deploy from a branch**
3. Branch: `main`, Folder: `/web`
4. Save → site live at `https://<your-username>.github.io/mathgrid/`

**Note:** GitHub Pages serves from a subdirectory, which breaks absolute paths (`/sw.js`, `/manifest.json`). You'll need to either:
- Use relative paths in `manifest.json` and `sw.js` registration, OR
- Use a custom domain (then absolute paths work)

For simplest setup, use Vercel instead.

---

## Option 3: Cloudflare Pages

1. Sign in at https://dash.cloudflare.com → Workers & Pages → Create application → Pages
2. Connect GitHub repo
3. Build command: (none)
4. Build output directory: `web`
5. Deploy

Cloudflare gives you a free `*.pages.dev` subdomain and easy custom domain setup.

---

## Post-Deploy Checklist

### Analytics (Plausible)

1. Sign up at https://plausible.io (free 30-day trial, then ~$9/mo)
2. Add your domain (e.g. `mathgrid.app`)
3. The `index.html` already includes the Plausible script pointing at `mathgrid.app`
   - If your domain is different, update `data-domain` in `index.html`:
     ```html
     <script defer data-domain="YOUR-DOMAIN" src="https://plausible.io/js/script.js"></script>
     ```
4. Verify data is flowing at `plausible.io/YOUR-DOMAIN`

**Events tracked automatically:**
- `Puzzle Complete` — difficulty, time, wrong guesses, stars
- `Share Result` — method (web-share or clipboard)
- `Change Difficulty` — which difficulty
- `PWA Install` — install outcome
- `PWA Installed` — confirmed installs

**Free alternatives:**
- [Umami](https://umami.is) — self-hostable on Railway/Fly.io
- [Fathom](https://usefathom.com)
- Just use the Vercel Analytics tab (basic pageviews, free)

---

### Domain Registration

Suggested domains (check availability):
- `mathgrid.app` (~$14/yr via Cloudflare Registrar)
- `playmathgrid.com`
- `mathgrid.io`

Register at:
- [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) (at-cost, no markup)
- [Namecheap](https://www.namecheap.com)

---

### OG Image

The current `og-image.svg` is an SVG. Twitter/Facebook require a **PNG or JPEG** for preview images.

**Convert to PNG:**
```bash
# With librsvg (macOS: brew install librsvg)
rsvg-convert -w 1200 -h 630 web/og-image.svg -o web/og-image.png

# With Inkscape
inkscape --export-width=1200 --export-height=630 --export-filename=web/og-image.png web/og-image.svg

# Online: upload og-image.svg to https://cloudconvert.com/svg-to-png
```

After converting, the `og:image` URL in `index.html` (`https://mathgrid.app/og-image.png`) will work automatically.

---

### Icons

The placeholder PNG icons in `web/icons/` are solid-color gradients generated without external tools. To get crisp, properly rendered icons from the SVG source:

```bash
# macOS
brew install librsvg
bash web/icons/generate-icons.sh

# Ubuntu/Debian
sudo apt-get install librsvg2-bin
bash web/icons/generate-icons.sh
```

This regenerates all PNG sizes from `web/icons/icon.svg`.

---

### SEO & Social

Update these in `web/index.html` once you have a live URL:
```html
<link rel="canonical" href="https://YOUR-DOMAIN/">
<meta property="og:url" content="https://YOUR-DOMAIN/">
<meta property="og:image" content="https://YOUR-DOMAIN/og-image.png">
<meta name="twitter:image" content="https://YOUR-DOMAIN/og-image.png">
```

**Test social previews:**
- Twitter: https://cards-dev.twitter.com/validator
- Facebook: https://developers.facebook.com/tools/debug/
- LinkedIn: https://www.linkedin.com/post-inspector/

---

## What's Handled Automatically

| Feature | Status | Notes |
|---------|--------|-------|
| Deploy to Vercel | ✅ | `vercel.json` in repo root |
| PWA manifest | ✅ | `web/manifest.json` |
| Service worker (offline) | ✅ | `web/sw.js` |
| SEO meta tags | ✅ | `index.html` |
| Open Graph + Twitter Card | ✅ | `index.html` |
| JSON-LD structured data | ✅ | `index.html` |
| Analytics events | ✅ | Plausible, in `game.js` + `pwa.js` |
| Install prompt (PWA) | ✅ | `pwa.js` |
| Mobile optimization | ✅ | Responsive CSS, safe-area insets |
| Security headers | ✅ | `vercel.json` |
| Dark mode | ✅ | CSS custom properties |

## What Needs Manual Setup

| Task | Effort | Notes |
|------|--------|-------|
| Register domain | 5 min | ~$14/yr on Cloudflare Registrar |
| Set up Plausible | 5 min | Update `data-domain` in `index.html` |
| Convert OG image SVG → PNG | 2 min | See instructions above |
| Regenerate proper icons | 5 min | `brew install librsvg && bash generate-icons.sh` |
| Add Twitter handle to meta | 1 min | Add `twitter:site` tag in `index.html` |

---

## Local Development

```bash
# Serve locally with proper headers (required for service worker)
npx serve web
# or
python3 -m http.server 8080 --directory web
# then open http://localhost:8080
```

> **Note:** Service workers require HTTPS or `localhost`. Opening `index.html` directly via `file://` will work for the game but won't register the service worker.
