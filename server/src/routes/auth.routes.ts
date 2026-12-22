import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { validateBody } from '../middleware/validate.middleware';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { authLimiter } from '../middleware/rateLimit.middleware';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/phase1.validators';

const router = Router();

router.post('/login', authLimiter, validateBody(loginSchema), async (req, res) => {
  const { email, password } = req.body as { email: string; password: string };
  const user = await prisma.user.findUnique({
    where: { email },
    include: { userRoles: { include: { role: true } }, employee: { select: { id: true, employeeCode: true } } },
  });
  if (!user || !user.isActive || user.deletedAt) return fail(res, 'Invalid email or password', 401);
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return fail(res, 'Invalid email or password', 401);

  const roles = user.userRoles.map((ur) => ur.role.name);
  const payload = { userId: user.id, email: user.email, roles };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  const refreshTokenHash = await bcrypt.hash(refreshToken, 10);

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date(), refreshTokenHash } });
  await writeAudit({ ...req, user: payload } as AuthRequest, 'LOGIN', 'User', user.id);

  return ok(res, {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      twoFactorEnabled: user.twoFactorEnabled,
      roles,
      employeeId: user.employee?.id ?? null,
    },
  });
});

router.post('/register', authLimiter, validateBody(registerSchema), async (req, res) => {
  const { email, password, firstName, lastName, phone } = req.body;
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return fail(res, 'Email is already registered', 409);

  const staffRole = await prisma.role.findUnique({ where: { name: 'STAFF' } });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      email, passwordHash, firstName, lastName, phone,
      userRoles: staffRole ? { create: { roleId: staffRole.id } } : undefined,
    },
    select: { id: true, email: true, firstName: true, lastName: true, phone: true },
  });
  return ok(res, user, 201);
});

router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body as { refreshToken?: string };
  if (!refreshToken) return fail(res, 'Refresh token required', 400);
  try {
    const payload = verifyRefreshToken(refreshToken);
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user?.refreshTokenHash) return fail(res, 'Session expired', 401);
    const okHash = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!okHash) return fail(res, 'Invalid refresh token', 401);
    return ok(res, { accessToken: signAccessToken({ userId: payload.userId, email: payload.email, roles: payload.roles }) });
  } catch {
    return fail(res, 'Invalid refresh token', 401);
  }
});

router.get('/me', authenticate, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    include: { userRoles: { include: { role: true } }, employee: { select: { id: true, employeeCode: true, designation: true } } },
  });
  if (!user) return fail(res, 'User not found', 404);
  return ok(res, {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    twoFactorEnabled: user.twoFactorEnabled,
    roles: user.userRoles.map((r) => r.role.name),
    employee: user.employee,
  });
});

router.patch('/profile', authenticate, async (req: AuthRequest, res) => {
  const { firstName, lastName, phone, twoFactorEnabled } = req.body;
  const updated = await prisma.user.update({
    where: { id: req.user!.userId },
    data: { firstName, lastName, phone, ...(typeof twoFactorEnabled === 'boolean' ? { twoFactorEnabled } : {}) },
    select: { id: true, email: true, firstName: true, lastName: true, phone: true, twoFactorEnabled: true },
  });
  await writeAudit(req, 'UPDATE', 'User', updated.id, null, updated);
  return ok(res, updated);
});

router.post('/change-password', authenticate, validateBody(changePasswordSchema), async (req: AuthRequest, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    return fail(res, 'Current password is incorrect', 400);
  }
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 10) } });
  await writeAudit(req, 'UPDATE', 'UserPassword', user.id);
  return ok(res, { message: 'Password updated successfully' });
});

router.post('/logout', authenticate, async (req: AuthRequest, res) => {
  await prisma.user.update({ where: { id: req.user!.userId }, data: { refreshTokenHash: null } });
  await writeAudit(req, 'LOGOUT', 'User', req.user!.userId);
  return ok(res, { loggedOut: true });
});

export default router;
