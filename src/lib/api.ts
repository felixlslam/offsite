import type { PublicSession, SessionSummary } from '../../shared/types';

export interface SavedMemberProfile {
  id: string;
  name: string;
  avatarId: string;
}

const ADMIN_KEY_PREFIX = 'offsite:adminKey:';
const MEMBER_PROFILE_PREFIX = 'offsite:member:';

export function getAdminKey(code: string): string | null {
  try {
    return localStorage.getItem(`${ADMIN_KEY_PREFIX}${code.toUpperCase()}`);
  } catch {
    return null;
  }
}

export function saveAdminKey(code: string, key: string): void {
  try {
    localStorage.setItem(`${ADMIN_KEY_PREFIX}${code.toUpperCase()}`, key);
  } catch {
    // ignore storage errors
  }
}

export function clearAdminKey(code: string): void {
  try {
    localStorage.removeItem(`${ADMIN_KEY_PREFIX}${code.toUpperCase()}`);
  } catch {
    // ignore
  }
}

export function getSavedMember(code: string): SavedMemberProfile | null {
  try {
    const raw = localStorage.getItem(`${MEMBER_PROFILE_PREFIX}${code.toUpperCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedMemberProfile;
    if (parsed && parsed.id && parsed.name && parsed.avatarId) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveMember(code: string, member: SavedMemberProfile): void {
  try {
    localStorage.setItem(`${MEMBER_PROFILE_PREFIX}${code.toUpperCase()}`, JSON.stringify(member));
  } catch {
    // ignore
  }
}

export function getOrCreateMemberId(): string {
  const key = 'offsite:deviceMemberId';
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const created =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `m-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, created);
    return created;
  } catch {
    return `m-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export async function listSessions(): Promise<SessionSummary[]> {
  const res = await fetch('/api/sessions');
  if (!res.ok) throw new Error('Failed to load sessions');
  const data = (await res.json()) as { sessions: SessionSummary[] };
  return data.sessions;
}

export async function createSession(params: {
  title?: string;
  description?: string;
  template?: 'blank' | 'demo';
}): Promise<{ session: PublicSession; adminKey: string }> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Failed to create session');
  }
  const data = (await res.json()) as { session: PublicSession; adminKey: string };
  saveAdminKey(data.session.id, data.adminKey);
  return data;
}

export async function fetchSession(
  code: string,
  adminKey?: string | null
): Promise<{ session: PublicSession; isAdminValid: boolean }> {
  const headers: Record<string, string> = {};
  if (adminKey) headers['x-admin-key'] = adminKey;
  const res = await fetch(`/api/sessions/${encodeURIComponent(code.toUpperCase())}`, {
    headers,
  });
  if (!res.ok) {
    throw new Error(res.status === 404 ? 'Session not found' : 'Failed to fetch session');
  }
  return (await res.json()) as { session: PublicSession; isAdminValid: boolean };
}

export async function verifyAdminKey(code: string, adminKey: string): Promise<boolean> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(code.toUpperCase())}/verify-admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminKey }),
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { valid: boolean };
  return data.valid;
}

export async function deleteSession(code: string, adminKey: string): Promise<void> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(code.toUpperCase())}`, {
    method: 'DELETE',
    headers: { 'x-admin-key': adminKey },
  });
  if (!res.ok) throw new Error('Failed to delete session');
  clearAdminKey(code);
}

export async function uploadImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read file'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl, filename: file.name }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Upload failed');
  }

  const data = (await res.json()) as { url: string };
  return data.url;
}
