import { asc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { appSettings, users } from './schema.ts';
import type { AuthorizedUserEntry, AuthorizedUserRole } from '../types.ts';

const AUTHORIZED_USERS_KEY = 'authorized_users';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class UserAccessError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'UserAccessError';
    this.status = status;
  }
}

export function normalizeAuthEmail(email: unknown): string {
  return String(email || '').trim().toLowerCase();
}

function normalizeRole(rol: unknown): AuthorizedUserRole {
  return String(rol || '').trim() === 'Admin' ? 'Admin' : 'Consultor';
}

function sanitizeAuthorizedList(raw: unknown): AuthorizedUserEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: AuthorizedUserEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const email = normalizeAuthEmail(obj.email);
    if (!email || !EMAIL_RE.test(email) || seen.has(email)) continue;
    seen.add(email);
    const nombre = String(obj.nombre || '').trim();
    const addedBy = normalizeAuthEmail(obj.addedBy);
    out.push({
      email,
      ...(nombre ? { nombre } : {}),
      rol: normalizeRole(obj.rol),
      ...(addedBy ? { addedBy } : {}),
      addedAt: String(obj.addedAt || new Date().toISOString().slice(0, 10)),
    });
  }
  return out;
}

async function persistAuthorizedList(list: AuthorizedUserEntry[]): Promise<AuthorizedUserEntry[]> {
  const payload = JSON.stringify(list);
  await db
    .insert(appSettings)
    .values({
      key: AUTHORIZED_USERS_KEY,
      value: payload,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: {
        value: payload,
        updatedAt: new Date(),
      },
    });
  return list;
}

export async function getOrInitializeAuthorizedUsers(
  bootstrapEmail?: string,
  bootstrapNombre?: string
): Promise<AuthorizedUserEntry[]> {
  try {
    const [setting] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, AUTHORIZED_USERS_KEY))
      .limit(1);

    if (setting?.value) {
      try {
        const parsed = sanitizeAuthorizedList(JSON.parse(setting.value));
        if (parsed.length > 0) {
          return parsed;
        }
      } catch {
        // Re-bootstrap if setting JSON was corrupted
      }
    }

    const existingUsers = await db.select().from(users).orderBy(asc(users.id));
    const seeded: AuthorizedUserEntry[] = [];
    const seen = new Set<string>();
    const today = new Date().toISOString().slice(0, 10);

    for (const u of existingUsers) {
      const em = normalizeAuthEmail(u.email);
      if (!em || !EMAIL_RE.test(em) || seen.has(em)) continue;
      seen.add(em);
      seeded.push({
        email: em,
        ...(u.nombre ? { nombre: u.nombre } : {}),
        rol: seeded.length === 0 || u.rol === 'Admin' ? 'Admin' : 'Consultor',
        addedAt: today,
      });
    }

    const cleanBootEmail = normalizeAuthEmail(bootstrapEmail);
    if (seeded.length === 0 && cleanBootEmail && EMAIL_RE.test(cleanBootEmail)) {
      seeded.push({
        email: cleanBootEmail,
        ...(bootstrapNombre?.trim() ? { nombre: bootstrapNombre.trim() } : {}),
        rol: 'Admin',
        addedAt: today,
      });
    }

    if (seeded.length > 0) {
      await persistAuthorizedList(seeded);
    }
    return seeded;
  } catch (error) {
    console.error('getOrInitializeAuthorizedUsers failed:', error);
    throw new Error('No se pudo verificar la lista de usuarios autorizados.', { cause: error });
  }
}

export function isEmailAuthorized(
  email: string,
  list: AuthorizedUserEntry[]
): AuthorizedUserEntry | undefined {
  const clean = normalizeAuthEmail(email);
  if (!clean) return undefined;
  return list.find((u) => u.email === clean);
}

export async function addAuthorizedUser(
  actorEmail: string,
  input: { email: string; nombre?: string; rol?: AuthorizedUserRole }
): Promise<AuthorizedUserEntry[]> {
  const cleanEmail = normalizeAuthEmail(input.email);
  if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
    throw new UserAccessError('Ingresa un correo electrónico válido.', 400);
  }
  const rol: AuthorizedUserRole = input.rol === 'Admin' ? 'Admin' : 'Consultor';
  const nombre = String(input.nombre || '').trim();

  const current = await getOrInitializeAuthorizedUsers(actorEmail);
  if (current.some((u) => u.email === cleanEmail)) {
    throw new UserAccessError(`El correo ${cleanEmail} ya está autorizado.`, 409);
  }

  const next: AuthorizedUserEntry[] = [
    ...current,
    {
      email: cleanEmail,
      ...(nombre ? { nombre } : {}),
      rol,
      addedBy: normalizeAuthEmail(actorEmail) || undefined,
      addedAt: new Date().toISOString().slice(0, 10),
    },
  ];
  await persistAuthorizedList(next);
  return next;
}

