# Figma Design Audit — AI Daily Problem Solver

**Milestone:** 2.1 — Figma Design Audit  
**Status:** Completed  
**Source Export:** `design-source/figma-export.zip`  
**Evaluation Scope:** Complete design canvas, application screens, UI components, modals, bottom sheets, navigation flows, and visual styling.

---

## 1. Executive Summary

A comprehensive audit was performed on the exported Figma package (`figma-export.zip`) containing **307 files**. The export represents a complete mobile application design for **AI Daily Problem Solver** designed for modern mobile devices (reference artboard width: ~390–474pt, exported in both 1x reference slices and high-resolution 4x canvas exports).

### Key Architectural Findings
1. **Core Navigation Pattern:** 3-tab Bottom Navigation bar (`Home`, `Ask AI`, `Save`) with a raised, central action button for `Ask AI`.
2. **Identifiable Full Screens:** 12 full screens, including Splash, Home (default & search states), Explore More, Ask AI, Loading/Generation, Result Guide, Settings, About App, Pro Paywall, Prompt History, and Save List.
3. **Identifiable Modals & Bottom Sheets:** 5 distinct overlay components:
   - Voice Input ("Speak Your Problem")
   - Network Error ("You're Offline")
   - Single Item Deletion ("Delete this Prompt?")
   - Bulk Deletion ("Delete All Prompt?")
   - Subscription Selection Bottom Sheet ("Purchase Options" with 4 pricing/monetization variations)
4. **Toast Notification System:** 7 discrete micro-interaction toast banners for user feedback.
5. **Asset Composition:** 147 unique file hashes out of 307 total files. Heavy redundancy is present due to Figma exporting assets on a per-screen basis with auto-incremented suffixes (`-1`, `-2`, etc.) and multi-density `@1x`, `@2x`, `@3x` variants.
6. **Vector vs. Raster Quality:** The two exported SVGs (`image 97.svg` and `settings 2.svg`) contain embedded raster base64 bitmaps rather than true vector paths.

---

## 2. Full Application Screens Audit

The canvas contains the following distinct full-screen interfaces:

### Screen 1: Splash Screen
- **Reference File:** `Splash Screen.png` (474 × 871 px)
- **Purpose:** Initial app boot and branding launch display.
- **Key Visual Elements:**
  - Soft pale mint-gray background (`#E4EDED`).
  - Centered circular brand emblem: Teal gradient circle (`#14B8A6` to `#0D9488`) featuring a white brain glyph combined with a wrench tool and two sparkle stars.
  - App Title: "AI Daily Problem Solver" in bold charcoal typography (`#1B1B1B`).
- **Interactions & Navigation:** Automatically transitions to **Home Screen** after initialization, font preloading, and authentication/storage checks.

---

### Screen 2: Home Screen (Default Grid State)
- **Reference File:** `Home Screen.png` (1896 × 3484 px, 4x reference)
- **Purpose:** Primary dashboard and jumping-off point for everyday problem solving.
- **Header:**
  - Title: "Instant AI Solutions for Everyday Work" (24pt bold).
  - Top-Right Action: Settings gear icon button (`settings 2.png`).
- **Search Bar:**
  - Placeholder: "Ask AI or Search...." with a magnifying glass search icon.
  - Tapping activates the Search / Suggestion state (Screen 3).
- **Section: "Daily Smart Guides":**
  - 2 × 2 grid of white rounded cards with drop shadow and custom line-art illustrations:
    1. **Fix Household Problems** (`image 97.png` — house + wrench glyph).
    2. **Fix Tech Issues** (`image 95.png` — laptop + wrench glyph).
    3. **Plan & Cook Meals** (`image 96.png` — recipe clipboard + drumstick glyph).
    4. **Explore More...** (`image 98.png` — lightbulb with question mark glyph).
- **Bottom Navigation:**
  - 3 tabs: `Home` (Active, raised pill badge with glowing teal rim), `ASK AI` (center brain-chip glyph), `Save` (bookmark glyph).

---

### Screen 3: Home Screen (Search / Suggestions Active State)
- **Reference File:** `Home Screen 1.png` (1896 × 3484 px, 4x reference)
- **Purpose:** Quick-prompt discovery and keyword querying with software keyboard engaged.
- **Key Visual Elements:**
  - Search bar input in focused active state.
  - Vertically stacked prompt suggestion chips / pills with icons:
    - "I want to plan an event" (calendar icon, highlighted teal active border).
    - "I want new music to listen to..." (music note icon).
    - "I want to make a picture" (palette icon).
    - "I need help brainstorming" (lightbulb icon).
    - "I need help finding a job" (briefcase icon).
    - "I want to write an email" (memo/pencil icon).
    - "I want a new movie to watch" (movie camera icon).
    - "I need parenting advice" (family icon).
    - "I Want to plan a party" (party popper icon).
    - "Help me with gift ideas" (gift box icon).
  - Software keyboard docked at bottom.
