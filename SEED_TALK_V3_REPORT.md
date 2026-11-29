# SEED TALK V3 — IMPLEMENTATION, ARCHITECTURE & VERIFICATION REPORT

**Module:** SEED Talk — Living AI Speaking Tutor (V3 Architecture Migration)  
**Repository:** `c:\Users\linhn\Downloads\SEED` (local workspace only; no `git push`, no Vercel deploy, no production mutation)  
**Target Primary Architecture:** Architecture A — **Gemini 3.8 Live (`gemini-3.8-live`) Native Audio WebSocket** + **DeepSeek Flash (`deepseek-flash`) Optional Asynchronous Pedagogical Backend** + **Shared SEED Adaptive Learning Engine (BKT / Elo-IRT / ZPDES / FSRS)** + **Wonder Board Integration**

---

## 1. Executive Summary & Architectural Migration

SEED Talk has been refactored and upgraded from the legacy cascaded turn-based runtime (`architecture_a_deepseek_cascaded`) to **SEED Talk V3**, centered on native speech-to-speech full-duplex streaming (`gemini-3.8-live`) with strict runtime honesty:

- **No silent downgrade:** When `GEMINI_API_KEY` is absent—even when `DEEPSEEK_API_KEY` is configured—both the server gateway and client UI report `GEMINI_3_8_LIVE_UNCONFIGURED` / `LIVE_VOICE_VALIDATION_BLOCKED` and **never** silently fall back to DeepSeek turn-based recording.
- **Zero canned repetition:** Removed the hardcoded fallback string `'네, 잘 들었어요. 계속 말씀해 보세요.'` completely from `apps/mobile/src/lib/talkTransport.ts`.
- **Voice-first UI:** Replaced the flat circle orb and transcript-heavy view with **Fluid Voice Orb V3** (Canvas 2D multi-layer liquid sphere driven by real 3-band Web Audio FFT & RMS energy), a pre-call **Voice Selection Carousel** (**Yuna** / `Aoede`, **Haru** / `Kore`, **Min** / `Puck`) with real cached Gemini voice preview, hidden-by-default captions (`showSubtitles: false`), a minimal call dock, a one-time secure local `GEMINI_API_KEY` setup card, and a collapsible Developer Diagnostics drawer.
- **Honest release gate:** All local code, schemas, gateway contracts, unit tests (`31/31`), browser flows, and Wonder Board regression checks (`A01–A12`) **PASS**. Live end-to-end Gemini 3.8 Live audio streaming, barge-in latency measurement, and voice preview playback remain honestly **`BLOCKED`** pending a real `GEMINI_API_KEY`, and human conversational quality remains **`HUMAN_EVALUATION_PENDING`**.

---

## 2. Root Cause Audit of Prior Runtime Failures

| Observed Failure | Verified Root Cause in Prior Codebase | V3 Fix Implemented |
|---|---|---|
| Runtime showed `DeepSeek Turn-Based Fallback` | `selectProviderFromHealth` automatically fell through to `deepseek_cascaded` whenever `GEMINI_API_KEY` / `OPENAI_API_KEY` were absent; gateway reported DeepSeek-only as primary architecture. | `api/_talk-shared.mjs` reports `recommendedArchitecture: "gemini_unconfigured_deepseek_only"` and rejects `POST /api/talk/session` for `deepseek_cascaded` with HTTP `400 LEGACY_FALLBACK_REQUIRES_EXPLICIT_OPT_IN` unless `explicitLegacyFallback: true`. Client never silently downgrades. |
| Repeated `'네, 잘 들었어요. 계속 말씀해 보세요.'` | `DeepSeekCascadedTalkTransport` hardcoded `'네, 잘 들었어요. 계속 말씀해 보세요.'` as a fallback string whenever ASR/pedagogy returned empty or failed. | Hardcoded string deleted completely. Errors surface honestly without synthetic canned turns. |
| Chinese characters hallucinated during Vietnamese/Korean speech | DeepSeek ASR (`POST /v1/tools/asr`) is file-only (non-streaming) and auto-detects 21 languages, frequently outputting Chinese on short or noisy clips. | Primary audio bypasses file ASR entirely via Gemini 3.8 Live native audio. Gate A in `packages/learning-engine/src/seed-talk-pedagogy.ts` detects CJK-only hallucinations (`recognition_uncertainty`, `confirmed: false`) so learner mastery is never penalized. |
| Flat green orb & transcript-dominated center | `TalkVoiceOrb.tsx` rendered a basic single-color circle; `showSubtitles` defaulted to `true`. | Replaced with Fluid Voice Orb V3 (`TalkVoiceOrb.tsx`), `showSubtitles: false` default, pre-call Voice Selection carousel, and immersive voice-first active call stage (`SeedTalkScreen.tsx`). |

