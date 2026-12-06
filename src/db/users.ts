import { asc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { appSettings, users } from './schema.ts';
import {
  DEFAULT_DRIVE_ROOT_FOLDERS,
  extractDriveFolderIdInput,
  sanitizeHttpsUrl,
} from '../services/api.ts';
import type {
  AuthorizedUserEntry,
  AuthorizedUserRole,
  DriveRootFolderConfig,
  DriveRootFolderKind,
  NavViewId,
  RoleProfile,
  RoleScope,
} from '../types.ts';

const AUTHORIZED_USERS_KEY = 'authorized_users';
const ROLE_PROFILES_KEY = 'role_profiles';
const DRIVE_ROOT_FOLDERS_KEY = 'drive_root_folders';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ALL_NAV_MODULES: NavViewId[] = [
  'dashboard',
  'proyectos',
  'clientes',
  'comunicaciones',
  'entregables',
  'calendario',
  'finanzas',
];

const VALID_NAV_SET = new Set<NavViewId>(ALL_NAV_MODULES);

export const DEFAULT_ROLE_PROFILES: RoleProfile[] = [
  {
    id: 'Admin',
    name: 'Admin',
    description: 'Socio / Administrador con acceso total, finanzas, perfiles, carpetas y usuarios.',
    isSystem: true,
    isAdmin: true,
    scope: 'all',
    canViewCompanyInbox: true,
    canUseAgent: true,
    modules: [...ALL_NAV_MODULES],
    allowedFolders: ['clientes', 'legal', 'biblioteca'],
  },
  {
    id: 'Consultor',
    name: 'Consultor',
    description: 'Ve todos los proyectos operativos y clientes, sin acceso financiero por defecto.',
    isSystem: true,
    isAdmin: false,
    scope: 'all',
    canViewCompanyInbox: false,
    canUseAgent: true,
    modules: ['dashboard', 'proyectos', 'clientes', 'comunicaciones', 'entregables', 'calendario'],
    allowedFolders: ['clientes', 'legal', 'biblioteca'],
  },
  {
    id: 'Ejecutivo',
    name: 'Ejecutivo',
    description: 'Gestiona leads entrantes y solo ve clientes y proyectos asignados.',
    isSystem: true,
    isAdmin: false,
    scope: 'assigned',
    canViewCompanyInbox: true,
    canUseAgent: false,
    modules: ['dashboard', 'proyectos', 'clientes', 'comunicaciones', 'entregables', 'calendario'],
    allowedFolders: ['clientes', 'biblioteca'],
  },
];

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

function sanitizeModules(raw: unknown, fallback: NavViewId[]): NavViewId[] {
  if (!Array.isArray(raw)) return [...fallback];
  const out: NavViewId[] = [];
  const seen = new Set<NavViewId>();
  for (const m of raw) {
    const mod = String(m || '').trim() as NavViewId;
    if (VALID_NAV_SET.has(mod) && !seen.has(mod)) {
      seen.add(mod);
      out.push(mod);
    }
  }
  return out.length > 0 ? out : [...fallback];
}

function sanitizeScope(raw: unknown, fallback: RoleScope = 'assigned'): RoleScope {
  return raw === 'all' ? 'all' : raw === 'assigned' ? 'assigned' : fallback;
}

function sanitizeAllowedFolders(
  raw: unknown,
  validFolderIds: Set<string>,
  fallback: string[]
): string[] {
  if (!Array.isArray(raw)) {
    return fallback.filter((id) => validFolderIds.has(id));
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = String(item || '').trim();
    if (id && validFolderIds.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function buildFolderSlug(name: string, existingIds: Set<string>): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = clean || 'carpeta';
  let candidate = base;
  let counter = 2;
  while (existingIds.has(candidate)) {
    candidate = `${base}-${counter++}`;
  }
  return candidate;
}

function sanitizeDriveRootFolderList(raw: unknown): DriveRootFolderConfig[] {
  const defaultsMap = new Map(DEFAULT_DRIVE_ROOT_FOLDERS.map((f) => [f.id, f]));
  const out: DriveRootFolderConfig[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const rawId = String(obj.id || '').trim().toLowerCase();
      if (!rawId || seenIds.has(rawId)) continue;

      if (rawId === 'clientes') {
        const sys = defaultsMap.get('clientes')!;
        const driveFolderId = extractDriveFolderIdInput(obj.driveFolderId || obj.driveUrl);
        const safeUrl =
          sanitizeHttpsUrl(obj.driveUrl) ||
          (driveFolderId ? `https://drive.google.com/drive/folders/${driveFolderId}` : '');
        seenIds.add('clientes');
        seenNames.add(sys.name.toLowerCase());
        out.push({
          id: 'clientes',
          name: String(obj.name || sys.name).trim() || sys.name,
          description:
            typeof obj.description === 'string' && obj.description.trim()
              ? obj.description.trim()
              : sys.description,
          kind: 'clients',
          ...(driveFolderId ? { driveFolderId } : {}),
          ...(safeUrl ? { driveUrl: safeUrl } : {}),
          isSystem: true,
        });
        continue;
      }

      const name = String(obj.name || '').trim();
      if (!name || seenNames.has(name.toLowerCase())) continue;
      const kind: DriveRootFolderKind = obj.kind === 'clients' ? 'clients' : 'drive_folder';
      const driveFolderId = extractDriveFolderIdInput(obj.driveFolderId || obj.driveUrl);
      const safeUrl =
        sanitizeHttpsUrl(obj.driveUrl) ||
        (driveFolderId ? `https://drive.google.com/drive/folders/${driveFolderId}` : '');

      seenIds.add(rawId);
      seenNames.add(name.toLowerCase());
      out.push({
        id: rawId,
        name,
        description: typeof obj.description === 'string' ? obj.description.trim() : '',
        kind,
        ...(driveFolderId ? { driveFolderId } : {}),
        ...(safeUrl ? { driveUrl: safeUrl } : {}),
        isSystem: false,
      });
    }
  }

  if (!seenIds.has('clientes')) {
    out.unshift({ ...DEFAULT_DRIVE_ROOT_FOLDERS[0] });
    seenIds.add('clientes');
  }

  if (!Array.isArray(raw) || raw.length === 0) {
    for (const def of DEFAULT_DRIVE_ROOT_FOLDERS) {
      if (!seenIds.has(def.id)) {
        seenIds.add(def.id);
        out.push({ ...def });
      }
    }
  }

  return out;
}

async function persistDriveRootFolders(folders: DriveRootFolderConfig[]): Promise<DriveRootFolderConfig[]> {
  const clean = sanitizeDriveRootFolderList(folders);
  const payload = JSON.stringify(clean);
  await db
    .insert(appSettings)
    .values({
      key: DRIVE_ROOT_FOLDERS_KEY,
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
  return clean;
}

export async function getOrInitializeDriveRootFolders(): Promise<DriveRootFolderConfig[]> {
  try {
    const [setting] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, DRIVE_ROOT_FOLDERS_KEY))
      .limit(1);

    if (setting?.value) {
      try {
        const parsed = JSON.parse(setting.value);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sanitizeDriveRootFolderList(parsed);
        }
      } catch {
        // Re-seed defaults if JSON corrupted
      }
    }
    return await persistDriveRootFolders(DEFAULT_DRIVE_ROOT_FOLDERS);
  } catch (error) {
    console.error('getOrInitializeDriveRootFolders failed:', error);
    throw new Error('No se pudieron cargar las carpetas raíz.', { cause: error });
  }
}

function sanitizeProfileList(raw: unknown, folders: DriveRootFolderConfig[]): RoleProfile[] {
  const allFolderIds = folders.map((f) => f.id);
  const validFolderSet = new Set(allFolderIds);
  const defaultsMap = new Map(DEFAULT_ROLE_PROFILES.map((p) => [p.id, p]));
  const parsedMap = new Map<string, RoleProfile>();

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const rawId = String(obj.id || '').trim();
      if (!rawId) continue;

      const sysDefault = defaultsMap.get(rawId);
      if (rawId === 'Admin') {
        parsedMap.set('Admin', {
          ...DEFAULT_ROLE_PROFILES[0],
          description:
            typeof obj.description === 'string' && obj.description.trim()
              ? obj.description.trim()
              : DEFAULT_ROLE_PROFILES[0].description,
          canUseAgent: true,
          allowedFolders: [...allFolderIds],
        });
        continue;
      }

      if (sysDefault) {
        parsedMap.set(sysDefault.id, {
          id: sysDefault.id,
          name: String(obj.name || sysDefault.name).trim() || sysDefault.name,
          description:
            typeof obj.description === 'string' && obj.description.trim()
              ? obj.description.trim()
              : sysDefault.description,
          isSystem: true,
          isAdmin: false,
          scope: sanitizeScope(obj.scope, sysDefault.scope),
          canViewCompanyInbox:
            typeof obj.canViewCompanyInbox === 'boolean'
              ? obj.canViewCompanyInbox
              : sysDefault.canViewCompanyInbox,
          canUseAgent:
            typeof obj.canUseAgent === 'boolean'
              ? obj.canUseAgent
              : Boolean(sysDefault.canUseAgent),
          modules: sanitizeModules(obj.modules, sysDefault.modules),
          allowedFolders: sanitizeAllowedFolders(
            obj.allowedFolders,
            validFolderSet,
            sysDefault.allowedFolders || allFolderIds
          ),
        });
        continue;
      }

      const name = String(obj.name || rawId).trim();
      if (!name) continue;
      parsedMap.set(rawId, {
        id: rawId,
        name,
        description: typeof obj.description === 'string' ? obj.description.trim() : '',
        isSystem: false,
        isAdmin: false,
        scope: sanitizeScope(obj.scope, 'assigned'),
        canViewCompanyInbox: Boolean(obj.canViewCompanyInbox),
        canUseAgent: Boolean(obj.canUseAgent),
        modules: sanitizeModules(obj.modules, ['dashboard', 'proyectos', 'clientes', 'comunicaciones']),
        allowedFolders: sanitizeAllowedFolders(
          obj.allowedFolders,
          validFolderSet,
          ['clientes', 'biblioteca']
        ),
      });
    }
  }

  const ordered: RoleProfile[] = [];
  for (const def of DEFAULT_ROLE_PROFILES) {
    const existing = parsedMap.get(def.id);
    if (existing) {
      ordered.push(existing);
    } else {
      ordered.push({
        ...def,
        modules: [...def.modules],
        allowedFolders:
          def.id === 'Admin'
            ? [...allFolderIds]
            : (def.allowedFolders || []).filter((id) => validFolderSet.has(id)),
      });
    }
    parsedMap.delete(def.id);
  }
  for (const custom of parsedMap.values()) {
    ordered.push(custom);
  }
  return ordered;
}