- **Interactions:** Selecting any suggestion pre-fills the prompt into the **Ask AI Screen**.

---

### Screen 4: Explore More Screen (Category Banners)
- **Reference File:** `Explore More.png` (1896 × 3484 px)
- **Purpose:** Full catalog of guided problem categories with photography-backed banners.
- **Header:** Back arrow (`left-arrow 1.png`), title "Explore More".
- **Category List:**
  - Full-width rounded cards featuring photographic backgrounds with dark vignette overlays:
    1. **Fix Household Problems** (cleaning/tools photo with house+wrench badge).
    2. **Plan & Cook Meals** (kitchen/ingredients photo with recipe+drumstick badge).
    3. **Fix Tech Issues** (electronics/workspace photo with laptop+wrench badge).
    4. **Manage Finances** (`image 107.png` — wallet + coins + arrow badge over office finance photo).
- **Interactions:** Tapping any category leads to pre-filtered guide templates or launches a targeted prompt session.

---

### Screen 5: Ask AI Screen (Prompt Input & Customization)
- **Reference File:** `Ask AI.png` (1896 × 3940 px)
- **Purpose:** The core input interface where users describe problems via text, voice, or photo.
- **Header:** Title "Ask AI", subtitle "Describe Your Problem-Get A Step By Step Plan", top-right History icon button (clock with counter-clockwise arrow).
- **Input Card (White container, 16–20px padding):**
  - Multiline text input area with placeholder / sample query: *"My Dishwasher leaves white spots on all my dishes and glasses..."*
  - Divider rule.
  - Input Actions Bar:
    - Microphone icon button (opens **Voice Input Modal**).
    - Camera icon button (launches device camera or photo library).
    - Attached media thumbnail preview with red `(X)` deletion badge.
- **Output Options (Collapsible accordion):**
  - **Tone Selector:** Single-select segmented chips (`Simple` [active teal], `Detailed`, `Expert`).
  - **Output Format Selector:** Single-select segmented chips (`Steps` [active teal], `Checklist`, `Other`).
- **Primary Action:** Large teal gradient CTA button: **"Get AI Solution"** with sparkle glyph.
- **Bottom Navigation:** `ASK AI` highlighted as active tab.

---

### Screen 6: Loading Screen ("Working on your solution")
- **Reference File:** `Loding Screen.png` (474 × 985 px; note Figma export typo "Loding")
- **Purpose:** Intermediate progress screen during AI prompt execution and safety analysis.
- **Key Elements:**
  - Headline: "Working on your solution" (bold 24pt).
  - Description: "Analyzing your prompt & photo this usually takes a few seconds."
  - Centered Visual: Pulsing / concentric radar rings with circuit-brain glyph.
  - Dynamic Status Text: *"Checking safety & cost ..."*
  - Secondary Upsell: "Upgrade to Pro" button with crown icon.
  - Docked Bottom Navigation.

---

### Screen 7: Result Screen ("Here's Your Plan")
- **Reference File:** `Result Screen.png` (1896 × 7160 px; vertically scrolling comprehensive guide)
- **Purpose:** Rich generated resolution plan containing instructions, safety cautions, and resources.
- **Header:**
  - Title: "Here's Your Plan".
  - Subtitle: "Based on your prompt & photo."
  - Action Suite (top-right):
    1. Mark Completed / Checkmark icon.
    2. PDF Export icon (`pdf (1) 1.png`).
    3. Share icon (`share (2) 1.png`).
- **Plan Sections (Modular Card Architecture):**
  1. **Your Problem Card:** Echoes user prompt, tagged with active tone (`Simple`) and output (`Steps`) badges.
  2. **Most Likely Cause Card:** Water droplet icon, diagnosis text (*"Likely Hard-water mineral deposits"*), expandable *"Why this happens v"* explanation.
  3. **Tools & Materials Card:** Itemized list with iconography (Rinse Aid, Microfiber Cloth).
  4. **Step-by-Step Guided Plan Card:** Interactive checklist items with expandable substeps ("Show more v" / "Show less ^").
  5. **Safety & Cautions Card:** High-contrast warning card (light amber background `#FEFCE8`, amber-600 icon `#CA8A04`, dark amber text `#9B6629`):
     - Bullet points highlighting hazardous mistakes (e.g. *"Never mix vinegar with bleach-based cleaners"*).
  6. **If It Didn't Work Card:** Troubleshooting accordion ("Still seeing spots after cleaning?", "spots are worse than before?").
  7. **Related Guides (YouTube Links):** Horizontal card carousel with video thumbnails and tutorial titles.
