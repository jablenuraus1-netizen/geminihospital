import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const patients = await prisma.patient.findMany({ take: 20 });
  const meds = await prisma.medicine.findMany({ take: 15 });
  const invoices = await prisma.invoice.findMany({ take: 15 });
  const providers = await prisma.insuranceProvider.findMany();

  if (patients.length === 0) {
    console.log('No patients found. Run main seed first.');
    return;
  }

  // Ambulances
  if ((await prisma.ambulance.count()) === 0) {
    await prisma.ambulance.createMany({
      data: [
        { plateNumber: 'DHA-AMB-101', vehicleType: 'ALS', driverName: 'Rafiq Hasan', status: 'AVAILABLE' },
        { plateNumber: 'DHA-AMB-102', vehicleType: 'BLS', driverName: 'Kamal Uddin', status: 'DISPATCHED' },
        { plateNumber: 'DHA-AMB-103', vehicleType: 'NEONATAL', driverName: 'Sujon Mia', status: 'AVAILABLE' },
      ],
    });
  }

  // Operating Theaters & Surgeries
  if ((await prisma.operatingTheater.count()) === 0) {
    const ot1 = await prisma.operatingTheater.create({ data: { name: 'OT-1 (Cardiac)', specialty: 'Cardiology', status: 'IN_USE' } });
    const ot2 = await prisma.operatingTheater.create({ data: { name: 'OT-2 (Ortho)', specialty: 'Orthopedics', status: 'AVAILABLE' } });
    const ot3 = await prisma.operatingTheater.create({ data: { name: 'OT-3 (General)', specialty: 'General Surgery', status: 'AVAILABLE' } });
    const ot4 = await prisma.operatingTheater.create({ data: { name: 'OT-4 (Neuro)', specialty: 'Neurosurgery', status: 'CLEANING' } });

    const procedures = [
      'Laparoscopic Cholecystectomy', 'Total Knee Replacement', 'Coronary Artery Bypass',
      'Appendectomy', 'Arthroscopic ACL Repair', 'Hernia Repair', 'Cataract Surgery',
    ];
    for (let i = 0; i < 8; i++) {
      await prisma.surgery.create({
        data: {
          patientId: patients[i % patients.length].id,
          theaterId: [ot1.id, ot2.id, ot3.id, ot4.id][i % 4],
          procedureName: procedures[i % procedures.length],
          scheduledAt: new Date(Date.now() + (i - 2) * 86400000),
          durationMin: 60 + (i % 3) * 30,
          status: i < 2 ? 'COMPLETED' : i === 2 ? 'IN_PROGRESS' : 'SCHEDULED',
        },
      });
    }
  }

  // Radiology Orders
  if ((await prisma.radiologyOrder.count()) === 0) {
    const studies = [
      ['XRAY', 'Chest X-Ray PA View', 45],
      ['CT', 'CT Brain Plain', 180],
      ['MRI', 'MRI Lumbar Spine', 320],
      ['ULTRASOUND', 'Abdominal Ultrasound', 75],
      ['MAMMOGRAM', 'Bilateral Mammography', 120],
    ] as const;
    for (let i = 0; i < 15; i++) {
      const s = studies[i % studies.length];
      await prisma.radiologyOrder.create({
        data: {
          patientId: patients[i % patients.length].id,
          modality: s[0],
          studyName: s[1],
          price: s[2],
          status: i % 2 === 0 ? 'REPORTED' : 'ORDERED',
          reportText: i % 2 === 0 ? 'No acute abnormality detected. Normal anatomical structures.' : null,
        },
      });
    }
  }

  // Suppliers & Purchase Orders
  if ((await prisma.supplier.count()) === 0) {
    const sup1 = await prisma.supplier.create({ data: { name: 'Square Pharma Distributors', contact: 'Naim Islam', email: 'orders@squarepharma.local', phone: '+8801711223344', rating: 4.8 } });
    const sup2 = await prisma.supplier.create({ data: { name: 'Beximco MedSupply', contact: 'Tania Begum', email: 'supply@beximco.local', phone: '+8801711556677', rating: 4.6 } });
    const sup3 = await prisma.supplier.create({ data: { name: 'Incepta Healthcare', contact: 'Arif Khan', email: 'b2b@incepta.local', phone: '+8801711889900', rating: 4.7 } });

    const sups = [sup1, sup2, sup3];
    for (let i = 0; i < 8; i++) {
      const med = meds[i % meds.length];
      await prisma.purchaseOrder.create({
        data: {
          poNumber: `PO-2026-00${i + 1}`,
          supplierId: sups[i % sups.length].id,
          status: i % 3 === 0 ? 'RECEIVED' : i % 3 === 1 ? 'APPROVED' : 'DRAFT',
          totalCost: 1200 + i * 450,
          receivedAt: i % 3 === 0 ? new Date() : null,
          items: med ? { create: [{ medicineId: med.id, quantity: 100, unitCost: med.unitPrice * 0.6 }] } : undefined,
        },
      });
    }
  }

  // Insurance Claims
  if ((await prisma.insuranceClaim.count()) === 0 && providers.length > 0 && invoices.length > 0) {
    for (let i = 0; i < Math.min(12, invoices.length); i++) {
      await prisma.insuranceClaim.create({
        data: {
          invoiceId: invoices[i].id,
          providerId: providers[i % providers.length].id,
          claimNumber: `CLM-2026-${String(i + 1).padStart(4, '0')}`,
          claimedAmount: invoices[i].totalAmount,
          approvedAmount: i % 3 === 0 ? invoices[i].totalAmount : null,
          status: i % 3 === 0 ? 'APPROVED' : i % 3 === 1 ? 'UNDER_REVIEW' : 'SUBMITTED',
        },
      });
    }
  }

  // Low-stock alerts (set 4 medicines below reorder level)
  if (meds.length >= 4) {
    for (let i = 0; i < 4; i++) {
      await prisma.medicineBatch.updateMany({
        where: { medicineId: meds[i].id },
        data: { quantity: 12 + i * 5 },
      });
    }
  }

  console.log('Phase 2 seed complete!');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
