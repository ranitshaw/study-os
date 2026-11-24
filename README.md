# Study OS AI 2.0 — Sky Walker

Integrated upgrade of the supplied Next.js project. Existing notes, subjects, chat, flashcard and revision storage keys are retained. No real API key is included. No new npm dependencies were added.

## Upgrade your current Windows project

1. Stop the current development server in VS Code (Ctrl+C). Back up the existing project folder. The original source ZIP is also a useful code backup. Browser learning data is separate from source files.
2. Extract this ZIP to a temporary folder. Copy its contents (including `src`, `public`, and config files) into your existing `study-os` directory, replacing matching files. Do not delete `.env.local` or `node_modules`. Do not run both versions on the same port simultaneously.
3. Your previously shared Gemini key should be revoked and replaced. In your own local `.env.local` set `GEMINI_API_KEY` to the new key. Never share that file. `.env.example` is a blank template.
4. In the VS Code terminal, run `npm run dev -- --hostname localhost --port 3000`. If dependencies are missing, run `npm ci` first (requires internet). The provided `Start Study OS.cmd` can also start the server; wait until the server says Ready before refreshing the browser.
5. Open `http://localhost:3000` using the **same browser profile and origin** as before to access old notes and mastery data. Other ports or `127.0.0.1` have different storage. Export a data backup using Settings as soon as the upgrade opens.

For a new installation, extract to a separate folder, install Node.js compatible with the existing Next.js version, run `npm ci`, create `.env.local`, then launch as above. The existing browser origin is independent of the folder; stop any older server first.

## What changed

- Command center: grouped sidebar, responsive dark UI, three themes, next-action suggestions, XP and rank.
- Flashcards: saved deck picker, all/practice/unreviewed/due modes, review scheduling, restoration after refresh, separate editable source and active deck identity, intentional regeneration confirmation. Old cards and learned/practice flags are preserved. Cards without a schedule count as due. Learned reviews schedule 1, 2, 4… days up to 30; practice schedules 10 minutes later. This is a simple heuristic, not a scientifically personalized memory prediction.
- Graphs: two mathematical functions, zoom/pan, live coordinate probe, safe expression parser (no arbitrary code execution). Radians, explicit multiplication (`2*x`), sampled approximations.
- Diagrams: AI-generated structured concept maps/flowcharts rendered with SVG, with full connection labels and note saving. Not a precision engineering schematic tool.
- Image studio: optional real image generation via Gemini; requires configuring `GEMINI_IMAGE_MODEL` to an image-capable model supported by your account. It may require billing. No image model is enabled by default. Educational use only; verify labels and facts. No additional key is shipped.
- Quiz and exam: AI-generated multiple-choice questions, explanations, difficulty, saved active assessment, timed exam mode, scores and XP. Written-answer auto-grading is not included in this release.
- PDF assistant: select a PDF up to 8 MB, ask a question or request a summary, save the response as a note. Your selected file is sent to Gemini on each submit; do not upload confidential documents. Requires a model that accepts PDF input. The original PDF is not stored in browser storage.
- Study planner and coding coach: Markdown/math-rendered AI responses with note saving; code is not executed. Plans can be copied into the task manager; no automatic calendar integration.
- Task manager: deadlines, subjects, priorities, filters, editing. Existing task list retained. Focus room: customizable persistent deadline-based timer and activity logging. Completed focus sessions are logged when Focus Room is open/reopened, not via a background process.
- Analytics: real logged focus time, assessments, mastery, achievements, XP and E–SSS ranks. Historical focus/quiz activity from before this version was not recorded and cannot be recovered; old mastery is included. The focus graph shows up to the most recent 30 days while summary filters include 7/30/90 days.
- Knowledge base: search notes, subjects and deck source material; open tutor or deck.
- Settings: export/import Study OS localStorage keys, theme settings, install guidance. Keep backups private (they can contain study notes and chat history).
- Windows integration: `Start Study OS.cmd` and app manifest; Edge can install the localhost site as an app via its Apps menu. This is not a compiled native Windows executable, and the local server must be running. No offline AI.

## AI setup and privacy

The original Gemini API routes are retained with optional `GEMINI_TEXT_MODEL` override. The new `/api/studio` route handles educational text, quiz JSON, diagram JSON, PDF input, and optional images. API credentials stay on the server; avoid exposing the development server on the network. Requests to Gemini can use quota or incur charges, depending on your account. Model availability changes; configure a model you have access to. AI features require internet. Graphs, saved decks, notes, tasks, timers and local analytics do not require a Gemini request. AI responses are unverified and may contain mistakes.

## Verification and limits

- TypeScript/TSX syntax transpilation: all 16 source TypeScript files passed.
- Graph parser: 17 arithmetic, precedence, function and invalid-input checks passed.
- Dependency installation could not be completed in the isolated build environment (npm cache lacks required packages), so a full Next.js build, browser integration test and live Gemini calls are not verified here. This is an integrated source release, not a tested production installer.
- On Windows run `npm run build` once dependencies are available. Use `npx tsc --noEmit` for type checking after Next.js has generated its types. Existing lint rules may report hook/effect style warnings; runtime behavior needs local verification.

### Smoke test after installing

1. Open old My Notes, Subjects and AI Tutor history. Verify existing notes and chat.
2. Open an old deck. Verify mastery; switch revision modes, mark a card, refresh and check mastery again. Edit the draft without generating, then mark another card: progress must remain attached to the original deck. Use a separate saved deck and confirm independent progress.
3. Create a task, set a deadline, finish it, refresh. Start/pause a focus session and reopen the app. After completion, open Analytics.
4. Graph `x^2` and `sin(x)`, zoom, move the pointer. Try an invalid expression; it must show an error, not execute code.
5. Generate a quiz; answer, refresh, submit, then check Analytics. Generate a diagram and save it to Notes. Test a small non-confidential PDF. Image studio can be tested only after configuring a supported image model and checking cost.
6. Export a backup and keep it securely. Import only a backup you trust.

API reference for optional multimodal features: Google Gemini API documentation at https://ai.google.dev/ .
