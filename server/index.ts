import { randomUUID } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type {
  FeedbackSubmission,
  Member,
  PublicSession,
  QAQuestion,
  Session,
  Slide,
} from '../shared/types.js';
import { SessionStore, UPLOADS_DIR } from './store.js';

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

  socket.on('disconnect', () => {
    const ctx = socketContexts.get(socket.id);
    socketContexts.delete(socket.id);
    if (!ctx || ctx.role !== 'member' || !ctx.memberId) return;

    const session = store.get(ctx.code);
    if (!session) return;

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
