# AskAnas: Portfolio Audit
_Audited 2026-12-06 · read-only · frontend `C:\Users\annaa\Desktop\askanas` (branch main @ 6fceb0d + uncommitted WIP) · backend `C:\Users\annaa\Desktop\askanas-backend` (@ 1281ee9 + uncommitted WIP)_

> **Note:** Both repos have **uncommitted work in progress**: the "live trace dashboard" (retrieval sources + scores shown under each answer). Frontend: `globals.css`, `ChatShell.tsx`. Backend: `graph.py`, `qdrant_store.py`, `chat.py`. This audit describes the working-tree state (WIP included).

## 1. Overview
AskAnas is "a portfolio you talk to": a single-page Next.js app in front of a FastAPI agentic-RAG backend that answers recruiter-style questions about Anas Khan's projects. Answers are grounded in 11 markdown docs stored in Qdrant.

**Pages:** there is only one route, `/` (`src/app/page.tsx`). The app swaps between two "screens" through React state (`'hero' | 'chat'`). The URL never changes.
- **Hero (landing):** animated headline, constellation avatar, floating stack tags, dark/light toggle, CTA.
- **Chat:** header (back, resume download, status), message list with streaming markdown answers + "retrieved from N sources" trace panel, 4 suggested prompts on first load, single-line input.
- `/Resume.pdf` is served from `public/`.

**User flow:** land on Hero → click **"ask me anything"** (the CTA; there is no "chat now" text) → `ChatShell` mounts with a seed greeting + 4 suggestion chips → user clicks a chip or types → POST `/chat/stream` (SSE) → tokens stream into the bubble → trace panel appears with source chips (click a chip to see a snippet) → "← back" returns to Hero (chat history is lost, theme resets to light).

