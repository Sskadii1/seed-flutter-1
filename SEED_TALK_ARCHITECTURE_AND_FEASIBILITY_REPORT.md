# SEED Talk — Architecture, Provider Feasibility & Verification Report

## 1. Phase 0 — Repository & Credentials Audit

- **Repository verified:** `C:\Users\linhn\Downloads\SEED` (pnpm monorepo: `@seed/schema`, `@seed/learning-engine`, `@seed/mobile`, `api/`, `services/ai-gateway/`).
- **Localhost URL verified:** Expo Web dev server runs on `http://localhost:8081` (note: earlier `http://localhost:4173` was not active in this environment; Expo Web serves directly on port `8081`, while browser verification scripts spin up an isolated static server on an ephemeral port).
- **Environment Credentials Presence Check (values never printed or stored):**
  - `DEEPSEEK_API_KEY`: `False`
  - `OPENAI_API_KEY`: `False`
  - `GEMINI_API_KEY`: `False`
  - `GOOGLE_API_KEY`: `False`
  - `AZURE_SPEECH_KEY` / `AZURE_SPEECH_REGION`: `False`
  - `SEED_GATEWAY_TOKEN`: `False`
- **Baseline & Existing Subsystems Verified:**
  - `packages/schema` & `packages/learning-engine`: Zod schemas, Hangul Jamo automata (`hasBatchim`, `attachParticle`), FSRS-4.5, BKT + Elo-IRT + Wilson 85% + ZPDES, Wonder Board V3 engine.
  - Existing 24 unit tests + 3-stage `validate-and-simulate.mjs` + Wonder Board hotfix browser test suite (`A01–A12`) all pass with zero regression (fixed a pre-existing `WonderBoardScreen.tsx` `prefers-reduced-motion` completion callback cancellation race discovered during regression verification).

---

## 2. Provider Capability Matrix & DeepSeek Feasibility Report

### 2.1 DeepSeek Feasibility Evaluation

- **Text Pedagogical Intelligence (`POST https://api.deepseek.com/chat/completions`, `deepseek-chat`):** Strong for structured Vietnamese-to-Korean SLA reasoning, grammar/particle diagnostics, naturalness alternatives, and JSON teaching action generation.
- **Speech-to-Text (`POST https://api.deepseek.com/v1/tools/asr`):**
  - Supports 21 languages including Korean (`ko`) and Vietnamese (`vi`) with auto-detection.
  - **File-based synchronous `multipart/form-data` only** (16-bit PCM WAV or Ogg Opus, max **8 MiB**, max **120 seconds**). Streaming real-time recognition is **not supported**.
- **Text-to-Speech (`POST` / `wss://api.deepseek.com/v1/tools/tts`):**
  - Supports streaming WebSocket (`wss://api.deepseek.com/v1/tools/tts`) with Korean & Vietnamese auto-detection, voices `stella` and `tide`, `wav` or 24kHz mono `pcm`, and `filter_markdown: true`.
- **Native Full-Duplex Verdict:** **`NATIVE_FULL_DUPLEX_NOT_VERIFIED`**. DeepSeek provides separate file-based ASR, text LLM, and TTS endpoints rather than a single native bidirectional audio-to-audio full-duplex model with built-in acoustic barge-in. Therefore, DeepSeek alone is implemented strictly as **Architecture A (`cascaded_turn_based_fallback`)** and is **never** labeled as full-duplex.

### 2.2 Provider Comparison Matrix (Official Docs Verified)

