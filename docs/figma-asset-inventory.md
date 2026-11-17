# Figma Asset Inventory — AI Daily Problem Solver

**Milestone:** 2.1 — Figma Design Audit  
**Status:** Completed  
**Source Location:** `design-source/figma-export.zip`  
**Total Exported Files:** 307  
**Total Unique File Hashes (MD5):** 147  
**Policy:** Do NOT bulk-copy or rename assets yet. This document inventories all assets and establishes standardized descriptive naming for implementation in Milestone 2.2.

---

## 1. Export Analysis & Redundancy Breakdown

The Figma export contains **307 files**, of which only **147 files are binary unique**. The massive duplication is caused by two Figma export behaviors:

1. **Per-Screen Slice Exporting:** Figma exports each screen's sub-layers independently. When a common component (like the bottom navigation bar or top navigation arrow) is present across multiple screens, Figma duplicates the asset and appends numerical suffixes (e.g. `home (1) 2.png`, `home (1) 2-1.png`, up to `home (1) 2-12.png`).
2. **Multi-Density Exports:** Every layer marked for export was output in `@1x`, `@2x`, and `@3x` variants. For duplicate layers, this tripled the redundant count.

### 1.1 Duplication Hotspots

| Component / Layer Stem | Exported File Count | Actual Unique Assets | Notes |
|---|:---:|:---:|---|
| `home (1) 2*` | 39 files | 2 assets | Bottom nav home icon (26x26 square vs 26x18 wide active states) |
| `camera 3*` | 21 files | 1 asset | Camera attachment icon (repeated across 7 screens) |
| `history 1*` | 21 files | 1 asset | Clock history icon (repeated across 7 screens) |
| `left-arrow 1*` | 15 files | 1 asset | Back navigation arrow |
| `image 125*` – `image 130*` | 75 files (15 each) | 5 assets | 5 bullet point icons for the Pro paywall checklist |
| `artificial-intelligence 2/3*` | 12 files | 1 asset | Central AI brain-chip glyph |
| `save-instagram (1) 1*` | 6 files | 1 asset | Bookmark / save icon |
| `copy 3*` / `copy 6*` | 6 files | 1 asset | Copy to clipboard icon |
| `Group 26086899` / `26086901` | 2 files | 1 asset | 512×512 square brand app icon (identical MD5) |
| `Group 26086910-1` / `26086927` | 2 files | 1 asset | Offline modal overlay screen (identical MD5) |
| `Frame 26086624` / `Group 26086902-1` | 2 files | 1 asset | Unlock Pro full screen modal (identical MD5) |

---

## 2. Full-Screen Reference Images vs. Reusable Assets

A critical distinction must be made between **full-screen visual references** (mockups meant for human review) and **reusable application assets** (icons, logos, and illustrations to bundle in the code).

### 2.1 Full-Screen Reference Images (Do NOT bundle as app assets)

These files are full-screen mocks. They must remain in design documentation and never be loaded directly into `<Image>` components as UI screens:

| Original Filename | Dimensions | Description / Role |
|---|:---:|---|
| `Untitled.png` | 9249 × 2682 | Complete Figma canvas overview (all screens, bottom sheets & toasts) |
| `Splash Screen.png` | 474 × 871 | Full splash screen visual reference |
| `Home Screen.png` | 1896 × 3484 | Home screen default state (4x high-res mockup) |
| `Home Screen 1.png` | 1896 × 3484 | Home screen with open keyboard & search suggestions |
| `Explore More.png` | 1896 × 3484 | Explore More category screen |
| `Ask AI.png` | 1896 × 3940 | Ask AI input screen |
| `Loding Screen.png` | 474 × 985 | Loading / solution generation screen |
| `Result Screen.png` | 1896 × 7160 | Vertically scrolling result plan mockup |
| `Save Screen.png` | 1896 × 3940 | Saved solutions list mockup (4x high-res) |
| `Group 26086945.png` | 474 × 985 | Saved solutions list mockup (1x slice) |
| `Explore More Screen.png` | 1896 × 3940 | Prompt History screen (misnamed in Figma) |
| `Explore More Screen-1.png` | 474 × 985 | Prompt History screen with "Delete this Prompt?" modal |
| `Explore More Screen-2.png` | 474 × 985 | Prompt History screen with "Delete All Prompt?" modal |
| `Group 26086895.png` | 474 × 1037 | About App screen mockup |
| `Frame 26086624.png` | 474 × 1131 | Unlock Pro paywall screen mockup |
| `Group 26086906.png` | 474 × 952 | Purchase Options bottom sheet (Yearly selected + Ad button) |
| `Group 26086907.png` | 474 × 952 | Purchase Options bottom sheet (Weekly selected + Ad button) |
| `Group 26086908.png` | 474 × 952 | Purchase Options bottom sheet (Daily selected + Ad button) |
| `Group 26086909.png` | 474 × 952 | Purchase Options bottom sheet (Yearly selected + Cancel button) |
| `Group 26086910.png` | 474 × 952 | Speak Your Problem modal overlay |
| `Group 26086927.png` | 474 × 952 | You're Offline modal overlay |

