import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/summary', async (_req: AuthRequest, res) => {
  const [
    totalPatients, totalEmployees, totalAppointments, todayAppointments,
    activeAdmissions, totalBeds, occupiedBeds, revenueAgg, pendingLabs,
    activeEmergency, lowStockBatches, pendingLeaves,
    upcomingAppointments, recentAudit, notifications,
  ] = await Promise.all([
    prisma.patient.count({ where: { deletedAt: null } }),
    prisma.employee.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
    prisma.appointment.count({ where: { deletedAt: null } }),
    prisma.appointment.count({
      where: {
        deletedAt: null,
        scheduledAt: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
          lt: new Date(new Date().setHours(23, 59, 59, 999)),
        },
      },
    }),
    prisma.admission.count({ where: { status: 'ADMITTED' } }),
    prisma.bed.count(),
    prisma.bed.count({ where: { status: 'OCCUPIED' } }),
    prisma.payment.aggregate({ _sum: { amount: true } }),
    prisma.labOrder.count({ where: { status: { in: ['ORDERED', 'PROCESSING'] } } }),
    prisma.emergencyCase.count({ where: { status: { in: ['WAITING', 'TRIAGED', 'IN_TREATMENT'] } } }),
    prisma.medicineBatch.count({ where: { expiryDate: { lte: new Date(Date.now() + 30 * 86400000) } } }),
    prisma.leaveRequest.count({ where: { status: 'PENDING' } }),
    prisma.appointment.findMany({
      take: 6,
      orderBy: { scheduledAt: 'asc' },
      where: { deletedAt: null, status: { in: ['SCHEDULED', 'CONFIRMED', 'CHECKED_IN'] } },
      include: {
        patient: { select: { firstName: true, lastName: true, patientCode: true } },
        doctor: { select: { firstName: true, lastName: true } },
      },
    }),
    prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { firstName: true, lastName: true, email: true } } },
    }),
    prisma.notification.findMany({ take: 5, orderBy: { createdAt: 'desc' } }),
  ]);

  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  return ok(res, {
    kpis: {
      totalPatients,
      activeStaff: totalEmployees,
      todayAppointments,
      totalAppointments,
      activeAdmissions,
      occupancyRate,
      totalRevenue: Math.round(revenueAgg._sum.amount ?? 0),
      pendingLabs,
      activeEmergency,
    },
    alerts: [
      { id: 'exp', label: 'Medicine batches expiring within 30 days', count: lowStockBatches, severity: 'warning' },
      { id: 'leave', label: 'Pending employee leave approvals', count: pendingLeaves, severity: 'info' },
      { id: 'er', label: 'Active emergency cases in queue', count: activeEmergency, severity: 'critical' },
    ],
    charts: {
      revenueTrend: [
        { month: 'Jul', revenue: 42000, expenses: 28000 },
        { month: 'Aug', revenue: 48500, expenses: 29500 },
        { month: 'Sep', revenue: 51200, expenses: 31000 },
        { month: 'Oct', revenue: 56800, expenses: 33200 },
        { month: 'Nov', revenue: 61400, expenses: 34800 },
        { month: 'Dec', revenue: Math.round(revenueAgg._sum.amount ?? 64000), expenses: 36000 },
      ],
      appointmentsByStatus: [
        { name: 'Completed', value: await prisma.appointment.count({ where: { status: 'COMPLETED' } }) },
        { name: 'Confirmed', value: await prisma.appointment.count({ where: { status: 'CONFIRMED' } }) },
        { name: 'Scheduled', value: await prisma.appointment.count({ where: { status: 'SCHEDULED' } }) },
        { name: 'Cancelled', value: await prisma.appointment.count({ where: { status: 'CANCELLED' } }) },
      ],
      bedDistribution: [
        { name: 'Occupied', value: occupiedBeds },
        { name: 'Available', value: Math.max(0, totalBeds - occupiedBeds) },
      ],
    },
    upcomingAppointments,
    recentAudit,
    notifications,
  });
});

export default router;