| Capability | OpenAI GPT-Live / Realtime | Gemini Live (`v1beta` WSS) | DeepSeek Cascaded (ASR+LLM+TTS) | Azure Speech (`ko-KR`) |
| --- | --- | --- | --- | --- |
| Native Full-Duplex Streaming | Yes (WebRTC media + `oai-events` DC) | Yes (WSS 16kHz PCM in / 24kHz PCM out) | **`NATIVE_FULL_DUPLEX_NOT_VERIFIED`** | Acoustic assessment only |
| Client Auth Security | Ephemeral `client_secrets` / backend SDP exchange | Single-use `auth_tokens` (`uses: 1`, constrained) | Server-side proxy (`/api/talk/*`) | Server-side proxy (`/api/talk/pronunciation`) |
| Native Barge-In / Cancellation | Built-in VAD + `response.cancel` + `output_audio_buffer.clear` | Server VAD (`END_SENSITIVITY_LOW`) + `serverContent.interrupted` | Turn-based abort + local playback stop | N/A |
| Korean + Vietnamese Continuity | Native multilingual audio model | Native multilingual audio model | Text LLM strong; file ASR adds turn latency | `ko-KR` locale only |
| Pronunciation Scoring | Transcript-only (cannot score acoustics alone) | Transcript-only (cannot score acoustics alone) | Text-only (forbidden from fake scoring) | **Yes** (`AccuracyScore`, `FluencyScore`, `ProsodyScore`, IPA phonemes) |
| Async Pedagogical Delegation | Client delegation tool (`delegate_pedagogical_analysis`) | `NON_BLOCKING` function calling | Direct backend pipeline | N/A |

---

## 3. Architecture Decision

**Selected Primary Architecture:** **Architecture C — Native Voice Model + DeepSeek Pedagogical Backend + Shared SEED Adaptive Engine**, paired with **Architecture A (`DeepSeekCascadedTalkTransport`)** strictly labeled as a **Turn-Based Fallback** when only `DEEPSEEK_API_KEY` is configured.

1. **Fast Conversation Path:** Browser `TalkAudioEngine` (`getUserMedia` with hardware AEC/NS/AGC + `AnalyserNode`) streams directly to OpenAI GPT-Live (`OpenAiWebRtcTalkTransport`) or Gemini Live (`GeminiLiveTalkTransport`) using backend-minted ephemeral sessions.
2. **Deep Pedagogical Path (Async & Non-Blocking):** Non-trivial grammar, register, naturalness, and Wonder Board actions delegate asynchronously to `/api/talk/pedagogy` (DeepSeek backend with `buildDeepSeekPedagogicalPrompt()` and strict untrusted-data isolation). `arbitratePedagogicalActions()` drops stale actions if the learner shifted topics or self-corrected before the backend returned.
3. **Three Independent Evidence Gates:**
   - **Gate A (`recognitionReliability`):** Confidence `< 0.55` or empty/non-letter transcripts suppress grammar errors and emit `recognition_uncertainty` only.
   - **Gate B (`linguisticReliability`):** Distinguishes confirmed particle/allomorphy errors (`커피가 마셔요` → `커피를 마셔요`) from valid natural expressions (`저는 커피를 좋아해요` vs casual `커피 좋아해요`).
   - **Gate C (`acousticReliability`):** Pronunciation scores are strictly gated behind `TalkPronunciationResultSchema` (`VERIFIED_ACOUSTIC` from Azure `ko-KR` vs `ACOUSTIC_EVIDENCE_UNAVAILABLE`); text-only providers never fabricate scores.

---

## 4. Unit Economics & Cost Controls

*(Estimated public API pricing; exact billing varies by tier and region. No automated cloud calls were executed in this repo without user keys.)*

- **DeepSeek Cascaded Fallback:** ASR `~$0.058–$0.116/hr` audio + `deepseek-chat` text tokens + TTS `~$0.225–$0.45 / 10k chars`. Lowest cost, higher end-to-end turn latency due to file-based ASR upload.
- **Gemini Live / OpenAI GPT-Live:** Higher per-minute native audio cost; kept efficient by:
  - Compact delegation payloads (`buildDelegationPayload` sends only last 6 subtitle turns + active topic + last 3 referents instead of full transcripts).
  - Skipping DeepSeek backend delegation for greetings, backchannels (`네`, `음`), and short acknowledgments.
  - Running Azure Speech Pronunciation Assessment only on explicit micro-practice turns, never on every continuous audio frame.
  - Gateway session guardrails (`maxSessionMinutes: 20`, `maxAudioChunkBytes: 8 MiB`, per-IP rate limiting).

---

## 5. Security & Privacy Review

