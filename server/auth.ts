import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  claimInitialAdminCredentials,
  getAdminCredentials,
  updateAdminCredentials,
} from './store.ts';

const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface LoginAttemptRecord {
  count: number;
  resetAt: number;
}

const loginAttempts = new Map<string, LoginAttemptRecord>();

export function hasEnvAdminCredentials(): boolean {
  return Boolean(process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD?.trim());
}

export function isAdminSetupNeeded(): boolean {
  if (hasEnvAdminCredentials()) return false;
  return getAdminCredentials() === null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyAdminLogin(username: string, password: string): boolean {
  if (hasEnvAdminCredentials()) {
    const envUser = process.env.ADMIN_USERNAME!.trim();
    const envPass = process.env.ADMIN_PASSWORD!.trim();
    return timingSafeEqualString(username, envUser) && timingSafeEqualString(password, envPass);
  }

  const stored = getAdminCredentials();
  if (!stored) return false;
  return (
    timingSafeEqualString(username, stored.username) &&
    verifyPasswordHash(password, stored.passwordHash)
  );
}

export function issueAdminToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      exp: Date.now() + TOKEN_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token: string): { username: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeEqualString(sigB64, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return { username: parsed.sub };
  } catch {
    return null;
  }
}

export function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

export function resetLoginRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

export interface AdminRequest extends Request {
  adminUsername?: string;
}

export function requireAdminAuth(req: AdminRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Потрібна авторизація адміністратора.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifyAdminToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Сесія недійсна або завершилась. Увійдіть повторно.' });
    return;
  }
  req.adminUsername = verified.username;
  next();
}

export function handleBootstrapAdmin(username: string, password: string): string {
  const hashed = hashPassword(password);
  const claimed = claimInitialAdminCredentials(username, hashed);
  if (!claimed) {
    throw new Error('Обліковий запис адміністратора вже налаштовано.');
  }
  return issueAdminToken(username);
}

export function handleChangeAdminCredentials(
  currentPassword: string,
  newUsername: string,
  newPassword: string
): string {
  if (hasEnvAdminCredentials()) {
    throw new Error(
      'Облікові дані керуються змінними середовища (ADMIN_USERNAME / ADMIN_PASSWORD).'
    );
  }
  const stored = getAdminCredentials();
  if (!stored || !verifyPasswordHash(currentPassword, stored.passwordHash)) {
    throw new Error('Поточний пароль вказано невірно.');
  }
  const nextHash = hashPassword(newPassword);
  updateAdminCredentials(newUsername, nextHash);
  return issueAdminToken(newUsername);
}
