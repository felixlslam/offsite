import { randomUUID } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type {
  AnnotationItem,
  AnnotationStampKind,
  FeedbackSubmission,
  LaserPointerState,
  Member,
  NormalizedPoint,
  PublicSession,
  QAQuestion,
  Session,
  Slide,
} from '../shared/types.js';
import { pruneExpiredAnnotations, SessionStore, UPLOADS_DIR } from './store.js';

const PORT = Number(process.env.PORT) || 3001;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const ALLOWED_IMAGE_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'DELETE'],
  },
});

const store = new SessionStore();

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

// REST Routes
app.get('/api/sessions', (_req, res) => {
  res.json({ sessions: store.listSummaries() });
});

app.post('/api/sessions', (req, res) => {
  const { title, description, template } = (req.body ?? {}) as {
    title?: string;
    description?: string;
    template?: 'blank' | 'demo';
  };

  const session =
    template === 'demo'
      ? store.createDemoSession(title, description)
      : store.createBlankSession(title ?? 'Team Offsite', description ?? '');

  res.status(201).json({
    session: store.toPublicSession(session),
    adminKey: session.adminKey,
  });
});

app.get('/api/sessions/:code', (req, res) => {
  const session = store.get(req.params.code);
  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }
  const providedKey = req.header('x-admin-key') ?? '';
  const isAdminValid = Boolean(providedKey && providedKey === session.adminKey);
  res.json({
    session: store.toPublicSessionForViewer(
      session,
      isAdminValid ? { role: 'admin' } : { role: 'member' }
    ),
    isAdminValid,
  });
});

app.post('/api/sessions/:code/verify-admin', (req, res) => {
  const session = store.get(req.params.code);
  if (!session) {
    res.status(404).json({ error: 'Session not found', valid: false });
    return;
  }
  const { adminKey } = (req.body ?? {}) as { adminKey?: string };
  const valid = Boolean(adminKey && adminKey === session.adminKey);
  res.json({ valid });
});

app.delete('/api/sessions/:code', (req, res) => {
  const session = store.get(req.params.code);
  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }
  const providedKey = req.header('x-admin-key') ?? '';
  if (!providedKey || providedKey !== session.adminKey) {
    res.status(403).json({ error: 'Invalid admin key' });
    return;
  }
  store.delete(session.id);
  io.to(roomName(session.id)).emit('session:deleted', { code: session.id });
  res.json({ ok: true });
});

app.post('/api/uploads', (req, res) => {
  const { dataUrl } = (req.body ?? {}) as { dataUrl?: string; filename?: string };
  if (!dataUrl || typeof dataUrl !== 'string') {
    res.status(400).json({ error: 'Missing dataUrl' });
    return;
  }

  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/s);
  if (!match) {
    res.status(400).json({ error: 'Invalid base64 image data URL' });
    return;
  }

  const mime = match[1].toLowerCase();
  const ext = ALLOWED_IMAGE_MIME[mime];
  if (!ext) {
    res.status(400).json({ error: `Unsupported image type: ${mime}` });
    return;
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_BYTES) {
    res.status(400).json({ error: 'Image must be between 1 byte and 10 MB' });
    return;
  }

  const fileName = `${randomUUID()}.${ext}`;
  const filePath = path.join(UPLOADS_DIR, fileName);
  writeFileSync(filePath, buffer);
  res.status(201).json({ url: `/uploads/${fileName}` });
});

// Production static serving
if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve(process.cwd(), 'dist');
  if (existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api|\/uploads|\/socket\.io).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}

// Socket.IO state & helpers
interface SocketContext {
  code: string;
  role: 'admin' | 'member';
  memberId?: string;
}

const socketContexts = new Map<string, SocketContext>();

function roomName(code: string): string {
  return `session:${code.toUpperCase()}`;
}

function broadcastSession(session: Session): void {
  store.schedulePersist();
  const room = roomName(session.id);
  const adminView = store.toPublicSessionForViewer(session, { role: 'admin' });
  const socketsInRoom = io.sockets.adapter.rooms.get(room);
  if (!socketsInRoom) return;

  for (const socketId of socketsInRoom) {
    const targetSocket = io.sockets.sockets.get(socketId);
    if (!targetSocket) continue;
    const ctx = socketContexts.get(socketId);
    if (ctx?.role === 'admin') {
      targetSocket.emit('session:state', adminView);
    } else {
      targetSocket.emit(
        'session:state',
        store.toPublicSessionForViewer(session, {
          role: 'member',
          memberId: ctx?.memberId,
        })
      );
    }
  }
}

