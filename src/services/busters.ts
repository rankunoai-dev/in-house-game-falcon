import { BUSTER_PREFIX, CustomTarget, SharedBuster, setCommunityBusters, upsertCommunityBuster } from '../config/customTarget';

/**
 * Community Stress Busters: shared custom targets that join the Trendy Deals
 * list for everyone. Needs the backend; without one, nothing is shared and
 * the list stays empty.
 */
let sharerName = 'Guest';
/** The current customer's name, recorded with what they share (admins only see it). */
export function setSharerName(name: string) {
  sharerName = name || 'Guest';
}

const apiBase = (import.meta.env?.VITE_API_BASE_URL as string | undefined) ?? '';

interface ServerBuster {
  id: string;
  name: string;
  lines: string[];
}

const toShared = (b: ServerBuster): SharedBuster => ({ id: BUSTER_PREFIX + b.id, name: b.name, lines: b.lines });

/** Reloads the shared list into the roster. */
export async function refreshCommunityBusters(): Promise<void> {
  try {
    const res = await fetch(`${apiBase}/api/busters`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as { busters?: ServerBuster[] };
    if (Array.isArray(data.busters)) setCommunityBusters(data.busters.map(toShared));
  } catch {
    /* no backend: keep what we have */
  }
}

/** Shares a player's Stress Buster with everyone. Returns its roster id, or null if it couldn't be shared. */
export async function shareBuster(t: CustomTarget, createdBy: string = sharerName): Promise<string | null> {
  try {
    const res = await fetch(`${apiBase}/api/busters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: t.name, lines: t.lines, createdBy }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { buster?: ServerBuster };
    if (!data.buster) return null;
    const shared = toShared(data.buster);
    upsertCommunityBuster(shared);
    return shared.id;
  } catch {
    return null;
  }
}

export interface AdminBuster extends ServerBuster {
  createdBy: string;
  createdAt: string;
}

export async function fetchAdminBusters(password: string): Promise<AdminBuster[] | null> {
  try {
    const res = await fetch(`${apiBase}/api/admin/busters`, { headers: { 'x-admin-password': password }, cache: 'no-store' });
    if (!res.ok) return null;
    return ((await res.json()) as { busters: AdminBuster[] }).busters;
  } catch {
    return null;
  }
}

export async function deleteAdminBuster(password: string, id: string): Promise<boolean> {
  try {
    const res = await fetch(`${apiBase}/api/admin/busters/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { 'x-admin-password': password } });
    if (res.ok) await refreshCommunityBusters();
    return res.ok;
  } catch {
    return false;
  }
}
