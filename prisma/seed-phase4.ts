import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  if ((await prisma.qCSample.count()) === 0) {
    await prisma.qCSample.createMany({
      data: [
        { analyzer: 'Sysmex XN-1000', controlLot: 'LOT-26A', result: 6.4, expected: 6.5, passed: true },
        { analyzer: 'Roche Cobas c311', controlLot: 'LOT-26B', result: 98.2, expected: 100.0, passed: true },
        { analyzer: 'Mindray BC-6800', controlLot: 'LOT-26C', result: 14.9, expected: 13.0, passed: false },
      ],
    });
  }
  if ((await prisma.cSSDCycle.count()) === 0) {
    await prisma.cSSDCycle.createMany({
      data: [
        { cycleNumber: 'ST-2026-001', sterilizer: 'Autoclave-A1', indicatorOk: true },
        { cycleNumber: 'ST-2026-002', sterilizer: 'Autoclave-A2', indicatorOk: true },
        { cycleNumber: 'ST-2026-003', sterilizer: 'Plasma-P1', indicatorOk: true },
      ],
    });
    await prisma.instrumentSet.createMany({
      data: [
        { code: 'SET-LAP-01', name: 'Laparoscopy Basic Tray', status: 'STERILE' },
        { code: 'SET-ORT-02', name: 'Ortho Trauma Kit', status: 'IN_USE' },
        { code: 'SET-CARD-03', name: 'Cardiac Valve Set', status: 'STERILE' },
      ],
    });
  }
  if ((await prisma.infectionSurveillance.count()) === 0) {
    await prisma.infectionSurveillance.createMany({
      data: [
        { wardName: 'ICU Wing', organism: 'MRSA', isolated: true },
        { wardName: 'General Ward A', organism: 'E. coli ESBL', isolated: false },
      ],
    });
  }
  if ((await prisma.biomedicalAsset.count()) === 0) {
    await prisma.biomedicalAsset.createMany({
      data: [
        { assetCode: 'BIO-001', name: 'GE Ventilator Carescape R860', department: 'ICU', nextCalibration: new Date(Date.now() + 45 * 86400000), status: 'OPERATIONAL' },
        { assetCode: 'BIO-002', name: 'Philips Defibrillator', department: 'Emergency', nextCalibration: new Date(Date.now() + 15 * 86400000), status: 'OPERATIONAL' },
        { assetCode: 'BIO-003', name: 'Siemens CT Scanner', department: 'Radiology', nextCalibration: new Date(Date.now() + 90 * 86400000), status: 'MAINTENANCE' },
      ],
    });
  }
  if ((await prisma.dRGCode.count()) === 0) {
    await prisma.dRGCode.createMany({
      data: [
        { code: 'DRG-470', description: 'Major Joint Replacement', weight: 1.92 },
        { code: 'DRG-291', description: 'Heart Failure w/ MCC', weight: 1.38 },
        { code: 'DRG-194', description: 'Simple Pneumonia w/ CC', weight: 0.94 },
        { code: 'DRG-392', description: 'Esophagitis & GI Disorders', weight: 0.78 },
      ],
    });
  }
  if ((await prisma.mortuary.count()) === 0) {
    await prisma.mortuary.createMany({
      data: [
        { compartment: 'M-01', deceasedName: 'Recorded Case #101', dateOfDeath: new Date(Date.now() - 86400000), causeOfDeath: 'Cardiac arrest', status: 'OCCUPIED' },
        { compartment: 'M-02', deceasedName: 'Recorded Case #102', dateOfDeath: new Date(Date.now() - 3 * 86400000), causeOfDeath: 'Respiratory failure', status: 'RELEASED', releasedAt: new Date() },
      ],
    });
  }
  if ((await prisma.housekeepingTask.count()) === 0) {
    await prisma.housekeepingTask.createMany({
      data: [
        { zone: 'ICU Wing', taskType: 'Terminal Disinfection', assignedTo: 'Team A', status: 'IN_PROGRESS' },
        { zone: 'OPD Lobby', taskType: 'Floor Sanitization', assignedTo: 'Team B', status: 'COMPLETED' },
        { zone: 'OT-4', taskType: 'Post-Op Cleaning', assignedTo: 'Team C', status: 'PENDING' },
      ],
    });
  }
  if ((await prisma.linenInventory.count()) === 0) {
    await prisma.linenInventory.createMany({
      data: [
        { itemName: 'Bed Sheets (White)', parLevel: 300, inStock: 265, soiled: 35 },
        { itemName: 'Surgical Gowns', parLevel: 150, inStock: 120, soiled: 22 },
        { itemName: 'Patient Pillows', parLevel: 200, inStock: 190, soiled: 10 },
      ],
    });
  }
  if ((await prisma.visitorLog.count()) === 0) {
    await prisma.visitorLog.createMany({
      data: [
        { visitorName: 'Salman Rahman', badgeNumber: 'BDG-1001', visiting: 'General Ward A / B-02' },
        { visitorName: 'Nusrat Jahan', badgeNumber: 'BDG-1002', visiting: 'ICU Wing / B-11' },
      ],
    });
  }
  if ((await prisma.facilityWorkOrder.count()) === 0) {
    await prisma.facilityWorkOrder.createMany({
      data: [
        { title: 'Chiller Unit #2 Pressure Check', category: 'HVAC', priority: 'HIGH', status: 'OPEN' },
        { title: 'Emergency Exit Lighting Audit', category: 'FIRE', priority: 'NORMAL', status: 'IN_PROGRESS' },
      ],
    });
  }
  if ((await prisma.vehicle.count()) === 0) {
    await prisma.vehicle.createMany({
      data: [
        { plateNumber: 'DHA-FLT-201', type: 'Staff Shuttle', driverName: 'Anwar Hossain', status: 'AVAILABLE' },
        { plateNumber: 'DHA-FLT-202', type: 'Courier Van', driverName: 'Rubel Mia', status: 'IN_USE' },
      ],
    });
  }
  if ((await prisma.cafeteriaMenu.count()) === 0) {
    await prisma.cafeteriaMenu.createMany({
      data: [
        { name: 'Low-Sodium Chicken Khichuri', category: 'Patient Meal', price: 3.5, available: true },
        { name: 'Grilled Fish & Steamed Veg', category: 'Staff Lunch', price: 5.0, available: true },
        { name: 'Diabetic Oats Bowl', category: 'Patient Meal', price: 2.8, available: true },
      ],
    });
  }
  if ((await prisma.parkingSlot.count()) === 0) {
    await prisma.parkingSlot.createMany({
      data: [
        { slotCode: 'P-A01', zone: 'Staff', occupiedBy: 'Dr. Rahman', status: 'OCCUPIED' },
        { slotCode: 'P-A02', zone: 'Staff', status: 'FREE' },
        { slotCode: 'P-B01', zone: 'Visitor', occupiedBy: 'DHA-12-3456', status: 'OCCUPIED' },
        { slotCode: 'P-B02', zone: 'Visitor', status: 'FREE' },
      ],
    });
  }
  console.log('Phase 4 seed complete!');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
