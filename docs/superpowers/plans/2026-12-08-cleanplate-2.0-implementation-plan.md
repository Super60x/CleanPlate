# CleanPlate 2.0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development` (recommended) or `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild CleanPlate as a brand-new, ultra-clean v2.0.0 restaurant menu scanner powered by switchable Body & Life Modes, a 10-screen personal branching onboarding, a single-shot multimodal Gemini 2.5 Flash Cloudflare Worker proxy with deterministic official-guideline safety checks, and full RevenueCat + Apple Developer (`asc`) automation.

**Architecture:** Clean Expo Router mobile app (`com.cleanplateai.app`, v2.0.0, anonymous-first, local `AsyncStorage` + Keychain `deviceId`, RevenueCat Paywalls v2) talking to a single Cloudflare Worker (`worker/`) that enforces RevenueCat entitlements / 1-free-scan KV quota, injects official FDA/EU/NHS/CDC/ACOG/ADA rules into Gemini 2.5 Flash, and runs a deterministic TypeScript safety post-check before returning typed dish scores and bilingual waiter hacks.

**Tech Stack:** Expo SDK 54+, Expo Router, TypeScript (`strict: true`), `expo-image-picker`, `expo-image-manipulator`, `expo-secure-store`, `expo-localization`, `expo-haptics`, `react-native-purchases`, `react-native-purchases-ui`, Cloudflare Workers + KV + Wrangler, Gemini 2.5 Flash API, Vitest, RevenueCat MCP, `asc` CLI, EAS Build/Submit.