export async function updateAuthorizedUserRole(
  actorEmail: string,
  targetEmail: string,
  nextRol: AuthorizedUserRole
): Promise<AuthorizedUserEntry[]> {
  const cleanTarget = normalizeAuthEmail(targetEmail);
  if (!cleanTarget || !EMAIL_RE.test(cleanTarget)) {
    throw new UserAccessError('Correo de usuario inválido.', 400);
  }
  const rol: AuthorizedUserRole = nextRol === 'Admin' ? 'Admin' : 'Consultor';

  const current = await getOrInitializeAuthorizedUsers(actorEmail);
  const existing = current.find((u) => u.email === cleanTarget);
  if (!existing) {
    throw new UserAccessError('Usuario no encontrado en la lista de autorizados.', 404);
  }

  if (existing.rol === 'Admin' && rol !== 'Admin') {
    const adminCount = current.filter((u) => u.rol === 'Admin').length;
    if (adminCount <= 1) {
      throw new UserAccessError('Debe quedar al menos un administrador autorizado.', 400);
    }
  }

  const next = current.map((u) => (u.email === cleanTarget ? { ...u, rol } : u));
  await persistAuthorizedList(next);
  await db.update(users).set({ rol, updatedAt: new Date() }).where(eq(users.email, cleanTarget));
  return next;
}

export async function removeAuthorizedUser(
  actorEmail: string,
  targetEmail: string
): Promise<AuthorizedUserEntry[]> {
  const cleanActor = normalizeAuthEmail(actorEmail);
  const cleanTarget = normalizeAuthEmail(targetEmail);
  if (!cleanTarget) {
    throw new UserAccessError('Correo de usuario inválido.', 400);
  }
  if (cleanActor && cleanTarget === cleanActor) {
    throw new UserAccessError('No puedes eliminar tu propio correo mientras tienes la sesión activa.', 400);
  }

  const current = await getOrInitializeAuthorizedUsers(actorEmail);
  const target = current.find((u) => u.email === cleanTarget);
  if (!target) {
    throw new UserAccessError('Usuario no encontrado en la lista de autorizados.', 404);
  }
  if (target.rol === 'Admin') {
    const adminCount = current.filter((u) => u.rol === 'Admin').length;
    if (adminCount <= 1) {
      throw new UserAccessError('No puedes eliminar al único administrador del CRM.', 400);
    }
  }

  const next = current.filter((u) => u.email !== cleanTarget);
  await persistAuthorizedList(next);
  return next;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  nombre?: string,
  fotoUrl?: string,
  assignedRol?: AuthorizedUserRole
) {
  try {
    const cleanEmail = normalizeAuthEmail(email);
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing[0]) {
      const updates: {
        email: string;
        updatedAt: Date;
        nombre?: string;
        fotoUrl?: string;
        rol?: string;
      } = {
        email: cleanEmail || existing[0].email,
        updatedAt: new Date(),
      };
      if (!existing[0].nombre && nombre) updates.nombre = nombre;
      if (!existing[0].fotoUrl && fotoUrl) updates.fotoUrl = fotoUrl;
      if (assignedRol && existing[0].rol !== assignedRol) updates.rol = assignedRol;
      const [updated] = await db
        .update(users)
        .set(updates)
        .where(eq(users.uid, uid))
        .returning();
      return updated;
    }

    const rolToUse = assignedRol || 'Consultor';
    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        nombre: nombre || cleanEmail.split('@')[0] || 'Usuario Outside',
        rol: rolToUse,
        fotoUrl: fotoUrl || '',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          ...(assignedRol ? { rol: assignedRol } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('No se pudo sincronizar el usuario en la base de datos.', { cause: error });
  }
}

export async function updateUserProfile(uid: string, nombre: string, fotoUrl: string) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        nombre: nombre.trim(),
        fotoUrl: fotoUrl.trim(),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database user update failed:', error);
    throw new Error('No se pudo actualizar el perfil de usuario.', { cause: error });
  }
}
