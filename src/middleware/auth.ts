import { NextFunction, Request, Response } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  getOrCreateUser,
  getOrInitializeAuthorizedUsers,
  isEmailAuthorized,
  normalizeAuthEmail,
} from '../db/users.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  isAuthorizedAdmin?: boolean;
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    nombre: string;
    rol: string;
    fotoUrl: string;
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

    const authorizedList = await getOrInitializeAuthorizedUsers(email, displayName);
    const matched = isEmailAuthorized(email, authorizedList);
    if (!matched) {
      res.status(403).json({
        error: `Tu correo (${email}) no está autorizado para acceder a este CRM. Solicita acceso a un administrador.`,
        code: 'ACCESS_DENIED',
      });
      return;
    }

    req.user = decoded;
    req.isAuthorizedAdmin = matched.rol === 'Admin';
    const dbUser = await getOrCreateUser(
      decoded.uid,
      email,
      displayName || matched.nombre,
      typeof decoded.picture === 'string' ? decoded.picture : undefined,
      matched.rol
    );
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Error checking authorized user access:', error);
    res.status(500).json({ error: 'No se pudo validar el acceso del usuario.' });
  }
};
