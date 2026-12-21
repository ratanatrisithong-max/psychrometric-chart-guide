# Interactive Psychrometric Chart Guide (IP & SI)

An educational HVAC engineering web application that renders a classic sea-level dark-green psychrometric chart (**true affine Mollier $h$–$W$ geometry**) on HTML5 High-DPI Canvas with an animated step-by-step chart-reading tutorial (**Steps 0–8**), bilingual **Thai (default) / English** UI, and a real-time HVAC process & cooling-coil calculator.

100% client-side static SPA — zero backend, zero paid API keys.

---

## Features

- **Thermodynamic Engine (`src/lib/psychrometrics.ts`)**: Accurate Hyland-Wexler (1983) saturation vapor pressure and standard moist-air equations (Sea Level default: `29.921 in. Hg` / `101.325 kPa`, with optional Advanced altitude/barometric pressure override). Supports direct editing of **all 7 properties** (`DB`, `WB`, `RH`, `W` / `gr/lb` / `g/kg`, `DP`, `h`, `v`) across all **20 independent property pairs**.
- **Authentic Mollier Canvas Renderer (`src/lib/chartTransform.ts`, `src/lib/chartRenderer.ts`)**: High-DPI (`devicePixelRatio`) rendering with strictly straight & parallel constant-enthalpy lines, gently tilted dry-bulb isotherms, hatched upper-left enthalpy band + bottom/right extension ticks, specific volume labels, optional secondary `gr/lb` / `g/kg` scale, and a **mathematically exact top-left Protractor (`Qs/Qt` SHR & `Δh/ΔW`)**.
- **Animated Step-by-Step Guide (Steps 0–8)**: Includes animated directional traces, pulsing Point P, translucent virtual ruler aligned across **both** enthalpy scales (Step 5), and a parallel dashed orange SHR ray on the protractor (Step 8).
- **HVAC Process, Mixing & Reverse Design (`src/lib/processes.ts`)**: `2-Point (S → R)`, `Adiabatic Mixing (q_RA + q_OA or %OA)`, `Cooling Coil (M → S → EST/ADP)`, and **Room-Load Reverse Design** (solve Supply `S`, Airflow, Mixed `M`, Coil Load, `EST/ADP`, `CF`, `BF`, and moisture rate `ṁ_w` directly from `RSCL` + `RLCL` + `DB_S` or Airflow), with **Standard Air** (`1.10 / 4840 / 4.5` IP; `1.23 / 3010 / 1.204` SI) vs **Exact Specific Volume** toggle.
- **Cooling Load Calculator (`src/lib/coolingLoad.ts`)**: Multi-layer **U-Factor** (series + parallel air films/insulation), **CLTD_cor** opaque & glass conduction, **Solar Gain with Overhang Shading (`SLF`)**, and **Internal / Infiltration (ACH) / Ventilation / Fan Rollup** including **14 CFR 25.831** aircraft cabin minimum outside air (`0.55 lb/min/pax`), with 1-click handoff to the Psychrometric Reverse Designer.
- **Refrigeration & Aircraft ACM Calculator (`src/lib/refrigeration.ts`)**: **Vapor Compression Cycle (VCC)** (`q_L, w_s, w_c, h2_act, q_H, COP, COP_Carnot, EER, %Vapor, ṁ, Vol`), **Aircraft Air Cycle Machine (Reversed Brayton)** ideal & actual compressor/turbine (`T2, T4, COP, ṁ`), and **Part Load Ratio (PLR)** quadratic power model.
- **Exam-Ready Productivity Tools**: Always-visible 7-property quick-readout bar with 1-click copy, toggleable side-by-side **States Summary Table**, 4-tab **Midterm Formula Sheet + Live Unit Converter** (Pressure, Temp, Cooling Power, Airflow), **Grid Snap**, shareable URL state links, fullscreen/projector mode, and 2× PNG export.

---

## Local Development & Testing

```bash
# Install dependencies
npm install

# Run unit tests (Vitest — thermodynamic reference states, Mollier round-trip, HVAC processes)
npm test

# Start development server
npm run dev

# Type-check and build production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## 1-Command Free Static Deployment

Choose any free static host:

### Option A: Vercel (Recommended — `vercel.json` included)
```bash
npx vercel --prod
```

### Option B: Netlify (`netlify.toml` included)
```bash
npx netlify-cli deploy --prod --dir=dist
```

### Option C: Cloudflare Pages
```bash
npx wrangler pages deploy dist --project-name=psychrometric-chart-guide
```

### Option D: GitHub Pages (`.github/workflows/deploy-pages.yml` included)
1. Push this repository to GitHub (`main` branch).
2. In GitHub **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The included workflow runs `npm test`, builds with `VITE_BASE_PATH=/<repo-name>/`, and deploys automatically.

---

## Disclaimer

All moist-air properties are independently computed for educational and engineering reference using standard Hyland-Wexler and moist-air thermodynamic equations. This project has no affiliation with or endorsement from any trademarked organization.