async function persistRoleProfiles(
  profiles: RoleProfile[],
  folders?: DriveRootFolderConfig[]
): Promise<RoleProfile[]> {
  const folderList = folders || (await getOrInitializeDriveRootFolders());
  const clean = sanitizeProfileList(profiles, folderList);
  const payload = JSON.stringify(clean);
  await db
    .insert(appSettings)
    .values({
      key: ROLE_PROFILES_KEY,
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
  return clean;
}

export async function getOrInitializeRoleProfiles(
  existingFolders?: DriveRootFolderConfig[]
): Promise<RoleProfile[]> {
  try {
    const folders = existingFolders || (await getOrInitializeDriveRootFolders());
    const [setting] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, ROLE_PROFILES_KEY))
      .limit(1);

    if (setting?.value) {
      try {
        const parsed = JSON.parse(setting.value);
        return sanitizeProfileList(parsed, folders);
      } catch {
        // Re-seed defaults if JSON corrupted
      }
    }
    return await persistRoleProfiles(DEFAULT_ROLE_PROFILES, folders);
  } catch (error) {
    console.error('getOrInitializeRoleProfiles failed:', error);
    throw new Error('No se pudieron cargar los perfiles de acceso.', { cause: error });
  }
}

export function resolveRoleProfile(rol: unknown, profiles: RoleProfile[]): RoleProfile {
  const clean = String(rol || '').trim().toLowerCase();
  const matched = profiles.find(
    (p) => p.id.toLowerCase() === clean || p.name.toLowerCase() === clean
  );
  if (matched) return matched;
  return (
    profiles.find((p) => p.id === 'Consultor') ||
    profiles[1] ||
    DEFAULT_ROLE_PROFILES[1]
  );
}

