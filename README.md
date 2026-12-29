# Kritika — Personal Portfolio

An interactive, lightweight developer portfolio foundation blending a living hand-painted landscape with editorial minimalism. Built with **Vite**, **TypeScript**, and **modular CSS** with zero runtime JavaScript dependencies.

## Features

- **Persistent Full-Viewport Landscape**: Responsive desktop (`16:9`) and mobile (`9:16`) painted backgrounds served as optimized native-resolution WebP plates in `public/backgrounds/`. Fixed framing avoids `background-attachment: fixed` for mobile Safari/Chrome compatibility and uses `100lvh` dynamic viewport support.
- **Zero-Flash Day & Night Theme System**: Automatically resolves initial theme from visitor local time (`6 AM–7 PM` day, `7 PM–6 AM` night), persists manual toggles in `localStorage`, and injects inline critical styles/preloads before first paint.
- **Coordinated 2800 ms Celestial Transition**: Separated clean sky plates and transparent RGBA sun/moon sprites animate along curved quadratic Bézier arcs behind distant mountain ridges via CSS `clip-path`, paired with a subtle atmospheric light wash (`12%` peak opacity) and stationary horizon crossfade. Rapid consecutive toggles redirect seamlessly from live compositor matrices.
- **Ambient Falling Leaves**: Two depth layers of lightweight asymmetrical SVG leaves (`8` desktop / `4` mobile) that drift continuously, transition colors smoothly across day↔night without restarting, respond subtly to cursor/touch breeze, and pause when the tab is hidden.
- **Translucent Frosted-Glass Navigation Dock**: Single responsive capsule dock positioned top-center on desktop/tablet (`≥ 768px`) and bottom-center on mobile (`< 768px`) with 5 icon destinations (`#home`, `#projects`, `#skills`, `#journal`, `#about`), sliding active indicator, hover/focus tooltips, keyboard navigation, and an integrated Sun/Moon theme toggle.
- **Subtle Cursor & Touch Parallax**: GPU-composited `translate3d` overscanned stage with smooth damping on desktop cursor movement and passive horizontal touch response on mobile (never intercepts vertical scrolling).
- **Accessibility & Performance**: Full `prefers-reduced-motion: reduce` support, accessible labels/live regions, single `backdrop-filter` layer, and emulated Lighthouse Mobile scores of **100 / 100 / 100** (Performance / Accessibility / Best Practices).

## Tech Stack

- **Build**: [Vite 6](https://vite.dev/)
- **Language**: [TypeScript 5.8](https://www.typescriptlang.org/)
- **Styling**: Modular CSS custom properties (`src/styles/`)
- **Runtime Dependencies**: None (`0` production packages)

## Project Structure

```text
├── index.html                  # Zero-flash theme boot script & active-only asset preload
├── public/
│   └── backgrounds/            # Optimized production WebP plates & RGBA celestial sprites
│       ├── day-desktop-v2.webp
│       ├── night-desktop-v2.webp
│       ├── day-mobile-v2.webp
│       ├── night-mobile-v2.webp
│       ├── sun-sprite-v2.webp
│       └── moon-sprite-v2.webp
├── scripts/                    # Offline Python asset-preparation utilities
│   ├── optimize-backgrounds.py
│   ├── prepare-celestial-assets.py
│   └── prepare-v2-assets.py
├── src/
│   ├── config/                 # Animation, leaf, and navigation configuration
│   ├── modules/                # Background scene, theme, transition, leaves, parallax, dock
│   ├── styles/                 # Design tokens, layout, background, leaves, glass dock
│   ├── types/                  # Shared TypeScript interfaces
│   └── main.ts                 # Application bootstrap
├── package.json
├── tsconfig.json
└── vite.config.ts
```

> **Note**: Large raw source PNG backups (`background/`, `background-v2/`) and design reference images (`references/`) are excluded via `.gitignore`. All production builds use the optimized WebP assets committed inside `public/backgrounds/`.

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

## License

See [LICENSE](LICENSE) for details.
