# Offsite Web App — Expected End-to-End Workflow Matrix

Execute all 6 workflow groups across **Admin** and **Member** browser tabs during Phase 1 (and re-run affected groups in Phase 4).

---

## Workflow 1: Frontpage (`/`)

1. Open `/` at Desktop (`1440×900`) and Mobile (`390×844`).
2. **Join Validation**: Submit the Join form empty or with `< 4` characters -> verify inline validation error appears and no navigation happens.
3. **Demo Session Creation**: Click **Try Demo Offsite** -> verify navigation to `/admin/:code`, 5 demo slides load, and `adminKey` is saved in `localStorage`.
4. **Blank Session Creation**: Return to `/` (click Back), enter custom title & description, click **Create Blank Session** -> verify navigation to `/admin/:code` with 1 starter Content slide.
5. **Recent Sessions List**: Return to `/` -> verify both created sessions appear in **Recent Sessions** with slide counts, **Admin** button, and **Join** button.

---

## Workflow 2: Admin Slide Studio & Freeform Canvas (`/admin/:code`)

Open the 5-slide Demo session in Tab 1 (Admin):

1. **Session Meta & Share Links**: Edit the session title in the top bar and blur -> refresh or check `/` to verify title persisted. Test **Join: CODE** copy feedback and **Admin Link** copy feedback.
2. **Slide Deck Operations**:
   - Click **Add Slide** -> test adding each of the 4 slide types (`Content Slide`, `Live Poll`, `Feedback Questions`, `Q&A Spotlight`).
   - Reorder slides (Up/Down), Duplicate a slide, and Delete the duplicate.
   - Switch slide themes (`light`, `dark`, `indigo`, `warm`, `emerald`).
3. **Freeform 16:9 Canvas & All 5 Widgets** (on a Content Slide):
   - Add **Text Box** -> double-click to enter rich-text edit mode -> verify `RichTextToolbar` appears -> test Heading, Bold, Bullet List, and **Insert Table** (`+Row`, `+Col`) -> click **Done Editing** -> confirm content persists without cursor jump.
   - Add **Table** -> select and edit header/cell inline -> in Inspector test `+ Row`, `+ Column`, toggle Header/Striped, change Accent color.
   - Add **Image** -> upload an image or set a valid URL + caption + corner radius -> confirm image renders with `naturalWidth > 0`.
   - Add **Timeline** -> switch Horizontal/Vertical, add/edit/reorder milestones.
   - Add **Chart** -> switch `bar` / `line` / `area` / `pie`, add series & data row -> verify Recharts renders cleanly with zero console errors.
   - **Drag & Resize**: Drag a selected widget across the 16:9 canvas and resize via corner/edge handles; confirm smooth movement without snap-back and toggle **Snap** on/off.

---

## Workflow 3: Member Login & Top-Right Joined Members (`/join/:code`)

Open `/join/:code` in Tab 2 (Member):

1. **Login Page**:
   - Verify session title, join code badge, and 16-avatar picker grid render cleanly on both Desktop (`1440×900`) and Mobile (`390×844`).
   - Attempt submitting empty name -> prevented/validated cleanly.
   - Enter display name (e.g., `"Taylor"`) and select a non-default avatar (e.g., `owl`) -> submit **Join Offsite Room**.
2. **Lobby & Joined Members Strip**:
   - Before Admin presents, verify Member sees the Waiting Lobby card.
   - Verify **Top-Right Hand Corner (`MembersStrip`)** shows `"Taylor"` with the chosen avatar and online dot on **both** Tab 2 (Member) and Tab 1 (Admin).
   - Click the `+N more` / `online` dropdown button -> verify full member list opens cleanly and closes on outside click.
   - Click profile switch button (`Switch Name or Avatar`), update avatar/name, save -> verify update reflects in `MembersStrip`.

---

## Workflow 4: Admin Present Mode & Real-Time Sync

1. In Tab 1 (Admin), click **Present** -> verify dark-framed stage opens and Tab 2 (Member) immediately switches from Lobby to the active slide.
2. Navigate forward and backward using both the bottom **Next / Prev** dock buttons, slide jump pills, and keyboard `ArrowRight` / `ArrowLeft`.
3. Verify Tab 2 (Member) updates to the exact matching slide index and content in real time on every step.
4. Click **Edit Slides** vs **End**: verify **End** returns Member Tab 2 to the Waiting Lobby. Resume Present mode for Workflow 5.

---

## Workflow 5: Live Poll, Feedback Set & Q&A Flows

1. **Live Poll**:
   - Navigate to the Live Poll slide.
   - In Tab 2 (Member), vote for an option -> verify live bar chart & percentage update on both Tab 2 and Tab 1 (Admin Present).
   - In Tab 1 (Admin dock), toggle **Results Hidden** -> verify Tab 2 hides bars and displays hidden notice; toggle back to **Results Shown**.
   - Toggle **Voting Locked** -> verify Tab 2 disables voting buttons and shows locked badge; unlock afterward.
2. **Feedback Question Set**:
   - Navigate to the Feedback Check-In slide (containing `1–5 Rating`, `Multiple Choice`, and `Open Text`).
   - In Tab 2 (Member), select a star rating, pick a choice pill, type open text, and click **Submit Feedback** -> verify `"Feedback saved!"` confirmation.
   - Switch Tab 2 to **Live Results** tab and check Tab 1 (Admin Present) -> verify average rating, choice percentages, and open-text card wall update live.
3. **Q&A Panel & Q&A Spotlight Slide**:
   - In Tab 2 (Member), open/use the persistent **Q&A** side panel -> submit a new question, upvote an existing question, and toggle **Top / Newest** sort.
   - Navigate to the **Q&A Spotlight** slide -> in Tab 1 (Admin Q&A drawer or slide controls), click **Pin / Spotlight** on the new question -> verify it appears in the hero Spotlight card on Tab 2.
   - Test **Mark Answered** and **Delete** moderation actions.

---

## Workflow 6: Persistence, Auth & Error Recovery

1. Refresh Tab 2 (`/join/:code`) -> verify member reconnects automatically using saved profile without re-prompting login.
2. Refresh Tab 1 (`/admin/:code`) -> verify admin remains authenticated via `localStorage`.
3. Open `/join/INVALID` -> verify friendly error state with **Back to Frontpage** CTA (no crash).
4. Open `/admin/:code` in an isolated/incognito context without `adminKey` -> verify **Host Access Required** prompt rejects a wrong key and unlocks with the valid `adminKey`.
