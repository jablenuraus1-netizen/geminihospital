import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'DOCTOR',
  'NURSE',
  'RECEPTIONIST',
  'HR',
  'PHARMACIST',
  'LAB_TECH',
  'RADIOLOGIST',
  'ACCOUNTANT',
  'BILLING_CLERK',
  'BLOOD_BANK_TECH',
  'CSSD_TECH',
  'QUALITY_OFFICER',
  'STAFF',
];

const PERMISSION_MODULES = [
  'dashboard', 'users', 'employees', 'departments', 'attendance', 'leaves',
  'payroll', 'shifts', 'patients', 'appointments', 'emr', 'prescriptions',
  'wards', 'admissions', 'emergency', 'ambulance', 'surgery', 'lab',
  'radiology', 'pharmacy', 'inventory', 'billing', 'payments', 'insurance',
  'reports', 'audit', 'settings', 'portal',
];

const pad = (n: number, len = 4) => String(n).padStart(len, '0');
const pick = <T,>(arr: T[], i: number): T => arr[i % arr.length];

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log('Seed skipped: database already contains records.');
    return;
  }

  console.log('Seeding Hospital HMS...');
  const passwordHash = await bcrypt.hash('Admin@123', 10);

  // Branch
  const branch = await prisma.branch.create({
    data: { code: 'HQ-01', name: 'Evercare Central Hospital', city: 'Dhaka', isMain: true },
  });

  // Roles & Permissions
  const roleMap = new Map<string, string>();
  for (const name of ROLES) {
    const r = await prisma.role.create({
      data: { name, description: `${name.replace(/_/g, ' ')} system role` },
    });
    roleMap.set(name, r.id);
  }

  const allPermIds: string[] = [];
  for (const mod of PERMISSION_MODULES) {
    for (const action of ['read', 'write', 'delete']) {
      const p = await prisma.permission.create({
        data: { code: `${mod}:${action}`, module: mod, description: `${action} access for ${mod}` },
      });
      allPermIds.push(p.id);
    }
  }

  const superAdminId = roleMap.get('SUPER_ADMIN')!;
  const adminId = roleMap.get('ADMIN')!;
  for (const pid of allPermIds) {
    await prisma.rolePermission.create({ data: { roleId: superAdminId, permissionId: pid } });
    await prisma.rolePermission.create({ data: { roleId: adminId, permissionId: pid } });
  }

  // Departments
  const deptSpecs = [
    { code: 'CARD', name: 'Cardiology', budget: 450000 },
    { code: 'EMER', name: 'Emergency Medicine', budget: 380000 },
    { code: 'ORTH', name: 'Orthopedics', budget: 320000 },
    { code: 'PEDI', name: 'Pediatrics', budget: 290000 },
    { code: 'ADMN', name: 'Administration & HR', budget: 250000 },
  ];
  const departments = [];
  for (const d of deptSpecs) {
    departments.push(await prisma.department.create({ data: { ...d, branchId: branch.id } }));
  }

  // 15 Staff Users (one per role)
  const staffUsers = [];
  for (let i = 0; i < ROLES.length; i++) {
    const roleName = ROLES[i];
    const email = `${roleName.toLowerCase()}@hospital.com`;
    const u = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: roleName.split('_')[0].charAt(0) + roleName.split('_')[0].slice(1).toLowerCase(),
        lastName: 'User',
        phone: `+880170000${pad(i + 1)}`,
        branchId: branch.id,
        userRoles: { create: { roleId: roleMap.get(roleName)! } },
      },
    });
    staffUsers.push({ user: u, role: roleName });
  }

  // 30 Employees
  const firstNames = ['Amina', 'Tariq', 'Nadia', 'Rohan', 'Farhana', 'Karim', 'Sadia', 'Imran', 'Zoya', 'Hasan'];
  const lastNames = ['Rahman', 'Chowdhury', 'Ahmed', 'Islam', 'Khan', 'Hossain', 'Begum', 'Siddiqi', 'Ali', 'Alam'];
  const employees = [];
  for (let i = 0; i < 30; i++) {
    const isDoctor = i < 8;
    const isNurse = i >= 8 && i < 16;
    const linkedUser = i < staffUsers.length ? staffUsers[i].user : null;
    const dept = pick(departments, i);
    const emp = await prisma.employee.create({
      data: {
        employeeCode: `EMP-${pad(i + 1)}`,
        userId: linkedUser?.id,
        departmentId: dept.id,
        firstName: pick(firstNames, i),
        lastName: pick(lastNames, i + 3),
        email: linkedUser?.email ?? `emp${i + 1}@hospital.com`,
        phone: `+880181100${pad(i + 1)}`,
        gender: i % 2 === 0 ? 'FEMALE' : 'MALE',
        designation: isDoctor ? 'Senior Consultant' : isNurse ? 'Registered Nurse' : 'Specialist Staff',
        specialization: isDoctor ? dept.name : null,
        licenseNumber: isDoctor ? `BMDC-${10000 + i}` : isNurse ? `BNMC-${20000 + i}` : null,
        employmentType: 'FULL_TIME',
        status: 'ACTIVE',
        baseSalary: isDoctor ? 12000 + i * 500 : isNurse ? 4200 + i * 100 : 3500 + i * 120,
        bankAccount: `DBBL-${100000 + i}`,
        taxId: `TIN-${50000 + i}`,
      },
    });
    employees.push(emp);
  }
  const doctors = employees.slice(0, 8);

  // Assign dept heads
  for (let i = 0; i < departments.length; i++) {
    await prisma.department.update({
      where: { id: departments[i].id },
      data: { headId: doctors[i].id },
    });
  }

  // Attendance (past 30 days for all 30 employees = 900 records), Leave Balances, Payroll
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const attStatuses = ['PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'LEAVE'];
  for (const emp of employees) {
    await prisma.leaveBalance.create({
      data: { employeeId: emp.id, year: today.getFullYear(), leaveType: 'ANNUAL', allocated: 20, used: 3, remaining: 17 },
    });
    await prisma.leaveBalance.create({
      data: { employeeId: emp.id, year: today.getFullYear(), leaveType: 'SICK', allocated: 12, used: 1, remaining: 11 },
    });

    for (let d = 0; d < 20; d++) {
      const dt = new Date(today);
      dt.setDate(dt.getDate() - d);
      await prisma.attendance.create({
        data: {
          employeeId: emp.id,
          date: dt,
          checkIn: new Date(dt.getTime() + 9 * 3600000),
          checkOut: new Date(dt.getTime() + 17 * 3600000),
          status: pick(attStatuses, d + employees.indexOf(emp)),
          overtime: d % 5 === 0 ? 1.5 : 0,
        },
      });
    }

    const month = today.getMonth() + 1;
    const year = today.getFullYear();
    const allowances = Math.round(emp.baseSalary * 0.15);
    const gross = emp.baseSalary + allowances;
    const tax = Math.round(gross * 0.08);
    const pf = Math.round(emp.baseSalary * 0.05);
    await prisma.payroll.create({
      data: {
        employeeId: emp.id,
        month,
        year,
        baseSalary: emp.baseSalary,
        allowances,
        grossSalary: gross,
        taxDeduction: tax,
        pfDeduction: pf,
        netSalary: gross - tax - pf,
        status: employees.indexOf(emp) % 3 === 0 ? 'PAID' : 'APPROVED',
        paidAt: employees.indexOf(emp) % 3 === 0 ? today : null,
      },
    });
  }

  // Leave Requests & Shifts
  for (let i = 0; i < 15; i++) {
    const emp = pick(employees, i);
    const start = new Date(today);
    start.setDate(start.getDate() + i + 1);
    const end = new Date(start);
    end.setDate(end.getDate() + 2);
    await prisma.leaveRequest.create({
      data: {
        employeeId: emp.id,
        leaveType: i % 2 === 0 ? 'ANNUAL' : 'SICK',
        startDate: start,
        endDate: end,
        days: 3,
        reason: 'Personal health / family commitment',
        status: i < 5 ? 'PENDING' : i < 11 ? 'APPROVED' : 'REJECTED',
      },
    });
    await prisma.shift.create({
      data: {
        employeeId: emp.id,
        date: start,
        shiftType: pick(['MORNING', 'EVENING', 'NIGHT', 'ON_CALL'], i),
        startTime: i % 3 === 0 ? '08:00' : i % 3 === 1 ? '16:00' : '00:00',
        endTime: i % 3 === 0 ? '16:00' : i % 3 === 1 ? '00:00' : '08:00',
        wardName: pick(['General Ward A', 'ICU', 'Emergency'], i),
      },
    });
  }

  // Medicines (50 core seeded fast; expandable)
  const medNames = [
    ['Paracetamol', 'Acetaminophen', 'Analgesic', 'Tablet', '500mg', 0.5, 'Warfarin'],
    ['Amoxicillin', 'Amoxicillin', 'Antibiotic', 'Capsule', '500mg', 1.2, 'Methotrexate'],
    ['Atorvastatin', 'Atorvastatin', 'Cardiovascular', 'Tablet', '20mg', 2.4, 'Clarithromycin'],
    ['Metformin', 'Metformin', 'Endocrine', 'Tablet', '500mg', 0.8, 'Contrast Dye'],
    ['Omeprazole', 'Omeprazole', 'Gastrointestinal', 'Capsule', '20mg', 1.1, 'Clopidogrel'],
    ['Amlodipine', 'Amlodipine', 'Cardiovascular', 'Tablet', '5mg', 1.5, 'Simvastatin'],
    ['Ibuprofen', 'Ibuprofen', 'NSAID', 'Tablet', '400mg', 0.6, 'Warfarin,Aspirin'],
    ['Aspirin', 'Acetylsalicylic Acid', 'Antiplatelet', 'Tablet', '75mg', 0.4, 'Ibuprofen,Warfarin'],
    ['Warfarin', 'Warfarin', 'Anticoagulant', 'Tablet', '5mg', 1.9, 'Aspirin,Ibuprofen,Paracetamol'],
    ['Azithromycin', 'Azithromycin', 'Antibiotic', 'Tablet', '500mg', 3.0, 'Amiodarone'],
  ];
  const medicines = [];
  for (let i = 0; i < 40; i++) {
    const base = pick(medNames, i);
    const med = await prisma.medicine.create({
      data: {
        code: `MED-${pad(i + 1)}`,
        name: i < 10 ? base[0] : `${base[0]} Forte ${i}`,
        genericName: base[1] as string,
        category: base[2] as string,
        dosageForm: base[3] as string,
        strength: base[4] as string,
        unitPrice: (base[5] as number) + (i % 4) * 0.5,
        interactions: base[6] as string,
        manufacturer: pick(['Square Pharma', 'Beximco Pharma', 'Incepta', 'Pfizer'], i),
      },
    });
    medicines.push(med);
    const exp = new Date(today);
    exp.setDate(exp.getDate() + (i % 7 === 0 ? 15 : 365));
    await prisma.medicineBatch.create({
      data: {
        medicineId: med.id,
        batchNumber: `B-${yearStr(today)}-${pad(i + 1, 3)}`,
        quantity: 200 + i * 5,
        costPrice: med.unitPrice * 0.6,
        expiryDate: exp,
      },
    });
  }

  // Insurance Providers
  const providers = [];
  for (const [name, code] of [
    ['MetLife Shield', 'MET'], ['Green Delta Health', 'GDH'], ['Pragati Life', 'PRG'],
    ['Guardian Care', 'GRD'], ['BlueCross Regional', 'BCR'],
  ]) {
    providers.push(await prisma.insuranceProvider.create({ data: { name, code } }));
  }

  // 100 Patients + 5 Portal Users
  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  const patients = [];
  for (let i = 0; i < 100; i++) {
    const dob = new Date(1960 + (i % 55), i % 12, (i % 27) + 1);
    const p = await prisma.patient.create({
      data: {
        patientCode: `PAT-${pad(i + 1)}`,
        firstName: pick(firstNames, i + 2),
        lastName: pick(lastNames, i + 5),
        email: `patient${i + 1}@example.com`,
        phone: `+880191100${pad(i + 1)}`,
        gender: i % 2 === 0 ? 'FEMALE' : 'MALE',
        dateOfBirth: dob,
        bloodGroup: pick(bloodGroups, i),
        address: `House ${i + 1}, Gulshan Avenue`,
        city: 'Dhaka',
        emergencyName: 'Family Contact',
        emergencyPhone: `+880172200${pad(i + 1)}`,
        chronicConditions: i % 4 === 0 ? 'Hypertension' : i % 5 === 0 ? 'Type 2 Diabetes' : null,
        branchId: branch.id,
      },
    });
    patients.push(p);
    if (i < 5) {
      const pu = await prisma.user.create({
        data: {
          email: `portal${i + 1}@patient.com`,
          passwordHash,
          firstName: p.firstName,
          lastName: p.lastName,
          branchId: branch.id,
        },
      });
      await prisma.patientAccount.create({ data: { patientId: p.id, userId: pu.id } });
    }
    if (i % 4 === 0) {
      await prisma.allergy.create({
        data: { patientId: p.id, allergen: i % 8 === 0 ? 'Penicillin' : 'Sulfa Drugs', severity: 'SEVERE', reaction: 'Rash / Hives' },
      });
    }
  }

  // 200 Appointments
  const apptStatuses = ['SCHEDULED', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
  for (let i = 0; i < 200; i++) {
    const dt = new Date(today);
    dt.setDate(dt.getDate() + (i % 30) - 15);
    dt.setHours(9 + (i % 8), (i % 2) * 30, 0, 0);
    await prisma.appointment.create({
      data: {
        patientId: pick(patients, i).id,
        doctorId: pick(doctors, i).id,
        departmentId: pick(departments, i).id,
        scheduledAt: dt,
        visitType: pick(['OPD', 'FOLLOW_UP', 'TELEHEALTH'], i),
        status: pick(apptStatuses, i),
        queueNumber: (i % 20) + 1,
        reason: pick(['Routine checkup', 'Follow-up review', 'Chest pain assessment', 'Fever & fatigue', 'Joint pain'], i),
      },
    });
  }

  // 80 Medical Records + Prescriptions
  const icdList = [
    ['I10', 'Essential (primary) hypertension'],
    ['E11', 'Type 2 diabetes mellitus'],
    ['J06.9', 'Acute upper respiratory infection'],
    ['M54.5', 'Low back pain'],
    ['K21.9', 'Gastro-esophageal reflux disease'],
  ];
  for (let i = 0; i < 80; i++) {
    const icd = pick(icdList, i);
    const pat = pick(patients, i);
    const doc = pick(doctors, i);
    const mr = await prisma.medicalRecord.create({
      data: {
        patientId: pat.id,
        doctorId: doc.id,
        subjective: 'Patient reports intermittent symptoms over the past 4 days.',
        objective: 'BP 126/82 mmHg, HR 76 bpm, Temp 36.8°C, SpO2 98%.',
        assessment: `${icd[1]} (${icd[0]}). Stable clinical presentation.`,
        plan: 'Continue prescribed therapy, hydrate well, review in 14 days.',
        icd10Code: icd[0],
        icd10Label: icd[1],
      },
    });
    const med1 = pick(medicines, i);
    const med2 = pick(medicines, i + 1);
    await prisma.prescription.create({
      data: {
        patientId: pat.id,
        doctorId: doc.id,
        medicalRecordId: mr.id,
        status: i % 3 === 0 ? 'DISPENSED' : 'ACTIVE',
        dispensedAt: i % 3 === 0 ? today : null,
        items: {
          create: [
            { medicineId: med1.id, medicineName: med1.name, dosage: med1.strength, frequency: 'BID', duration: '7 days', quantity: 14 },
            { medicineId: med2.id, medicineName: med2.name, dosage: med2.strength, frequency: 'OD', duration: '5 days', quantity: 5 },
          ],
        },
      },
    });
  }

  // Wards, Beds, Admissions, Emergency, OT, Lab, Invoices
  const ward = await prisma.ward.create({
    data: { name: 'General Ward A', wardType: 'GENERAL', floor: '3rd Floor', capacity: 20, dailyRate: 120 },
  });
  const icuWard = await prisma.ward.create({
    data: { name: 'ICU Wing', wardType: 'ICU', floor: '4th Floor', capacity: 10, dailyRate: 450 },
  });
  for (let i = 0; i < 15; i++) {
    const b = await prisma.bed.create({
      data: { wardId: i < 10 ? ward.id : icuWard.id, bedNumber: `B-${pad(i + 1, 2)}`, status: i < 6 ? 'OCCUPIED' : 'AVAILABLE', dailyRate: i < 10 ? 120 : 450 },
    });
    if (i < 6) {
      await prisma.admission.create({
        data: { admissionCode: `ADM-${pad(i + 1)}`, patientId: patients[i].id, bedId: b.id, status: 'ADMITTED', diagnosis: 'Observation & Inpatient Care' },
      });
    }
  }

  for (let i = 0; i < 5; i++) {
    await prisma.emergencyCase.create({
      data: {
        patientName: `${patients[i + 10].firstName} ${patients[i + 10].lastName}`,
        patientId: patients[i + 10].id,
        triageLevel: pick(['RED', 'ORANGE', 'YELLOW', 'GREEN', 'YELLOW'], i),
        chiefComplaint: pick(['Acute chest pain', 'Road traffic injury', 'Severe dyspnea', 'High fever', 'Abdominal pain'], i),
        status: pick(['WAITING', 'TRIAGED', 'IN_TREATMENT'], i),
      },
    });
  }

  const cbc = await prisma.labTest.create({ data: { code: 'CBC', name: 'Complete Blood Count', category: 'Hematology', price: 25, normalRange: '4.5-11.0', unit: 'x10^9/L' } });
  const lft = await prisma.labTest.create({ data: { code: 'LFT', name: 'Liver Function Test', category: 'Biochemistry', price: 40, normalRange: '10-40', unit: 'U/L' } });
  for (let i = 0; i < 10; i++) {
    await prisma.labOrder.create({
      data: {
        orderCode: `LAB-${pad(i + 1)}`,
        patientId: patients[i].id,
        priority: i % 4 === 0 ? 'STAT' : 'ROUTINE',
        status: i % 2 === 0 ? 'COMPLETED' : 'PROCESSING',
        items: { create: [{ labTestId: i % 2 === 0 ? cbc.id : lft.id, result: i % 2 === 0 ? '7.2' : null }] },
      },
    });
  }

  for (let i = 0; i < 30; i++) {
    const subtotal = 150 + i * 25;
    const tax = Math.round(subtotal * 0.05);
    const total = subtotal + tax;
    const paid = i % 3 === 0 ? total : i % 3 === 1 ? Math.round(total / 2) : 0;
    const inv = await prisma.invoice.create({
      data: {
        invoiceCode: `INV-${pad(i + 1)}`,
        patientId: patients[i].id,
        subtotal,
        taxAmount: tax,
        totalAmount: total,
        paidAmount: paid,
        status: paid === total ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID',
        items: { create: [{ description: 'OPD Consultation & Diagnostics', category: 'CONSULTATION', unitPrice: subtotal, totalPrice: subtotal }] },
      },
    });
    if (paid > 0) {
      await prisma.payment.create({
        data: { paymentCode: `PAY-${pad(i + 1)}`, invoiceId: inv.id, patientId: patients[i].id, amount: paid, method: pick(['CASH', 'CARD', 'BANK_TRANSFER'], i) },
      });
    }
  }

  // Notifications, Announcements & Audit Logs
  for (let i = 0; i < 12; i++) {
    await prisma.notification.create({
      data: {
        userId: staffUsers[0].user.id,
        title: pick(['Low stock alert', 'New appointment booked', 'Lab result ready', 'Payroll draft generated'], i),
        body: `System event #${i + 1} requires your review.`,
        type: pick(['WARNING', 'INFO', 'SUCCESS'], i),
      },
    });
  }
  await prisma.announcement.create({
    data: { title: 'NABH Quality Audit Scheduled', body: 'All clinical departments must finalize SOP logs by Friday.', audience: 'ALL' },
  });
  await prisma.setting.create({
    data: { key: 'hospital_name', value: 'Evercare Central Hospital', group: 'GENERAL' },
  });
  await prisma.setting.create({
    data: { key: 'currency', value: 'USD', group: 'FINANCE' },
  });
  await prisma.setting.create({
    data: { key: 'tax_rate_pct', value: '5', group: 'FINANCE' },
  });

  console.log('Seed complete! Login: super_admin@hospital.com / Admin@123');
}

function yearStr(d: Date) { return String(d.getFullYear()).slice(-2); }

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
