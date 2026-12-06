import { NextFunction, Request, Response } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import type { RoleProfile } from '../types.ts';
import type { CrmAccessContext } from '../db/crm.ts';
import {
  getOrCreateUser,
  getOrInitializeAuthorizedUsers,
  getOrInitializeDriveRootFolders,
  getOrInitializeRoleProfiles,
  isEmailAuthorized,
  normalizeAuthEmail,
  resolveRoleProfile,
} from '../db/users.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  isAuthorizedAdmin?: boolean;
  accessProfile?: RoleProfile;
  crmActor?: CrmAccessContext;
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    nombre: string;
    rol: string;
    fotoUrl: string;
    ubicacion: string;
    ubicacionLat: number | null;
    ubicacionLng: number | null;
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'No autorizado: falta token de sesión.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'No autorizado: token vacío.' });
    return;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Sesión inválida o expirada. Inicia sesión nuevamente.' });
    return;
  }

  try {
    const email = normalizeAuthEmail(decoded.email);
    const displayName = typeof decoded.name === 'string' ? decoded.name : undefined;
    if (!email) {
      res.status(403).json({
        error: 'Tu cuenta de Google no proporcionó un correo electrónico válido.',
        code: 'ACCESS_DENIED',
      });
      return;
    }

    const [authorizedList, folders] = await Promise.all([
      getOrInitializeAuthorizedUsers(email, displayName),
      getOrInitializeDriveRootFolders(),
    ]);
    const profiles = await getOrInitializeRoleProfiles(folders);
    const matched = isEmailAuthorized(email, authorizedList);
    if (!matched) {
      res.status(403).json({
        error: `Tu correo (${email}) no está autorizado para acceder a este CRM. Solicita acceso a un administrador.`,
        code: 'ACCESS_DENIED',
      });
      return;
    }

    const profile = resolveRoleProfile(matched.rol, profiles);
    const dbUser = await getOrCreateUser(
      decoded.uid,
      email,
      matched.nombre || displayName,
      typeof decoded.picture === 'string' ? decoded.picture : undefined,
      profile.id
    );

    const isAdmin = Boolean(profile.isAdmin || profile.id === 'Admin');
    const allowedFolders = isAdmin
      ? folders.map((f) => f.id)
      : (profile.allowedFolders || []).filter((id) => folders.some((f) => f.id === id));

    req.user = decoded;
    req.isAuthorizedAdmin = isAdmin;
    req.accessProfile = profile;
    req.dbUser = dbUser;
    req.crmActor = {
      email,
      nombre: dbUser.nombre || matched.nombre || displayName || email.split('@')[0] || '',
      rol: profile.id,
      isAdmin,
      scope: isAdmin ? 'all' : profile.scope,
      canViewCompanyInbox: isAdmin ? true : Boolean(profile.canViewCompanyInbox),
      canUseAgent: isAdmin ? true : Boolean(profile.canUseAgent),
      modules: profile.modules,
      allowedFolders,
    };
    next();
  } catch (error) {
    console.error('Error checking authorized user access:', error);
    res.status(500).json({ error: 'No se pudo validar el acceso del usuario.' });
  }
};