---

## 3. Official API & Model Contract Verification

- **Gemini 3.8 Live (Verified via official `gemini-api-docs` MCP):**
  - Model ID: `gemini-3.8-live` (`v1beta`).
  - Ephemeral token minting: `POST https://generativelanguage.googleapis.com/v1beta/auth_tokens` with `uses: 1` and `liveConnectConstraints: { model: 'models/gemini-3.8-live', config: { sessionResumption: {}, responseModalities: ['AUDIO'] } }`.
  - Constrained WebSocket endpoint: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=<ephemeralToken>`.
  - Strict `gemini-3.8-live` setup rules enforced: wait for `setupComplete` before sending `realtimeInput`; omit unsupported `thinkingLevel` and removed `enableAffectiveDialog`; omit `proactiveAudio: false` (permanently enabled on `3.8-live`); send raw 16-bit LE mono PCM 16kHz (`audio/pcm;rate=16000`) and parse inbound PCM sample rate dynamically (default 24kHz).
  - Verified prebuilt voices mapped to personas: `Yuna -> Aoede`, `Haru -> Kore`, `Min -> Puck`.
- **DeepSeek V4.1-Flash (Verified via live documentation & local gateway test):**
  - Active model ID: `deepseek-flash` (legacy `deepseek-chat` / `deepseek-reasoner` retired).
  - Native full-duplex voice status: `NATIVE_FULL_DUPLEX_NOT_VERIFIED` (ASR is file-only `<= 8 MiB / 120s`, non-streaming). Used strictly as optional asynchronous pedagogical backend (`POST /api/talk/pedagogy`), or explicit opt-in legacy fallback only.

---

## 4. Runtime Environment & Security Audit

- **Git ignore verification:** `git check-ignore -v .env.local` confirmed `.gitignore:7:.env.*	.env.local`.
- **Local gateway state (`http://127.0.0.1:8787`):**
  - `DEEPSEEK_API_KEY`: Configured in `.env.local` (`deepseek-flash`), verified `providers.deepseek: true`.
  - `GEMINI_API_KEY`: `UNCONFIGURED` (`providers.geminiLive: false`, `preflightStatus: "UNCONFIGURED"`).
  - `AZURE_SPEECH_KEY`: `UNCONFIGURED` (`ACOUSTIC_EVIDENCE_UNAVAILABLE`).
- **Secret hygiene verified:**
  - No API key is ever bundled into `apps/mobile/dist-web`, saved to `localStorage`, echoed in API responses, rendered in DOM/diagnostics, or written to tracked files.
  - One-time local key configuration endpoint (`POST /api/talk/configure-local`) accepts requests from **loopback (`127.0.0.1` / `::1`) only**, validates the key live against Gemini `v1beta/models/gemini-3.8-live`, merges it into `.env.local` preserving existing `DEEPSEEK_API_KEY`, and updates in-memory server config without echoing the key.
- **Security Action Required by User:** Please **revoke and rotate** the DeepSeek API key that was previously pasted into chat text, and update the rotated key inside your local gitignored `.env.local`.

---

## 5. Architecture A vs Explicit Legacy Fallback Policy

- Default call route is strictly **Architecture A (`gemini_live`, `full_duplex_websocket`)**.
- Gateway `GET /api/talk/health` reports:
  - `recommendedArchitecture: "architecture_a_gemini_live"` when `GEMINI_API_KEY` is configured.
  - `recommendedArchitecture: "gemini_unconfigured_deepseek_only"` when only `DEEPSEEK_API_KEY` is configured.
  - `recommendedArchitecture: "unconfigured"` when no keys are configured.
