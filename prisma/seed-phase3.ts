import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const patients = await prisma.patient.findMany({ take: 15 });
  if (patients.length === 0) { console.log('Run main seed first.'); return; }
  const pid = (i: number) => patients[i % patients.length].id;

  if ((await prisma.iCURecord.count()) === 0) {
    for (let i = 0; i < 6; i++) {
      await prisma.iCURecord.create({ data: { patientId: pid(i), sofaScore: 4 + (i % 6), news2Score: 3 + (i % 5), notes: 'Continuous telemetry & hemodynamic monitoring.' } });
      await prisma.ventilatorLog.create({ data: { patientId: pid(i), mode: i % 2 === 0 ? 'AC/VC' : 'PSV', fio2: 0.4 + (i % 3) * 0.1, peep: 6 + (i % 4), tidalVolume: 460 + i * 10 } });
    }
  }
  if ((await prisma.nursingCarePlan.count()) === 0) {
    for (let i = 0; i < 6; i++) {
      await prisma.nursingCarePlan.create({ data: { patientId: pid(i), plan: 'Monitor vitals q4h, fall precautions, fluid balance chart.', status: 'ACTIVE' } });
      await prisma.mARRecord.create({ data: { patientId: pid(i), medication: i % 2 === 0 ? 'Ceftriaxone 1g IV' : 'Paracetamol 500mg PO', dose: i % 2 === 0 ? '1g' : '500mg', administeredBy: 'Nurse Station A' } });
    }
  }
  if ((await prisma.bloodDonor.count()) === 0) {
    const groups = ['A+', 'O+', 'B+', 'AB+', 'O-'];
    for (let i = 0; i < 6; i++) {
      await prisma.bloodDonor.create({ data: { fullName: `Donor ${i + 1}`, bloodGroup: groups[i % groups.length], phone: `+880170100000${i}` } });
      await prisma.bloodUnit.create({ data: { bagCode: `BB-2026-0${i + 1}`, bloodGroup: groups[i % groups.length], component: i % 2 === 0 ? 'PRBC' : 'FFP', expiryDate: new Date(Date.now() + (20 + i * 5) * 86400000), status: 'AVAILABLE' } });
    }
  }
  if ((await prisma.dialysisSession.count()) === 0) {
    for (let i = 0; i < 5; i++) {
      await prisma.dialysisSession.create({ data: { patientId: pid(i), machineCode: `HD-0${i + 1}`, zone: i === 0 ? 'POSITIVE' : 'NEGATIVE', ktvValue: 1.3 + i * 0.05, notes: 'Tolerated well, no hypotension.' } });
    }
  }
  if ((await prisma.chemoProtocol.count()) === 0) {
    for (let i = 0; i < 4; i++) {
      await prisma.chemoProtocol.create({ data: { patientId: pid(i), regimen: i % 2 === 0 ? 'FOLFOX-6' : 'AC-T', cycle: i + 1, totalCycles: 6, toxicity: i % 2 === 0 ? 'Grade 1 Nausea' : 'None' } });
    }
  }
  if ((await prisma.pregnancyRecord.count()) === 0) {
    for (let i = 0; i < 4; i++) {
      const pr = await prisma.pregnancyRecord.create({
        data: { patientId: pid(i), lmpDate: new Date(Date.now() - 150 * 86400000), eddDate: new Date(Date.now() + 130 * 86400000), gravida: 1 + (i % 2), para: i % 2 },
      });
      await prisma.antenatalVisit.create({
        data: { pregnancyRecordId: pr.id, gestationWeeks: 20 + i * 2, weightKg: 62 + i, bloodPressure: '116/74', fetalHeartRate: 142 + i, notes: 'Normal fetal movement.' },
      });
    }
  }
  if ((await prisma.toothChart.count()) === 0) {
    for (const [tooth, cond, proc] of [[14, 'Caries', 'Composite Filling'], [19, 'Missing', 'Implant Consult'], [3, 'Healthy', 'Scaling'], [30, 'Fractured', 'Crown Prep']] as const) {
      await prisma.toothChart.create({ data: { patientId: pid(tooth), toothNumber: tooth, condition: cond, procedure: proc } });
    }
  }
  if ((await prisma.eyeRecord.count()) === 0) {
    for (let i = 0; i < 4; i++) {
      await prisma.eyeRecord.create({ data: { patientId: pid(i), vaRight: '6/6', vaLeft: i % 2 === 0 ? '6/9' : '6/6', iopRight: 14 + i, iopLeft: 15 + i, prescription: '-1.25 DS OS' } });
    }
  }
  if ((await prisma.physioSession.count()) === 0) {
    for (let i = 0; i < 4; i++) {
      await prisma.physioSession.create({ data: { patientId: pid(i), therapist: 'PT Karim', plan: 'Lumbar stabilization + ROM', outcome: 'Pain reduced 30%' } });
    }
  }
  if ((await prisma.dietOrder.count()) === 0) {
    for (let i = 0; i < 5; i++) {
      await prisma.dietOrder.create({ data: { patientId: pid(i), dietType: i % 2 === 0 ? 'Diabetic Low-Sodium' : 'High-Protein Soft', screening: 'MUST', notes: 'Monitor fluid intake.' } });
    }
  }
  if ((await prisma.endoscopyProcedure.count()) === 0) {
    for (let i = 0; i < 4; i++) {
      await prisma.endoscopyProcedure.create({ data: { patientId: pid(i), scopeCode: `ENDO-0${i + 1}`, procedure: i % 2 === 0 ? 'Upper GI Endoscopy' : 'Colonoscopy', findings: 'Mild gastritis; biopsy taken.' } });
    }
  }
  if ((await prisma.cardiologyStudy.count()) === 0) {
    for (const [i, t] of ['ECG', 'ECHO', 'STRESS', 'HOLTER', 'CATH'].entries()) {
      await prisma.cardiologyStudy.create({ data: { patientId: pid(i), studyType: t, findings: `${t} completed — normal sinus rhythm / preserved EF.` } });
    }
  }
  if ((await prisma.backupLog.count()) === 0) {
    await prisma.backupLog.create({ data: { fileName: 'hms-backup-initial.db', sizeBytes: 4194304, status: 'SUCCESS' } });
  }
  console.log('Phase 3 seed complete!');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