---

## 3. Reusable Asset Inventory & Suggested Descriptive Names

The table below catalogs every genuine UI asset, its original file reference, and the proposed standardized name and path for Milestone 2.2.

### 3.1 App Branding & Logos

| Original File | Dimensions | Suggested Descriptive Filename | Proposed Target Path | Context & Usage |
|---|:---:|---|---|---|
| `Group 26086899.png` | 512 × 512 | `app-icon.png` | `assets/images/app-icon.png` | Android/iOS master app launcher icon |
| `Group 26086902.png` | 171 × 171 | `logo-brain-wrench.png` | `assets/images/logo-brain-wrench.png` | Circular brand mark on Splash, About & Paywall |
| `Group 26086902@2x.png` | 342 × 342 | `logo-brain-wrench@2x.png` | `assets/images/logo-brain-wrench@2x.png` | High-DPI screen variant |
| `Group 26086902@3x.png` | 513 × 513 | `logo-brain-wrench@3x.png` | `assets/images/logo-brain-wrench@3x.png` | High-DPI screen variant |
| `brain 1.png` | 61 × 61 | `brain-circuit.png` | `assets/images/brain-circuit.png` | Loading radar graphic center icon |

### 3.2 Home Category Illustrations

| Original File | Dimensions | Suggested Descriptive Filename | Proposed Target Path | Context & Usage |
|---|:---:|---|---|---|
| `image 97.png` | 109 × 109 | `illustration-household.png` | `assets/illustrations/illustration-household.png` | "Fix Household Problems" card on Home |
| `image 95.png` | 109 × 109 | `illustration-tech.png` | `assets/illustrations/illustration-tech.png` | "Fix Tech Issues" card on Home |
| `image 96.png` | 109 × 109 | `illustration-cooking.png` | `assets/illustrations/illustration-cooking.png` | "Plan & Cook Meals" card on Home |
| `image 98.png` | 97 × 139 | `illustration-explore.png` | `assets/illustrations/illustration-explore.png` | "Explore More..." card on Home |
| `image 107.png` | 145 × 145 | `illustration-finance.png` | `assets/illustrations/illustration-finance.png` | "Manage Finances" card on Explore More |

*(Note: Multi-density `@2x` and `@3x` variants exist for all 5 illustrations above).*

### 3.3 Core UI & Navigation Icons

| Original File | Dimensions | Suggested Descriptive Filename | Proposed Target Path | Recommended Vector Replacement |
|---|:---:|---|---|---|
| `home (1) 2.png` | 26 × 26 | `icon-nav-home.png` | `assets/icons/nav-home.png` | `@expo/vector-icons` `Ionicons: home-outline` |
| `artificial-intelligence 2.png` | 24 × 24 | `icon-nav-ask-ai.png` | `assets/icons/nav-ask-ai.png` | Bespoke SVG / PNG brand asset |
| `save-instagram (1) 1.png` | 26 × 26 | `icon-nav-save.png` | `assets/icons/nav-save.png` | `@expo/vector-icons` `Ionicons: bookmark-outline` |
| `left-arrow 1.png` | 33 × 33 | `icon-arrow-back.png` | `assets/icons/arrow-back.png` | `@expo/vector-icons` `Ionicons: arrow-back` |
| `settings 2.png` | 33 × 33 | `icon-settings.png` | `assets/icons/settings.png` | `@expo/vector-icons` `Ionicons: settings-outline` |
| `history 1.png` | 33 × 33 | `icon-history.png` | `assets/icons/history.png` | `@expo/vector-icons` `MaterialCommunityIcons: history` |
| `search (1) 1.png` | 28 × 30 | `icon-search.png` | `assets/icons/search.png` | `@expo/vector-icons` `Ionicons: search` |
| `delete (1) 2.png` | 25 × 25 | `icon-trash.png` | `assets/icons/trash.png` | `@expo/vector-icons` `Ionicons: trash-outline` |
| `copy 3.png` | 10 × 10 | `icon-copy.png` | `assets/icons/copy.png` | `@expo/vector-icons` `Ionicons: copy-outline` |
| `camera 3.png` | 27 × 27 | `icon-camera.png` | `assets/icons/camera.png` | `@expo/vector-icons` `Ionicons: camera-outline` |
| `share (2) 1.png` | 19 × 19 | `icon-share.png` | `assets/icons/share.png` | `@expo/vector-icons` `Ionicons: share-outline` |
| `pdf (1) 1.png` | 19 × 19 | `icon-pdf.png` | `assets/icons/pdf.png` | `@expo/vector-icons` `MaterialCommunityIcons: file-pdf-box` |
| `check (2) 2.png` | 26 × 26 | `icon-check-circle.png`| `assets/icons/check-circle.png` | `@expo/vector-icons` `Ionicons: checkmark-circle-outline` |
| `crown 1.png` | 32 × 32 | `icon-crown.png` | `assets/icons/crown.png` | `@expo/vector-icons` `MaterialCommunityIcons: crown` |
| `down-arrow (1) 4.png`| 17 × 17 | `icon-chevron-down.png`| `assets/icons/chevron-down.png`| `@expo/vector-icons` `Ionicons: chevron-down` |
| `video-pause-button 1.png`| 14 × 14 | `icon-pause.png` | `assets/icons/pause.png` | `@expo/vector-icons` `Ionicons: pause` |