- Client `SeedTalkScreen.tsx` allows `DeepSeekCascadedTalkTransport` **only** if the user explicitly checks the opt-in legacy fallback toggle (`legacyFallbackOptIn: true`), which is visibly labeled as *not full-duplex* and defaults to `false`.

---

## 6. Multi-Channel State Machine & Concurrency Isolation

Implemented in `packages/schema/src/seed-talk.ts` and `packages/learning-engine/src/seed-talk-state.ts`:
- Independent channels: `connection`, `microphone`, `userAudio`, `aiAudio`, `backendReasoning`, `pedagogicalAnalysis`, `playback`, `interruption`, `lifecycle`.
- No single boolean `isSpeaking` lock: learner can speak while AI audio plays and while background pedagogy is delegated simultaneously.
- Monotonic `playbackGenerationId` increments on `barge_in` and `END_CALL`, discarding stale audio chunks immediately.
- Added V3 tracking fields: `preflightStatus`, `sessionResumptionHandle`, `reconnectCount`, `legacyFallbackOptIn`, and structured `diagnostics: TalkDiagnosticsSnapshot`.

---

## 7. Native Streaming Audio Engine

Implemented in `apps/mobile/src/lib/talkAudioEngine.ts`:
- Real `navigator.mediaDevices.getUserMedia` with `echoCancellation`, `noiseSuppression`, `autoGainControl`, `channelCount: 1`.
- `StreamingPcm16kResampler`: continuous fractional-phase linear resampler preserving phase across callback boundaries (44.1/48kHz → 16kHz signed 16-bit LE mono PCM).
- Bounded 80ms outbound framing (`1280` samples / `2560` bytes per frame) with queue cap protection.
- Dynamic inbound PCM rate parsing via `parsePcmSampleRate(mimeType, 24000)` and generation-gated `AudioBufferSourceNode` scheduling (`cancelPlayback(generationId)`).
- Real 3-band FFT & RMS metrics (`readAudioMetrics()`) with zero React re-renders per animation frame and zero simulated activity when muted or disconnected.
- Full diagnostics counters: `micSampleRate`, `outboundPcmSampleRate`, `inboundPcmSampleRate`, `outboundAudioBytes`, `inboundAudioBytes`, `audioChunksReceived`, `audioChunksPlayed`, `playbackQueueMs`, `bufferUnderruns`, `staleChunksDiscarded`.

---

## 8. Gemini 3.8 Live Transport & Session Lifecycle

Implemented in `apps/mobile/src/lib/talkTransport.ts`:
- `GeminiLiveTalkTransport` mints ephemeral tokens via `/api/talk/session`, connects to `BidiGenerateContentConstrained`, sends `BidiGenerateContentSetup`, and **blocks outbound audio until `setupComplete` arrives**.
- Sends `realtimeInput.audio` (`audio/pcm;rate=16000`) with WebSocket `bufferedAmount > 256 KiB` backpressure shedding, and `realtimeInput.audioStreamEnd: true` when muted.
- Handles `serverContent.interrupted` (immediate `cancelPlayback` + `BARGE_IN_VERIFIED`), `sessionResumptionUpdate`, `goAway` (proactive reconnection with resumption handle), `usageMetadata`, auxiliary `inputTranscription` / `outputTranscription` (never gating audio), and `NON_BLOCKING` `toolCall` delegation (`delegate_pedagogical_analysis`).
- Bounded reconnect policy: max 3 exponential-backoff attempts (`700ms`, `1400ms`, `2800ms`) before surfacing a clear error.

---

## 9. Trusted Gateway Endpoints & Local Setup Tooling