- **Transient State:** Bottom toast confirmation pill: *"Save Successfully"*.

---

### Screen 8: Setting Screen ("App Preferences")
- **Reference Source:** Visible on comprehensive artboard `Untitled.png` (col 9)
- **Purpose:** App settings, preference configuration, legal documents, and support channels.
- **Header:** Back arrow (`<`), title "Setting".
- **Pro Banner:** Teal card featuring "Upgrade to Pro" headline and white "Upgrade" pill button.
- **Section: "App Preferences":**
  - Itemized rows with left icon, title, and right accessory:
    1. **Haptic Feedback** (`feedback 1.png` icon, right-aligned toggle switch).
    2. **Tell a Friend** (`social-media 1.png` icon, chevron `>`).
    3. **Report a Problem** (`caution (1) 1.png` icon, chevron `>`).
    4. **Terms of Service** (`terms-and-conditions 1.png` icon, chevron `>`).
    5. **Privacy Policy** (`insurance 1.png` icon, chevron `>`).
    6. **About App** (`information 1.png` icon, chevron `>`).

---

### Screen 9: About Screen ("AI Daily Problem Solver")
- **Reference File:** `Group 26086895.png` (474 × 1037 px)
- **Purpose:** Full app information, mission statement, privacy reassurance, and version details.
- **Header:** Back arrow (`<`).
- **Key Elements:**
  - Circular Brain & Wrench brand mark.
  - Title: "AI Daily Problem Solver".
  - Version: "Version 1.0.0".
  - Narrative copy explaining problem-solving vision, tone options, privacy commitments (*"prompts handled securely, never sell personal data"*), and feedback links.

---

### Screen 10: Unlock Pro Solutions (Paywall Full-Screen Modal)
- **Reference File:** `Frame 26086624.png` / `Group 26086902-1.png` (474 × 1131 px)
- **Purpose:** Primary monetization paywall screen with plan tiers, feature checklist, and FAQ accordion.
- **Header:** Close button `(X)` top-right, circular brand emblem, "Unlock Pro Solutions", subtitle "Get Faster Fixes, Save & Export".
- **Plan Tiers (3 horizontal cards):**
  1. **Daily:** $0.49 (White card, outlined).
  2. **Weekly:** $1.99 (White card, outlined).
  3. **Yearly:** $29.99 (Solid teal card `#00B1A0`, white text, "Save 50%" badge).
- **Pro Features Card (White container with "Pro Features" teal tag):**
  - Five custom icon bullet points:
    1. Unlimited Step-by-Step fixes (`image 125.png`).
    2. Ad Free Experience (`image 126.png`).
    3. Unlimited Save, Export PDF, Share (`image 127.png`).
    4. Related Problem Video Links (`image 128.png`).
    5. Unlimited Image Analyzation (`image 130.png`).
- **Frequently Asked Questions Accordion:**
  - "How does the AI Daily problem solver App work?" (collapsed)
  - "What are the benefits of upgrading to the premium package?" (collapsed)
  - "Can I add photos or voice and still get accurate step-by-step fixes?" (expanded with descriptive answer)
- **Primary CTA:** "Subscribe Yearly 29.99$" (teal button).
- **Footer Legal:** "Auto Renewal", "Restore Purchases", "Cancel Any Time".

---

### Screen 11: Prompt History Screen (List & Search)
- **Reference File:** `Explore More Screen.png` (1896 × 3940 px; erroneously titled in export, screen header explicitly says "Prompt History")
- **Purpose:** Searchable archive of previous problem submissions.
- **Header:** Back arrow (`<`), title "Prompt History", top-right red trash icon (triggers "Delete All Prompts" modal).
- **Search Bar:** Input field with magnifying glass.
- **History Cards List:**
  - Teal-tinted cards (`#DFF0EE`) with rounded borders:
    - Circular question mark badge (`?`).
    - Truncated prompt description.
    - Copy icon button.
    - Footer row: Date (e.g. `18-10-2025`), Mode tag (`Simple`), Output tag (`Steps`), Delete trash icon button (triggers single-item delete modal).

---

