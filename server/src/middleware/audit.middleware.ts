import { prisma } from '../utils/prisma';
import { AuthRequest } from './auth.middleware';

export async function writeAudit(
  req: AuthRequest,
  action: string,
  entity: string,
  entityId?: string | null,
  beforeData?: unknown,
  afterData?: unknown,
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: req.user?.userId ?? null,
        action,
        entity,
        entityId: entityId ?? null,
        beforeJson: beforeData ? JSON.stringify(beforeData) : null,
        afterJson: afterData ? JSON.stringify(afterData) : null,
        ipAddress: req.ip ?? null,
        userAgent: req?.headers?.['user-agent'] ?? null,
      },
    });
  } catch (err) {
    console.error('Audit log write error:', err);
  }
}