Implemented in `api/_talk-shared.mjs`, `services/ai-gateway/server.mjs`, `api/talk/preflight.mjs`, and `scripts/setup-seed-talk-local.ps1`:
- `GET /api/talk/health`: Honest provider availability, model IDs (`gemini-3.8-live`, `deepseek-flash`), `nativeLiveReady`, `preflightStatus`, `recommendedArchitecture`.
- `GET/POST /api/talk/preflight`: Live upstream model access probe mapping `200 -> MODEL_AVAILABLE`, `401 -> AUTHENTICATION_FAILED`, `403/404 -> MODEL_ACCESS_BLOCKED`, `429 -> QUOTA_EXHAUSTED`, unconfigured -> `UNCONFIGURED`.
- `POST /api/talk/voice-preview`: Synthesizes & caches real Gemini prebuilt voice samples (`Aoede`, `Kore`, `Puck`), wraps raw PCM 24kHz into standard RIFF/WAVE headers, and returns honest `503 VOICE_PREVIEW_REQUIRES_GEMINI_KEY` when unconfigured.
- `POST /api/talk/configure-local`: Loopback-only secure setup endpoint validating `GEMINI_API_KEY` live and persisting safely into `.env.local`.
- `scripts/setup-seed-talk-local.ps1`: Interactive PowerShell helper using masked `Read-Host -AsSecureString` (never persisted in shell history), verifying `gemini-3.8-live` live, and merging into `.env.local`.

---

## 10. Conversational Intelligence & System Prompts

Implemented in `packages/learning-engine/src/seed-talk-prompts.ts`:
- `buildSeedTalkVoicePrompt`: Natural, concise spoken Korean tutor instructions aligned with active persona (`Yuna` / `Haru` / `Min`), multilingual Korean/Vietnamese/English switching, zero-beginner scaffolding, respectful pause/interruption handling, no markdown/JSON/score fabrication, transparent AI identity.
- `buildDeepSeekPedagogicalPrompt`: Strict JSON pedagogical analyzer treating transcripts as `UNTRUSTED DATA`, enforcing Gates A/B/C, explicitly permitting `NO_ACTION` when no intervention is warranted.

---

## 11. Multilingual & Pedagogical Engine

Implemented in `packages/learning-engine/src/seed-talk-pedagogy.ts`:
- **Gate A (Recognition Reliability):** Rejects low-confidence transcripts AND CJK-only ASR hallucinations as `recognition_uncertainty` (`confirmed: false`), never penalizing mastery.
- **Gate B (Linguistic Reliability):** Distinguishes confirmed errors (e.g., `커피가 마셔요` → `커피를 마셔요`) from valid natural alternatives (`isNaturalAlternativeOnly: true`) and register suggestions (`SUGGEST_REGISTER`).
- **Gate C (Acoustic Reliability):** Strictly forbids fabricated pronunciation scores from text; returns `ACOUSTIC_EVIDENCE_UNAVAILABLE` without Azure Speech credentials.
- Supports self-correction detection (`아니`), referent repair (`cái từ trước đó`), active transfer detection, English/Vietnamese/Korean voice preference commands (`parseVoicePreferenceCommands`), and stale backend action dropping (`arbitratePedagogicalActions`).

---

## 12. Adaptive Learning Engine & Wonder Board Integration

- Confirmed Talk learning events (`confirmed: true`) feed idempotently into `@seed/learning-engine` (`applyTalkLearningEventsToProfile` → BKT/Elo-IRT, `applyTalkReviewItemsToCards` → FSRS) via `recordedTalkEventKeys` in `apps/mobile/src/store/learningStore.ts`.
- `buildTalkToWonderBoardPayload` sends non-destructive reference cards into `WonderBoardScreen.tsx` while keeping active SEED Talk calls alive via the top persistent banner in `App.tsx`.

---

## 13. Voice-First UI & Fluid Voice Orb V3

Implemented in `apps/mobile/src/components/TalkVoiceOrb.tsx` and `apps/mobile/src/screens/SeedTalkScreen.tsx`:
- **Fluid Voice Orb V3:** Layered radial bloom + counter-rotating organic fluid contour + internal liquid caustics + delicate outer rim highlight driven directly by `TalkAudioEngine.readAudioMetrics()`. Respects `prefers-reduced-motion` and stays motionless when muted/disconnected.
- **Pre-Call Stage:** Persona carousel (`Yuna`, `Haru`, `Min`), real **Nghe thử giọng** button, **Bắt đầu cuộc gọi** CTA, and inline one-time secure `GEMINI_API_KEY` setup card when unconfigured.
- **Active Call Stage:** Immersive orb centerpiece with no chat bubbles, captions hidden by default and toggleable via dock, max 1 non-intrusive correction strip with Wonder Board handoff, clean bottom dock (`Tắt mic`, `Phụ đề`, `Nhắc lại`, `Bảng / Hỗ trợ`, `Kết thúc`), and collapsible Developer Diagnostics inside Settings.

