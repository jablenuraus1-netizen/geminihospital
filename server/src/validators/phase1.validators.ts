import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8),
});

export const employeeSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(5),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).default('OTHER'),
  designation: z.string().min(1),
  specialization: z.string().optional().nullable(),
  licenseNumber: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  baseSalary: z.coerce.number().min(0).default(0),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT']).default('FULL_TIME'),
});

export const departmentSchema = z.object({
  code: z.string().min(2).max(10),
  name: z.string().min(2),
  description: z.string().optional(),
  budget: z.coerce.number().min(0).default(0),
  headId: z.string().optional().nullable(),
});

export const attendanceSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string(),
  status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'HOLIDAY', 'LEAVE']),
  overtime: z.coerce.number().min(0).default(0),
  notes: z.string().optional(),
});

export const leaveRequestSchema = z.object({
  employeeId: z.string().min(1),
  leaveType: z.enum(['ANNUAL', 'SICK', 'MATERNITY', 'PATERNITY', 'UNPAID', 'EMERGENCY']),
  startDate: z.string(),
  endDate: z.string(),
  reason: z.string().min(3),
});

export const leaveReviewSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'CANCELLED']),
  reviewNote: z.string().optional(),
});

export const payrollGenerateSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
});

export const shiftSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string(),
  shiftType: z.enum(['MORNING', 'EVENING', 'NIGHT', 'ON_CALL']),
  startTime: z.string().min(4),
  endTime: z.string().min(4),
  wardName: z.string().optional(),
});

export const patientSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(5),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  dateOfBirth: z.string(),
  bloodGroup: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  emergencyName: z.string().optional(),
  emergencyPhone: z.string().optional(),
  chronicConditions: z.string().optional(),
});

export const appointmentSchema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  departmentId: z.string().optional().nullable(),
  scheduledAt: z.string(),
  durationMin: z.coerce.number().int().min(10).max(240).default(30),
  visitType: z.enum(['OPD', 'FOLLOW_UP', 'TELEHEALTH', 'PROCEDURE']).default('OPD'),
  reason: z.string().optional(),
});

export const appointmentStatusSchema = z.object({
  status: z.enum(['SCHEDULED', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
  cancelReason: z.string().optional(),
});

export const emrSchema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  subjective: z.string().min(2),
  objective: z.string().min(2),
  assessment: z.string().min(2),
  plan: z.string().min(2),
  icd10Code: z.string().optional(),
  icd10Label: z.string().optional(),
  followUpDate: z.string().optional().nullable(),
});

export const prescriptionSchema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  medicalRecordId: z.string().optional().nullable(),
  notes: z.string().optional(),
  items: z.array(z.object({
    medicineId: z.string().optional().nullable(),
    medicineName: z.string().min(1),
    dosage: z.string().min(1),
    frequency: z.string().min(1),
    duration: z.string().min(1),
    route: z.string().default('ORAL'),
    quantity: z.coerce.number().int().min(1).default(1),
    instructions: z.string().optional(),
  })).min(1),
});
