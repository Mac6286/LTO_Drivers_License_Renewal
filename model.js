const STORAGE_KEY = 'renewalDeskManualEntry';
const stages=['Requirements','Documents and exam','Application','Appointment','Payment','Completion'];

function readStore(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}

let storageKey;
let db;
let activeRecord;
const draftSaveStates = new WeakMap();
function newRenewal() {
  return {
    stage: 0,
    checked: false,
    med: false,
    cde: false,
    lessons: [false, false],
    name: '',
    email: '',
    expires: '',
    licenseType: '',
    appointmentRegion: '',
    appointmentMunicipality: '',
    office: '',
    date: '',
    time: '',
    pay: 'Unpaid',
    submitted: false,
    visit: 0,
    updated: new Date().toISOString(),
  };
}
function useRenewalProfile(user) {
  storageKey = user ? STORAGE_KEY + ':' + user.id : null;
  db = storageKey ? readStore(storageKey) : {};
  const existingDraft = db.renewal;
  activeRecord = db.renewal ??= newRenewal();
  // A previous unfinished simulation has no confirmed payment to carry forward.
  if (['Pending', 'Failed'].includes(activeRecord.pay) ||
      (activeRecord.pay === 'At office' && !activeRecord.paymentTransaction?.slipNumber) ||
      (activeRecord.pay === 'Paid' && !activeRecord.paymentTransaction?.paidAt)) {
    Object.assign(activeRecord, { pay: 'Unpaid', submitted: false, stage: Math.min(activeRecord.stage, 4) });
    delete activeRecord.paymentTransaction;
  }
  if (existingDraft) draftSaveStates.set(activeRecord, 'saved');
}
useRenewalProfile(null);

function persist(record) {
  record.updated = new Date().toISOString();
  if (!storageKey || record !== activeRecord) return false;
  updateRenewalTaskMonitor();
  try {
    localStorage.setItem(storageKey, JSON.stringify(db));
    draftSaveStates.set(record, 'saved');
    return true;
  } catch {
    draftSaveStates.set(record, 'failed');
    return false;
  }
}
function save() { return persist(activeRecord); }

const expiryDate = () => activeRecord.expires;
const expiryLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const exp = () => expiryDate() ? expiryLabel.format(new Date(expiryDate() + 'T00:00:00Z')) : 'Not entered';
const cls = () => activeRecord.licenseType || 'Not selected';
const ref = () => activeRecord.applicationReference ?? 'Not assigned';
const manilaDateFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
});
const manilaDate = () => manilaDateFormatter.format(new Date());

function needsCdeExam(record = activeRecord) {
  // Previously submitted applications remain available for payment and receipt retrieval.
  return !record.cde && !record.submitted && record.pay !== 'Paid';
}

function needsLicenseEvidence(record = activeRecord) {
  return !record.licenseEvidence && !record.submitted && record.pay !== 'Paid';
}

function currentStep() {
  if (activeRecord.stage >= 2 && (needsLicenseEvidence() || needsCdeExam())) return 1;
  if (activeRecord.stage >= 3 && !activeRecord.submitted && activeRecord.pay !== 'Pending' &&
      activeRecord.pay !== 'Paid' && activeRecord.applicationDraft && !activeRecord.reviewed) return 2;
  const missingAppointment = !appointmentSelection().office || !activeRecord.date || !activeRecord.time || activeRecord.bookingConfirmed === false;
  if (activeRecord.stage === 4 && (activeRecord.pay === 'Unpaid' || activeRecord.pay === 'Failed') && missingAppointment) return 3;
  return activeRecord.stage;
}

function next() {
  const step = currentStep();
  if (step === 1 && needsLicenseEvidence()) return 'license';
  if (step === 1 && needsCdeExam()) return 'exam';
  if (step === 2 && activeRecord.applicationReady && !activeRecord.reviewed) return 'application-review';
  if (step >= 4 && ['Pending', 'At office', 'Paid'].includes(activeRecord.pay)) return 'tracking';
  return ['requirements', 'requirements', 'application', 'appointment', 'payment', 'tracking'][step] || 'dashboard';
}

function advance(step, route) {
  activeRecord.stage = Math.max(activeRecord.stage, step);
  save();
  go(route);
}