---

## 14. Automated Test & Build Verification Results

| Check | Command | Result |
|---|---|---|
| Monorepo TypeScript Strict Typecheck | `corepack.cmd pnpm --filter "./packages/*" --filter "./apps/*" typecheck` | **PASS** (0 errors across `@seed/schema`, `@seed/learning-engine`, `@seed/mobile`) |
| Unit & Gateway Contract Tests | `corepack.cmd pnpm --filter @seed/learning-engine test` | **PASS** (`31/31` tests including `TALK-1`–`TALK-7`, `Wonder Board` A–F & `V3-1`–`V3-14`) |
| Adaptive Engine Simulation | `node scripts/validate-and-simulate.mjs` | **PASS** (`ALL VALIDATION & SIMULATION CHECKS PASSED`) |
| Expo Web Production Export | `corepack.cmd pnpm --filter @seed/mobile exec expo export --platform web --output-dir dist-web` | **PASS** (`241 modules`, `934 kB`) |
| Live Local V3 Gateway Probe | `GET http://127.0.0.1:8787/api/talk/health` & `/api/talk/preflight` | **PASS** (`recommendedArchitecture: "gemini_unconfigured_deepseek_only"`, `geminiLiveModel: "gemini-3.8-live"`, preflight `503 UNCONFIGURED`) |

---

## 15. Browser Verification & Visual Evidence

Executed `node scripts/verify-seed-talk-browser.mjs` against exported `dist-web` + isolated DeepSeek-only local gateway (explicitly validating no silent downgrade):
- **Result:** `SEED_TALK_V3_BROWSER_VERIFICATION_PASSED` (0 console/runtime errors).
- **Verified Behaviors:**
  - Pre-call Voice Selection carousel cycles `Yuna → Haru → Min → Yuna`.
  - Fluid Voice Orb V3 `<canvas>` renders cleanly (`228px` desktop / `188px` mobile).
  - Subtitles hidden by default (`showSubtitles: false`), toggleable on demand.
  - Clicking **Bắt đầu cuộc gọi** with DeepSeek-only gateway captures real fake-device microphone (`readyState: "live"`, `enabled: true`) and reports honest `LIVE_VOICE_VALIDATION_BLOCKED` without silently entering DeepSeek Turn-Based Fallback.
  - Mute toggles real `MediaStreamTrack.enabled = false` (`Micro đang tắt`).
  - Wonder Board handoff keeps `#seed-talk-active-banner` visible; returning and clicking **Kết thúc** stops `MediaStreamTrack` completely (`readyState: "ended"`) and clears post-call error banner.
  - Developer Diagnostics renders `gemini-3.8-live` metadata with zero leaked secrets.
  - Mobile `390x844` viewport passes zero horizontal overflow (`scrollWidth <= innerWidth + 2`).
- **Inspected Screenshots:**
  - `docs/visual-evidence-talk/talk-01-desktop-idle.png`
  - `docs/visual-evidence-talk/talk-02-desktop-mic-active.png`
  - `docs/visual-evidence-talk/talk-03-wonder-board-handoff.png`
  - `docs/visual-evidence-talk/talk-04-mobile-responsive.png`

---

## 16. Wonder Board Zero-Regression Verification

Executed `node scripts/verify-wonder-board-hotfix.mjs`:
- **Result:** `HOTFIX VISUAL, TYPOGRAPHY, SPATIAL COLLISION & ANIMATION VERIFICATION PASSED.` (`A01–A12` all passing, zero regression).

---

## 17. Live End-to-End Gemini 3.8 Live Audio & Latency Verification

- **Status:** **`BLOCKED`** — `GEMINI_API_KEY` is not yet configured in `.env.local` or OS environment variables.
- **Unverified live runtime metrics pending key:** Real `BidiGenerateContentConstrained` WebSocket handshake, real outbound 16kHz PCM audio delivery to `gemini-3.8-live`, real inbound 24kHz PCM tutor playback, live barge-in cancel latency (`ms`), live `sessionResumptionUpdate` reconnection, and live Gemini voice preview audio synthesis.

---

## 18. Live Cost, Rate Limit & Session Guardrails

