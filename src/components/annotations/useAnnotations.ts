import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AnnotationItem,
  AnnotationSettings,
  LaserPointerState,
} from '../../../shared/types';
import { getSocket } from '../../lib/socket';
import { getAnnotationAnchor } from './annotationConstants';

export interface AuthorBadge {
  authorId: string;
  authorName: string;
  slideId: string;
  color: string;
  x: number;
  y: number;
  expiresAt: number;
}

interface DraftEntry {
  item: AnnotationItem;
  updatedAt: number;
}

type HistoryOp =
  | { kind: 'add'; item: AnnotationItem }
  | { kind: 'delete'; item: AnnotationItem }
  | { kind: 'update'; before: AnnotationItem; after: AnnotationItem };

interface SlideHistory {
  undo: HistoryOp[];
  redo: HistoryOp[];
}

const DEFAULT_SETTINGS: AnnotationSettings = {
  allowMemberAnnotations: true,
  showAnnotatorNames: true,
};

export function useAnnotations({
  code,
  slideId,
  isPresenting,
  role,
  adminKey,
  currentMember,
  initialAnnotations,
  initialSettings,
}: {
  code: string;
  slideId: string;
  isPresenting: boolean;
  role: 'admin' | 'member';
  adminKey?: string;
  currentMember?: { id: string; name: string };
  initialAnnotations?: Record<string, AnnotationItem[]>;
  initialSettings?: AnnotationSettings;
}) {
  const [annotationsBySlide, setAnnotationsBySlide] = useState<Record<string, AnnotationItem[]>>(
    () => initialAnnotations ?? {}
  );
  const [settings, setSettings] = useState<AnnotationSettings>(
    () => initialSettings ?? DEFAULT_SETTINGS
  );
  const [draftsByAuthor, setDraftsByAuthor] = useState<Record<string, DraftEntry>>({});
  const [lasersByAuthor, setLasersByAuthor] = useState<Record<string, LaserPointerState>>({});
  const [badgesByAuthor, setBadgesByAuthor] = useState<Record<string, AuthorBadge>>({});
  const [historyBySlide, setHistoryBySlide] = useState<Record<string, SlideHistory>>({});
  const [announcement, setAnnouncement] = useState('');

  const myAuthorId = role === 'admin' ? 'admin' : currentMember?.id ?? 'member';
  const myAuthorName = role === 'admin' ? 'Host' : currentMember?.name ?? 'Member';

  const lastDraftEmitRef = useRef(0);
  const lastLaserEmitRef = useRef(0);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Sync from full session:state snapshots
  useEffect(() => {
    if (initialAnnotations) {
      setAnnotationsBySlide(initialAnnotations);
    }
  }, [initialAnnotations]);

  useEffect(() => {
    if (initialSettings) {
      setSettings(initialSettings);
    }
  }, [initialSettings]);

  const canAnnotate =
    isPresenting && (role === 'admin' || settings.allowMemberAnnotations);

  // Subscribe to real-time incremental annotation events
  useEffect(() => {
    const socket = getSocket();

    const showBadgeFor = (item: AnnotationItem) => {
      if (!settingsRef.current.showAnnotatorNames) return;
      if (item.authorId === myAuthorId) return;
      const anchor = getAnnotationAnchor(item);
      setBadgesByAuthor((prev) => ({
        ...prev,
        [item.authorId]: {
          authorId: item.authorId,
          authorName: item.authorName,
          slideId: item.slideId,
          color: item.color,
          x: anchor.x,
          y: anchor.y,
          expiresAt: Date.now() + 2600,
        },
      }));
    };

    const onAdded = (item: AnnotationItem) => {
      setAnnotationsBySlide((prev) => {
        const list = prev[item.slideId] ?? [];
        if (list.some((existing) => existing.id === item.id)) {
          return {
            ...prev,
            [item.slideId]: list.map((existing) => (existing.id === item.id ? item : existing)),
          };
        }
        return {
          ...prev,
          [item.slideId]: [...list, item],
        };
      });
      setDraftsByAuthor((prev) => {
        if (!prev[item.authorId]) return prev;
        const next = { ...prev };
        delete next[item.authorId];
        return next;
      });
      showBadgeFor(item);
    };

    const onUpdated = (item: AnnotationItem) => {
      setAnnotationsBySlide((prev) => {
        const list = prev[item.slideId] ?? [];
        if (!list.some((existing) => existing.id === item.id)) {
          return { ...prev, [item.slideId]: [...list, item] };
        }
        return {
          ...prev,
          [item.slideId]: list.map((existing) => (existing.id === item.id ? item : existing)),
        };
      });
    };

    const onDeleted = ({ slideId: sid, annotationId }: { slideId: string; annotationId: string }) => {
      setAnnotationsBySlide((prev) => {
        const list = prev[sid];
        if (!list) return prev;
        return {
          ...prev,
          [sid]: list.filter((item) => item.id !== annotationId),
        };
      });
    };

    const onCleared = ({ slideId: sid, items }: { slideId: string; items: AnnotationItem[] }) => {
      setAnnotationsBySlide((prev) => ({
        ...prev,
        [sid]: items,
      }));
      setHistoryBySlide((prev) => {
        const current = prev[sid];
        if (!current) return prev;
        const remainingIds = new Set(items.map((it) => it.id));
        const pruneOp = (op: HistoryOp) => {
          if (op.kind === 'add') return remainingIds.has(op.item.id);
          if (op.kind === 'update') return remainingIds.has(op.after.id);
          return true;
        };
        return {
          ...prev,
          [sid]: {
            undo: current.undo.filter(pruneOp),
            redo: current.redo.filter(pruneOp),
          },
        };
      });
    };

    const onSettings = (next: AnnotationSettings) => {
      setSettings(next);
      setAnnouncement(
        next.allowMemberAnnotations
          ? 'Member annotations enabled by host'
          : 'Member annotations paused by host'
      );
    };

    const onDraft = (payload: { authorId: string; slideId: string; item: AnnotationItem | null }) => {
      setDraftsByAuthor((prev) => {
        const next = { ...prev };
        if (!payload.item) {
          delete next[payload.authorId];
        } else {
          next[payload.authorId] = { item: payload.item, updatedAt: Date.now() };
        }
        return next;
      });
    };

    const onLaser = (state: LaserPointerState) => {
      setLasersByAuthor((prev) => {
        const next = { ...prev };
        if (!state.active) {
          delete next[state.authorId];
        } else {
          next[state.authorId] = state;
        }
        return next;
      });
    };

    const onAuthorLeft = ({ authorId }: { authorId: string }) => {
      setDraftsByAuthor((prev) => {
        if (!prev[authorId]) return prev;
        const next = { ...prev };
        delete next[authorId];
        return next;
      });
      setLasersByAuthor((prev) => {
        if (!prev[authorId]) return prev;
        const next = { ...prev };
        delete next[authorId];
        return next;
      });
    };

    socket.on('annotation:added', onAdded);
    socket.on('annotation:updated', onUpdated);
    socket.on('annotation:deleted', onDeleted);
    socket.on('annotation:cleared', onCleared);
    socket.on('annotation:settings', onSettings);
    socket.on('annotation:draft', onDraft);
    socket.on('annotation:laser', onLaser);
    socket.on('annotation:authorLeft', onAuthorLeft);

    return () => {
      socket.off('annotation:added', onAdded);
      socket.off('annotation:updated', onUpdated);
      socket.off('annotation:deleted', onDeleted);
      socket.off('annotation:cleared', onCleared);
      socket.off('annotation:settings', onSettings);
      socket.off('annotation:draft', onDraft);
      socket.off('annotation:laser', onLaser);
      socket.off('annotation:authorLeft', onAuthorLeft);
    };
  }, [myAuthorId]);

  const currentItems = annotationsBySlide[slideId] ?? [];
  const hasEphemeral =
    currentItems.some((i) => i.kind === 'vanishing') ||
    Object.keys(draftsByAuthor).length > 0 ||
    Object.keys(lasersByAuthor).length > 0 ||
    Object.keys(badgesByAuthor).length > 0;

  // Cleanup timer for vanishing strokes, stale drafts, lasers, and author badges
  useEffect(() => {
    if (!hasEphemeral) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setAnnotationsBySlide((prev) => {
        let changed = false;
        const next: Record<string, AnnotationItem[]> = {};
        for (const [sid, list] of Object.entries(prev)) {
          const filtered = list.filter(
            (item) => !(item.kind === 'vanishing' && item.expiresAt && item.expiresAt <= now)
          );
          if (filtered.length !== list.length) changed = true;
          next[sid] = filtered;
        }
        return changed ? next : prev;
      });
      setDraftsByAuthor((prev) => {
        let changed = false;
        const next: Record<string, DraftEntry> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (now - v.updatedAt < 4000) next[k] = v;
          else changed = true;
        }
        return changed ? next : prev;
      });
      setLasersByAuthor((prev) => {
        let changed = false;
        const next: Record<string, LaserPointerState> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (now - v.updatedAt < 1800) next[k] = v;
          else changed = true;
        }
        return changed ? next : prev;
      });
      setBadgesByAuthor((prev) => {
        let changed = false;
        const next: Record<string, AuthorBadge> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.expiresAt > now) next[k] = v;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 250);
    return () => clearInterval(timer);
  }, [hasEphemeral]);

  const pushHistory = useCallback((sid: string, op: HistoryOp) => {
    setHistoryBySlide((prev) => {
      const cur = prev[sid] ?? { undo: [], redo: [] };
      return {
        ...prev,
        [sid]: {
          undo: [...cur.undo.slice(-39), op],
          redo: [],
        },
      };
    });
  }, []);

  const addAnnotation = useCallback(
    (item: AnnotationItem, recordHistory = true) => {
      if (!canAnnotate) return;
      const socket = getSocket();
      const normalized: AnnotationItem =
        item.kind === 'vanishing' && !item.expiresAt
          ? { ...item, expiresAt: Date.now() + 3000 }
          : item;

      setAnnotationsBySlide((prev) => {
        const list = prev[normalized.slideId] ?? [];
        if (list.some((existing) => existing.id === normalized.id)) return prev;
        return {
          ...prev,
          [normalized.slideId]: [...list, normalized],
        };
      });

      if (recordHistory && normalized.kind !== 'vanishing') {
        pushHistory(normalized.slideId, { kind: 'add', item: normalized });
      }

      socket.emit('annotation:add', {
        code,
        item: normalized,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    },
    [adminKey, canAnnotate, code, pushHistory, role]
  );

  const updateAnnotation = useCallback(
    (before: AnnotationItem, after: AnnotationItem, recordHistory = true) => {
      if (!canAnnotate) return;
      if (role !== 'admin' && before.authorId !== myAuthorId) return;
      const socket = getSocket();

      setAnnotationsBySlide((prev) => {
        const list = prev[after.slideId] ?? [];
        return {
          ...prev,
          [after.slideId]: list.map((existing) => (existing.id === after.id ? after : existing)),
        };
      });

      if (recordHistory) {
        pushHistory(after.slideId, { kind: 'update', before, after });
      }

      socket.emit('annotation:update', {
        code,
        item: after,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    },
    [adminKey, canAnnotate, code, myAuthorId, pushHistory, role]
  );

  const deleteAnnotation = useCallback(
    (item: AnnotationItem, recordHistory = true) => {
      if (!canAnnotate) return;
      if (role !== 'admin' && item.authorId !== myAuthorId) return;
      const socket = getSocket();

      setAnnotationsBySlide((prev) => {
        const list = prev[item.slideId] ?? [];
        return {
          ...prev,
          [item.slideId]: list.filter((existing) => existing.id !== item.id),
        };
      });

      if (recordHistory && item.kind !== 'vanishing') {
        pushHistory(item.slideId, { kind: 'delete', item });
      }

      socket.emit('annotation:delete', {
        code,
        slideId: item.slideId,
        annotationId: item.id,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    },
    [adminKey, canAnnotate, code, myAuthorId, pushHistory, role]
  );

  const clearAnnotations = useCallback(
    (scope: 'all' | 'mine' | 'viewers') => {
      if (!isPresenting) return;
      if ((scope === 'all' || scope === 'viewers') && role !== 'admin') return;
      if (scope === 'mine' && !canAnnotate) return;
      const socket = getSocket();

      socket.emit('annotation:clear', {
        code,
        slideId,
        scope,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
      setAnnouncement(
        scope === 'all'
          ? 'Cleared all annotations on slide'
          : scope === 'viewers'
            ? 'Cleared viewer annotations on slide'
            : 'Cleared your annotations on slide'
      );
    },
    [adminKey, canAnnotate, code, isPresenting, role, slideId]
  );

  const slideHistory = historyBySlide[slideId] ?? { undo: [], redo: [] };
  const canUndo = canAnnotate && slideHistory.undo.length > 0;
  const canRedo = canAnnotate && slideHistory.redo.length > 0;

  const undo = useCallback(() => {
    if (!canAnnotate) return;
    const cur = historyBySlide[slideId];
    if (!cur || cur.undo.length === 0) return;
    const op = cur.undo[cur.undo.length - 1];
    const socket = getSocket();

    setHistoryBySlide((prev) => {
      const h = prev[slideId] ?? { undo: [], redo: [] };
      return {
        ...prev,
        [slideId]: {
          undo: h.undo.slice(0, -1),
          redo: [op, ...h.redo.slice(0, 39)],
        },
      };
    });

    if (op.kind === 'add') {
      setAnnotationsBySlide((prev) => ({
        ...prev,
        [slideId]: (prev[slideId] ?? []).filter((i) => i.id !== op.item.id),
      }));
      socket.emit('annotation:delete', {
        code,
        slideId,
        annotationId: op.item.id,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    } else if (op.kind === 'delete') {
      setAnnotationsBySlide((prev) => {
        const list = prev[slideId] ?? [];
        if (list.some((i) => i.id === op.item.id)) return prev;
        return { ...prev, [slideId]: [...list, op.item] };
      });
      socket.emit('annotation:add', {
        code,
        item: op.item,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    } else if (op.kind === 'update') {
      setAnnotationsBySlide((prev) => ({
        ...prev,
        [slideId]: (prev[slideId] ?? []).map((i) => (i.id === op.before.id ? op.before : i)),
      }));
      socket.emit('annotation:update', {
        code,
        item: op.before,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    }
    setAnnouncement('Undid annotation');
  }, [adminKey, canAnnotate, code, historyBySlide, role, slideId]);

  const redo = useCallback(() => {
    if (!canAnnotate) return;
    const cur = historyBySlide[slideId];
    if (!cur || cur.redo.length === 0) return;
    const op = cur.redo[0];
    const socket = getSocket();

    setHistoryBySlide((prev) => {
      const h = prev[slideId] ?? { undo: [], redo: [] };
      return {
        ...prev,
        [slideId]: {
          undo: [...h.undo.slice(-39), op],
          redo: h.redo.slice(1),
        },
      };
    });

    if (op.kind === 'add') {
      setAnnotationsBySlide((prev) => {
        const list = prev[slideId] ?? [];
        if (list.some((i) => i.id === op.item.id)) return prev;
        return { ...prev, [slideId]: [...list, op.item] };
      });
      socket.emit('annotation:add', {
        code,
        item: op.item,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    } else if (op.kind === 'delete') {
      setAnnotationsBySlide((prev) => ({
        ...prev,
        [slideId]: (prev[slideId] ?? []).filter((i) => i.id !== op.item.id),
      }));
      socket.emit('annotation:delete', {
        code,
        slideId,
        annotationId: op.item.id,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    } else if (op.kind === 'update') {
      setAnnotationsBySlide((prev) => ({
        ...prev,
        [slideId]: (prev[slideId] ?? []).map((i) => (i.id === op.after.id ? op.after : i)),
      }));
      socket.emit('annotation:update', {
        code,
        item: op.after,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    }
    setAnnouncement('Redid annotation');
  }, [adminKey, canAnnotate, code, historyBySlide, role, slideId]);

  const emitDraft = useCallback(
    (item: AnnotationItem | null) => {
      if (!canAnnotate) return;
      const now = Date.now();
      if (item && now - lastDraftEmitRef.current < 33) return;
      lastDraftEmitRef.current = now;
      getSocket().emit('annotation:draft', {
        code,
        slideId,
        item,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    },
    [adminKey, canAnnotate, code, role, slideId]
  );

  const emitLaser = useCallback(
    (x: number, y: number, color: string, active: boolean) => {
      if (active && !canAnnotate) return;
      const now = Date.now();
      if (active && now - lastLaserEmitRef.current < 33) return;
      lastLaserEmitRef.current = now;
      getSocket().emit('annotation:laser', {
        code,
        slideId,
        x,
        y,
        color,
        active,
        ...(role === 'admin' && adminKey ? { adminKey } : {}),
      });
    },
    [adminKey, canAnnotate, code, role, slideId]
  );

  const updateSettings = useCallback(
    (patch: Partial<AnnotationSettings>) => {
      if (role !== 'admin' || !adminKey) return;
      setSettings((prev) => ({ ...prev, ...patch }));
      getSocket().emit('admin:annotationSettings', {
        code,
        adminKey,
        ...patch,
      });
    },
    [adminKey, code, role]
  );

  const drafts = useMemo(
    () =>
      Object.values(draftsByAuthor)
        .map((d) => d.item)
        .filter((d) => d.slideId === slideId && d.authorId !== myAuthorId),
    [draftsByAuthor, myAuthorId, slideId]
  );

  const lasers = useMemo(
    () =>
      Object.values(lasersByAuthor).filter(
        (l) => l.active && l.slideId === slideId && l.authorId !== myAuthorId
      ),
    [lasersByAuthor, myAuthorId, slideId]
  );

  const recentBadges = useMemo(
    () =>
      settings.showAnnotatorNames
        ? Object.values(badgesByAuthor).filter((b) => b.slideId === slideId)
        : [],
    [badgesByAuthor, settings.showAnnotatorNames, slideId]
  );

  return {
    items: currentItems,
    drafts,
    lasers,
    recentBadges,
    settings,
    canAnnotate,
    myAuthorId,
    myAuthorName,
    canUndo,
    canRedo,
    undo,
    redo,
    addAnnotation,
    updateAnnotation,
    deleteAnnotation,
    clearAnnotations,
    emitDraft,
    emitLaser,
    updateSettings,
    announcement,
    setAnnouncement,
  };
}