### Screen 12: Save List Screen (Saved Solutions)
- **Reference File:** `Save Screen.png` (1896 × 3940 px) & `Group 26086945.png` (474 × 985 px)
- **Purpose:** Bookmark manager for ongoing or completed resolution guides.
- **Header:** Title "Save List".
- **Saved Solution Cards:**
  - Left thumbnail: Device/task photo or illustration.
  - Card Title: e.g. "Diagnose Laptop Wi-Fi Issues", "Fix a Wobbly Ceiling Fan".
  - Card Context Menu: Three-dots overflow button (`⋮`).
  - Badges: Format (`Steps`, `Checklist`), Difficulty/Tone (`Expert`, `Detailed`, `PRO`), Time estimate (`20-30 min`).
  - Progress Indicator: Teal linear progress bar with completion percentage (e.g. `50% Complete`, `70% Complete`).
- **Bottom Navigation:** `Save` tab active.

---

## 3. Modals, Bottom Sheets & Overlay Dialogs

### Modal 1: Voice Input ("Speak Your Problem")
- **Reference File:** `Group 26086910.png` (474 × 952 px)
- **Trigger:** Tapping microphone icon on Ask AI screen.
- **Components:** Dimmed background overlay, white rounded card, close `(X)`, "Speak Your Problem", teal animated waveform, "Listening....", large circular teal mic button, pause control (`|| Pause`), teal "Done" button, and hint text.

### Modal 2: Offline Warning ("You're Offline")
- **Reference File:** `Group 26086927.png` & `Group 26086910-1.png` (474 × 952 px)
- **Trigger:** Network failure during AI request or app startup.
- **Components:** Slashed Wi-Fi icon (`wifi 1.png`), "You're Offline", helper instructions, "Retry Connection" CTA.

### Modal 3: Single Item Deletion ("Delete this Prompt?")
- **Reference File:** `Explore More Screen-1.png` & `Group 26086919.png` (397 × 521 px)
- **Trigger:** Tapping trash can on an individual History card.
- **Components:** Red trash can badge, "Delete this Prompt?", preview card snippet of the prompt, red destructive button "Delete Prompt" (`#EA4141`), and "Cancel" button.

### Modal 4: Bulk Deletion ("Delete All Prompt?")
- **Reference File:** `Explore More Screen-2.png` & `Group 26086919-1.png` (397 × 521 px)
- **Trigger:** Tapping trash can in Prompt History header.
- **Components:** Red trash can badge, "Delete All Prompt?", counter card showing total items ("Total Prompts: 45"), red destructive button "Delete All", and "Cancel" button.

### Bottom Sheet: Purchase Options (4 Pricing/Ad Variants)
- **Reference Files:** `Group 26086906.png`, `Group 26086907.png`, `Group 26086908.png`, `Group 26086909.png`
- **Trigger:** Reaching free query limit on Ask AI screen.
- **Components:**
  - Segmented plan selector: Daily ($0.49), Weekly ($1.99), Yearly ($29.99).
  - Feature checklist.
  - Variant A, B, C: Dynamic subscribe button based on active tier + "Watch Ad to Generate AI Solution" secondary button (rewarded video ad fallback).
  - Variant D: Subscribe button + "Cancel" button.

---

## 4. Toast Notification System

Visible on `Untitled.png` ("Toast Messages"), the design defines 7 rounded pill notification toasts:
1. `Fill the Required Field` (Validation warning)
2. `Download Pdf Successfully` (Result export success)
3. `Subscribe Successfully` (Subscription activation)
4. `Delete Successfully` (Single prompt deletion)
5. `Delete All Successfully` (Bulk prompt deletion)
6. `Download Successfully` (General download)
7. `Save Successfully` (Bookmarking confirmation)

---

## 5. Navigation Architecture & Probable Flow

```mermaid
flowchart TD
    Splash[Splash Screen] -->|Boot Complete| Home[Home Screen]

    subgraph TabNavigator["Main App Tabs (Bottom Navigation)"]
        Home[Home Tab: Daily Smart Guides]
        AskAI[Ask AI Tab: Prompt Input]
        SaveList[Save Tab: Saved Solutions]
    end

    Home -->|Tap Search Bar| SearchModal[Search & Suggestion View]
    Home -->|Tap Category Card| ExploreMore[Explore More Screen]
    Home -->|Tap Settings Gear| Settings[Setting Screen]

    Settings -->|App Preferences| About[About App Screen]
    Settings -->|Banner Tap| Paywall[Unlock Pro Modal]

    AskAI -->|Tap Mic| VoiceModal[Speak Your Problem Modal]
    AskAI -->|Tap History Icon| History[Prompt History Screen]
    AskAI -->|Free Limit Reached| PurchaseSheet[Purchase Options Bottom Sheet]
    AskAI -->|Network Drop| OfflineModal[You're Offline Dialog]
    AskAI -->|Tap 'Get AI Solution'| Loading[Loading Screen]

    Loading -->|Generation Complete| Result[Result Screen: Here's Your Plan]
    Loading -->|Upgrade Prompt| Paywall

    Result -->|Save Button| SaveList
    Result -->|Export PDF| PDFToast[Download Pdf Successfully Toast]

    History -->|Tap Trash on Card| DeleteOneModal[Delete this Prompt? Modal]
    History -->|Tap Header Trash| DeleteAllModal[Delete All Prompt? Modal]

    PurchaseSheet -->|Watch Ad| Loading
    PurchaseSheet -->|Subscribe| SubscribedToast[Subscribe Successfully Toast]
```

