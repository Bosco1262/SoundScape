import type { NextFunction, Request, Response } from 'express';
import { createHash, randomUUID } from 'node:crypto';
import type { Role, User } from '@soundscape/contracts';
import { SessionModel, UserModel } from '../db/models';
import { HttpError } from './errors';

declare global {
  namespace Express {
    interface Request { user?: User }
  }
}

const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
const toUser = (entry: any): User => ({ id: entry._id, displayName: entry.displayName, role: entry.role, avatarColor: entry.avatarColor });

export async function optionalAuth(request: Request, _response: Response, next: NextFunction): Promise<void> {
  const rawToken = request.cookies?.soundscape_session as string | undefined;
  if (rawToken) {
    const session = await SessionModel.findById(tokenHash(rawToken));
    if (session) {
      const user = await UserModel.findById(session.userId);
      if (user && user.status !== 'disabled') request.user = toUser(user);
    }
  }
  next();
}

export function requireAuth(request: Request, _response: Response, next: NextFunction): void {
  if (!request.user) return next(new HttpError(401, '请先登录后再继续。', 'UNAUTHORIZED'));
  next();
}

export function requireRole(...roles: Role[]) {
  return (request: Request, _response: Response, next: NextFunction) => {
    if (!request.user) return next(new HttpError(401, '请先登录。', 'UNAUTHORIZED'));
    if (!roles.includes(request.user.role)) return next(new HttpError(403, '当前账号没有此权限。', 'FORBIDDEN'));
    next();
  };
}

export function csrfGuard(request: Request, _response: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return next();
  if (request.get('x-soundscape-client') !== 'web') return next(new HttpError(403, '请求来源校验失败。', 'CSRF_REJECTED'));
  next();
}

export async function createSessionForUser(user: any) {
  const token = randomUUID() + randomUUID();
  await SessionModel.create({ _id: tokenHash(token), userId: user._id, expiresAt: new Date(Date.now() + 7 * 86400000) });
  return { token, user: toUser(user) };
}

export async function createDemoSession(displayName: string, admin: boolean) {
  const user = await UserModel.create({
    _id: randomUUID(), displayName, role: admin ? 'admin' : 'listener',
    avatarColor: admin ? '#B7F34A' : '#8B5CF6'
  });
  return createSessionForUser(user);
}

export async function destroySession(token?: string): Promise<void> {
  if (token) await SessionModel.deleteOne({ _id: tokenHash(token) });
}
