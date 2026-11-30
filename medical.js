const medicalFileLimit = 5 * 1024 * 1024;
const medicalFileTypes = ['application/pdf', 'image/png', 'image/jpeg'];

function medical() {
  const { medicalCertificate, medicalDraft, med } = activeRecord;
  const back = goBtn('Back', activeRecord.cdeExamResult?.score >= cdePassingScore ? 'exam' : 'dashboard');
  const saved = draftSaveStates.get(activeRecord) === 'saved';

  return `<section class="card renewal-panel medical-panel" aria-labelledby="medical-title">
    <div class="titleline medical-heading">
      <h1 id="medical-title">Medical certificate</h1>
      <span class="renewal-saved" id="medical-draft-status" role="status">${med ? 'Completed' : saved && medicalDraft ? 'Draft saved' : ''}</span>
    </div>
    ${med ? `<p>Your sample medical certificate is on file.</p>
      ${medicalCertificate ? `${info('Clinic name', esc(medicalCertificate.clinic))}
        ${info('Date issued', esc(medicalCertificate.issued))}
        ${info('Certificate file', esc(medicalCertificate.fileName))}
        <p><button type="button" class="btn" onclick="downloadMedicalCertificate()">Download saved file</button></p>` : ''}
      <p class="error" id="medical-error" role="alert"></p>
      <div class="renewal-actions">${back}${btn('Continue', 'continueFromMedical()', true)}</div>` : `
      <p>Get a medical certificate from an LTO-accredited clinic. Use a sample file for this demo.</p>
      <form class="medical-form" oninput="saveMedicalDraft(event)" onsubmit="submitMedicalCertificate(event)">
        <label class="field">Clinic name
          <input name="clinic" required maxlength="120" placeholder="Enter the clinic name" autocomplete="off" value="${esc(medicalDraft?.clinic)}">
        </label>
        <label class="field medical-date">Date the certificate was issued
          <input type="date" name="issued" required max="${manilaDate()}" value="${esc(medicalDraft?.issued)}">
        </label>
        <div class="field">
          <label for="medical-file">Certificate file</label>
          <div class="medical-upload">
            <input type="file" id="medical-file" name="certificate" accept=".pdf,.png,.jpg,.jpeg,${medicalFileTypes.join(',')}" aria-describedby="medical-file-help" required>
            <small id="medical-file-help">PDF, PNG, or JPG, up to 5 MB. The file is saved in this browser when you continue.</small>
          </div>
        </div>
        <p class="error" id="medical-error" role="alert"></p>
        <div class="renewal-actions">${back}<button type="submit" class="btn primary">Continue</button></div>
      </form>`}
  </section>`;
}

function saveMedicalDraft(event) {
  if (!['clinic', 'issued'].includes(event.target.name)) return;
  const { clinic, issued } = event.currentTarget.elements;
  activeRecord.medicalDraft = { clinic: clinic.value, issued: issued.value };
  $('medical-draft-status').textContent = save() ? 'Draft saved' : 'Draft could not be saved';
}

function renewalAttachment(key, file) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('renewalDeskAttachments', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('medical');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('medical', file ? 'readwrite' : 'readonly');
      const certificates = transaction.objectStore('medical');
      const operation = file ? certificates.put(file, key) : certificates.get(key);
      transaction.oncomplete = () => {
        database.close();
        resolve(operation.result);
      };
      transaction.onabort = () => {
        database.close();
        reject(transaction.error);
      };
    };
  });
}

async function submitMedicalCertificate(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  if (submit.disabled) return;

  const { clinic, issued, certificate } = form.elements;
  const error = $('medical-error');
  const file = certificate.files[0];
  const clinicName = clinic.value.trim();
  if (!clinicName) {
    error.textContent = 'Enter the clinic name.';
    clinic.focus();
    return;
  }
  if (!file?.size || file.size > medicalFileLimit || !/\.(pdf|png|jpe?g)$/i.test(file.name) ||
      (file.type && !medicalFileTypes.includes(file.type))) {
    error.textContent = 'Choose a PDF, PNG, or JPG file up to 5 MB.';
    certificate.focus();
    return;
  }

  const record = activeRecord;
  const key = medicalFileKey();
  const details = { clinic: clinicName, issued: issued.value, fileName: file.name };
  const inputs = [clinic, issued, certificate, submit];
  inputs.forEach(input => { input.disabled = true; });
  error.textContent = '';
  $('medical-draft-status').textContent = 'Saving certificate…';

  try {
    await renewalAttachment(key, file);
    if (activeRecord !== record) return;
    const draft = record.medicalDraft;
    record.medicalCertificate = details;
    record.med = true;
    delete record.medicalDraft;
    if (!save()) {
      record.med = false;
      delete record.medicalCertificate;
      record.medicalDraft = draft;
      updateRenewalTaskMonitor();
      throw new Error('Could not save certificate details');
    }
    if (form.isConnected) continueFromMedical();
  } catch {
    if (form.isConnected) {
      $('medical-draft-status').textContent = '';
      error.textContent = 'Your certificate could not be saved in this browser. Please try again.';
    }
  } finally {
    inputs.forEach(input => { input.disabled = false; });
  }
}

function continueFromMedical() {
  if (requirementChecklist().every(([, complete]) => complete)) advance(2, 'application');
  else go('requirements');
}

async function downloadMedicalCertificate() {
  const error = $('medical-error');
  error.textContent = '';
  try {
    const file = await renewalAttachment(medicalFileKey());
    if (!error.isConnected) return;
    if (!file) throw new Error('File missing');
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    if (error.isConnected) error.textContent = 'The saved file is unavailable in this browser.';
  }
}

function medicalFileKey() {
  return storageKey + ':' + (activeRecord.medicalFileSlot ?? 'renewal');
}
