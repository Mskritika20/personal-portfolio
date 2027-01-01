# Kritika Venigalla — Personal Portfolio

**Live:** [kritikavenigalla.vercel.app](https://kritikavenigalla.vercel.app/)

An interactive, lightweight developer portfolio blending a living hand-painted landscape with editorial minimalism. Built with **Vite**, **TypeScript**, and **modular CSS** with zero runtime JavaScript dependencies.

## Features

- **Persistent Full-Viewport Landscape**: Responsive desktop (`16:9`) and mobile (`9:16`) painted backgrounds served as optimized WebP plates in `public/backgrounds/`, using `100lvh` dynamic viewport framing without `background-attachment: fixed`.
- **Zero-Flash Day & Night Theme System**: Resolves initial theme from visitor local time (`6 AM–7 PM` day, `7 PM–6 AM` night), persists manual toggles in `localStorage`, and injects critical boot styles before first paint.
- **Coordinated 2800 ms Celestial Transition**: Separated sky plates and transparent RGBA sun/moon sprites animate along curved quadratic Bézier arcs behind distant mountain ridges via CSS `clip-path`, paired with a subtle atmospheric light wash (`12%` peak opacity) and stationary horizon crossfade. Rapid consecutive toggles redirect seamlessly from live compositor matrices.
- **Ambient Falling Leaves**: Two depth layers of lightweight asymmetrical SVG leaves (`8` desktop / `4` mobile) that drift continuously, shift colour smoothly across day↔night without restarting, respond subtly to cursor/touch breeze, and pause when the tab is hidden.
- **Translucent Navigation Dock & Scroll-Spy**: Single responsive frosted-glass capsule positioned top-center on desktop/tablet (`≥ 768px`) and bottom-center on mobile (`< 768px`) with 4 section destinations (`#home`, `#projects`, `#skills`, `#contact`), rAF-throttled scroll-spy tracking, smooth gliding indicator, keyboard arrow navigation, and an integrated Sun/Moon theme toggle.
- **Smooth Scrolling & Depth Parallax**: Zero-dependency inertial wheel scrolling for fine-pointer desktops (preserving native mobile touch momentum), `620ms` quartic ease-out anchor glides, and subtle cursor/touch/scroll background parallax.
- **Editorial Interior**: Self-hosted **Space Grotesk**, **Geist**, and **Newsreader** WOFF2 fonts; unboxed italic Mumbai live clock; curated featured projects (`ReReads`, `Email Spam Detection`, `Wispr Flow — Frontend Study`); experience & Smart India Hackathon win; interactive cached GitHub contribution heatmap (hover & click/tap pinning with real per-day counts); and selectable email with one-click copy.
- **Accessibility & Performance**: Full `prefers-reduced-motion: reduce` support, accessible labels/live regions, minimal main-thread overhead, and no full-sheet `backdrop-filter`.

## Tech Stack

- **Build**: [Vite 6](https://vite.dev/)
- **Language**: [TypeScript 5.8](https://www.typescriptlang.org/)
- **Styling**: Modular CSS custom properties (`src/styles/`)
- **Fonts (self-hosted)**: [Space Grotesk](https://fontsource.org/fonts/space-grotesk), [Geist](https://fontsource.org/fonts/geist), [Newsreader](https://fontsource.org/fonts/newsreader) (Latin WOFF2 subsets)
- **Runtime Dependencies**: None (`0` production packages)

## Project Structure

```text
├── index.html                  # Zero-flash theme boot script & active-only asset preload
├── public/
│   ├── backgrounds/            # Optimized WebP sky plates & RGBA celestial sprites
│   ├── logos/                  # Optimized organization logo assets
│   └── projects/               # Optimized 16:10 WebP project previews
├── scripts/
│   ├── fetch-github-contributions.mjs  # Syncs real per-day counts into src/data/
│   ├── optimize-backgrounds.py         # Offline artwork optimization utility
│   ├── prepare-celestial-assets.py     # Offline sprite preparation utility
│   └── prepare-v2-assets.py            # Offline V2 plate reconstruction utility
├── src/
│   ├── config/                 # Animation, leaves, navigation, and portfolio data
│   ├── data/                   # Cached real GitHub contribution heatmap JSON
│   ├── modules/                # Background, theme, celestial, leaves, smooth scroll, dock, UI
│   ├── styles/                 # Design tokens, typography, layout, background, leaves, dock, sheet
│   ├── types/                  # Shared TypeScript interfaces
│   └── main.ts                 # Application bootstrap
├── package.json
├── tsconfig.json
└── vite.config.ts
```

> **Note**: Large raw source PNG backups (`background/`, `background-v2/`) and design reference images (`references/`) are excluded via `.gitignore`. All production builds use the optimized WebP assets committed inside `public/`.

## Local Development

```bash
npm install
npm run dev
```

### Build & Preview Production Bundle

```bash
npm run build
npm run preview
```

### Refresh GitHub Activity Data

```bash
node scripts/fetch-github-contributions.mjs
```

## License

See [LICENSE](LICENSE) for details.