function validateAdmin(session: Session, adminKey?: string): boolean {
  return Boolean(adminKey && adminKey === session.adminKey);
}

function hasOtherSocketForMember(code: string, memberId: string, excludeSocketId: string): boolean {
  for (const [sid, ctx] of socketContexts.entries()) {
    if (sid !== excludeSocketId && ctx.code === code && ctx.memberId === memberId) {
      return true;
    }
  }
  return false;
}

const VALID_STAMPS = new Set<AnnotationStampKind>([
  'check',
  'cross',
  'star',
  'heart',
  'question',
  'thumbsup',
]);
const MAX_ANNOTATIONS_PER_SLIDE = 300;
const MAX_FREEHAND_POINTS = 2000;
const VANISHING_TTL_MS = 3000;

interface ResolvedAnnotator {
  role: 'admin' | 'member';
  authorId: string;
  authorName: string;
}

function clamp01(n: unknown): number {
  const num = typeof n === 'number' && Number.isFinite(n) ? n : 0;
  return Math.max(0, Math.min(1, num));
}

function clampPoint(pt: unknown): NormalizedPoint {
  const p = (pt ?? {}) as { x?: unknown; y?: unknown };
  return { x: clamp01(p.x), y: clamp01(p.y) };
}

function sanitizeColor(color: unknown): string {
  if (typeof color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(color.trim())) {
    return color.trim();
  }
  return '#ef4444';
}

function sanitizeStrokeWidth(w: unknown): number {
  const num = typeof w === 'number' && Number.isFinite(w) ? w : 6;
  return Math.max(1, Math.min(32, num));
}

function resolveAnnotator(
  socketId: string,
  session: Session,
  payloadAdminKey?: string
): ResolvedAnnotator | null {
  const ctx = socketContexts.get(socketId);
  if (ctx?.code === session.id) {
    if (ctx.role === 'admin') {
      return { role: 'admin', authorId: 'admin', authorName: 'Host' };
    }
    if (ctx.role === 'member' && ctx.memberId) {
      const member = session.members.find((m) => m.id === ctx.memberId);
      return {
        role: 'member',
        authorId: ctx.memberId,
        authorName: member?.name || 'Member',
      };
    }
  }
  if (validateAdmin(session, payloadAdminKey)) {
    return { role: 'admin', authorId: 'admin', authorName: 'Host' };
  }
  return null;
}

function canAnnotate(session: Session, annotator: ResolvedAnnotator | null): annotator is ResolvedAnnotator {
  if (!annotator || !session.isPresenting) return false;
  return annotator.role === 'admin' || session.annotationSettings.allowMemberAnnotations;
}

function sanitizeAnnotationItem(
  raw: unknown,
  annotator: ResolvedAnnotator,
  session: Session,
  options?: { preserveAuthor?: { authorId: string; authorName: string; authorRole: 'admin' | 'member'; createdAt: number }; isDraft?: boolean }
): AnnotationItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const slideId = typeof item.slideId === 'string' ? item.slideId : '';
  if (!slideId || !session.slides.some((s) => s.id === slideId)) return null;

  const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : randomUUID();
  const base = {
    id,
    slideId,
    authorId: options?.preserveAuthor?.authorId ?? annotator.authorId,
    authorName: options?.preserveAuthor?.authorName ?? annotator.authorName,
    authorRole: options?.preserveAuthor?.authorRole ?? annotator.role,
    color: sanitizeColor(item.color),
    strokeWidth: sanitizeStrokeWidth(item.strokeWidth),
    createdAt: options?.preserveAuthor?.createdAt ?? Date.now(),
  };

  const kind = item.kind;
  if (kind === 'pen' || kind === 'highlighter' || kind === 'vanishing') {
    if (!Array.isArray(item.points) || item.points.length === 0) return null;
    const points = item.points.slice(0, MAX_FREEHAND_POINTS).map(clampPoint);
    return {
      ...base,
      kind,
      points,
      ...(kind === 'vanishing' && !options?.isDraft
        ? { expiresAt: Date.now() + VANISHING_TTL_MS }
        : {}),
    };
  }

  if (kind === 'line' || kind === 'arrow' || kind === 'rect' || kind === 'ellipse') {
    return {
      ...base,
      kind,
      start: clampPoint(item.start),
      end: clampPoint(item.end),
    };
  }

  if (kind === 'text') {
    const text = typeof item.text === 'string' ? item.text.trim().slice(0, 200) : '';
    if (!text) return null;
    const fontSize =
      typeof item.fontSize === 'number' && Number.isFinite(item.fontSize)
        ? Math.max(12, Math.min(48, item.fontSize))
        : 20;
    return {
      ...base,
      kind: 'text',
      x: clamp01(item.x),
      y: clamp01(item.y),
      text,
      fontSize,
    };
  }

  if (kind === 'stamp') {
    const stamp =
      typeof item.stamp === 'string' && VALID_STAMPS.has(item.stamp as AnnotationStampKind)
        ? (item.stamp as AnnotationStampKind)
        : 'check';
    const size =
      typeof item.size === 'number' && Number.isFinite(item.size)
        ? Math.max(16, Math.min(64, item.size))
        : 32;
    return {
      ...base,
      kind: 'stamp',
      x: clamp01(item.x),
      y: clamp01(item.y),
      stamp,
      size,
    };
  }

  return null;
}