**Spec:** [cleanplate-2.0-design.md](file:///C:/Users/Gebruiker/.gemini/antigravity/brain/a03f15a9-da18-43d5-974a-932679935dce/cleanplate-2.0-design.md)

---

## Global Constraints

- Brand-new clean repo/folder (`C:\Users\Gebruiker\.gemini\antigravity\scratch\CleanPlate2`, or user-preferred path), version `2.0.0`, reusing `bundleIdentifier: "com.cleanplateai.app"`, EAS project `841acbbb-9ed2-4088-b3a5-88f92538a9b0`, `ascAppId: 6759740276`, and RevenueCat project `projeb656298` (`Clean Plate Premium` entitlement).
- Zero API keys (`GEMINI_API_KEY`, `REVENUECAT_SECRET_KEY`) in client code — all AI & entitlement verification runs inside `worker/`.
- Zero Firebase Auth, zero Google Cloud Vision OCR, zero USDA per-dish loop, zero Stripe, zero body-photo uploads.
- Pricing: `$9.99/month` & `$49.99/year` with a 7-day introductory free trial.
- Legal URLs already live: `https://cleanplateai.com/privacy` and `https://cleanplateai.com/terms`.
- Copy compliance (Apple Guideline 1.4.1): Never claim *"medically approved"* or *"FDA approved"*; always frame as *"Grounded in official FDA, EU, NHS, CDC & ACOG guidelines — informational only, confirm ingredients with your server"*.
- Strict 5-tier safety precedence: `1. Hard Allergens & Dietary Restrictions → 2. Pregnancy Safety → 3. Medical (PCOS/Blood Sugar) → 4. Daily Toggle (Period/Cycle) → 5. Weight Loss / GLP-1 / Fitness`.

## Review Focus

1. **Blurry / non-menu photo (0 dishes extracted):** Worker must return a clear `422 UNREADABLE_MENU` error and **must not** consume the user's 1 free scan in KV. *(Pinned in Task 3 tests)*
2. **Conflicting stacked modes (e.g., Pregnancy Safe + Weight Loss + Peanuts allergy):** Deterministic safety post-check must override any optimistic LLM score to `Avoid` (`score <= 2`) for allergens and pregnancy hazards (e.g., Caesar raw egg, unpasteurized brie, swordfish, tartare). *(Pinned in Task 2 tests)*
3. **App reinstall free-scan bypass:** `deviceId` must persist in iOS Keychain (`expo-secure-store`) rather than `AsyncStorage` so reinstalling does not reset the free scan. *(Pinned in Task 4 tests)*
4. **RevenueCat entitlement propagation / offline paywall:** Dismissing Onboarding Screen 10 paywall grants *"Try 1 Free Scan First"*; Scan #2 opens the paywall without trapping users out of `History` or `My Body`. *(Pinned in Task 4 & Task 5 tests)*
5. **Foreign-language menu waiter hack:** When `detectedLanguage !== targetLanguage`, every dish's `waiterHack` must include both `userLanguage` and `localLanguage` so the user can show the phone to the waiter. *(Pinned in Task 3 & Task 6 tests)*

---

## File Structure Map

```text
CleanPlate2/
├── app.config.js                     # Expo SDK 54, v2.0.0, com.cleanplateai.app, newArchEnabled: true
├── eas.json                          # development, preview, production (ascAppId: 6759740276)
├── package.json                      # App deps + vitest scripts
├── shared/
│   └── types.ts                      # Shared BodyProfile, MenuAnalysisResponse, DishScore, WaiterHack
├── assets/
│   ├── logo-icon.svg                 # Copied from v1
│   └── icon.png                      # 1024x1024 crisp PNG generated from SVG
├── src/
│   ├── theme/tokens.ts               # Editorial health light palette (#22B35E primary), typography, spacing
│   ├── services/
│   │   ├── deviceId.ts               # expo-secure-store Keychain persistent UUID
│   │   ├── storage.ts                # AsyncStorage CRUD: profile, tableProfiles[<=3], history, onboarding
│   │   ├── purchases.ts              # RevenueCat SDK + Paywalls v2 + Customer Center
│   │   └── api.ts                    # Cloudflare Worker client + 402/422 typed errors
│   ├── contexts/
│   │   ├── ProfileContext.tsx        # Active BodyProfile, FeelingToday, TableProfiles
│   │   └── SubscriptionContext.tsx   # isPremium, isTrialing, presentPaywall, restore
│   └── components/
│       ├── onboarding/               # 10-screen branching onboarding steps + animated calibration
│       ├── ModeStrip.tsx             # Active Body & Life Modes + 1-tap FeelingToday pills
│       ├── TopPicksCarousel.tsx      # Top 3 Picks hero cards
│       ├── DishCard.tsx              # Score ring, safety badge, macros, waiter-hack preview
│       ├── WaiterHackCard.tsx        # Bilingual "Show to Waiter" card
│       └── SourcesModal.tsx          # Clickable FDA/EU/NHS/CDC/ACOG/ADA citations
├── app/
│   ├── _layout.tsx                   # Root providers + onboarding gate
│   ├── (onboarding)/index.tsx        # 10-screen personal branching onboarding flow
│   ├── (tabs)/
│   │   ├── _layout.tsx               # 3 tabs: Scan, History, My Body
│   │   ├── index.tsx                 # Tab 1: Scan Hub
│   │   ├── history.tsx               # Tab 2: Local Scan History
│   │   └── my-body.tsx               # Tab 3: Body Modes, Table Profiles, Subscription, Sources
│   ├── results.tsx                   # Menu Analysis Results + Table Mode switcher
│   └── dish-detail.tsx               # Deep-dive sheet + Bilingual Waiter Hack + Sources
└── worker/
    ├── wrangler.toml                 # Cloudflare Worker + KV namespace binding
    ├── package.json                  # Worker deps + vitest
    └── src/
        ├── index.ts                  # POST /v1/analyze-menu, POST /v1/rescore-menu
        ├── guidelines/               # Official JSON rulesets: allergens, pregnancy, medical, period, glp1, sources
        ├── safetyCheck.ts            # Deterministic 5-tier safety post-check
        ├── prompt.ts                 # Dynamic prompt builder injecting active modes + official guidelines
        ├── gemini.ts                 # Gemini 2.5 Flash multimodal & text-only structured JSON client
        └── quota.ts                  # RevenueCat v2 entitlement check + KV 1-free-scan quota
```

---

### Task 1: Project Scaffold, Brand Assets & Shared Domain Contract

**Files:**
- Create: `CleanPlate2/package.json`, `CleanPlate2/app.config.js`, `CleanPlate2/eas.json`, `CleanPlate2/tsconfig.json`
- Create: `CleanPlate2/assets/icon.png` (1024×1024 PNG rendered from v1 `logo-icon.svg`)
- Create: `CleanPlate2/shared/types.ts`, `CleanPlate2/src/theme/tokens.ts`
- Test: `CleanPlate2/tests/shared-types.test.ts`

**Interfaces:**
- Produces: `BodyMode`, `FeelingToday`, `SafetyStatus`, `BodyProfile`, `ExtractedDish`, `WaiterHack`, `DishScore`, `MenuAnalysisResponse`, `ScanHistoryItem`, `validateBodyProfile(p: unknown): BodyProfile` in `shared/types.ts`.

- [ ] **Step 1:** Initialize `CleanPlate2` with Expo SDK 54, Expo Router, TypeScript strict, Vitest, and copy `logo-icon.svg` from v1; convert `logo-icon.svg` to `1024x1024` `assets/icon.png` (and `adaptive-icon.png` / `splash-icon.png`).
- [ ] **Step 2:** Configure `app.config.js` (`version: "2.0.0"`, `bundleIdentifier: "com.cleanplateai.app"`, `newArchEnabled: true`, EAS `projectId: "841acbbb-9ed2-4088-b3a5-88f92538a9b0"`, camera/photo permissions) and `eas.json` (`ascAppId: 6759740276`).
- [ ] **Step 3:** Write failing test `tests/shared-types.test.ts` asserting `validateBodyProfile()` accepts stacked modes (Primary + Secondary + `periodToday` + `feelingToday`) and rejects invalid mode enums or >3 table profiles.
- [ ] **Step 4:** Run `npx vitest run tests/shared-types.test.ts` → verify FAIL.
- [ ] **Step 5:** Implement `shared/types.ts` and `src/theme/tokens.ts`.
- [ ] **Step 6:** Run `npx vitest run tests/shared-types.test.ts` and `npx tsc --noEmit` → verify PASS.
- [ ] **Step 7:** Commit: `git init && git add . && git commit -m "chore: scaffold CleanPlate 2.0 with shared types and brand assets"`.

---

### Task 2: Official Guideline Ruleset & Deterministic Safety Post-Check

**Files:**
- Create: `worker/package.json`, `worker/tsconfig.json`, `worker/wrangler.toml`
- Create: `worker/src/guidelines/allergens.json`, `pregnancy.json`, `medical.json`, `period.json`, `glp1.json`, `sources.json`
- Create: `worker/src/safetyCheck.ts`
- Test: `worker/tests/safetyCheck.test.ts`

**Interfaces:**
- Consumes: `BodyProfile`, `DishScore`, `SafetyStatus` from `../../shared/types`.
- Produces: `applySafetyPostCheck(dishes: DishScore[], profile: BodyProfile): DishScore[]`, `OFFICIAL_SOURCES` metadata array.

- [ ] **Step 1:** Write failing tests in `worker/tests/safetyCheck.test.ts`:
  - `test_allergen_overrides_high_protein_score`: Dish `"Peanut Crusted Salmon"` with LLM `score: 9, safetyStatus: 'safe'` under `allergens: ['peanuts']` + `Fitness` → post-check forces `safetyStatus: 'avoid'`, `score <= 2`, and adds FDA/EU allergen warning.
  - `test_pregnancy_flags_caesar_brie_swordfish_tartare`: Dishes containing `"brie"`, `"swordfish"`, `"tuna tartare"`, or `"classic caesar"` under `Pregnancy` mode → forced to `'avoid'` or `'caution'` with FDA/CDC/NHS citation tag even if LLM returned `'safe'`.
  - `test_pregnancy_overrides_weight_loss_conflict`: Stacked `Pregnancy` + `Weight Loss` never allows unsafe pregnancy dish into top picks.
  - `test_period_and_feeling_bloated_flags_high_sodium`: Dish with `sodium > 1200` under `periodToday: true` or `feelingToday: 'bloated'` adds low-bloat caution note.
- [ ] **Step 2:** Run `cd worker && npx vitest run tests/safetyCheck.test.ts` → verify FAIL.
- [ ] **Step 3:** Curate structured official JSON files in `worker/src/guidelines/` (FDA Top 9 + EU 14 allergens, FDA/EPA mercury fish + CDC/NHS/ACOG pregnancy hazards, ADA/GI rules, NHS/NIH period guidance, clinical GLP-1 protein-first rules, and verified official URLs in `sources.json`).
- [ ] **Step 4:** Implement `applySafetyPostCheck()` in `worker/src/safetyCheck.ts` enforcing the exact 5-tier precedence hierarchy.
- [ ] **Step 5:** Run `cd worker && npx vitest run tests/safetyCheck.test.ts` → verify PASS.
- [ ] **Step 6:** Commit: `git add worker/ && git commit -m "feat(worker): add official guideline rulesets and deterministic safety post-check"`.

---

### Task 3: Cloudflare Worker Multimodal AI Proxy & Quota Engine

**Files:**
- Create: `worker/src/prompt.ts`, `worker/src/gemini.ts`, `worker/src/quota.ts`, `worker/src/index.ts`
- Test: `worker/tests/worker.test.ts`

**Interfaces:**
- Consumes: `applySafetyPostCheck` (Task 2), `BodyProfile`, `MenuAnalysisResponse`, `ExtractedDish` (Task 1).
- Produces: HTTP `POST /v1/analyze-menu` and `POST /v1/rescore-menu` returning JSON `MenuAnalysisResponse` (or `401`, `402 PAYMENT_REQUIRED`, `422 UNREADABLE_MENU`).

- [ ] **Step 1:** Write failing tests in `worker/tests/worker.test.ts`:
  - `test_free_user_gets_one_scan_then_402`: First call with valid `deviceId` succeeds and sets KV `free_scans:{deviceId} = 1`; second call returns `402`.
  - `test_unreadable_menu_does_not_burn_free_scan`: Mock Gemini returning `dishes: []` → Worker returns `422 UNREADABLE_MENU` and KV `free_scans:{deviceId}` remains `0`.
  - `test_premium_user_bypasses_free_limit`: Mock RevenueCat v2 returning active `Clean Plate Premium` → unlimited scans & `POST /v1/rescore-menu` allowed.
  - `test_rescore_menu_gated_to_premium`: Non-premium call to `POST /v1/rescore-menu` returns `402`.
  - `test_foreign_menu_returns_bilingual_waiter_hack`: Mock Spanish menu with `targetLanguage: 'en'` → response includes `detectedLanguage: 'es'`, `translatedName`, and `waiterHack: { userLanguage, localLanguage }`.
- [ ] **Step 2:** Run `cd worker && npx vitest run tests/worker.test.ts` → verify FAIL.
- [ ] **Step 3:** Implement `prompt.ts` (injects active Body/Life Modes, `feelingToday`, official guidelines, and bilingual waiter-hack instructions), `gemini.ts` (Gemini 2.5 Flash structured JSON schema for multimodal + text-only rescore), `quota.ts` (RevenueCat v2 API check + KV quota), and `index.ts` (routing + `X-App-Token` check).
- [ ] **Step 4:** Run `cd worker && npx vitest run` → verify all Worker tests PASS.
- [ ] **Step 5:** Commit: `git add worker/ && git commit -m "feat(worker): implement Gemini 2.5 Flash menu proxy and RevenueCat quota engine"`.

---

### Task 4: Client Storage, Keychain Device ID, API Client & RevenueCat SDK

**Files:**
- Create: `src/services/deviceId.ts`, `src/services/storage.ts`, `src/services/api.ts`, `src/services/purchases.ts`
- Create: `src/contexts/ProfileContext.tsx`, `src/contexts/SubscriptionContext.tsx`
- Test: `tests/client-services.test.ts`

**Interfaces:**
- Consumes: `shared/types.ts` (Task 1), Worker HTTP contract (Task 3).
- Produces: `getOrCreateDeviceId(): Promise<string>`, `loadProfile()`, `saveProfile()`, `loadHistory()`, `saveScan()`, `analyzeMenuImages(uris, profile, feelingToday?)`, `rescoreMenu(rawDishes, profile)`, `useProfile()`, `useSubscription()`.

- [ ] **Step 1:** Write failing tests in `tests/client-services.test.ts`:
  - `test_device_id_persists_in_secure_store`: First call generates UUID and stores in `expo-secure-store`; second call returns same UUID without regenerating.
  - `test_table_profiles_capped_at_three`: Saving a 4th table profile throws/clamps to max 3.
  - `test_api_maps_402_and_422_to_typed_errors`: `analyzeMenuImages()` throws `PaymentRequiredError` on HTTP 402 and `UnreadableMenuError` on HTTP 422.
  - `test_api_defaults_target_language_from_locale`: Passes `expo-localization` language code to Worker.
- [ ] **Step 2:** Run `npx vitest run tests/client-services.test.ts` → verify FAIL.
- [ ] **Step 3:** Implement `deviceId.ts`, `storage.ts`, `api.ts` (resizing images via `expo-image-manipulator` to 1280px JPEG 0.75 before upload), `purchases.ts` (`Clean Plate Premium` entitlement + `RevenueCatUI.presentPaywall()` + Customer Center), `ProfileContext.tsx`, and `SubscriptionContext.tsx`.
- [ ] **Step 4:** Run `npx vitest run tests/client-services.test.ts` and `npx tsc --noEmit` → verify PASS.
- [ ] **Step 5:** Commit: `git add src/ tests/ && git commit -m "feat(app): add Keychain deviceId, local storage, API client, and RevenueCat SDK"`.

---

### Task 5: Signature 10-Screen Personal Branching Onboarding

**Files:**
- Create: `src/components/onboarding/OnboardingShell.tsx`, `BranchingStep.tsx`, `CalibrationStep.tsx`, `ProfileRevealStep.tsx`, `SampleMenuPreview.tsx`
- Create: `src/components/SourcesModal.tsx`
- Create: `app/(onboarding)/index.tsx`, `app/_layout.tsx`
- Test: `tests/onboarding-flow.test.ts`

**Interfaces:**
- Consumes: `useProfile()`, `useSubscription()`, `OFFICIAL_SOURCES`.
- Produces: Complete 10-screen onboarding flow that saves `BodyProfile`, marks `onboardingCompleted: true`, and presents dismissible RevenueCat Paywall v2 on Screen 10 (dismiss = *"Try 1 Free Scan First"*).

- [ ] **Step 1:** Write failing unit tests in `tests/onboarding-flow.test.ts` verifying branching logic:
  - Selecting `Pregnancy` routes Screen 4 to Trimester + Pregnancy Safety Checklist.
  - Selecting `Period & Cycle` routes Screen 4 to Symptoms (cramps, bloating, fatigue, cravings).
  - Selecting `Weight Loss / GLP-1` routes Screen 4 to GLP-1 / appetite toggle.
  - Screen 7 requires Guideline 1.4.1 acknowledgment before advancing.
  - Dismissing Screen 10 paywall completes onboarding and routes to `/(tabs)` without locking the user out.
- [ ] **Step 2:** Run `npx vitest run tests/onboarding-flow.test.ts` → verify FAIL.
- [ ] **Step 3:** Build all 10 screens cleanly with progress bar, spring transitions, haptics, dynamic `[Name]` copy injection, clickable FDA/EU/NHS/CDC/ACOG/ADA citations on Screen 7, 3.5s animated calibration on Screen 8, interactive sample dish + waiter-hack preview on Screen 9, and RevenueCat Paywall v2 + *"Try 1 Free Scan First"* hatch on Screen 10.
- [ ] **Step 4:** Run `npx vitest run tests/onboarding-flow.test.ts` and `npx tsc --noEmit` → verify PASS.
- [ ] **Step 5:** Commit: `git add app/ src/ tests/ && git commit -m "feat(app): build 10-screen personal branching onboarding with official guideline citations"`.

---

### Task 6: Core 3-Tab App — Scan Hub, Results, Bilingual Dish Detail, History & My Body

**Files:**
- Create: `src/components/ModeStrip.tsx`, `TopPicksCarousel.tsx`, `DishCard.tsx`, `WaiterHackCard.tsx`
- Create: `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`, `app/(tabs)/history.tsx`, `app/(tabs)/my-body.tsx`
- Create: `app/results.tsx`, `app/dish-detail.tsx`
- Test: `tests/results-logic.test.ts`

**Interfaces:**
- Consumes: `useProfile()`, `useSubscription()`, `analyzeMenuImages()`, `rescoreMenu()`, `SourcesModal`.
- Produces: Complete end-to-end user journey across `Scan`, `Results`, `Dish Detail`, `History`, and `My Body`.

- [ ] **Step 1:** Write failing tests in `tests/results-logic.test.ts` verifying:
  - Filter tabs (`All`, `Safe Only`, `High Protein`, `Lowest Cal`, `Gentle / Low Bloat`) sort & filter dishes accurately.
  - `WaiterHackCard` shows the `"Show to Waiter"` local-language toggle when `waiterHack.localLanguage` is present and hides it on native-language menus.
  - Catching `PaymentRequiredError` on Scan #2 opens the RevenueCat Paywall without blocking access to `History` or `My Body`.
- [ ] **Step 2:** Run `npx vitest run tests/results-logic.test.ts` → verify FAIL.
- [ ] **Step 3:** Implement:
  - **Tab 1 (`Scan`):** Active Body & Life Mode pills + 1-tap **"How I Feel Right Now"** strip (`Bloated`, `Low Energy`, `Post-Workout`, `Light Appetite`) + unified 1–5 page Camera/Upload flow + recent scans.
  - **`results.tsx`:** Auto-detected restaurant name, Top 3 Picks hero for `[Name]`, Table Mode profile switcher (Premium upsell if free), language badge, filter pills, full dish list.
  - **`dish-detail.tsx`:** Score ring, safety status badge, mode-specific insights, **Bilingual WaiterHackCard**, and clickable **"View Official Sources"** footer.
  - **Tab 2 (`History`):** Local scan history with rename/delete and tap-to-reopen/re-score.
  - **Tab 3 (`My Body`):** Edit Body/Life Modes, daily toggles, up to 3 Table Mode profiles, Manage Subscription (RevenueCat Customer Center), Restore Purchases, Official Sources, Privacy/Terms links (`cleanplateai.com/privacy` & `/terms`), Clear Local Data.
- [ ] **Step 4:** Run `npx vitest run` and `npx tsc --noEmit` → verify all tests and typecheck PASS.
- [ ] **Step 5:** Commit: `git add app/ src/ tests/ && git commit -m "feat(app): implement 3-tab Scan, Results, Bilingual Waiter Hacks, History, and My Body"`.

---

### Task 7: RevenueCat MCP + Apple Developer (`asc`) Automation, Worker Deploy & Website Refresh

**Files:**
- Modify: `landing/src/pages/index.astro` (in `Super60x/CleanPlate` or copied `landing/` for `cleanplateai.com` refresh — keeping live `/privacy` & `/terms` untouched)

**Interfaces:**
- Consumes: Deployed Worker URL, RevenueCat project `projeb656298`, App Store Connect app `6759740276`.
- Produces: Live Cloudflare Worker, configured RevenueCat Paywall v2 + `$9.99/mo` & `$49.99/yr` (7-day trial) in App Store Connect, TestFlight build `2.0.0`, and updated `cleanplateai.com` landing copy.

- [ ] **Step 1:** Deploy Cloudflare Worker (`cd worker && npx wrangler deploy`) and set secrets (`GEMINI_API_KEY`, `REVENUECAT_SECRET_KEY`, `APP_CLIENT_TOKEN`); verify `POST /v1/analyze-menu` health with a sample test payload.
- [ ] **Step 2:** Using **RevenueCat MCP** (`projeb656298`), verify `cleanplate_premium_monthly` & `cleanplate_premium_annual` products under `Clean Plate Premium`, create and publish the Paywall v2 template (`create-paywall-ai` / `publish-paywall`), and attach it to the current offering.
- [ ] **Step 3:** Using **`asc` CLI** (`ascAppId: 6759740276`), configure `$9.99/mo` & `$49.99/yr` subscription pricing + 7-day introductory free trial, update v2.0.0 metadata/keywords/review notes (including official guideline citations & Guideline 1.4.1 compliance note), and verify metadata with `asc` validation.
- [ ] **Step 4:** Run `eas build --platform ios --profile production --non-interactive` and `eas submit --platform ios --profile production` to push `2.0.0` to TestFlight.
- [ ] **Step 5:** Refresh `cleanplateai.com` landing page (`index.astro`) to highlight CleanPlate 2.0's Body & Life Modes, 1-tap *"How I Feel Today"*, Bilingual Waiter Hacks, and Official FDA/EU/NHS/CDC/ACOG Guideline backing.
- [ ] **Step 6:** Commit final config and website updates.
