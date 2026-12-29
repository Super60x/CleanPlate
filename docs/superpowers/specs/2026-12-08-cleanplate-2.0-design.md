# CleanPlate 2.0 — Product & Technical Design

> [!IMPORTANT]
> **Status:** Approved by Founder. Ready for implementation planning.

---

## 1. Intent & Why

CleanPlate v1 proved the core idea — photograph a restaurant menu, get instant health scores — but accumulated unnecessary complexity: a 3-hop client-side API chain (Google Cloud Vision OCR → Claude text-only → per-dish USDA lookups that actually *hurt* accuracy by stripping words like "grilled" and "fried"), exposed `EXPO_PUBLIC_` API keys, a forced Firebase email/password login wall, and generic static preferences buried in Settings.

**CleanPlate 2.0** rebuilds the app from the ground up into a **10x smarter, 10x simpler personal dining companion**:
- **Smart mix of broad + niche positioning:** Laser-focused on **restaurant menu scanning** powered by switchable **Body & Life Modes** (Weight Loss/GLP-1, Pregnancy, Period/Cycle, PCOS/Blood Sugar, Allergies, Fitness). Broad enough for long-term retention, sharp enough to power high-converting niche funnels (Pregnancy, Period, GLP-1).
- **World-class personal onboarding:** Modeled on top-converting consumer health apps (Cal AI, Flo, Noom) — branching, tap-first, emotionally resonant, and directly powering the AI's scoring rules.
- **Zero-bloat architecture:** One multimodal AI proxy (Cloudflare Worker + Gemini 2.5 Flash), local-first storage, anonymous-first identity, and end-to-end **RevenueCat + Apple Developer (`asc`) automation**.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Under-5-second table-side verdict:** Snap a menu (1–5 pages) → immediately see **Top 3 Picks for your body today** before the waiter returns.
- **Context-aware Body & Life Modes:** 1-tap toggle for life stages and daily states (Pregnancy, Period/Cycle, Weight Loss/GLP-1, Allergies/Medical, Fitness).
- **Actionable "Make It Cleaner" waiter hacks:** Every dish gets a 1-sentence ordering tweak (*"Ask for dressing on the side & sub steamed veggies → 5/10 becomes 8/10"*).
- **Built-in foreign menu translation:** Snap a menu in any language and get translated dish names + personalized scores in one shot.
- **Table Mode (Multi-Profile):** Switch profiles on an already-scanned menu (e.g., your Weight Loss profile → partner's Pregnancy profile) without re-scanning.
- **Fully automated monetization & release pipeline:** RevenueCat Paywalls (remotely editable & A/B testable via MCP) + `asc` CLI + EAS Build/Submit.

### Non-Goals (v2.0)
- No grocery barcode scanning (Yuka/Fig territory).
- No cooked-plate calorie logging / daily food diary (Cal AI territory).
- No body-photo uploads (high privacy friction + Apple App Store body-image/health review risk; replaced by 1-tap Body & Life Modes + optional *"How I Feel Today"* check-in).
- No Stripe or custom web billing inside the app (pure RevenueCat IAP).
- No Firebase Auth / forced email-password signup wall.
- No Google Cloud Vision OCR or USDA per-dish API loop.

### Anti-Goals (What would make v2 a failure even if it works)
- A generic 3-screen onboarding that feels like a cheap wrapper.
- Making a user create an account or scroll 40 unsorted dishes while the waiter is waiting.
- Leaking AI API keys in the client binary.
- Medical-claim wording that triggers Apple App Store Review rejection (Guideline 1.4.1).

---

## 3. Architecture Approaches Considered

| Approach | Summary | Trade-offs |
|---|---|---|
| **A. Fresh Clean Rebuild — Local-First + Thin AI Proxy (CHOSEN)** | Clean Expo Router app, anonymous-first (RevenueCat identity), local on-device history/profiles, 1 Cloudflare Worker calling Gemini 2.5 Flash, RevenueCat Paywalls UI. | **Trades off:** No cross-device cloud sync in v2.0. **Wins:** Cuts ~60% of moving parts, zero login friction, sub-5s scans, secure keys, lowest cost, fastest path to App Store. |
| **B. Refactor Existing Repo In-Place** | Keep Firebase Auth + Firestore, swap only Vision+USDA for a multimodal proxy and update UI. | Inherits forced signup wall, password-delete modals, undeployed Firestore rules, and legacy Expo config. |
| **C. Fresh Rebuild + Supabase Backend** | Same as A, plus Supabase anonymous-to-Apple auth, Postgres history, and Edge Functions. | Extra backend/RLS setup to maintain before launch; overkill until cross-device sync is proven necessary. |

**Chosen:** **Approach A** (approved by founder).

---

## 4. The Signature Personal Onboarding Flow (10–12 Tap-First Screens)

Modeled on proven conversion psychology from **Cal AI** (value-signal quiz + sunk-cost calibration), **Flo** (empathy + body-state personalization), and **Noom** (behavioral framing + custom reveal):

```mermaid
flowchart TD
    S1["1. Value Hook + Live Menu Transformation"] --> S2["2. First Name (Personalization)"]
    S2 --> S3["3. Primary Body & Life Mode"]
    S3 --> S4["4. Dynamic Branching Deep-Dive"]
    S4 --> S5["5. Dietary Style & Hard Allergens"]
    S5 --> S6["6. Biggest Dining-Out Frustration"]
    S6 --> S7["7. Empathy & Guardrail Promise"]
    S7 --> S8["8. Calculated Calibration (3.5s Animated)"]
    S8 --> S9["9. Personal Profile Reveal + Sample Menu Preview"]
    S9 --> S10["10. RevenueCat Paywall (7-Day Trial) + 1 Free Scan Hatch"]
```

### Screen-by-Screen Spec
1. **Value Hook:** Clean visual showing a messy restaurant menu transforming into **Top 3 Picks + Safety Badges + Waiter Hack**. CTA: *"Personalize My Menu Scanner"*.
2. **First Name:** Single-field input (*"What should we call you?"*) with Skip option. Injected into later screens and results (*"Top 3 picks for Sarah"*).
3. **Primary Body & Life Mode (select 1 primary + optional secondary):**
   - **Weight Loss / GLP-1 Friendly**
   - **Pregnancy Safe**
   - **Period & Cycle Support**
   - **Blood Sugar / PCOS**
   - **Allergies & Gut Sensitive**
   - **Clean Eating / High Protein**
4. **Dynamic Branching Follow-Up (adapts to Screen 3):**
   - *Pregnancy:* Trimester (1st / 2nd / 3rd) + strict safety checklist preview (raw fish, unpasteurized soft cheeses, deli meats, high-mercury seafood, hidden alcohol, caffeine).
   - *Period / Cycle:* Top symptoms when eating out (cramps, bloating, low energy, sugar cravings) → tunes iron, magnesium, anti-inflammatory, low-sodium boosts.
   - *Weight Loss / GLP-1:* *"Prefer lighter, high-protein, gentle-on-stomach portions?"* (Yes — GLP-1 / smaller appetite vs. Standard calorie deficit).
   - *Blood Sugar / PCOS:* Focus on low-GI, balanced protein+fiber pairings, hidden sauces/sugars.
   - *Allergies / Gut:* Tap allergens (Gluten/Celiac, Dairy, Peanuts, Tree Nuts, Shellfish, Soy, Eggs, Sesame, Low-FODMAP).
   - *Clean Eating / Fitness:* Primary target (High Protein, Low Carb/Keto, Whole Foods).
5. **Dietary Style & "Never" List:** Quick chips (No restrictions, Vegetarian, Vegan, Pescatarian, Halal, Kosher, Gluten-Free, Dairy-Free) + optional custom avoid list.
6. **Biggest Dining-Out Frustration:** *"What frustrates you most when reading a menu?"* (Hidden calories & oils / Worrying if an ingredient is safe / Feeling bloated or sluggish after / Decoding fancy or foreign menus). Used to tailor Screen 9's preview and paywall copy.
7. **Empathy, Official Sources & Trust Screen:** Mode-specific reassurance (*"No more Googling ingredients under the table"* for Pregnancy; *"Order with confidence on low-energy days"* for Period) + **"Grounded in Official Guidelines"** badge citing **FDA, EU 1169/2011, NHS, CDC, ACOG & ADA** (with tappable source links) + brief, calm non-medical-advice acknowledgment (Apple Guideline 1.4.1).
8. **Calculated Calibration (3.5s animated sequence):** Micro-milestones with haptics:
   - *"Configuring your [Mode] safety filters..."*
   - *"Tuning macro & ingredient guardrails..."*
   - *"Generating your waiter-hack rules..."*
   - *"Your CleanPlate profile is ready, [Name]!"*
9. **Personal Profile Reveal + Interactive Sample Preview:**
   - Displays their custom "CleanPlate Guardrail Card" (active mode, what gets boosted, what gets flagged).
   - Shows a **1-tap interactive sample dish** demonstrating their exact mode (e.g., *Caesar Salad* flagged for raw egg/anchovy in Pregnancy mode with a *"Make It Cleaner"* swap, or *Creamy Pasta* with a GLP-1 swap).
10. **Monetization Moment (RevenueCat Paywall + 1 Free Scan Escape Hatch):**
    - Presents the **RevenueCat Paywall** (7-day free trial, annual plan anchored as best value + monthly plan) at peak emotional investment.
    - Includes a subtle secondary option (**"Try 1 Free Scan First"**) so users who hesitate still experience a real table-side scan, then hit the paywall on Scan #2.

---

## 5. Core App Experience & Screens

Ultra-simple **3-tab navigation** (`Scan`, `History`, `My Body`):

### Tab 1: Scan (Home)
- **Top Bar — Active Body & Life Mode Strip:** Shows your current active mode(s) as tappable pills (e.g., `Weight Loss` + quick toggle `On My Period Today`). Changing a mode takes 1 tap — never buried in Settings.
- **1-Tap "How I Feel Right Now" Strip:** Optional instant state chips right above Scan (`Bloated`, `Low Energy`, `Post-Workout`, `Light Appetite`) passed directly into the menu analysis prompt for that scan (Apple HealthKit auto-sync planned for v2.1).
- **Hero CTA:** Large, inviting **Scan Menu** button (Camera) + secondary **Upload Photos** (Library) supporting 1–5 pages automatically (no confusing Single/Multi mode toggle — just take a photo and optionally tap `+ Add Page` or `Analyze Now`).
- **Recent Scans:** Quick-access list of last 3 scanned restaurants.

### Results Screen (The Magic Moment)
- **Header:** Auto-detected restaurant name (editable) + **Language badge** (if translated) + **Table Mode switcher** (switch between `"Me"` and saved profiles like `"Partner — Pregnancy"` to re-score the same menu in <1.5s without re-scanning).
- **Hero Section — "Top 3 Picks for [Name]":** The 3 highest-scoring, safest dishes for the active mode, with 1-line reason + calories/protein + 1-tap **"Make It Cleaner"** tip.
- **Filter Bar:** `All`, `Safe Only`, `High Protein`, `Lowest Cal`, `Gentle / Low Bloat`.
- **Full Dish List:** Clean cards with `1–10` score ring, safety status (`Safe` / `Caution` / `Avoid`), dish name (+ translated name if foreign), calories/macros, and top warning/benefit pill.
- **Dish Detail Sheet:**
  - Full mode-specific breakdown (why it's safe, cautious, or flagged for *your* active mode).
  - **Waiter Hack Card (Bilingual for Foreign Menus):** Copyable/readable 1-sentence script (*"Could I get the salmon grilled instead of pan-seared, sauce on the side, and swap fries for greens?"*) + projected score jump (`6/10 → 9/10`). When a menu is in a foreign language, includes a **"Show to Waiter"** toggle displaying the script in the menu's local language.
  - Subtle disclaimer footer (*"Grounded in FDA, EU, NHS, CDC & ACOG guidance — informational only, always confirm ingredients with your server"*) with a tappable **"View Sources"** link.

### Tab 2: History
- Local-first list of past scans (restaurant name, date, mode used, top score).
- Tap to reopen full results (and re-score with Table Mode anytime), swipe to rename/delete.

### Tab 3: My Body (Profile & Settings)
- Manage primary Body & Life Modes, daily toggles (e.g., Period Mode), allergies, and **Table Mode profiles** (up to 3 full `BodyProfile` objects, e.g., Me, Partner, Kid).
- Subscription status + **Manage Subscription** (RevenueCat Customer Center / native Apple Subscriptions link) + **Restore Purchases**.
- Clear all local data / Privacy Policy / Terms / Contact Support.

### Mode Stacking & Conflict Precedence
Users can stack up to 3 active signals (Primary Mode + Secondary Mode + Daily Toggle like `On My Period Today`). When rules conflict (e.g., *Pregnancy Safe* + *Weight Loss*), the AI prompt enforces a strict **safety-first hierarchy**:
1. **Hard Allergens & Dietary Restrictions** (strictest — always overrides score to `Avoid`)
2. **Pregnancy Safety** (never compromised for calorie goals)
3. **Medical Modes** (Blood Sugar / PCOS)
4. **Daily Toggle** (Period / Cycle Support)
5. **Fitness / Weight Loss / GLP-1**

---

## 6. Technical Architecture (Option A)

### Mobile Client (Brand-New Clean Repo / Folder)
- **Location & Version:** Brand-new clean repo/folder (spotless git history), version **`2.0.0`** (v1 has non-paying users, no paid subscriber migration needed). Copy over `assets/logo-icon.svg` (and convert to crisp 1024×1024 PNG icon).
- **Framework:** Expo SDK 54+, Expo Router, TypeScript (`strict: true`), New Architecture enabled.
- **Bundle & Identity:** Reuse `com.cleanplateai.app` (iOS & Android), EAS project `841acbbb-9ed2-4088-b3a5-88f92538a9b0`, `ascAppId: 6759740276`, RevenueCat project `projeb656298`.
- **Legal URLs:** Already live at `cleanplateai.com/privacy` and `cleanplateai.com/terms` (no landing-page deployment needed).
- **Local Storage & Quota Identity:**
  - `AsyncStorage` stores `UserProfile`, `TableProfiles[]` (up to 3 full `BodyProfile` objects), `ScanHistory[]` (including `rawDishes[]` so past scans stay re-scorable in Table Mode), and `onboardingCompleted`.
  - `expo-secure-store` (iOS Keychain) stores a persistent `deviceId` so the 1-free-scan quota survives app reinstalls.
- **Localization:** `expo-localization` defaults `targetLanguage` to the device OS locale (fallback `en`), localizing dish names, insights, and waiter hacks into the user's language (plus local-language server script when dining abroad).
- **Camera & Images:** `expo-image-picker` + `expo-image-manipulator` (resize to 1280px max width, JPEG 0.75 quality for crisp menu text at ~150–250KB per page).
- **Monetization:** `react-native-purchases` + `react-native-purchases-ui` (native RevenueCat Paywalls v2 + Customer Center). Entitlement ID: `Clean Plate Premium` (verified live in RevenueCat MCP).
  - Onboarding Screen 10 presents a **dismissible RevenueCat Paywall v2** (dismiss = *"Try 1 Free Scan First"*).
  - After Scan #1, Scan #2 opens the paywall again (dismissible back to `History` / `My Body`, never locking users out of their saved history or settings).
  - **Table Mode (`rescore-menu`)** is a Premium feature (great upsell trigger right on the Results screen).

### Thin Backend Proxy (Cloudflare Worker)
- **Why Cloudflare Worker:** Zero cold starts, global edge latency, free/pennies tier, Wrangler deploy in 1 command, secrets stored safely server-side (`GEMINI_API_KEY`, `REVENUECAT_SECRET_KEY`, `APP_CLIENT_TOKEN`).
- **Abuse Protection:** Cloudflare IP rate limiting + `X-App-Token` header + server-side RevenueCat entitlement check.
- **Endpoints:**
  1. `POST /v1/analyze-menu`
     - Input: `{ images: string[], profile: BodyProfile, deviceId: string, rcAppUserId: string, targetLanguage: string }`
     - Quota & Entitlement Check: Checks RevenueCat v2 API (short KV cache) for active `Clean Plate Premium` entitlement. If not subscribed, checks KV `free_scans:{deviceId}` (allows 1 free scan; returns `402 PAYMENT_REQUIRED` on scan #2). **Failed/unreadable scans (0 extracted dishes or error) do not consume the free scan.**
     - Calls **Gemini 2.5 Flash** (`responseMimeType: "application/json"` with strict `responseSchema`) passing the compressed menu image(s) + dynamic system prompt with the safety-first precedence hierarchy.
     - Returns typed `MenuAnalysisResponse`: `{ restaurantName, detectedLanguage, rawDishes[], topPicks[], dishes[] }` where each dish includes `score`, `safetyStatus`, `calories`, `macros`, `modeInsights`, `translatedName`, and `waiterHack: { userLanguage, localLanguage? }`.
  2. `POST /v1/rescore-menu` (Table Mode — Premium)
     - Input: `{ rawDishes: ExtractedDish[], profile: BodyProfile, rcAppUserId: string, targetLanguage: string }`
     - Verifies active `Clean Plate Premium` entitlement, then runs a text-only Gemini 2.5 Flash call (~1–1.5s) to re-score the same menu for another diner's profile.

### Official Guideline Ruleset & Deterministic Safety Net (Cloudflare Worker)
- **Versioned Ruleset (`worker/src/guidelines/`):** Structured JSON rules curated strictly from official public authorities:
  - **Allergens:** FDA Top 9 + EU Regulation 1169/2011 (14 Major Allergens).
  - **Pregnancy Safety:** FDA/EPA Fish Mercury Chart + CDC / NHS / ACOG pregnancy food safety lists.
  - **Blood Sugar / PCOS:** ADA & Glycemic Index principles.
  - **Period / Cycle:** NHS / NIH Office of Dietary Supplements guidance.
  - **GLP-1 / Weight Loss:** Clinical dietitian GLP-1 protein-first / light-portion guidance.
- **Hybrid Execution:** Relevant rules are injected into the Gemini 2.5 Flash prompt **AND** a deterministic TypeScript post-check validates every returned dish against high-risk keywords (e.g., raw egg/Caesar, unpasteurized soft cheeses, high-mercury fish, deli meats, declared allergens) to guarantee `Avoid`/`Caution` flags are never missed by the LLM.
- **In-App Citations:** Clickable official source links displayed in Onboarding Screen 7, Dish Detail ("View Sources"), and `My Body`.

### Website Refresh (`cleanplateai.com`)
- Update the existing Astro landing page to reflect CleanPlate 2.0: Body & Life Modes (Pregnancy, Period, Weight Loss/GLP-1, Allergies), Bilingual Waiter Hacks, and **"Grounded in FDA, NHS & CDC Guidelines"** trust section (keeping live `/privacy` and `/terms` intact).

### RevenueCat & Apple Developer Automation
- **Pricing & Trial:** **`$9.99/month`** and **`$49.99/year`** (~58% savings) with a **7-day free trial** introductory offer on both plans.
- **RevenueCat MCP:** Verify/sync `cleanplate_premium_monthly` & `cleanplate_premium_annual` products under `Clean Plate Premium` entitlement, configure Paywall v2 template & offerings programmatically.
- **App Store Connect (`asc` CLI) + EAS:**
  - Generate crisp 1024×1024 PNG app icon from `assets/logo-icon.svg`.
  - Automate metadata, keywords, privacy/review notes, `$9.99/mo` & `$49.99/yr` subscription pricing + 7-day introductory trial, and review screenshots via `asc`.
  - Build & submit `2.0.0` to TestFlight via `eas build` + `eas submit` (iOS-first; Expo codebase kept Android-buildable for v2.1).

---

## 7. Calls I Made (Check These While Reading)

1. **AI Model:** Defaulted to **Gemini 2.5 Flash** inside the Cloudflare Worker (fast ~3–5s multimodal vision, structured JSON schema, ~10x cheaper than Claude Sonnet + Vision OCR). Easily swappable via 1 env var if you ever want Claude Vision instead.
2. **Paywall Timing:** Placed the **RevenueCat Paywall** at the end of onboarding (peak motivation, like Cal AI/Noom) with a **"Try 1 Free Scan First"** escape hatch so hesitant users still feel the magic before Scan #2.
3. **Platform Priority:** **iOS-first** for TestFlight & App Store launch via `asc` + EAS, while keeping Expo cross-platform so Android stays buildable.
4. **Medical Safety Compliance:** Included a calm non-medical-advice acknowledgment in onboarding and dish detail footers so Pregnancy / Blood Sugar / Allergy modes sail through Apple Review Guideline 1.4.1.

---

## 8. Left to the Implementation Plan
- Exact visual tokens (typography scale, spacing, light-mode palette evolving CleanPlate's `#22B35E` green into a warmer, more editorial health aesthetic).
- Exact Gemini JSON schema and per-mode prompt modules.
- Cloudflare Worker repo structure (`worker/` inside the project repo so app + proxy live together).
- Step-by-step `asc` + RevenueCat MCP verification commands.