### 3.4 Paywall & Subscription Feature Icons

| Original File | Dimensions | Suggested Descriptive Filename | Proposed Target Path | Context |
|---|:---:|---|---|---|
| `image 125.png` | 22 × 22 | `icon-pro-unlimited-fixes.png` | `assets/icons/pro-unlimited-fixes.png` | Paywall: Unlimited Step-by-Step fixes |
| `image 126.png` | 22 × 22 | `icon-pro-ad-free.png` | `assets/icons/pro-ad-free.png` | Paywall: Ad Free Experience |
| `image 127.png` | 22 × 22 | `icon-pro-save-export.png` | `assets/icons/pro-save-export.png` | Paywall: Unlimited Save, Export PDF, Share |
| `image 128.png` | 22 × 22 | `icon-pro-video-links.png` | `assets/icons/pro-video-links.png` | Paywall: Related Problem Video Links |
| `image 130.png` | 22 × 22 | `icon-pro-image-analysis.png` | `assets/icons/pro-image-analysis.png` | Paywall: Unlimited Image Analyzation |

### 3.5 Settings Screen Icons

| Original File | Dimensions | Suggested Descriptive Filename | Proposed Target Path | Settings Row |
|---|:---:|---|---|---|
| `feedback 1.png` | 24 × 24 | `icon-settings-haptic.png` | `assets/icons/settings-haptic.png` | Haptic Feedback |
| `social-media 1.png` | 24 × 24 | `icon-settings-share.png` | `assets/icons/settings-share.png` | Tell a Friend |
| `caution (1) 1.png` | 24 × 24 | `icon-settings-report.png` | `assets/icons/settings-report.png` | Report a Problem |
| `terms-and-conditions 1.png`| 24 × 24 | `icon-settings-terms.png` | `assets/icons/settings-terms.png` | Terms of Service |
| `insurance 1.png` | 24 × 24 | `icon-settings-privacy.png` | `assets/icons/settings-privacy.png` | Privacy Policy |
| `information 1.png` | 24 × 24 | `icon-settings-about.png` | `assets/icons/settings-about.png` | About App |

### 3.6 Standalone Dialog Components

| Original File | Dimensions | Suggested Descriptive Filename | Context |
|---|:---:|---|---|
| `Group 26086919.png` | 397 × 521 | `dialog-delete-prompt.png` | "Delete this Prompt?" standalone card |
| `Group 26086919-1.png`| 397 × 521 | `dialog-delete-all-prompt.png` | "Delete All Prompt?" standalone card |

---

## 4. Vector vs. Raster Evaluation & Bundle Optimization

### The SVG Export Issue
The ZIP contains two files named as `.svg`:
- `image 97.svg` (362.5 KB)
- `settings 2.svg` (36.7 KB)

**Inspection Result:** Both files do NOT contain vector SVG `<path>` elements. Instead, they are SVG wrappers encapsulating large base64-encoded raster PNG strings (`data:image/png;base64,...`).

**Recommendation:**
1. Do not use these SVG files directly in React Native (they increase bundle size without offering vector scalability).
2. For standard UI icons (`settings`, `history`, `camera`, `left-arrow`, `trash`, `copy`, `share`), use **`@expo/vector-icons`** (Ionicons / Lucide / MaterialCommunityIcons). Vector icons render with subpixel precision, scale cleanly to all densities, and require zero additional image assets.
3. For custom illustrations (`illustration-household`, `illustration-tech`, etc.), bundle the clean `@1x`, `@2x`, and `@3x` PNGs or convert the original vector source in Figma to clean SVG paths.

---

## 5. Recommended Asset Directory Structure for Milestone 2.2

When assets are officially copied and committed in Milestone 2.2, organize them into this clean structure:

```
assets/
├── branding/
│   ├── app-icon.png               # 512x512 master icon
│   ├── adaptive-icon.png          # Android adaptive foreground
│   ├── splash-icon.png            # Centered splash emblem
│   └── logo-brain-wrench.png      # Brand mark for About & Paywall
│
├── illustrations/
│   ├── household.png / @2x / @3x  # Fix Household Problems
│   ├── tech.png / @2x / @3x       # Fix Tech Issues
│   ├── cooking.png / @2x / @3x    # Plan & Cook Meals
│   ├── explore.png / @2x / @3x    # Explore More
│   └── finance.png / @2x / @3x    # Manage Finances
│
├── banners/
│   ├── banner-household.jpg       # Explore More category banner
│   ├── banner-tech.jpg            # Explore More category banner
│   ├── banner-cooking.jpg         # Explore More category banner
│   └── banner-finance.jpg         # Explore More category banner
│
└── icons/                         # Only bespoke brand icons not in @expo/vector-icons
    ├── nav-ask-ai.png / @2x / @3x # Center floating tab brain glyph
    └── voice-waveform.png         # Listening waveform visualization
```
