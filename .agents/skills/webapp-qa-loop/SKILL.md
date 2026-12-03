---
name: webapp-qa-loop
description: >-
  Runs an iterative in-loop browser QA cycle (boot -> inspect -> triage -> fix -> verify -> re-inspect)
  to audit a web application's UI, UX, end-to-end user workflows, runtime errors, and WCAG 2.1 AA
  accessibility, automatically fixing discovered defects until clean convergence. Use when the user
  asks to QA, inspect, test all workflows, or auto-fix UI/UX/accessibility issues in a web app.
---

# Web App In-Loop QA & Auto-Fix

Run a disciplined, closed-loop inspection and remediation cycle against a live running web app until all expected workflows pass and zero critical (`P0`) or major (`P1`) UI, UX, or accessibility defects remain.

```text
  Phase 0: Prepare & Boot (typecheck + start dev server daemon)
         │
         ▼
  ┌─► Phase 1: Live Browser Inspection (Desktop 1440×900 + Mobile 390×844)
  │            workflows + visual screenshots + keyboard + DOM/a11y snippets
  │      │
  │      ▼
  │   Phase 2: Triage & Prioritize (P0 / P1 / P2)
  │      │
  │      ├─► 0 P0 & 0 P1 (or max 3 iterations reached) ──► Phase 5: Cleanup & Report
  │      ▼
  │   Phase 3: Auto-Fix & Static Check (edit code -> typecheck + build)
  │      │
  │      ▼
  └── Phase 4: Re-Inspect Fixed Flows & Affected Viewports
```

**Loop Guardrails:**
- Cap at **3 iterations** by default (stop early as soon as 0 `P0` and 0 `P1` issues remain).
- If the **same defect** fails **2 consecutive fix attempts**, stop looping on that item and report the root cause clearly in the final QA summary.

---

## Phase 0 — Prepare & Boot

1. **Load Checklist & Workflow Specs**:
   - Read [audit-checklist.md](./references/audit-checklist.md) and [browser-audit-snippets.md](./references/browser-audit-snippets.md).
   - For the Offsite app, read [offsite-workflows.md](./references/offsite-workflows.md). For other apps, derive an equivalent route-by-route workflow matrix from the app's router, pages, and requirements before launching the browser.
2. **Baseline Static Check**:
   - Run `npm run typecheck` (or the repo's typecheck/lint command) so pre-existing compile errors don't mask runtime QA.
3. **Start Local Dev Server Daemon**:
   - Start the app in the background with `run_command` (`IsDaemon: true`, e.g., `npm run dev`) and record the `TaskId` for cleanup in Phase 5.
   - Do **not** curl/probe the port manually before delegating to the `browser` subagent; pass the target URL (e.g., `http://localhost:5173`) directly.

---

## Phase 1 — Live Browser Inspection Pass

Delegate live browser exploration to the `browser` subagent (or drive Chrome DevTools MCP tools directly when operating in a browser-enabled context). Reuse the same `browser` subagent `conversationId` across loop iterations via `send_message` so open tabs/session state can be re-verified quickly.

Instruct the browser pass to cover **Desktop (`1440×900`)** and **Mobile (`390×844`)** viewports and perform all four checks on every route/state:

1. **End-to-End Workflows**: Execute every workflow step in [offsite-workflows.md](./references/offsite-workflows.md) (including multi-tab Admin + Member real-time sync where applicable).
2. **Console & Network Health**: Capture all uncaught JS errors, React warnings, browser console issues, and failed HTTP (`4xx`/`5xx`) or WebSocket errors.
3. **Visual & UX Review**: Take screenshots of each major screen/modal/state and inspect for layout overflow, clipping, overlapping elements, z-index bugs, unclear states, or awkward interactions.
4. **Accessibility & Keyboard Audit**:
   - Navigate interactive controls using `Tab`, `Shift+Tab`, `Enter`, `Escape`, and arrow keys; verify visible focus rings and zero keyboard traps.
   - Execute the **Comprehensive Automated Audit** and **Focus Probe** snippets from [browser-audit-snippets.md](./references/browser-audit-snippets.md) against [audit-checklist.md](./references/audit-checklist.md).

**Required Findings Format:**
Every issue returned from Phase 1 must include:
- `route` & `viewport` (e.g., `/join/ABC123` @ `390×844`)
- `category`: `workflow | ui | ux | a11y | console`
- `severity`: `P0 | P1 | P2`
- `element / selector` (or screenshot area)
- `reproSteps`, `expected`, and `actual`

---

## Phase 2 — Triage & Prioritize

Classify every finding strictly before editing code:

- **`P0` (Blocker)**: Broken core workflow, crash/blank screen, uncaught console/runtime error, unexpected `4xx`/`5xx` API failure, real-time sync or persistence loss, keyboard trap.
- **`P1` (Major)**: WCAG 2.1 AA accessibility violation (unnamed icon button, orphaned form input, contrast failure, missing `alt`, skipped heading level, missing visible focus indicator, undersized mobile tap target), horizontal viewport overflow, clipped/overlapping UI, major UX friction (missing validation or confirmation feedback).
- **`P2` (Polish)**: Minor spacing/alignment tweaks, subtle typography or animation polish.

**Exit Check**: If `P0 === 0` and `P1 === 0`, proceed directly to **Phase 5**.

---

## Phase 3 — Auto-Fix & Static Verification

1. **Patch Source Files**:
   - Fix all `P0` and `P1` findings cleanly in the codebase (plus any quick, low-risk `P2` improvements in the same files).
   - Keep fixes idiomatic: prefer native semantic elements (`<button>`, `<label>`, `<main>`, `<header>`), `aria-label` on icon-only buttons, `focus-visible:ring-*` focus indicators, `aria-live="polite"` for live status feedback, and responsive Tailwind classes (`min-w-0`, `flex-wrap`, `overflow-x-auto`) over brittle hacks.
2. **Verify Static Build Before Re-Inspecting**:
   - Run `npm run typecheck && npm run build` (and any existing tests). Fix any compile errors before returning to the browser.

---

## Phase 4 — Re-Inspect & Convergence Gate

1. Resume the `browser` subagent (or MCP session) and re-run:
   - Every workflow step that failed or touched modified files.
   - The automated DOM/a11y/layout audit snippet on every modified route across Desktop and Mobile viewports.
   - Visual screenshot verification of the fixed UI states.
2. Check for regressions. If new `P0`/`P1` defects appear and iterations < 3, return to **Phase 2**. Otherwise proceed to **Phase 5**.

---

## Phase 5 — Cleanup & Final QA Report

1. **Teardown**:
   - Stop the temporary dev server daemon using `manage_task` (`Action: "kill"`), unless the user asked to keep it running.
   - Delete any QA test sessions/uploads created during inspection so workspace data remains clean.
2. **Report**:
   - Summarize: iterations executed, workflow pass/fail matrix, every fixed defect (`severity`, `category`, description, and `file://` link), and any remaining `P2` observations or unfixable blockers.