function buildCustomProfileId(name: string, existingIds: Set<string>): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
  const base = clean || 'Perfil';
  let candidate = base;
  let counter = 2;
  while (existingIds.has(candidate.toLowerCase())) {
    candidate = `${base} ${counter++}`;
  }
  return candidate;
}

export async function saveRoleProfile(input: {
  id?: string;
  name: string;
  description?: string;
  scope?: RoleScope;
  canViewCompanyInbox?: boolean;
  canUseAgent?: boolean;
  modules?: NavViewId[];
  allowedFolders?: string[];
}): Promise<RoleProfile[]> {
  const folders = await getOrInitializeDriveRootFolders();
  const validFolderSet = new Set(folders.map((f) => f.id));
  const profiles = await getOrInitializeRoleProfiles(folders);
  const cleanName = String(input.name || '').trim();
  if (!cleanName) {
    throw new UserAccessError('El nombre del perfil es obligatorio.', 400);
  }
  const modules = sanitizeModules(input.modules, ['dashboard']);
  if (modules.length === 0) {
    throw new UserAccessError('El perfil debe tener al menos un módulo habilitado.', 400);
  }

  const targetId = String(input.id || '').trim();
  if (targetId) {
    const existingIdx = profiles.findIndex((p) => p.id === targetId);
    if (existingIdx < 0) {
      throw new UserAccessError('Perfil no encontrado.', 404);
    }
    const existing = profiles[existingIdx];
    if (existing.id === 'Admin') {
      const updated = [...profiles];
      updated[existingIdx] = {
        ...DEFAULT_ROLE_PROFILES[0],
        description:
          typeof input.description === 'string' && input.description.trim()
            ? input.description.trim()
            : existing.description,
        canUseAgent: true,
        allowedFolders: folders.map((f) => f.id),
      };
      return persistRoleProfiles(updated, folders);
    }

    const updated = [...profiles];
    updated[existingIdx] = {
      ...existing,
      name: cleanName,
      description:
        typeof input.description === 'string' ? input.description.trim() : existing.description,
      scope: sanitizeScope(input.scope, existing.scope),
      canViewCompanyInbox:
        typeof input.canViewCompanyInbox === 'boolean'
          ? input.canViewCompanyInbox
          : existing.canViewCompanyInbox,
      canUseAgent:
        typeof input.canUseAgent === 'boolean'
          ? input.canUseAgent
          : Boolean(existing.canUseAgent),
      modules,
      allowedFolders:
        input.allowedFolders !== undefined
          ? sanitizeAllowedFolders(input.allowedFolders, validFolderSet, [])
          : existing.allowedFolders || [],
    };
    return persistRoleProfiles(updated, folders);
  }

  const existingIds = new Set(profiles.map((p) => p.id.toLowerCase()));
  if (profiles.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new UserAccessError(`Ya existe un perfil llamado "${cleanName}".`, 409);
  }
  const newId = buildCustomProfileId(cleanName, existingIds);
  const next: RoleProfile[] = [
    ...profiles,
    {
      id: newId,
      name: cleanName,
      description: String(input.description || '').trim(),
      isSystem: false,
      isAdmin: false,
      scope: sanitizeScope(input.scope, 'assigned'),
      canViewCompanyInbox: Boolean(input.canViewCompanyInbox),
      canUseAgent: Boolean(input.canUseAgent),
      modules,
      allowedFolders:
        input.allowedFolders !== undefined
          ? sanitizeAllowedFolders(input.allowedFolders, validFolderSet, [])
          : folders.filter((f) => f.id === 'clientes' || f.id === 'biblioteca').map((f) => f.id),
    },
  ];
  return persistRoleProfiles(next, folders);
}

