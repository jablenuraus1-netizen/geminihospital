import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';

// Safe allowlist mapping URL resource key -> Prisma delegate name
const MODEL_MAP: Record<string, string> = {
  icuRecords: 'iCURecord',
  ventilatorLogs: 'ventilatorLog',
  nursingCarePlans: 'nursingCarePlan',
  marRecords: 'mARRecord',
  bloodDonors: 'bloodDonor',
  bloodUnits: 'bloodUnit',
  crossmatches: 'crossmatch',
  dialysisSessions: 'dialysisSession',
  chemoProtocols: 'chemoProtocol',
  pregnancyRecords: 'pregnancyRecord',
  antenatalVisits: 'antenatalVisit',
  toothCharts: 'toothChart',
  eyeRecords: 'eyeRecord',
  physioSessions: 'physioSession',
  dietOrders: 'dietOrder',
  endoscopyProcedures: 'endoscopyProcedure',
  cardiologyStudies: 'cardiologyStudy',
  qcSamples: 'qCSample',
  cssdCycles: 'cSSDCycle',
  instrumentSets: 'instrumentSet',
  infectionSurveillance: 'infectionSurveillance',
  biomedicalAssets: 'biomedicalAsset',
  drgCodes: 'dRGCode',
  mortuary: 'mortuary',
  housekeepingTasks: 'housekeepingTask',
  linenInventory: 'linenInventory',
  visitorLogs: 'visitorLog',
  facilityWorkOrders: 'facilityWorkOrder',
  vehicles: 'vehicle',
  cafeteriaMenu: 'cafeteriaMenu',
  parkingSlots: 'parkingSlot',
  budgets: 'budget',
  fixedAssets: 'fixedAsset',
  taxFilings: 'taxFiling',
  payerContracts: 'payerContract',
  qualityIndicators: 'qualityIndicator',
  qualityAudits: 'qualityAudit',
  capas: 'cAPA',
  incidents: 'incident',
  consents: 'consent',
  grievances: 'grievance',
  feedback: 'feedback',
  clinicalAudits: 'clinicalAudit',
  integrationEndpoints: 'integrationEndpoint',
  hl7Messages: 'hL7Message',
  fhirResources: 'fHIRResource',
  mpiMatches: 'mPI_Match',
  documents: 'document',
  deviceFeeds: 'deviceFeed',
  leads: 'lead',
  campaigns: 'campaign',
  referrals: 'referral',
  healthPackages: 'healthPackage',
  recruitments: 'recruitment',
  trainingRecords: 'trainingRecord',
  credentials: 'credential',
  privileges: 'privilege',
  branches: 'branch',
  drDrills: 'disasterRecoveryDrill',
};

const INT_FIELDS = new Set([
  'sofaScore', 'news2Score', 'tidalVolume', 'cycle', 'totalCycles',
  'gravida', 'para', 'gestationWeeks', 'fetalHeartRate', 'toothNumber',
  'parLevel', 'inStock', 'soiled', 'fiscalYear', 'rating', 'npsScore',
  'sampleSize', 'reach', 'vacancies', 'applicants', 'rtoMinutes', 'rpoMinutes',
]);

const FLOAT_FIELDS = new Set([
  'fio2', 'peep', 'ktvValue', 'weightKg', 'iopRight', 'iopLeft',
  'result', 'expected', 'weight', 'price', 'allocated', 'spent',
  'purchaseCost', 'depreciation', 'amount', 'target', 'actual',
  'score', 'compliance', 'confidence',
]);

const BOOL_FIELDS = new Set([
  'indicatorOk', 'isolated', 'available', 'isActive', 'legalHold',
  'verified', 'passed', 'isMain',
]);

const DATE_FIELDS = new Set([
  'dateOfDeath', 'releasedAt', 'nextCalibration', 'expiryDate',
  'lmpDate', 'eddDate', 'lastDonated', 'purchaseDate', 'validFrom',
  'validUntil', 'dueDate', 'closingDate',
]);

function coercePayload(raw: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (['id', 'createdAt', 'updatedAt'].includes(k)) continue;
    if (v === '' || v === undefined) continue;
    if (BOOL_FIELDS.has(k)) out[k] = v === true || v === 'true';
    else if (INT_FIELDS.has(k)) out[k] = Number.parseInt(String(v), 10);
    else if (FLOAT_FIELDS.has(k)) out[k] = Number.parseFloat(String(v));
    else if (DATE_FIELDS.has(k)) out[k] = new Date(String(v));
    else out[k] = v;
  }
  return out;
}

const router = Router();
router.use(authenticate);

function getDelegate(resource: string) {
  const name = MODEL_MAP[resource];
  if (!name) return null;
  return { name, delegate: (prisma as unknown as Record<string, any>)[name] };
}

router.get('/:resource', async (req, res) => {
  const entry = getDelegate(String(req.params.resource));
  if (!entry) return fail(res, `Unknown resource: ${String(req.params.resource)}`, 404);
  try {
    const rows = await entry.delegate.findMany({ take: 100 });
    return ok(res, rows);
  } catch (err) {
    return fail(res, err instanceof Error ? err.message : 'Failed to list records', 400);
  }
});

router.post('/:resource', async (req: AuthRequest, res) => {
  const entry = getDelegate(String(req.params.resource));
  if (!entry) return fail(res, `Unknown resource: ${String(req.params.resource)}`, 404);
  try {
    const data = coercePayload(req.body ?? {});
    const created = await entry.delegate.create({ data });
    await writeAudit(req, 'CREATE', entry.name, created.id, null, created);
    return ok(res, created, 201);
  } catch (err) {
    return fail(res, err instanceof Error ? err.message : 'Failed to create record', 400);
  }
});

router.patch('/:resource/:id', async (req: AuthRequest, res) => {
  const entry = getDelegate(String(req.params.resource));
  if (!entry) return fail(res, `Unknown resource: ${String(req.params.resource)}`, 404);
  try {
    const data = coercePayload(req.body ?? {});
    const before = await entry.delegate.findUnique({ where: { id: String(req.params.id) } });
    if (!before) return fail(res, 'Record not found', 404);
    const updated = await entry.delegate.update({ where: { id: String(req.params.id) }, data });
    await writeAudit(req, 'UPDATE', entry.name, updated.id, before, updated);
    return ok(res, updated);
  } catch (err) {
    return fail(res, err instanceof Error ? err.message : 'Failed to update record', 400);
  }
});

router.delete('/:resource/:id', async (req: AuthRequest, res) => {
  const entry = getDelegate(String(req.params.resource));
  if (!entry) return fail(res, `Unknown resource: ${String(req.params.resource)}`, 404);
  try {
    const before = await entry.delegate.findUnique({ where: { id: String(req.params.id) } });
    if (!before) return fail(res, 'Record not found', 404);
    await entry.delegate.delete({ where: { id: String(req.params.id) } });
    await writeAudit(req, 'DELETE', entry.name, String(req.params.id), before, null);
    return ok(res, { deleted: true });
  } catch (err) {
    return fail(res, err instanceof Error ? err.message : 'Failed to delete record', 400);
  }
});

export default router;