- **Zero Client Secrets:** Long-lived `OPENAI_API_KEY`, `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, and `AZURE_SPEECH_KEY` are read exclusively on the backend gateway (`api/_talk-shared.mjs` / `services/ai-gateway/server.mjs`). `apps/mobile/src/lib/talkStore.ts` stores only non-secret gateway URL, preferences, and verified learning memory.
- **Explicit Call & Mic Lifecycle:** Microphone capture (`getUserMedia`) starts only after clicking **“Bắt đầu cuộc gọi”**. Mute toggles `MediaStreamTrack.enabled = false` and halts PCM chunk emission. **End Call** immediately stops all `MediaStreamTrack`s (`readyState === 'ended'`), disconnects Web Audio nodes, closes `AudioContext`, and closes WebRTC/WebSocket transports.
- **No Raw Audio Retention:** Audio frames are streamed in memory and never persisted to `localStorage` or disk.
- **Prompt Injection Defense:** Learner speech transcripts are framed strictly under `untrustedLearnerUtterance` JSON fields inside `DEEPSEEK_PEDAGOGICAL_SYSTEM_PROMPT`, and returned pedagogical actions are allowlist-filtered and Zod-validated (`TalkPedagogicalActionSchema`).

---

## 6. Automated Verification & Browser Evidence

| Check | Command | Observed Result |
| --- | --- | --- |
| Workspace Typecheck | `$env:PNPM_CONFIG_NODE_LINKER='hoisted'; corepack.cmd pnpm --filter "./packages/*" --filter "./apps/*" typecheck` | **PASS** (exit 0 across `@seed/schema`, `@seed/learning-engine`, `@seed/mobile`) |
| Unit & Gateway Contract Tests | `$env:PNPM_CONFIG_NODE_LINKER='hoisted'; corepack.cmd pnpm --filter @seed/learning-engine test` | **PASS** (`29/29` tests pass: 24 existing + `TALK-1`..`TALK-5`) |
| Core Engine Simulation | `node scripts/validate-and-simulate.mjs` | **PASS** (`ALL VALIDATION & SIMULATION CHECKS PASSED`) |
| Expo Web Production Export | `$env:PNPM_CONFIG_NODE_LINKER='hoisted'; corepack.cmd pnpm --filter @seed/mobile exec expo export --platform web --output-dir dist-web` | **PASS** (239 modules, 905 kB JS bundle) |
| SEED Talk Browser Verification | `node scripts/verify-seed-talk-browser.mjs` | **PASS** (`SEED_TALK_BROWSER_VERIFICATION_PASSED`; verified real fake-device `getUserMedia` capture, mute `track.enabled=false`, active-call Wonder Board handoff, End Call `readyState==='ended'`, mobile 390px responsiveness, zero runtime errors) |
| Wonder Board Regression Suite | `node scripts/verify-wonder-board-hotfix.mjs` | **PASS** (`HOTFIX VISUAL, TYPOGRAPHY, SPATIAL COLLISION & ANIMATION VERIFICATION PASSED.`, A01–A12 all pass) |

---

## 7. Subsystem Status Matrix (23 Subsystems)

| # | Subsystem | Status | Evidence / Blocker |
| --- | --- | --- | --- |
| 1 | `REAL_MICROPHONE_CAPTURE` | **PASS** | Verified in headless Chrome with `getUserMedia`, `AnalyserNode`, mute, and `readyState === 'ended'` cleanup (`verify-seed-talk-browser.mjs`). |
| 2 | `NATIVE_AUDIO_STREAMING` | **BLOCKED** | WebRTC (`OpenAiWebRtcTalkTransport`) & WSS (`GeminiLiveTalkTransport`) + gateway ephemeral session routes implemented, but `LIVE_VOICE_VALIDATION_BLOCKED` (no `OPENAI_API_KEY` / `GEMINI_API_KEY`). |
| 3 | `FULL_DUPLEX_CONVERSATION` | **BLOCKED** | Multi-channel parallel state (`TALK-1`), WebRTC/WSS transports implemented; live bidirectional call unverified without cloud credentials (`LIVE_VOICE_VALIDATION_BLOCKED`). |
| 4 | `NATURAL_INTERRUPTION` | **PARTIAL** | Local `<50ms` playback generation cancellation + echo/short-ack classifier verified in unit tests (`TALK-1`, `TALK-2`) and code; live acoustic barge-in latency unmeasured (`LIVE_VOICE_VALIDATION_BLOCKED`). |
| 5 | `ADAPTIVE_TURN_TAKING` | **PASS** | Hesitation/incomplete-clause/learner-level cadence logic (`evaluateTurnTakingReadiness`) verified in `TALK-2`; Gemini VAD uses `END_SENSITIVITY_LOW`. |
| 6 | `BACKCHANNEL_SUPPORT` | **BLOCKED** | Short acknowledgment classifier prevents false interruption (`TALK-2`); live concurrent backchannel audio requires cloud native voice (`LIVE_VOICE_VALIDATION_BLOCKED`). |
| 7 | `CONTEXT_CONTINUITY` | **PASS** | Referent stack, topic tracking, repair (`cái từ trước đó cơ`), and register/quantity follow-ups verified in `TALK-3`. |
| 8 | `KOREAN_VOICE_QUALITY` | **BLOCKED** | Requires live OpenAI/Gemini/DeepSeek audio output (`LIVE_VOICE_VALIDATION_BLOCKED`). |
| 9 | `VIETNAMESE_VOICE_QUALITY` | **BLOCKED** | Requires live OpenAI/Gemini/DeepSeek audio output (`LIVE_VOICE_VALIDATION_BLOCKED`). |
| 10 | `MULTILINGUAL_CODE_SWITCHING` | **PARTIAL** | Mixed-language utterance parsing & pedagogical handling verified in `TALK-3`; live spoken code-switching acoustic quality `BLOCKED` (`LIVE_VOICE_VALIDATION_BLOCKED`). |
| 11 | `DEEPSEEK_BACKEND_INTEGRATION` | **PARTIAL** | Gateway `/api/talk/pedagogy`, `/api/talk/asr`, `/api/talk/tts` implemented and verified against mocked upstream + 503 gate (`TALK-5`); live upstream blocked without `DEEPSEEK_API_KEY`. |
| 12 | `ASYNCHRONOUS_PEDAGOGY` | **PASS** | Non-blocking delegation contract + `arbitratePedagogicalActions` stale-feedback suppression verified (`TALK-4`). |
| 13 | `GRAMMAR_CORRECTION` | **PASS** | Gate A/B enforcement, particle/allomorphy detection (`커피가 마셔요` → `커피를 마셔요`), and self-correction suppression verified (`TALK-3`). |
| 14 | `NATURAL_EXPRESSION_COACHING` | **PASS** | Valid sentences (`저는 커피를 좋아해요`) never marked as errors; optional colloquial alternatives flagged `isNaturalAlternativeOnly` (`TALK-3`). |
| 15 | `PRONUNCIATION_ASSESSMENT` | **BLOCKED** | Azure Speech `ko-KR` gateway proxy (`/api/talk/pronunciation`) & strict `TalkPronunciationResultSchema` implemented (never fakes scores), blocked without `AZURE_SPEECH_KEY`/`AZURE_SPEECH_REGION`. |
| 16 | `ZERO_BEGINNER_MODE` | **PASS** | Onboarding, Vietnamese scaffolding, voice-triggered activation (`chưa biết gì về tiếng Hàn`), and progressive hints verified (`TALK-3`, UI controls). |
| 17 | `ADAPTIVE_LEARNING` | **PASS** | Idempotent `applyTalkLearningEventsToProfile` & `applyTalkReviewItemsToCards` update shared BKT/Elo-IRT/FSRS without penalizing uncertainty (`TALK-4`). |
| 18 | `LEARNING_MEMORY` | **PASS** | `TalkLearningMemory` tracks verified recurring difficulties, mastered phrases, topics, and preferences locally with privacy reset (`TALK-4`, `talkStore.ts`). |
| 19 | `WONDER_BOARD_INTEGRATION` | **PASS** | Non-destructive `TalkWonderBoardPayload` placement via `computeCollisionFreePlacement` + active-call top banner verified in headless Chrome (`verify-seed-talk-browser.mjs`). |
| 20 | `HUMAN_EVALUATION` | **BLOCKED** | `HUMAN_EVALUATION_PENDING` — requires human learner trials once live provider keys are active. |
| 21 | `SECURITY` | **PASS** | Server-side key isolation, ephemeral token / SDP exchange, optional bearer auth, rate limiting, Zod validation, no key storage in `localStorage`. |
| 22 | `COST_CONTROL` | **PASS** | Compact delegation context, turn-level limits, fast-path bypass for greetings/acks, explicit micro-practice gating for Azure speech. |
| 23 | `EXISTING_SEED_REGRESSION` | **PASS** | All 24 original unit tests, `validate-and-simulate.mjs`, and `verify-wonder-board-hotfix.mjs` (A01–A12) pass. |

---

## 8. Changed & Added Files

- **Schemas:**
  - `packages/schema/src/seed-talk.ts` (new)
  - `packages/schema/src/index.ts` (modified: export `./seed-talk`)
- **Learning Engine:**
  - `packages/learning-engine/src/seed-talk-prompts.ts` (new)
  - `packages/learning-engine/src/seed-talk-state.ts` (new)
  - `packages/learning-engine/src/seed-talk-pedagogy.ts` (new)
  - `packages/learning-engine/src/index.ts` (modified: export SEED Talk modules)
  - `packages/learning-engine/test/seed-talk.test.ts` (new)
  - `packages/learning-engine/package.json` (modified: include `test/seed-talk.test.ts`)
- **Backend Gateway & Local Serverless Endpoints:**
  - `api/_talk-shared.mjs` (new)
  - `api/talk/health.mjs`, `api/talk/session.mjs`, `api/talk/pedagogy.mjs`, `api/talk/pronunciation.mjs` (new)
  - `services/ai-gateway/server.mjs` (modified: add `/api/talk/*` routes while preserving `/api/wonder/*`)
- **Frontend Mobile / Web App:**
  - `apps/mobile/src/lib/talkAudioEngine.ts` (new)
  - `apps/mobile/src/lib/talkTransport.ts` (new)
  - `apps/mobile/src/lib/talkStore.ts` (new)
  - `apps/mobile/src/components/TalkVoiceOrb.tsx` (new)
  - `apps/mobile/src/screens/SeedTalkScreen.tsx` (new)
  - `apps/mobile/src/components/SeedArt.tsx` (modified: `'talk'` badge icon)
  - `apps/mobile/src/store/learningStore.ts` (modified: `recordedTalkEventKeys`)
  - `apps/mobile/src/screens/WonderBoardScreen.tsx` (modified: `incomingTalkPayload` handoff + reduced-motion completion ref fix)
  - `apps/mobile/src/App.tsx` (modified: `SEED Talk` tab + persistent active-call return banner + BKT/FSRS talk event wiring)
- **Verification & Evidence:**
  - `scripts/verify-seed-talk-browser.mjs` (new)
  - `docs/visual-evidence-talk/*.png` (new screenshots)
  - `SEED_TALK_ARCHITECTURE_AND_FEASIBILITY_REPORT.md` (new)

---

## 9. How to Enable Live Cloud Voice Locally

When you are ready to run a live voice session locally with your own keys:

1. Start the AI Gateway in a terminal (keeping keys strictly in server environment variables):
   ```powershell
   $env:OPENAI_API_KEY="sk-..."          # or GEMINI_API_KEY="..."
   $env:DEEPSEEK_API_KEY="sk-..."        # pedagogical backend (or cascaded fallback)
   # Optional: $env:AZURE_SPEECH_KEY="..."; $env:AZURE_SPEECH_REGION="eastasia"
   node services/ai-gateway/server.mjs
   ```
2. Open `http://localhost:8081`, switch to **SEED Talk**, verify the gateway URL in **Cài đặt** (`http://127.0.0.1:8787`), and click **“Bắt đầu cuộc gọi”**.