export async function deleteRoleProfile(profileId: string): Promise<RoleProfile[]> {
  const cleanId = String(profileId || '').trim();
  const folders = await getOrInitializeDriveRootFolders();
  const profiles = await getOrInitializeRoleProfiles(folders);
  const target = profiles.find((p) => p.id === cleanId);
  if (!target) {
    throw new UserAccessError('Perfil no encontrado.', 404);
  }
  if (target.isSystem) {
    throw new UserAccessError('Los perfiles base (Admin, Consultor, Ejecutivo) no se pueden eliminar.', 400);
  }

  const authorized = await getOrInitializeAuthorizedUsers();
  const inUse = authorized.some((u) => u.rol.toLowerCase() === target.id.toLowerCase());
  if (inUse) {
    throw new UserAccessError(
      `Hay usuarios asignados al perfil "${target.name}". Reasígnalos antes de eliminarlo.`,
      400
    );
  }

  return persistRoleProfiles(
    profiles.filter((p) => p.id !== target.id),
    folders
  );
}

export async function saveDriveRootFolder(input: {
  id?: string;
  name: string;
  description?: string;
  kind?: DriveRootFolderKind;
  driveUrlOrId?: string;
  grantToProfiles?: string[];
}): Promise<{ folders: DriveRootFolderConfig[]; profiles: RoleProfile[] }> {
  const folders = await getOrInitializeDriveRootFolders();
  const profiles = await getOrInitializeRoleProfiles(folders);
  const cleanName = String(input.name || '').trim();
  if (!cleanName) {
    throw new UserAccessError('El nombre de la carpeta raíz es obligatorio.', 400);
  }

  const rawDriveInput = String(input.driveUrlOrId || '').trim();
  let driveFolderId = '';
  let driveUrl = '';
  if (rawDriveInput) {
    driveFolderId = extractDriveFolderIdInput(rawDriveInput);
    if (!driveFolderId) {
      throw new UserAccessError(
        'Ingresa un enlace válido de carpeta Google Drive (https://drive.google.com/drive/folders/...) o un ID de carpeta válido.',
        400
      );
    }
    driveUrl =
      sanitizeHttpsUrl(rawDriveInput) ||
      `https://drive.google.com/drive/folders/${driveFolderId}`;
  }

  const targetId = String(input.id || '').trim().toLowerCase();
  if (targetId) {
    const idx = folders.findIndex((f) => f.id === targetId);
    if (idx < 0) {
      throw new UserAccessError('Carpeta raíz no encontrada.', 404);
    }
    const existing = folders[idx];
    const duplicateName = folders.some(
      (f, i) => i !== idx && f.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicateName) {
      throw new UserAccessError(`Ya existe una carpeta raíz llamada "${cleanName}".`, 409);
    }
    const nextFolders = [...folders];
    nextFolders[idx] = {
      ...existing,
      name: existing.isSystem ? existing.name : cleanName,
      description:
        input.description !== undefined ? String(input.description || '').trim() : existing.description,
      driveFolderId: rawDriveInput ? driveFolderId : undefined,
      driveUrl: rawDriveInput ? driveUrl : undefined,
    };
    const savedFolders = await persistDriveRootFolders(nextFolders);

    let savedProfiles = profiles;
    if (Array.isArray(input.grantToProfiles)) {
      const grantSet = new Set(input.grantToProfiles.map((p) => String(p).toLowerCase()));
      const nextProfiles = profiles.map((p) => {
        if (p.isAdmin) return { ...p, allowedFolders: savedFolders.map((f) => f.id) };
        const curr = new Set(p.allowedFolders || []);
        if (grantSet.has(p.id.toLowerCase())) {
          curr.add(existing.id);
        } else {
          curr.delete(existing.id);
        }
        return { ...p, allowedFolders: Array.from(curr) };
      });
      savedProfiles = await persistRoleProfiles(nextProfiles, savedFolders);
    }
    return { folders: savedFolders, profiles: savedProfiles };
  }

  if (folders.some((f) => f.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new UserAccessError(`Ya existe una carpeta raíz llamada "${cleanName}".`, 409);
  }

  const existingIds = new Set(folders.map((f) => f.id));
  const newId = buildFolderSlug(cleanName, existingIds);
  const newFolder: DriveRootFolderConfig = {
    id: newId,
    name: cleanName,
    description: String(input.description || '').trim(),
    kind: input.kind === 'clients' ? 'clients' : 'drive_folder',
    ...(driveFolderId ? { driveFolderId } : {}),
    ...(driveUrl ? { driveUrl } : {}),
    isSystem: false,
  };
  const savedFolders = await persistDriveRootFolders([...folders, newFolder]);

  const grantSet = new Set(
    (Array.isArray(input.grantToProfiles) ? input.grantToProfiles : ['Admin', 'Consultor']).map((p) =>
      String(p).toLowerCase()
    )
  );
  const nextProfiles = profiles.map((p) => {
    if (p.isAdmin) return { ...p, allowedFolders: savedFolders.map((f) => f.id) };
    const curr = new Set(p.allowedFolders || []);
    if (grantSet.has(p.id.toLowerCase())) {
      curr.add(newId);
    }
    return { ...p, allowedFolders: Array.from(curr) };
  });
  const savedProfiles = await persistRoleProfiles(nextProfiles, savedFolders);

  return { folders: savedFolders, profiles: savedProfiles };
}

export async function deleteDriveRootFolder(
  folderId: string
): Promise<{ folders: DriveRootFolderConfig[]; profiles: RoleProfile[] }> {
  const cleanId = String(folderId || '').trim().toLowerCase();
  const folders = await getOrInitializeDriveRootFolders();
  const target = folders.find((f) => f.id === cleanId);
  if (!target) {
    throw new UserAccessError('Carpeta raíz no encontrada.', 404);
  }
  if (target.isSystem || target.id === 'clientes') {
    throw new UserAccessError('La carpeta base "Clientes" no se puede eliminar.', 400);
  }
  const savedFolders = await persistDriveRootFolders(folders.filter((f) => f.id !== target.id));
  const profiles = await getOrInitializeRoleProfiles(savedFolders);
  const cleanedProfiles = await persistRoleProfiles(
    profiles.map((p) => ({
      ...p,
      allowedFolders: (p.allowedFolders || []).filter((fid) => fid !== target.id),
    })),
    savedFolders
  );
  return { folders: savedFolders, profiles: cleanedProfiles };
}

export async function updateFolderProfileAccess(
  folderId: string,
  allowedProfileIds: string[]
): Promise<{ folders: DriveRootFolderConfig[]; profiles: RoleProfile[] }> {
  const cleanId = String(folderId || '').trim().toLowerCase();
  const folders = await getOrInitializeDriveRootFolders();
  if (!folders.some((f) => f.id === cleanId)) {
    throw new UserAccessError('Carpeta raíz no encontrada.', 404);
  }
  const profiles = await getOrInitializeRoleProfiles(folders);
  const grantSet = new Set(allowedProfileIds.map((p) => String(p).trim().toLowerCase()));
  const nextProfiles = profiles.map((p) => {
    if (p.isAdmin) return { ...p, allowedFolders: folders.map((f) => f.id) };
    const curr = new Set(p.allowedFolders || []);
    if (grantSet.has(p.id.toLowerCase())) {
      curr.add(cleanId);
    } else {
      curr.delete(cleanId);
    }
    return { ...p, allowedFolders: Array.from(curr) };
  });
  const savedProfiles = await persistRoleProfiles(nextProfiles, folders);
  return { folders, profiles: savedProfiles };
}

function normalizeRole(rol: unknown, profiles: RoleProfile[]): AuthorizedUserRole {
  const resolved = resolveRoleProfile(rol, profiles);
  return resolved.id;
}

function sanitizeAuthorizedList(raw: unknown, profiles: RoleProfile[]): AuthorizedUserEntry[] {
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
      rol: normalizeRole(obj.rol, profiles),
      ...(addedBy ? { addedBy } : {}),
      addedAt: String(obj.addedAt || new Date().toISOString().slice(0, 10)),
    });
  }
  return out;
}