function scheduleAnnotationPersist(session: Session): void {
  session.annotations = pruneExpiredAnnotations(session.annotations);
  session.updatedAt = Date.now();
  store.schedulePersist();
}

io.on('connection', (socket) => {
  socket.on(
    'session:join',
    (
      payload: {
        code: string;
        role: 'admin' | 'member';
        adminKey?: string;
        member?: { id: string; name: string; avatarId: string };
      },
      ack?: (resp: { ok: boolean; session?: PublicSession; error?: string }) => void
    ) => {
      const code = (payload?.code ?? '').trim().toUpperCase();
      const session = store.get(code);
      if (!session) {
        ack?.({ ok: false, error: 'Session not found' });
        return;
      }

      if (payload.role === 'admin') {
        if (!validateAdmin(session, payload.adminKey)) {
          ack?.({ ok: false, error: 'Invalid admin key' });
          return;
        }
        socket.join(roomName(code));
        socketContexts.set(socket.id, { code, role: 'admin' });
        const pub = store.toPublicSession(session);
        ack?.({ ok: true, session: pub });
        return;
      }

      const incomingMember = payload.member;
      if (!incomingMember?.id || !incomingMember.name?.trim()) {
        ack?.({ ok: false, error: 'Member name and id are required' });
        return;
      }

      const now = Date.now();
      const existingIdx = session.members.findIndex((m) => m.id === incomingMember.id);
      const updatedMember: Member = {
        id: incomingMember.id,
        name: incomingMember.name.trim().slice(0, 40),
        avatarId: incomingMember.avatarId || 'fox',
        joinedAt: existingIdx >= 0 ? session.members[existingIdx].joinedAt : now,
        online: true,
      };

      if (existingIdx >= 0) {
        session.members[existingIdx] = updatedMember;
      } else {
        session.members.push(updatedMember);
      }

      session.updatedAt = now;
      socket.join(roomName(code));
      socketContexts.set(socket.id, { code, role: 'member', memberId: updatedMember.id });

      const pub = store.toPublicSessionForViewer(session, {
        role: 'member',
        memberId: updatedMember.id,
      });
      ack?.({ ok: true, session: pub });
      broadcastSession(session);
    }
  );

  socket.on(
    'member:updateProfile',
    (payload: { code: string; memberId: string; name: string; avatarId: string }) => {
      const session = store.get(payload?.code ?? '');
      if (!session) return;
      const member = session.members.find((m) => m.id === payload.memberId);
      if (!member) return;
      if (payload.name?.trim()) {
        member.name = payload.name.trim().slice(0, 40);
      }
      if (payload.avatarId) {
        member.avatarId = payload.avatarId;
      }
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on(
    'admin:updateSlides',
    (
      payload: { code: string; adminKey: string; slides: Slide[]; currentSlideIndex?: number },
      ack?: (resp: { ok: boolean; slidesVersion?: number; error?: string }) => void
    ) => {
      const session = store.get(payload?.code ?? '');
      if (!session || !validateAdmin(session, payload?.adminKey)) {
        ack?.({ ok: false, error: 'Unauthorized' });
        return;
      }
      if (!Array.isArray(payload.slides) || payload.slides.length === 0) {
        ack?.({ ok: false, error: 'Slides cannot be empty' });
        return;
      }

      // Preserve live server-side votes and feedback responses by slide ID
      const existingById = new Map(session.slides.map((s) => [s.id, s]));
      const mergedSlides: Slide[] = payload.slides.map((incoming) => {
        const existing = existingById.get(incoming.id);
        if (incoming.type === 'poll' && existing?.type === 'poll') {
          const validOptionIds = new Set(incoming.options.map((o) => o.id));
          const preservedVotes: Record<string, string[]> = {};
          for (const [mId, optIds] of Object.entries(existing.votes)) {
            const filtered = optIds.filter((oid) => validOptionIds.has(oid));
            if (filtered.length > 0) preservedVotes[mId] = filtered;
          }
          return { ...incoming, votes: preservedVotes };
        }
        if (incoming.type === 'feedback' && existing?.type === 'feedback') {
          return { ...incoming, responses: existing.responses };
        }
        return incoming;
      });

      session.slides = mergedSlides;
      const validSlideIds = new Set(mergedSlides.map((s) => s.id));
      for (const slideId of Object.keys(session.annotations)) {
        if (!validSlideIds.has(slideId)) {
          delete session.annotations[slideId];
        }
      }
      if (typeof payload.currentSlideIndex === 'number') {
        session.currentSlideIndex = Math.max(
          0,
          Math.min(mergedSlides.length - 1, payload.currentSlideIndex)
        );
      } else {
        session.currentSlideIndex = Math.max(
          0,
          Math.min(mergedSlides.length - 1, session.currentSlideIndex)
        );
      }
      session.slidesVersion += 1;
      session.updatedAt = Date.now();

      ack?.({ ok: true, slidesVersion: session.slidesVersion });
      broadcastSession(session);
    }
  );

  socket.on(
    'admin:updateMeta',
    (payload: { code: string; adminKey: string; title?: string; description?: string }) => {
      const session = store.get(payload?.code ?? '');
      if (!session || !validateAdmin(session, payload?.adminKey)) return;
      if (typeof payload.title === 'string' && payload.title.trim()) {
        session.title = payload.title.trim().slice(0, 120);
      }
      if (typeof payload.description === 'string') {
        session.description = payload.description.trim().slice(0, 500);
      }
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on(
    'admin:setPresent',
    (payload: {
      code: string;
      adminKey: string;
      isPresenting: boolean;
      currentSlideIndex?: number;
    }) => {
      const session = store.get(payload?.code ?? '');
      if (!session || !validateAdmin(session, payload?.adminKey)) return;
      session.isPresenting = Boolean(payload.isPresenting);
      if (typeof payload.currentSlideIndex === 'number') {
        session.currentSlideIndex = Math.max(
          0,
          Math.min(session.slides.length - 1, payload.currentSlideIndex)
        );
      }
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on(
    'admin:navigate',
    (payload: { code: string; adminKey: string; slideIndex: number }) => {
      const session = store.get(payload?.code ?? '');
      if (!session || !validateAdmin(session, payload?.adminKey)) return;
      const clamped = Math.max(
        0,
        Math.min(session.slides.length - 1, Math.floor(payload.slideIndex))
      );
      session.currentSlideIndex = clamped;
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on(
    'admin:pollControl',
    (payload: {
      code: string;
      adminKey: string;
      slideId: string;
      showResultsLive?: boolean;
      isLocked?: boolean;
      resetVotes?: boolean;
    }) => {
      const session = store.get(payload?.code ?? '');
      if (!session || !validateAdmin(session, payload?.adminKey)) return;
      const slide = session.slides.find(
        (s): s is Extract<Slide, { type: 'poll' }> =>
          s.id === payload.slideId && s.type === 'poll'
      );
      if (!slide) return;
      if (typeof payload.showResultsLive === 'boolean') {
        slide.showResultsLive = payload.showResultsLive;
      }
      if (typeof payload.isLocked === 'boolean') {
        slide.isLocked = payload.isLocked;
      }
      if (payload.resetVotes) {
        slide.votes = {};
      }
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on(
    'admin:feedbackControl',
    (payload: {
      code: string;
      adminKey: string;
      slideId: string;
      showResultsLive?: boolean;
      isLocked?: boolean;
      resetResponses?: boolean;
      activeQuestionIndex?: number;
    }) => {
      const session = store.get(payload?.code ?? '');
      if (!session || !validateAdmin(session, payload?.adminKey)) return;
      const slide = session.slides.find(
        (s): s is Extract<Slide, { type: 'feedback' }> =>
          s.id === payload.slideId && s.type === 'feedback'
      );
      if (!slide) return;
      if (typeof payload.showResultsLive === 'boolean') {
        slide.showResultsLive = payload.showResultsLive;
      }
      if (typeof payload.isLocked === 'boolean') {
        slide.isLocked = payload.isLocked;
      }
      if (typeof payload.activeQuestionIndex === 'number') {
        const maxIdx = Math.max(0, slide.questions.length - 1);
        slide.activeQuestionIndex = Math.max(
          0,
          Math.min(maxIdx, Math.floor(payload.activeQuestionIndex))
        );
      }
      if (payload.resetResponses) {
        slide.responses = {};
      }
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on(
    'member:votePoll',
    (payload: { code: string; slideId: string; memberId: string; optionIds: string[] }) => {
      const session = store.get(payload?.code ?? '');
      if (!session) return;
      const slide = session.slides.find(
        (s): s is Extract<Slide, { type: 'poll' }> =>
          s.id === payload.slideId && s.type === 'poll'
      );
      if (!slide || slide.isLocked) return;

      const validIds = new Set(slide.options.map((o) => o.id));
      let chosen = (payload.optionIds ?? []).filter((id) => validIds.has(id));
      if (!slide.allowMultiple && chosen.length > 1) {
        chosen = [chosen[0]];
      }
      if (chosen.length === 0) {
        delete slide.votes[payload.memberId];
      } else {
        slide.votes[payload.memberId] = chosen;
      }
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on(
    'member:submitFeedback',
    (payload: {
      code: string;
      slideId: string;
      memberId: string;
      memberName: string;
      avatarId: string;
      answers: Record<string, string | number>;
    }) => {
      const session = store.get(payload?.code ?? '');
      if (!session) return;
      const slide = session.slides.find(
        (s): s is Extract<Slide, { type: 'feedback' }> =>
          s.id === payload.slideId && s.type === 'feedback'
      );
      if (!slide || slide.isLocked) return;

      const submission: FeedbackSubmission = {
        memberId: payload.memberId,
        memberName: payload.memberName || 'Guest',
        avatarId: payload.avatarId || 'fox',
        submittedAt: Date.now(),
        answers: payload.answers ?? {},
      };
      slide.responses[payload.memberId] = submission;
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on(
    'qa:ask',
    (payload: {
      code: string;
      memberId: string;
      memberName: string;
      avatarId: string;
      text: string;
    }) => {
      const session = store.get(payload?.code ?? '');
      const text = payload?.text?.trim();
      if (!session || !text) return;

      const question: QAQuestion = {
        id: randomUUID(),
        memberId: payload.memberId,
        memberName: payload.memberName?.trim() || 'Guest',
        avatarId: payload.avatarId || 'fox',
        text: text.slice(0, 400),
        createdAt: Date.now(),
        upvotes: [payload.memberId],
        answered: false,
        pinned: false,
      };
      session.questions.unshift(question);
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on('qa:toggleVote', (payload: { code: string; questionId: string; memberId: string }) => {
    const session = store.get(payload?.code ?? '');
    if (!session || !payload.memberId) return;
    const q = session.questions.find((item) => item.id === payload.questionId);
    if (!q) return;

    const idx = q.upvotes.indexOf(payload.memberId);
    if (idx >= 0) {
      q.upvotes.splice(idx, 1);
    } else {
      q.upvotes.push(payload.memberId);
    }
    session.updatedAt = Date.now();
    broadcastSession(session);
  });

  socket.on(
    'admin:qaAction',
    (payload: {
      code: string;
      adminKey: string;
      questionId: string;
      action: 'pin' | 'unpin' | 'toggleAnswered' | 'delete';
    }) => {
      const session = store.get(payload?.code ?? '');
      if (!session || !validateAdmin(session, payload?.adminKey)) return;

      if (payload.action === 'delete') {
        session.questions = session.questions.filter((q) => q.id !== payload.questionId);
      } else {
        const target = session.questions.find((q) => q.id === payload.questionId);
        if (!target) return;
        if (payload.action === 'pin') {
          for (const q of session.questions) {
            q.pinned = q.id === target.id;
          }
        } else if (payload.action === 'unpin') {
          target.pinned = false;
        } else if (payload.action === 'toggleAnswered') {
          target.answered = !target.answered;
        }
      }
      session.updatedAt = Date.now();
      broadcastSession(session);
    }
  );

  socket.on(
    'annotation:draft',
    (payload: { code: string; slideId: string; item: AnnotationItem | null; adminKey?: string }) => {
      const session = store.get(payload?.code ?? '');
      if (!session) return;
      const annotator = resolveAnnotator(socket.id, session, payload?.adminKey);
      if (!canAnnotate(session, annotator)) return;
      const slideId = typeof payload.slideId === 'string' ? payload.slideId : '';
      if (!slideId || !session.slides.some((s) => s.id === slideId)) return;

      const sanitized = payload.item
        ? sanitizeAnnotationItem(payload.item, annotator, session, { isDraft: true })
        : null;
      socket.to(roomName(session.id)).emit('annotation:draft', {
        authorId: annotator.authorId,
        slideId,
        item: sanitized,
      });
    }
  );

  socket.on(
    'annotation:laser',
    (payload: {
      code: string;
      slideId: string;
      x: number;
      y: number;
      color?: string;
      active: boolean;
      adminKey?: string;
    }) => {
      const session = store.get(payload?.code ?? '');
      if (!session) return;
      const annotator = resolveAnnotator(socket.id, session, payload?.adminKey);
      if (!annotator) return;
      if (payload.active && !canAnnotate(session, annotator)) return;
      const slideId = typeof payload.slideId === 'string' ? payload.slideId : '';
      if (!slideId) return;

      const laserState: LaserPointerState = {
        authorId: annotator.authorId,
        authorName: annotator.authorName,
        authorRole: annotator.role,
        slideId,
        x: clamp01(payload.x),
        y: clamp01(payload.y),
        color: sanitizeColor(payload.color),
        active: Boolean(payload.active),
        updatedAt: Date.now(),
      };
      socket.to(roomName(session.id)).emit('annotation:laser', laserState);
    }
  );

  socket.on(
    'annotation:add',
    (payload: { code: string; item: AnnotationItem; adminKey?: string }) => {
      const session = store.get(payload?.code ?? '');
      if (!session) return;
      const annotator = resolveAnnotator(socket.id, session, payload?.adminKey);
      if (!canAnnotate(session, annotator)) return;

      const sanitized = sanitizeAnnotationItem(payload?.item, annotator, session);
      if (!sanitized) return;

      const slideList = (session.annotations[sanitized.slideId] ?? []).filter(
        (item) => !(item.kind === 'vanishing' && item.expiresAt && item.expiresAt <= Date.now())
      );
      if (slideList.length >= MAX_ANNOTATIONS_PER_SLIDE) {
        slideList.shift();
      }
      slideList.push(sanitized);
      session.annotations[sanitized.slideId] = slideList;
      io.to(roomName(session.id)).emit('annotation:added', sanitized);

      if (sanitized.kind === 'vanishing') {
        const targetSlideId = sanitized.slideId;
        const targetId = sanitized.id;
        setTimeout(() => {
          const current = session.annotations[targetSlideId];
          if (!current) return;
          session.annotations[targetSlideId] = current.filter((item) => item.id !== targetId);
          if (session.annotations[targetSlideId].length === 0) {
            delete session.annotations[targetSlideId];
          }
        }, VANISHING_TTL_MS + 400);
      } else {
        scheduleAnnotationPersist(session);
      }
    }
  );

  socket.on(
    'annotation:update',
    (payload: { code: string; item: AnnotationItem; adminKey?: string }) => {
      const session = store.get(payload?.code ?? '');
      if (!session) return;
      const annotator = resolveAnnotator(socket.id, session, payload?.adminKey);
      if (!canAnnotate(session, annotator)) return;

      const slideId = typeof payload?.item?.slideId === 'string' ? payload.item.slideId : '';
      const slideList = session.annotations[slideId];
      if (!slideList) return;

      const existingIdx = slideList.findIndex((item) => item.id === payload.item.id);
      if (existingIdx < 0) return;
      const existing = slideList[existingIdx];
      if (annotator.role !== 'admin' && existing.authorId !== annotator.authorId) return;

      const updated = sanitizeAnnotationItem(payload.item, annotator, session, {
        preserveAuthor: {
          authorId: existing.authorId,
          authorName: existing.authorName,
          authorRole: existing.authorRole,
          createdAt: existing.createdAt,
        },
      });
      if (!updated) return;

      slideList[existingIdx] = updated;
      io.to(roomName(session.id)).emit('annotation:updated', updated);
      scheduleAnnotationPersist(session);
    }
  );

  socket.on(
    'annotation:delete',
    (payload: { code: string; slideId: string; annotationId: string; adminKey?: string }) => {
      const session = store.get(payload?.code ?? '');
      if (!session) return;
      const annotator = resolveAnnotator(socket.id, session, payload?.adminKey);
      if (!canAnnotate(session, annotator)) return;

      const slideList = session.annotations[payload.slideId];
      if (!slideList) return;
      const existing = slideList.find((item) => item.id === payload.annotationId);
      if (!existing) return;
      if (annotator.role !== 'admin' && existing.authorId !== annotator.authorId) return;

      const remaining = slideList.filter((item) => item.id !== payload.annotationId);
      if (remaining.length > 0) {
        session.annotations[payload.slideId] = remaining;
      } else {
        delete session.annotations[payload.slideId];
      }
      io.to(roomName(session.id)).emit('annotation:deleted', {
        slideId: payload.slideId,
        annotationId: payload.annotationId,
      });
      scheduleAnnotationPersist(session);
    }
  );

  socket.on(
    'annotation:clear',
    (payload: {
      code: string;
      slideId: string;
      scope: 'all' | 'mine' | 'viewers';
      adminKey?: string;
    }) => {
      const session = store.get(payload?.code ?? '');
      if (!session || !session.isPresenting) return;
      const annotator = resolveAnnotator(socket.id, session, payload?.adminKey);
      if (!annotator) return;

      const slideId = typeof payload.slideId === 'string' ? payload.slideId : '';
      if (!slideId || !session.slides.some((s) => s.id === slideId)) return;

      const scope = payload.scope;
      if (scope === 'all' || scope === 'viewers') {
        if (annotator.role !== 'admin') return;
      } else if (scope === 'mine') {
        if (!canAnnotate(session, annotator)) return;
      } else {
        return;
      }

      const existing = session.annotations[slideId] ?? [];
      let remaining: AnnotationItem[] = [];
      if (scope === 'all') {
        remaining = [];
      } else if (scope === 'viewers') {
        remaining = existing.filter((item) => item.authorRole === 'admin');
      } else {
        remaining = existing.filter((item) => item.authorId !== annotator.authorId);
      }

      if (remaining.length > 0) {
        session.annotations[slideId] = remaining;
      } else {
        delete session.annotations[slideId];
      }

      io.to(roomName(session.id)).emit('annotation:cleared', {
        slideId,
        items: remaining,
      });
      scheduleAnnotationPersist(session);
    }
  );

  socket.on(
    'admin:annotationSettings',
    (payload: {
      code: string;
      adminKey: string;
      allowMemberAnnotations?: boolean;
      showAnnotatorNames?: boolean;
    }) => {
      const session = store.get(payload?.code ?? '');
      if (!session || !validateAdmin(session, payload?.adminKey)) return;

      if (typeof payload.allowMemberAnnotations === 'boolean') {
        session.annotationSettings.allowMemberAnnotations = payload.allowMemberAnnotations;
      }
      if (typeof payload.showAnnotatorNames === 'boolean') {
        session.annotationSettings.showAnnotatorNames = payload.showAnnotatorNames;
      }

      session.updatedAt = Date.now();
      io.to(roomName(session.id)).emit('annotation:settings', session.annotationSettings);
      store.schedulePersist();
    }
  );

  socket.on('disconnect', () => {
    const ctx = socketContexts.get(socket.id);
    socketContexts.delete(socket.id);
    if (!ctx) return;

    const session = store.get(ctx.code);
    if (!session) return;

    const authorId = ctx.role === 'admin' ? 'admin' : ctx.memberId;
    if (authorId) {
      socket.to(roomName(ctx.code)).emit('annotation:authorLeft', { authorId });
    }

    if (ctx.role !== 'member' || !ctx.memberId) return;

    if (!hasOtherSocketForMember(ctx.code, ctx.memberId, socket.id)) {
      const member = session.members.find((m) => m.id === ctx.memberId);
      if (member && member.online) {
        member.online = false;
        session.updatedAt = Date.now();
        broadcastSession(session);
      }
    }
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Offsite server listening on http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`  LAN: http://${net.address}:${PORT}`);
      }
    }
  }
});
