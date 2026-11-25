const SCENARIO = Object.freeze({
  STANDARD: 0,
  EDUCATION: 1,
  MEDICAL: 2,
  EXAMINATIONS: 3,
  PAYMENT_RECOVERY: 4,
  REORIENTATION: 5,
  VIOLATION: 6,
  ADVANCE: 7,
});
const STORAGE_KEY = 'renewalDeskV1';
const names=['Standard renewal','CDE required','Medical verification issue','Expired license · examinations','Payment recovery','Demerit points · reorientation','Unsettled violation','Advance renewal'];
const people=['Juan Dela Cruz','Ana Reyes','Mika Santos','Paolo Ramos','Lina Garcia','Carlo Lim','Lea Flores','Mara Cruz'];
const stages=['Eligibility','Requirements','Application','Appointment','Payment','Completion'];

function readStore() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

const db = readStore();
db.records ??= {};
let scenarioIndex = db.active ?? SCENARIO.STANDARD;
let activeRecord;
let busy = false;
function seed(index) {
  const recoveringPayment = index === SCENARIO.PAYMENT_RECOVERY;
  return {
    stage: recoveringPayment ? 4 : 0,
    checked: recoveringPayment,
    med: index !== SCENARIO.MEDICAL,
    cde: false,
    extra: false,
    cleared: false,
    lessons: [false, false],
    name: people[index],
    email: 'driver' + (index + 1) + '@example.test',
    office: recoveringPayment ? 'Quezon City' : '',
    date: recoveringPayment ? '2026-12-10' : '',
    time: recoveringPayment ? '10:00 AM' : '',
    pay: recoveringPayment ? 'Pending' : 'Unpaid',
    submitted: recoveringPayment,
    visit: 0,
    updated: new Date().toISOString(),
  };
}
function loadRecord() {
  activeRecord = db.records[scenarioIndex] ??= seed(scenarioIndex);
}
loadRecord();
function persist(record) {
  record.updated = new Date().toISOString();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); }
  catch { /* Keep this session usable when browser storage is disabled. */ }
}
function save() { persist(activeRecord); }

const exp=()=>scenarioIndex === SCENARIO.EXAMINATIONS?'15 March 2023':scenarioIndex === SCENARIO.ADVANCE?'18 August 2027':'18 December 2026';
const cls=()=>scenarioIndex === SCENARIO.REORIENTATION?'Professional':'Non-professional';
const ref=()=>'DEMO-RN-260'+(101+scenarioIndex);
function currentStep() {
  const missingAppointment = !activeRecord.office || !activeRecord.date || !activeRecord.time || activeRecord.bookingConfirmed === false;
  if (activeRecord.stage === 4 && (activeRecord.pay === 'Unpaid' || activeRecord.pay === 'Failed') && missingAppointment) return 3;
  return activeRecord.stage;
}

function next() {
  return ['eligibility', 'requirements', 'application', 'appointment', 'payment', 'confirmation'][currentStep()] || 'dashboard';
}

const reasons=['Your demonstration record is eligible for standard renewal.','Your fictional record requires Comprehensive Driver’s Education (CDE).','Your medical certificate is awaiting clinic verification.','Your license expired more than two years ago. Use the renewal-with-examination procedure, including theoretical and practical examinations.','Your application is submitted. Reconcile the pending transaction before continuing.','Your fictional record has six demerit points. A Driver’s Reorientation Course is required.','An unsettled violation blocks this renewal until clearance is recorded.','Your fictional advance-renewal record requires supporting travel documents.'];

function advance(step, route) {
  activeRecord.stage = Math.max(activeRecord.stage, step);
  save();
  go(route);
}

const delay=()=>new Promise(r=>setTimeout(r,450));