async function persistAuthorizedList(
  list: AuthorizedUserEntry[],
  profiles: RoleProfile[]
): Promise<AuthorizedUserEntry[]> {
  const clean = sanitizeAuthorizedList(list, profiles);
  const payload = JSON.stringify(clean);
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
  return clean;
}

export async function getOrInitializeAuthorizedUsers(
  bootstrapEmail?: string,
  bootstrapNombre?: string
): Promise<AuthorizedUserEntry[]> {
  try {
    const profiles = await getOrInitializeRoleProfiles();
    const [setting] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, AUTHORIZED_USERS_KEY))
      .limit(1);

    if (setting?.value) {
      try {
        const parsed = sanitizeAuthorizedList(JSON.parse(setting.value), profiles);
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
        rol: seeded.length === 0 || u.rol === 'Admin' ? 'Admin' : normalizeRole(u.rol, profiles),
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
      await persistAuthorizedList(seeded, profiles);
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
  const profiles = await getOrInitializeRoleProfiles();
  const rol = normalizeRole(input.rol, profiles);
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
  return persistAuthorizedList(next, profiles);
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
  const profiles = await getOrInitializeRoleProfiles();
  const rol = normalizeRole(nextRol, profiles);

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
  const saved = await persistAuthorizedList(next, profiles);
  await db.update(users).set({ rol, updatedAt: new Date() }).where(eq(users.email, cleanTarget));
  return saved;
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

  const profiles = await getOrInitializeRoleProfiles();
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
  return persistAuthorizedList(next, profiles);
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

export async function updateUserProfile(
  uid: string,
  nombre: string,
  fotoUrl: string,
  location?: {
    ubicacion: string;
    ubicacionLat?: number | null;
    ubicacionLng?: number | null;
  }
) {
  try {
    const updates: {
      nombre: string;
      fotoUrl: string;
      updatedAt: Date;
      ubicacion?: string;
      ubicacionLat?: number | null;
      ubicacionLng?: number | null;
    } = {
      nombre: nombre.trim(),
      fotoUrl: fotoUrl.trim(),
      updatedAt: new Date(),
    };
    if (location !== undefined) {
      updates.ubicacion = location.ubicacion.trim();
      updates.ubicacionLat =
        typeof location.ubicacionLat === 'number' && Number.isFinite(location.ubicacionLat)
          ? location.ubicacionLat
          : null;
      updates.ubicacionLng =
        typeof location.ubicacionLng === 'number' && Number.isFinite(location.ubicacionLng)
          ? location.ubicacionLng
          : null;
    }
    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.uid, uid))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database user update failed:', error);
    throw new Error('No se pudo actualizar el perfil de usuario.', { cause: error });
  }
}