---

## 6. Visual Design System Audit

> [!NOTE]
> The values below are **image-derived pixel approximations** measured directly from decompressed PNG assets in the Figma export. They represent precise visual reverse-engineering and should serve as the baseline theme until verified Figma design tokens are connected.

### 6.1 Color Palette

| Token Name | Approximate Hex | Role / Usage in Design |
|---|---|---|
| `bg-app` | `#E4EDED` | Global screen background (pale mint gray) |
| `bg-card` | `#FFFFFF` | Primary card background |
| `bg-card-tint` | `#DFF0EE` | Secondary / history card tinted background |
| `bg-caution` | `#FEFCE8` | Warning & safety callout container |
| `primary-teal` | `#00B1A0` / `#11B09E` | Primary CTA buttons, active tabs, header icons |
| `primary-teal-dark`| `#0D9488` | Gradient endpoint, dark accents |
| `text-primary` | `#1B1B1B` | Primary headings, main titles, high-emphasis text |
| `text-secondary` | `#585A5A` / `#5F5F5F` | Body text, subtitles, instruction copy |
| `text-muted` | `#919699` | Timestamps, inactive labels, metadata |
| `border-subtle` | `#D1E1DF` / `#E2E8F0` | Card borders, text field outlines |
| `destructive-red`| `#EA4141` | Delete buttons, alert icons, remove badges |
| `destructive-tint`| `#F4D1D2` | Light red icon container for trash badge |
| `caution-amber` | `#CA8A04` | Caution icon, alert borders |
| `caution-text` | `#9B6629` | Safety disclaimer body copy |
| `pro-gold` | `#F59E0B` | Crown icon, discount badges ("Save 50%") |

### 6.2 Typography Hierarchy

- **Font Family:** Clean geometric sans-serif (system sans-serif / Inter / Roboto compatible).
- **Scale:**
  - `Display / App Title`: ~26–28pt Bold (`Splash`, `Home` headers)
  - `Screen Title`: ~22–24pt Bold (`Prompt History`, `Save List`, `Here's Your Plan`)
  - `Card Title`: ~16–18pt Semi-Bold (`Fix Household Problems`, `Most likely cause`)
  - `Body / Descriptions`: ~13–15pt Regular (`Line-height: ~1.4`)
  - `Pills / Tags / Sub-text`: ~11–12pt Medium (`Simple`, `Steps`, `20-30 min`)
  - `Toast / Microcopy`: ~11–13pt Medium

### 6.3 Spacing, Borders & Shadows
- **Base Grid:** 4pt / 8pt standard mobile grid.
- **Screen Margins:** 16pt horizontal margin.
- **Card Padding:** 16pt internal padding.
- **Corner Radii:**
  - Big Containers / Screens / Modals: `20–24pt`
  - Cards & Input Fields: `16–18pt`
  - Action Buttons: `12–14pt`
  - Chips & Pills: `9999pt` (full pill radius)
- **Shadows / Elevation:**
  - Cards: Soft diffuse shadow (`offset: {width: 0, height: 4}`, `opacity: 0.08`, `radius: 12`).
  - Active Tab Button: Elevated floating button with subtle outer teal glow.

---

## 7. Recommended Architecture for Next Milestone (2.2)

1. **Theme Tokens (`src/theme/tokens.ts`):**
   - Formalize the measured palette into light/dark token sets.
   - Establish consistent typography scale, spacing units, and radius constants.
2. **Icon Strategy:**
   - Instead of bundling 100+ individual raster PNG icons, utilize `@expo/vector-icons` (Lucide / Ionicons) for standard symbols (`settings`, `arrow-left`, `camera`, `mic`, `history`, `trash`, `share`, `file-text`, `shield`, `copy`, `bookmark`).
   - Retain bespoke brand assets as bundled assets (`app-icon.png`, `brand-brain-wrench.png`, and the 4 home category illustrations).
3. **Asset Directory Reorganization:**
   - Migrate key reusable images into structured directories under `assets/` per the companion `figma-asset-inventory.md`.