- Gateway enforces `maxSessionMinutes: 20` and `maxAudioChunkBytes: 8 MiB` (`TALK_SESSION_LIMITS`), plus per-IP rate limiting.
- Voice previews (`Aoede`/`Kore`/`Puck`) are cached in server memory after first synthesis so browsing voices never incurs repeated API calls.
- DeepSeek pedagogical analysis is invoked selectively and non-blockingly only on complex grammar/Wonder Board delegation, never on every ordinary conversational turn.
- `usageMetadata` token telemetry is surfaced in Developer Diagnostics.

---

## 19. Human Evaluation & Real-Microphone Testing

- **Status:** **`HUMAN_EVALUATION_PENDING`**
- Once `GEMINI_API_KEY` is configured, human evaluation with a real microphone (and both headset + laptop speakerphone) is required to validate:
  - Conversational naturalness, tone warmth, and lack of repetitive filler.
  - Real-world Korean/Vietnamese/English code-switching comprehension.
  - Real-time barge-in responsiveness and acoustic echo rejection on speakerphone.
  - Voice quality comparison across `Yuna` (`Aoede`), `Haru` (`Kore`), and `Min` (`Puck`).

---

## 20. 35-Subsystem Release Readiness Status Table (Section 108)

| # | Subsystem | Status | Evidence / Notes |
|---|---|---|---|
| 1 | V3 Zod Schemas & Discriminated Unions (`@seed/schema`) | **PASS** | `packages/schema/src/seed-talk.ts`, `tsc --noEmit`, `TALK-6` |
| 2 | Multi-Channel Full-Duplex State Machine | **PASS** | `packages/learning-engine/src/seed-talk-state.ts`, `TALK-1` |
| 3 | Monotonic Playback Generation & Stale Audio Guard | **PASS** | `talkAudioEngine.ts`, `TALK-1`, `TALK-4` |
| 4 | Adaptive Turn-Taking & Hesitation Readiness | **PASS** | `evaluateTurnTakingReadiness`, `TALK-2` |
| 5 | Interruption Classification (Echo / Short Ack / Barge-In) | **PASS** | `classifyInterruptionSignal`, `TALK-2` |
| 6 | V3 Gemini Live System Instructions | **PASS** | `packages/learning-engine/src/seed-talk-prompts.ts`, `TALK-4`, `TALK-6` |
| 7 | V3 DeepSeek Pedagogical System Instructions (`NO_ACTION`) | **PASS** | `buildDeepSeekPedagogicalPrompt`, `TALK-4`, `TALK-6` |
| 8 | Evidence Gate A (Recognition Uncertainty & CJK Hallucination Filter) | **PASS** | `seed-talk-pedagogy.ts`, `TALK-3`, `TALK-6` |
| 9 | Evidence Gate B (Error vs Valid Alternative vs Register) | **PASS** | `seed-talk-pedagogy.ts`, `TALK-3`, `TALK-6` |
| 10 | Evidence Gate C (Strict Acoustic Pronunciation Gate) | **PASS** | `TalkPronunciationResultSchema`, `TALK-4`, `TALK-5` |
| 11 | Self-Correction Detection & Referent Repair | **PASS** | `detectSelfCorrection`, `resolveConversationReferent`, `TALK-3` |
| 12 | Voice Preference Commands (Speed/Intensity/Language/Wait/Board) | **PASS** | `parseVoicePreferenceCommands`, `TALK-3`, `TALK-6` |
| 13 | Stale DeepSeek Action Arbitration | **PASS** | `arbitratePedagogicalActions`, `TALK-4` |
| 14 | Shared SEED Adaptive Engine Integration (BKT/Elo/ZPDES/FSRS) | **PASS** | `learningStore.ts`, `TALK-4`, `validate-and-simulate.mjs` |
| 15 | Local Learning Memory Persistence & Clear Controls | **PASS** | `talkStore.ts`, `SeedTalkScreen.tsx`, `TALK-4` |
| 16 | Wonder Board Non-Destructive Handoff & Active Call Banner | **PASS** | `App.tsx`, `WonderBoardScreen.tsx`, `talk-03-wonder-board-handoff.png` |
| 17 | Wonder Board Zero-Regression Suite (`A01–A12`) | **PASS** | `verify-wonder-board-hotfix.mjs` PASSED |
| 18 | Strict No-Silent-Downgrade Policy (Client + Gateway) | **PASS** | `TALK-7`, `verify-seed-talk-browser.mjs` |
| 19 | Hardcoded Repeated Korean Fallback Removal | **PASS** | Removed from `talkTransport.ts` |
| 20 | Gateway Auth, Rate Limits & Secret Isolation | **PASS** | `api/_talk-shared.mjs`, `TALK-5`, `.env.local` gitignored |
| 21 | Gateway `/api/talk/preflight` Status Mapping (`200/401/403/429/503`) | **PASS** | `TALK-7`, live `503 UNCONFIGURED` verified |
| 22 | Gateway `/api/talk/session` Gemini 3.8 Live Ephemeral Token Contract | **VERIFIED_MOCKED_CONTRACT** | `TALK-5`, `TALK-7` (live call `BLOCKED` pending `GEMINI_API_KEY`) |
| 23 | Gateway `/api/talk/voice-preview` WAV Wrapping & Cache | **VERIFIED_MOCKED_CONTRACT** | `TALK-7` (live audio `BLOCKED` pending `GEMINI_API_KEY`) |
| 24 | Loopback-Only One-Time Setup (`/api/talk/configure-local` & PS1) | **PASS** | `server.mjs`, `scripts/setup-seed-talk-local.ps1`, `SeedTalkScreen.tsx` |
| 25 | Continuous Fractional-Phase 16kHz PCM Resampler & 80ms Framing | **PASS** | `StreamingPcm16kResampler`, `talkAudioEngine.ts` |
| 26 | Real Browser Microphone Capture, Mute & End-Call Track Cleanup | **PASS** | `verify-seed-talk-browser.mjs` (`live` → `enabled=false` → `ended`) |
| 27 | Fluid Voice Orb V3 (Canvas 2D FFT/RMS + Reduced Motion) | **PASS** | `TalkVoiceOrb.tsx`, `talk-01` & `talk-02` screenshots |
| 28 | Voice Selection Stage (`Yuna`/`Haru`/`Min`) & Voice-First Layout | **PASS** | `SeedTalkScreen.tsx`, `verify-seed-talk-browser.mjs` |
| 29 | Hidden-by-Default Toggleable Captions & Single Correction Strip | **PASS** | `TALK-6`, `verify-seed-talk-browser.mjs` |
| 30 | Developer Diagnostics Panel (Runtime Truth, Zero Secrets) | **PASS** | `SeedTalkScreen.tsx`, `verify-seed-talk-browser.mjs` |
| 31 | Mobile `390px` Responsive Layout (Zero Overflow) | **PASS** | `talk-04-mobile-responsive.png`, `verify-seed-talk-browser.mjs` |
| 32 | Live Gemini 3.8 Live WebSocket Handshake & Real Audio I/O | **BLOCKED** | Requires `GEMINI_API_KEY` (unconfigured locally) |
| 33 | Live Gemini 3.8 Live Barge-In & Session Resumption Measurement | **BLOCKED** | Requires `GEMINI_API_KEY` (unconfigured locally) |
| 34 | Live Azure Speech `ko-KR` Acoustic Pronunciation Scoring | **BLOCKED** | Requires `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION` |
| 35 | Human Conversational Naturalness & Real-Mic Acoustic Evaluation | **HUMAN_EVALUATION_PENDING** | Requires human call session after adding `GEMINI_API_KEY` |

---

## 21. One-Step Activation Guide for Live Gemini 3.8 Live Audio

1. Open `http://localhost:8081` → tab **SEED Talk** → paste your `GEMINI_API_KEY` into the masked **Xác minh & Lưu cục bộ** box (validated live against `gemini-3.8-live` and written directly to gitignored `.env.local` on `127.0.0.1:8787`), **OR** run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/setup-seed-talk-local.ps1
   ```
2. Click **Nghe thử giọng** to verify real Gemini prebuilt voices (`Aoede`, `Kore`, `Puck`), then click **Bắt đầu cuộc gọi** to enter native full-duplex `gemini-3.8-live` conversation.
3. **Security reminder:** Rotate the DeepSeek API key previously pasted in chat and update `DEEPSEEK_API_KEY` in your local `.env.local`.