## 2. Tech stack
**Frontend** (`package.json`)
| Area | Tech |
|---|---|
| Framework | Next.js **14.2.5** (App Router), React **^18**, TypeScript **^5** |
| Styling | Plain CSS (`globals.css`) + CSS variables + heavy **inline `style={{}}`** + one `styled-jsx` block. **Tailwind: not found** (the README claims Tailwind, but it isn't installed) |
| Animation libs | **None**: CSS keyframes + a hand-written `<canvas>` rAF loop |
| UI libs | **None** |
| Markdown | react-markdown **^10.1.0**, remark-gfm **^4.0.1**, rehype-raw **^7.0.0** |
| Analytics | posthog-js **^1.425.1** |
| Fonts | Google Fonts via CSS `@import`: Instrument Serif, Inter, JetBrains Mono |

**Backend** (`requirements.txt`, fully pinned; Python version: not found)
| Area | Tech |
|---|---|
| Framework | FastAPI **0.141.1**, uvicorn **0.52.3**, starlette 1.6.0, pydantic 2.13.4 |
| Agent | LangGraph **1.2.11** (`langgraph.prebuilt.create_react_agent`, langgraph-prebuilt 1.1.0), langchain-core 1.5.5 |
| LLM provider | **Groq** via langchain-groq **1.1.3** / groq **0.37.1** |
| Models | Agent: `openai/gpt-oss-20b` (temp 0.2). Guardrail judges + eval judge: `openai/gpt-oss-20b` (temp 0, JSON mode) |
| Embeddings | fastembed **0.8.0** (ONNX, onnxruntime 1.29.0): `sentence-transformers/all-MiniLM-L6-v2`, 384-dim |
| Vector DB | Qdrant (qdrant-client **1.19.0**), Qdrant Cloud per README, cosine distance |
| Observability | LangSmith 0.11.0 (enabled via `LANGCHAIN_TRACING_V2` env) |
| Installed but unused | litellm 1.97.0, langchain-openai 1.5.1, openai 2.54.0 (not imported anywhere) |

## 3. Folder structure (important files only)
```
askanas/                                   (frontend)
├─ src/app/layout.tsx          root layout, <html data-theme="light">, metadata, PostHogProvider
├─ src/app/page.tsx            single route; toggles Hero ⇄ ChatShell via useState
├─ src/app/globals.css         theme tokens, markdown styles, all chat/trace animations
├─ src/components/Hero.tsx     landing screen (headline, tags, CTA, theme toggle)
├─ src/components/ChatShell.tsx chat UI + SSE client + trace panel
├─ src/components/ConstellationAvatar.tsx  canvas orbiting-nodes avatar with "AK" initials
├─ src/components/PostHogProvider.tsx      inits PostHog on mount
├─ src/hooks/useTheme.ts       light/dark state → sets data-theme on <html>
├─ src/lib/posthog.ts          PostHog init + export
└─ public/Resume.pdf           downloadable resume

askanas-backend/
├─ app/main.py                 re-exports `app` from routes/chat.py (1 line)
├─ app/routes/chat.py          FastAPI app, CORS, /chat, /chat/stream, /metrics, list-query shortcut, JSONL logging
├─ app/agent/graph.py          tools, system prompt, LangGraph ReAct agent, ask_agent / stream_agent
├─ app/retrieval/ingest.py     markdown → section chunks, embedding
├─ app/retrieval/qdrant_store.py Qdrant client, retrieve_projects, upsert, list_all_projects
├─ app/guardrails/llm_judge.py input + output LLM-as-judge guardrails
├─ app/eval/judge.py           offline LLM-as-judge scorer (not wired to anything)
├─ app/agent/tool.py           EMPTY
├─ app/config.py               EMPTY
├─ reingest.py                 CLI: rebuild Qdrant collection from data/projects
├─ data/projects/*.md          11 knowledge docs (RAG source)
├─ chat_logs.jsonl             interaction log (tracked in git, 61 lines)
└─ README.md                   architecture, eval results, perf notes
```

## 4. Design system
**Theme mechanism:** CSS variables on `:root` (dark values) overridden by `[data-theme='light']`. `layout.tsx` hard-codes `data-theme="light"`, so **light is the default**. `useTheme` toggles the attribute. The theme is not persisted (no localStorage) and `prefers-color-scheme` is not honoured. Token names are semantic-by-role but inverted between modes (`--ink` = background, `--bone` = foreground).

```css
/* globals.css:3-25 */
:root {                      /* DARK */
  --ink: #0F1115;            /* page background */
  --bone: #F6F4EE;           /* text */
  --indigo: #5C6BC4;         /* accent */
  --grey: #8A8578;           /* muted text */
  --surface: #1B1E24;        /* cards / agent bubble / input */
  --surface-2: #22262E;      /* code, table header, trace panel */
  --hairline: rgba(246, 244, 238, 0.10);
  --font-display: 'Instrument Serif', serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
[data-theme='light'] {       /* LIGHT (default) */
  --ink: #F6F4EE;
  --bone: #181A1F;
  --indigo: #4A57A8;
  --grey: #6B6558;
  --surface: #FFFFFF;
  --surface-2: #EDEAE2;
  --hairline: rgba(15, 17, 21, 0.10);
}
```
- Hard-coded extra colour: focus ring `rgba(92,107,196,0.15)` (globals.css:159); bubble shadow `rgba(0,0,0,0.08)`.
- **Fonts:** Instrument Serif (display; regular + italic), Inter 400/500/600 (body), JetBrains Mono 400/500 (UI labels, chips, buttons: the "terminal" voice).
- **Type scale (inline):** H1 `clamp(40px, 6.4vw, 84px)` lh 1.05; hero sub 17px; chat body 16px lh 1.65; mono labels 11–13px.
- **Spacing:** no scale/tokens; ad-hoc inline px values (chat gap 22, bubble padding 14×18, input 12×16, hero padding 6vh 6vw).
- **Radius:** no tokens; 20 (pills/chips/toggle), 14 (bubbles), 12 (input, trace chip), 10 (trace panel), 8 (pre, snippet), 4 (inline code), 50% (dots).
- **Layout:** chat column max-width 760px; one breakpoint `@media (max-width: 480px)`.
- **Visual motifs:** masked 44px grid texture behind hero; pill "stack tags"; hairline borders; mono lowercase microcopy ("send →", "↓ resume", "askanas — ready").
- **Animations:**
  - Hero: `reveal` (per-word opacity, staggered 0.05–0.75s, cubic-bezier(.22,1,.36,1)), `fadeUp` (subtitle at 1.15s), `drift` (tags float ±9px, 7s loop). Defined in styled-jsx in `Hero.tsx:173-198`.
  - ConstellationAvatar: 9 nodes orbiting on canvas, wobble, mouse-parallax pull (hero only), reads `--indigo` every frame.
  - Chat (globals.css): `messageIn` (fade+6px rise, 0.25s), `typingDot` (3 bouncing dots), `textReveal` (p/li opacity 0.4→1), `blink` (streaming cursor), `pulseDot` (trace dot), `chipIn` (trace chips), hover lifts on suggestion/trace chips, `send →` nudges right on hover, input focus ring.
  - `prefers-reduced-motion`: **not found**.

## 5. Landing page (Hero.tsx): exact content
1. **Theme toggle** (fixed top-right, mono pill): `dark mode` / `light mode`.
2. **Background:** masked grid texture (decorative).
3. **Floating stack tags** (absolute, drifting): `langgraph`, `qdrant`, `fastapi`, `litellm`. (Note: litellm is not actually used by the backend.)
4. **ConstellationAvatar** (132px) with initials `AK`.
5. **H1** (word-by-word reveal): **"Anas Khan builds / systems that *reason*."** ("reason" in indigo, italic, weight 300; line break after "builds").
6. **Subtitle:** "Not a portfolio you scroll - one you talk to. Ask about the projects, the architecture, or the decisions behind them."
7. **CTA button:** `ask me anything` with a 34px vertical hairline under it (scroll-cue look).

Nothing else: no nav, no projects grid, no about, no footer, no contact links, no social links.
`<title>`: "AskAnas" · description: "An AI agent built on Anas Khan's own projects." No OG image, no favicon (not found).

## 6. Chat page (ChatShell.tsx)
- **Layout:** centred column (max 760px, full viewport height). Header row: `← back` (left) · `↓ resume` (indigo, downloads `/Resume.pdf`, fires PostHog `resume_downloaded`) · status `askanas — ready` / `askanas — thinking…` (right). Scrollable message area, then input bar pinned at the bottom.
- **Components:** mini ConstellationAvatar (34px) at the top of the thread. Each message has a mono label (`you` / `askanas`) and a bubble: user = indigo fill, right-aligned, weight 500; agent = `--surface` with hairline border, left-aligned. Max width 85% (90% on mobile).
- **Seed message:** "Hi, I'm an agent built on Anas's own projects. Ask me what he's built, how something works under the hood, or why he made a specific technical call."
- **Predefined questions** (shown only while `messages.length === 1`):
  1. "Who's Anas and why should we hire him?"
  2. "What projects has Anas built?"
  3. "What's Anas's best project?"
  4. "What are Anas's teamwork achievements?"
- **Input:** single-line `<input>`, placeholder "Ask about a project, a decision, or how something works…", Enter sends, `send →` button. Both are disabled while loading.
- **Streaming:** yes. `fetch` POST to `${NEXT_PUBLIC_API_URL}/chat/stream`, manual SSE parsing with `ReadableStream` reader (split on `\n\n`). Events: `chunk` (append text), `trace` (attach sources + elapsed), `[DONE]`.
- **Loading states:** empty agent bubble shows 3 bouncing typing dots. After the first token, a blinking indigo cursor follows the text. The header status flips to "thinking…". Suggestions hide while loading.
- **Rendering:** `ReactMarkdown` + `remark-gfm` (tables, lists) + **`rehype-raw` (raw HTML allowed)**. Styled tables, code, headings (display serif) and **bold in indigo**.
- **Trace panel (WIP):** under the agent answer it shows "RETRIEVED FROM N SOURCES · ~X.Ys". Chips per source title have a confidence dot (opacity from cosine score). Clicking a chip toggles a 150-char snippet.
- **Error handling:** any fetch/stream error replaces the bubble with "Sorry — I couldn't reach the backend just now. Make sure the server's running and try again." and logs to the console. There is no retry, no stop/abort, no timeout, and no cold-start message.
- **History:** the full prior thread (including the seed greeting) is sent as `history` on every request, mapped to `user`/`assistant`.
- **Analytics:** `chat_question_asked` {question (raw text), is_suggested_prompt}; `resume_downloaded`. (A "response completed" event is claimed by the README / commit message but **not found** in code.)

## 7. AI agent pipeline
### 7.1 Request flow
1. `ChatShell.sendMessage` → POST `/chat/stream` `{question, history}`.
2. `chat.py:chat_stream` → **input guardrail** `judge_input(question)` (one Groq call). If it returns unsafe, it streams a fixed refusal ("I can only answer questions about Anas's projects, skills, and career background."), logs `blocked`, and stops.
3. **Keyword shortcut:** if `is_list_query()` (substring match on phrases such as "what projects", "list projects", "projects has anas built"), it **skips the LLM** and returns `list_all_projects()` formatted as a bullet list, plus a trace with score 1.0 per project.
4. Otherwise `stream_agent()` builds `messages = history tuples + ("user", question)` and runs `agent.stream(..., stream_mode="messages")`.
5. The LangGraph **ReAct agent** (`create_react_agent(ChatGroq, tools, prompt=SYSTEM_PROMPT)`) loops: the LLM decides on a tool call → the `tools` node executes → the LLM answers.
6. While streaming: chunks from the `agent` node are yielded as `{"type":"chunk"}`. Output from the `tools` node is **string-parsed** (`--- PROJECT: title | SCORE: x ---`) to build the source list for the trace.
7. After the stream: one `{"type":"trace", retrieved_from, elapsed}` event.
8. **Output guardrail** `judge_output(question, full_answer)` runs (another Groq call) **before** `[DONE]`. If flagged, it only `print`s; nothing is blocked or retracted.
9. `finally`: append a JSONL log entry, send `data: [DONE]`.

### 7.2 Tools (graph.py)
| Tool | Params | Description (docstring paraphrase) | What it does |
|---|---|---|---|
| `project_retrieval` | `query: str` | Search Anas's project docs (architecture, stack, decisions, challenges). Use for how/why questions. | `retrieve_projects(query, top_k=6)` → formats each hit as `--- PROJECT: {title} \| SCORE: {score} ---\nSection:…\nSource File:…\nContent:…` |
| `list_projects` | none | Summary of every distinct project with guaranteed full coverage. Use for "list/all projects", not for details. | `list_all_projects()` → first 400 chars of each project's "One-line summary" chunk |

### 7.3 RAG
- **Sources:** `askanas-backend/data/projects/*.md`, 11 files. Projects: Agentic-RAG, CRX-Kit, devConnect, Devdocs-ai, FabricPipelines, RepoMind, UPI-mesh. Profile docs: CareerPositioning, Contacts, Internship, Resume. `project_title` = filename without extension. (README says "96 chunks · 10 docs"; the live count could not be verified read-only.)
- **Chunking** (`ingest.py`): split on `## ` headers (text before the first header = "Introduction/Overview"). A section ≤ **1500 chars** = 1 chunk. Longer sections are split on blank lines into ≤1500-char groups. **Overlap: none.** Metadata: content, project_title, section_title, source_file.
- **Embedding:** fastembed `all-MiniLM-L6-v2` (384-dim, ONNX, local CPU), batch 32. Ingested via `python reingest.py`, which **drops and recreates** the collection `askanas_projects` (cosine) and upserts in batches of 20 with sequential int IDs.
- **Retrieval:** embed query → `client.query_points(limit=6, score_threshold=0.25)`. **No metadata filters, no hybrid/BM25, no reranking, no query rewriting.**
- **List retrieval:** `client.scroll(limit=200)`. Excludes titles {Contacts, Internship, Resume, CareerPositioning} and keeps the "One-line summary" chunk per project.
- **Context injection:** not in the system prompt. Retrieved text reaches the LLM only as the **tool message** in the ReAct loop.

### 7.4 System prompt (paraphrase of graph.py:71-88)
The agent is "AskAnas", representing Anas to recruiters, EMs, founders and HR, and must be clear and evidence-based. Rules:
- Always call `project_retrieval` before answering about projects, achievements or rankings.
- State only facts from retrieved content; never invent metrics or claims.
- Answer in 2–4 sentences for intro questions; go deep only when asked.
- Pick projects by relevance to the question, not by self-rating.
- **Never output numeric self-ratings ("9/10")**; express strength in words. The docs contain these ratings for the agent's internal use.
- Evaluate leading or yes/no questions honestly against evidence.
- Admit gaps; use `list_projects` for enumerations and merge duplicates.
- End most answers with a short follow-up offer.
- For contact questions, quote the Contacts doc exactly and don't invent channels.
- If the tools return nothing relevant, say "not documented" and never guess.

## 8. Safety layers
| Layer | Status |
|---|---|
| **Input guardrail** | LLM-as-judge (`llm_judge.py:judge_input`, gpt-oss-20b, temp 0, JSON mode). Categories: injection / off_topic / pii_request / safe. Flags system-prompt override/reveal, role-play, unrelated tasks (code, essays, trivia) and implementation-secret requests. **Only on `/chat/stream` and only on `question`**: `history` is not screened, and `/chat` has no guardrail. **Fails open** on judge error. |
| **Output guardrail** | LLM-as-judge (`judge_output`): safe / on_topic / reason. Flags off-topic answers, fabricated claims, prompt/implementation leaks, and personal info outside an allow-list (the allow-list hard-codes the owner's email, phone and profile links in the prompt). **Post-hoc, log-only (`print`)**: it never blocks, edits or flags anything to the user, and the result is not stored. Fails open. |
| **PII detection / redaction** | **Not found.** No library (Presidio, spaCy, regex) and no redaction. "PII" exists only as an LLM-judge category. Chat logs and PostHog store raw user text. |
| **Prompt-injection protection** | Only the input LLM judge + system-prompt rules. No delimiting/sandboxing of retrieved content. Client-supplied `history` roles are passed straight to the agent (graph.py:116-118), so a forged `system`/`assistant` turn bypasses the judge. |
| **Rate limiting** | **Not found** (no slowapi, no middleware, no per-IP limits, no request size limits, no auth). |
| **CORS** | allow_origins `http://localhost:3000`, `https://askanas.vercel.app`; methods/headers `*` (chat.py:16-24). CORS does not stop non-browser clients. |

## 9. Evaluation layer
- **Code:** `app/eval/judge.py:evaluate_response(question, context, answer)`: one Groq call (gpt-oss-20b, temp 0, JSON mode) returning `groundedness`, `answer_relevance`, `context_relevance` (each 1–5) + `reasoning`.
  - Groundedness: does the answer only state things in the retrieved context?
  - Answer relevance: does it address the question?
  - Context relevance: was the retrieved context useful?
- **Not found:** correctness vs. gold answers, conciseness, consistency/self-agreement, latency/cost metrics, regression thresholds.
- **When it runs:** **never at runtime.** Nothing imports `evaluate_response`. The 15-query test set and the runner script the README describes are **not in the repo**. `judge.py` also doesn't call `load_dotenv()`, so it only works if env vars are already loaded.
- **What happens with scores:** results are not stored in the repo and not shown in the UI. Reported only in the README: groundedness 4.4/5, context relevance 4.6/5, answer relevance 4.67/5 (after fixing a harness bug that first gave 3.13 groundedness, a good story).
- **Runtime "eval"-like signals:** the output guardrail verdict (printed only), and `/metrics` aggregate counts from `chat_logs.jsonl`.

## 10. API (FastAPI, `app.routes.chat:app`)
| Method | Path | Request | Response |
|---|---|---|---|
| POST | `/chat` | `{question: str, history?: [{role, content}] }` | `{answer: str}`. Non-streaming, **no guardrails**, unused by the frontend. |
| POST | `/chat/stream` | same | `text/event-stream`: `data: {"type":"chunk","content":str}` …, `data: {"type":"trace","retrieved_from":[{title,snippet,score}]\|null,"elapsed":float}`, `data: [DONE]` |
| GET | `/metrics` | none | `{total_questions, error_count, error_rate, blocked_count, avg_answer_length_chars, avg_history_length, list_query_count, top_questions:[[q,count]…], first_logged, last_logged}`. **Public, no auth.** |
| GET | `/docs`, `/redoc`, `/openapi.json` | FastAPI defaults (not disabled) | |

## 11. Config & deploy
- **Frontend env (names):** `NEXT_PUBLIC_API_URL` (fallback `http://127.0.0.1:8000`), `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` (fallback `https://us.i.posthog.com`).
- **Backend env (names):** `GROQ_API_KEY` (required; import fails without it), `QDRANT_URL` (fallback localhost:6333), `QDRANT_API_KEY`, `LANGCHAIN_TRACING_V2`, `LANGCHAIN_API_KEY`, `LANGCHAIN_PROJECT`.
- **FE↔BE:** browser calls the backend directly (no Next.js API proxy). CORS allows localhost:3000 and askanas.vercel.app.
- **Hosting (per README / code comments):** frontend on **Vercel** (askanas.vercel.app); backend on **Render free tier** with an external uptime pinger to avoid cold starts; Qdrant Cloud free tier (README notes it adds ~2–3s latency).
- **Run:** `uvicorn app.routes.chat:app --reload`; `npm run dev`.
- **Docker / render.yaml / Procfile / vercel.json / CI / tests:** **not found.**
- `chat_logs.jsonl` is written to local disk, which is ephemeral on Render (acknowledged in code).

## 12. Problems found (ranked)
### High
1. **No rate limiting or abuse protection.** Each `/chat/stream` call costs 3+ Groq calls (input judge + ReAct ≥2 + output judge), and there are no size limits on `question` or `history`. Anyone can drain the Groq quota or run up cost. (`chat.py:89`, whole app)
2. **Guardrail bypass via `history`.** Only `question` is judged (`chat.py:92`). `history` is client-controlled, unbounded, and its roles are passed verbatim (`graph.py:116-118`), so forged `system`/`assistant` turns are possible.
3. **User chat logs committed to git.** The backend `.gitignore` line for `chat_logs.jsonl` was saved as **UTF-16** (bytes `63 00 68 00…`), so git ignores nothing and `chat_logs.jsonl` is tracked (61 lines of real visitor questions and answers, with more uncommitted). This is a privacy issue if the repo is public. (`askanas-backend/.gitignore:5`, `chat.py:53-68`)
4. **Raw HTML rendering of LLM output.** `rehype-raw` without `rehype-sanitize` (`ChatShell.tsx:261`). A prompt-injected answer can emit `<img onerror=…>` or `<iframe>`. Mostly self-XSS today, but unnecessary risk.

### Medium
5. **`/metrics` is public** and exposes the top 10 raw visitor questions (`chat.py:145-181`).
6. **`/chat` has no guardrails** and is unused, but it is reachable (`chat.py:70-84`).
7. **The output guardrail blocks stream completion** without protecting anything. It runs synchronously before `[DONE]` (`chat.py:129`), so the UI stays "thinking…" with the input disabled for an extra LLM round-trip, and a flagged result is only `print`ed.
8. **The input guardrail adds a full LLM call before the first token** (latency on every message, `chat.py:92`). Both judges fail open (`llm_judge.py:63-65, 76-78`).
9. **Raw questions sent to PostHog and stored in JSONL** with no PII redaction (`ChatShell.tsx:66-69`, `chat.py:56-62`).
10. **Chunking bug:** if the first paragraph of a long section is >1500 chars, an **empty chunk** is appended. A single oversized paragraph is never split. No overlap. (`ingest.py:55-58`)
11. **Theme state bug:** `useTheme` lives in `Hero` only and defaults to `'light'`, so dark mode resets to light when you go back from chat. There is no toggle in chat, no persistence and no system preference. (`useTheme.ts:8`, `Hero.tsx:24`, `layout.tsx:16`)
12. **Chat isn't a route:** the browser back button leaves the site, the chat can't be deep-linked, and "← back" wipes the conversation (`page.tsx:8`).
13. **Error UX:** the message "Make sure the server's running" is developer-facing (`ChatShell.tsx:129`). An error mid-stream **overwrites the partial answer**. `JSON.parse` has no try/catch (`:102`). There is no abort/stop, timeout, retry or Render cold-start messaging.
14. **Misleading claims:** the Hero shows a `litellm` tag (`Hero.tsx:10`) and the README lists Tailwind; neither is used. A tech reviewer will notice.
15. **List-query keyword shortcut** (`chat.py:33-42`) is brittle substring matching that bypasses the agent and returns a fake `score: 1.0`.

### Low
16. **Accessibility:** the input has no label/aria-label (`ChatShell.tsx:349`). There is no `aria-live` region for streamed answers, no `prefers-reduced-motion` anywhere, the canvas avatar isn't `aria-hidden`, the theme toggle has no `aria-pressed`, and the Enter handler doesn't guard IME composition (`:352`). Disabling the input during loading drops focus.
17. **Performance:** ConstellationAvatar calls `getComputedStyle` **every frame** and never pauses its rAF loop (`ConstellationAvatar.tsx:65-72, 103`). Smooth auto-scroll fires on every token and forces the view to the bottom even if the user scrolled up (`ChatShell.tsx:53-55`). Google Fonts come in via render-blocking CSS `@import` instead of `next/font` (`globals.css:1`). The whole page is a client component (`page.tsx:1`), so there is no SSR'd SEO content.
18. **Dead code / cruft:** `app/agent/tool.py` and `app/config.py` are empty. `app/main.py` is a one-line re-export. `eval/judge.py` is never called. There are unused imports (`graph.py:4 SystemMessage`; `qdrant_store.py:2-4,10`; `ingest.py:6-7`). litellm, langchain-openai and openai are unused in requirements (heavy installs). The embedding model is instantiated twice (`qdrant_store.py:18`, `ingest.py:86`).
19. **Fragile coupling:** the trace is built by **string-parsing** tool output (`graph.py:135-157`) instead of structured tool artifacts. `list_all_projects` uses `scroll(limit=200)` with no pagination and a hard-coded exclusion list (`qdrant_store.py:73-83`). `recreate_collection` is deprecated (`qdrant_store.py:43`).
20. **Internal file paths sent to the LLM** (`Source File: data/projects/…`, `graph.py:37`) could be echoed to users.
21. **PostHog init with a possibly undefined key** (`posthog.ts:7`, non-null assertion).
22. **No SEO/social:** no favicon, OG/Twitter image or canonical (`layout.tsx:5-8`; `public/` holds only Resume.pdf).
23. **Styling maintainability:** nearly everything is inline `style={{}}`, so there are no reusable components, tokens for spacing/radius, or responsive variants (only one 480px breakpoint).
24. **Data:** `Internship.md` has an empty "One-line summary" section. The internship is only reachable via semantic search.
25. **No tests, no CI, no Dockerfile** (not found). WIP in both repos is uncommitted.

## 13. Strengths (worth showing off)
- **A real agent, not a wrapper:** a LangGraph ReAct loop with two purpose-built tools, and a deliberate split between **semantic retrieval** and **deterministic full listing** ("coverage vs. relevance"). That design rationale reads well to engineers.
- **Live retrieval transparency (WIP):** the per-answer "retrieved from N sources · ~Xs" panel, with confidence dots and expandable snippets, makes RAG visible to non-technical visitors. This is the single best thing to make prominent.
- **Token streaming over SSE** with a hand-rolled parser, typing dots and a streaming cursor.
- **Layered LLM-as-judge guardrails** (input + output) and a documented, reasoned **fail-open** policy.
- **An honest eval story:** groundedness, answer relevance and context relevance scores, plus a documented harness bug (3.13 → 4.4) and its root cause. Senior-sounding engineering judgement.
- **A carefully engineered system prompt:** anti-hallucination rules, self-ratings used for internal ranking but never shown, honest answers to leading questions, and recruiter-friendly brevity defaults.
- **Observability:** LangSmith tracing + PostHog product analytics + a `/metrics` endpoint. The latency root-cause write-up (Qdrant free tier, not region) is good material.
- **A distinctive visual identity:** Instrument Serif + mono microcopy, the constellation avatar with mouse parallax, word-by-word headline reveal, and a warm "bone/ink" palette with an indigo accent. Restrained, not template-looking.
- **Cheap, sensible stack:** local ONNX embeddings (no embedding API cost), Groq free tier, Vercel + Render.

## 14. Top 10 suggestions
### UI
| # | Suggestion | Type |
|---|---|---|
| 1 | Make the trace panel a hero feature: an "agent thinking" timeline (guardrail ✓ → tool chosen → N chunks → answer) streamed as SSE events | Big |
| 2 | Add real routes (`/` and `/chat`, optionally `?q=` deep links) so back/forward and sharing work, and conversations persist in sessionStorage | Quick |
| 3 | Persist the theme (localStorage + `prefers-color-scheme`), put the toggle in a shared header, add an inline no-flash script | Quick |
| 4 | Add a scannable layer to the landing page: project cards (from the same md docs), contact/social links and a footer, for recruiters who won't chat | Big |
| 5 | Move to Tailwind or CSS modules with spacing/radius/type tokens; remove inline styles; add proper responsive breakpoints | Big |
| 6 | Accessibility pass: labels, `aria-live="polite"` on the thread, `prefers-reduced-motion`, focus management, IME-safe Enter, auto-growing textarea | Quick |
| 7 | Better states: a cold-start notice ("waking the server…" + `/health` pre-ping on hero load), a stop button (AbortController), retry, and keep partial text on error | Quick |
| 8 | Follow-up suggestion chips after every answer (generated or from a static map), plus copy and 👍/👎 buttons that feed eval | Quick |
| 9 | `next/font`, SSR'd hero text, OG image, favicon, metadata | Quick |
| 10 | Remove the `litellm` tag and the Tailwind claim, or actually adopt them. Keep claims 100% true. | Quick |

### Agent / backend
| # | Suggestion | Type |
|---|---|---|
| 1 | Rate limiting (slowapi per-IP + global daily cap), max question length, history truncated to last N turns, roles restricted to user/assistant | Quick |
| 2 | Fix the `.gitignore` encoding, `git rm --cached chat_logs.jsonl`, protect or remove `/metrics`, disable `/docs` in prod, delete `/chat` or guard it | Quick |
| 3 | Add `rehype-sanitize` (or drop `rehype-raw`) | Quick |
| 4 | Run the input judge **in parallel** with retrieval/first agent step, and move the output judge **after `[DONE]`** (background task) with its verdict stored. Or make it actually actionable (append a "flagged" trace event). | Big |
| 5 | Emit structured trace events from tool artifacts (`response_format="content_and_artifact"`) instead of string parsing; stream tool-call start/end events | Quick |
| 6 | Retrieval upgrades: hybrid search (Qdrant sparse/BM25 via fastembed), a reranker (fastembed cross-encoder), chunk overlap, a fix for the empty-chunk bug, metadata filters by project, query rewriting for follow-ups | Big |
| 7 | An online eval layer: run `evaluate_response` async on a sample of live answers, store scores (SQLite/Postgres/Supabase), surface them on a public "/evals" page, and commit the 15-query test set + runner + CI regression gate | Big |
| 8 | Real PII handling: Presidio or regex redaction before logging/PostHog; drop raw question text from analytics | Quick |
| 9 | Move logs and metrics off ephemeral disk to a DB or LangSmith datasets; add a `/health` endpoint | Quick |
| 10 | Cleanup: delete empty files and unused deps, put `config.py` to use with pydantic-settings, load the embedding model once, add a Dockerfile + render.yaml + pytest smoke tests | Quick |

## Appendix: Other projects
_Only each folder's README and its package.json / requirements.txt were read. "(inferred)" marks conclusions drawn from dependencies._

- **Clinic_Receipt (Buvora Clinic Management Suite v4.0.1):** an offline-first Electron desktop app for clinics. It handles billing, prescriptions, a token counter, multi-format printing, WhatsApp automation and sync between computers on a local network.
  - **Stack:** Electron ^41, Vite ^8, React ^19, TS ~6, better-sqlite3 (WAL), Baileys (WhatsApp), electron-updater, and a separate `buvora-cloud-api` (Express ^4, MongoDB ^6, JWT, helmet).
  - **Interesting:** atomic receipt numbering in ACID transactions, host/client RPC over the local network with token auth and per-IP rate limiting, licensing tied to the machine's hardware ID, auto-update through GitHub releases. **The strongest "real product" in the set.**
- **Buvora-web:** marketing site for Buvora (package name `medflow-web`; the README is the default create-next-app text).
  - **Stack:** Next 16.3, React 19.2, framer-motion ^13, Firebase ^12, lucide-react.
  - **Interesting:** a custom SEO-audit script (`audit:seo`).
- **crx-kit-hub:** no README. A Lovable-scaffolded TanStack Start app (package `tanstack_start_ts`). Probably a CRX Kit hub web app (inferred).
  - **Stack:** @tanstack/react-start ^1, React 19, Vite 8, Tailwind 4, Radix/shadcn-style UI, zustand, zod, react-query, recharts, Nitro 3 beta.
  - **Interesting:** a full-stack SSR TanStack setup. Otherwise mostly scaffolding (inferred).
- **CrxKit:** skipped (no README or manifest).
- **Job_hunt:** no README. `PWP_jobhunt/requirements.txt` suggests a staged job-search / job-scoring pipeline (inferred).
  - **Stack:** requests, PyYAML, optional anthropic, pytest.
  - **Interesting:** works with Anthropic, Gemini, Groq, OpenAI-compatible APIs and Ollama, all but Anthropic through raw `requests`. Has a mock mode for running without a key.
- **remote-browser:** drive a Chrome instance running in Docker from a web page.
  - **Stack:** Express ^4, ws ^8, dockerode ^4, puppeteer-core ^21; React 18 + Vite 4.
  - **Interesting:** starts a browserless/chrome container, connects over CDP, streams screenshots over WebSocket every 150ms to a canvas, and sends clicks and keystrokes back. Very demo-able.
- **repomind:** paste a GitHub repo and ask questions; answers cite the file and line numbers.
  - **Stack:** FastAPI 0.115, LangGraph 0.2, langchain-groq, Qdrant 1.11, fastembed 0.8, slowapi, PyJWT; Next 14.2 + Clerk + PostHog.
  - **Interesting:** ~60-line overlapping code chunks, background indexing with status polling, SQLite tracking of indexed repos, per-repo limits, a real Qdrant-filter bug documented in the README. It already has rate limiting (slowapi), which AskAnas lacks.
- **repotovideo (RepoToViralVideo):** turns a GitHub repo into a 1080p promo video with an AI voiceover.
  - **Stack (per README):** Gemini 3.1 Pro + Gemini 2.5 TTS, Remotion, FastAPI, Next.js + Framer Motion, FFmpeg.
  - **Interesting:** Remotion renders React components to video, and scenes change with repo size. **The README's clone URL points to a third-party GitHub account, so this may be a fork rather than original work. Check before showcasing it.**
- **Vanrakshak:** WIP FastAPI backend for reporting and alerting on clashes between people and wildlife (Bandhavgarh Tiger Reserve).
  - **Stack:** FastAPI 0.115, motor / pymongo, redis, uvicorn. The requirements also list openai, psycopg and pypdf, which the README doesn't mention.
  - **Interesting:** MongoDB 2dsphere `$near` radius-and-time queries, `/sos` returning 202 with work planned to run through Redis pub/sub, trust-deciding fields set by the server only, and a LangGraph natural-language query layer planned. A strong social-impact story.
- **vanrakshak-web:** the frontend for VanRakshak. Currently a fresh create-next-app scaffold (Next 16.4, React 19.3, Tailwind 4) with nothing project-specific yet.
