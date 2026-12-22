import { prisma } from './prisma';

const pad = (n: number) => String(n).padStart(4, '0');

export async function nextCode(prefix: 'EMP' | 'PAT' | 'ADM' | 'LAB' | 'INV' | 'PAY'): Promise<string> {
  if (prefix === 'EMP') {
    const count = await prisma.employee.count();
    return `EMP-${pad(count + 1)}`;
  }
  if (prefix === 'PAT') {
    const count = await prisma.patient.count();
    return `PAT-${pad(count + 1)}`;
  }
  if (prefix === 'ADM') {
    const count = await prisma.admission.count();
    return `ADM-${pad(count + 1)}`;
  }
  if (prefix === 'LAB') {
    const count = await prisma.labOrder.count();
    return `LAB-${pad(count + 1)}`;
  }
  if (prefix === 'INV') {
    const count = await prisma.invoice.count();
    return `INV-${pad(count + 1)}`;
  }
  const count = await prisma.payment.count();
  return `PAY-${pad(count + 1)}`;
}
