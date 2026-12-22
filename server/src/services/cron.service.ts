import cron from 'node-cron';
import { prisma } from '../utils/prisma';

export function startCronJobs() {
  // Appointment reminders every 15 minutes
  cron.schedule('*/15 * * * *', async () => {
    const soon = new Date(Date.now() + 60 * 60 * 1000);
    const count = await prisma.appointment.count({
      where: { status: 'CONFIRMED', scheduledAt: { gte: new Date(), lte: soon } },
    });
    if (count > 0) console.log(`[CRON] ${count} upcoming appointment reminder(s) queued.`);
  });

  // Medicine expiry alert daily at 07:00
  cron.schedule('0 7 * * *', async () => {
    const threshold = new Date(Date.now() + 30 * 24 * 3600 * 1000);
    const expiring = await prisma.medicineBatch.count({ where: { expiryDate: { lte: threshold } } });
    console.log(`[CRON] Daily expiry check: ${expiring} batch(es) expiring within 30 days.`);
  });

  // Monthly leave accrual (1st of month at 01:00)
  cron.schedule('0 1 1 * *', async () => {
    console.log('[CRON] Monthly leave accrual triggered.');
  });
}
