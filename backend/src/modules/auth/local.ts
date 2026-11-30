import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { z } from 'zod';
import { registerSchema, localLoginSchema } from '@soundscape/contracts';
import { env } from '../../config/env';
import { UserModel } from '../../db/models';
import { HttpError } from '../../middleware/errors';
import { createSessionForUser } from '../../middleware/auth';

const derive = promisify(scrypt);
const PALETTE = ['#8B5CF6', '#22D3EE', '#B7F34A', '#FB7185', '#FBBF24'];

function isAdminEmail(email: string): boolean {
  const admins = env.ADMIN_EMAILS.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);
  return admins.includes(email);
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 64) as Buffer;
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

async function verifyPassword(password: string, stored?: string | null): Promise<boolean> {
  if (!stored) return false;
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex || !/^[0-9a-f]{32}$/.test(saltHex) || !/^[0-9a-f]{128}$/.test(hashHex)) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await derive(password, Buffer.from(saltHex, 'hex'), 64) as Buffer;
  return timingSafeEqual(expected, actual);
}

export async function registerLocal(input: z.infer<typeof registerSchema>) {
  const parsed = registerSchema.parse(input);
  if (await UserModel.exists({ email: parsed.email })) throw new HttpError(409, '该邮箱已注册，请直接登录。', 'EMAIL_EXISTS');
  const user = await UserModel.create({
    _id: randomUUID(), displayName: parsed.displayName, email: parsed.email,
    passwordHash: await hashPassword(parsed.password),
    role: isAdminEmail(parsed.email) ? 'admin' : 'listener',
    avatarColor: PALETTE[parsed.displayName.charCodeAt(0) % PALETTE.length]
  });
  return createSessionForUser(user);
}

export async function loginLocal(input: z.infer<typeof localLoginSchema>) {
  const parsed = localLoginSchema.parse(input);
  const user = await UserModel.findOne({ email: parsed.email }).select('+passwordHash');
  if (!user || !(await verifyPassword(parsed.password, user.passwordHash))) {
    throw new HttpError(401, '邮箱或密码不正确。', 'INVALID_CREDENTIALS');
  }
  if (user.status === 'disabled') throw new HttpError(403, '该账号已停用。', 'ACCOUNT_DISABLED');
  if (isAdminEmail(parsed.email) && user.role !== 'admin') {
    user.role = 'admin';
    await user.save();
  }
  return createSessionForUser(user);
}
