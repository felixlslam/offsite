# Web App UI, UX & Accessibility Audit Checklist

Use this checklist during Phase 1 and Phase 4 of `webapp-qa-loop`.

---

## 1. UI & Visual Layout

- **No Horizontal Overflow**: `document.documentElement.scrollWidth <= window.innerWidth` on every route and viewport (especially `390×844` mobile).
- **No Clipping or Overlap**: Text, badges, buttons, and cards do not overlap neighbors or get clipped off-screen without scroll/wrap handling.
- **Popovers, Modals & Drawers**: Open cleanly above underlying content (`z-index`), fit within viewport bounds, and close cleanly on `Escape` or outside click.
- **Empty, Loading & Error States**: Meaningful feedback is shown while loading, when lists are empty, or when a code/request fails (no blank screens or raw JSON dumps).
- **Theme Contrast & Surface Legibility**: Both light and dark slide/stage themes keep headings, muted text, badges, borders, and controls legible.
- **Media Integrity**: All `<img>` elements render with `complete === true && naturalWidth > 0`.

---

## 2. UX & Interaction Quality

- **Clear Visual Hierarchy & CTAs**: Primary actions stand out clearly from secondary actions; disabled buttons explain or visually indicate disabled state.
- **Instant Micro-Feedback**: Copy-link buttons, form submissions, poll votes, feedback saves, and inline edits give immediate visual confirmation.
- **Form Validation**: Submitting empty or invalid fields shows clear, inline, human-readable validation messages near the offending input.
- **Canvas & Editor Ergonomics**:
  - Clicking an element selects it without accidentally jumping position.
  - Dragging/resizing stays smooth without cursor drift or snap-back.
  - Double-clicking rich text enters edit mode cleanly; typing does not reset caret position.
- **State Persistence**: Refreshing the page preserves active user session/profile/admin access cleanly without breaking navigation.
- **Safe Destructive Actions**: Deleting slides/elements/sessions or resetting votes is clearly labeled and avoids accidental triggers.

---

## 3. Accessibility (WCAG 2.1 AA)

- **Document Metadata**: `<html lang="...">` is present and `<title>` accurately describes the application.
- **Landmarks**: Page uses semantic landmarks (`<header>`, `<main>`, `<aside>`, `<nav>` where appropriate) rather than anonymous `<div>` soup.
- **Heading Hierarchy**: Logical heading order (`h1` -> `h2` -> `h3`) without skipped levels on page chrome.
- **Accessible Names**: Every `<button>`, `<a href>`, and interactive control has a non-empty accessible name (`textContent`, `aria-label`, or `aria-labelledby`). Icon-only buttons **must** have `aria-label` (not only `title`).
- **Form Labels**: Every `<input>`, `<textarea>`, and `<select>` has an associated `<label for="...">`, wrapping `<label>`, `aria-label`, or `aria-labelledby`.
- **Image Alternatives**: Informative `<img>` elements have meaningful `alt` text; decorative images use `alt=""`.
- **Keyboard Navigation & Focus**:
  - All interactive actions are reachable and operable with `Tab` / `Shift+Tab` / `Enter` / `Space`.
  - Focus indicators are clearly visible (`focus-visible:outline` or `focus-visible:ring`).
  - No keyboard traps; closing a drawer/modal/popover with `Escape` returns focus sensibly.
- **Color Contrast**: Normal text >= `4.5:1`; large text (`>= 18px` bold or `>= 24px`) and UI borders/icons >= `3:1`.
- **Tap Targets**: Mobile interactive controls meet at least `40×40px` (ideally `44×44px`) with spacing between adjacent buttons.
- **Live Status Updates**: Dynamic state announcements (e.g., vote recorded, feedback saved, presentation live status) use `aria-live="polite"` or visible status banners.

---

## 4. Runtime & Network Health

- **Console Cleanliness**: Zero uncaught exceptions, zero unhandled promise rejections, zero React key/hydration/state-update warnings.
- **Network Cleanliness**: Zero unexpected `4xx` or `5xx` responses during normal workflows.
- **WebSocket / Socket.IO Stability**: Connects cleanly without repeated reconnect loops; room state syncs within `< 1s` across tabs.

---

## 5. Responsive Viewports

Test all primary user routes at:
- **Desktop**: `1440×900`
- **Tablet**: `768×1024`
- **Mobile**: `390×844` (mandatory for Frontpage and Member Screen; verify Admin Studio degrades gracefully without crashes).
