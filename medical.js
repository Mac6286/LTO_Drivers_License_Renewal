const medicalFileLimit = 5 * 1024 * 1024;
const medicalFileTypes = ['application/pdf', 'image/png', 'image/jpeg'];

function medical() {
  const { medicalCertificate, medicalDraft, med } = activeRecord;
  const editing = Boolean(med && activeRecord.editMedicalCertificate);
  const values = medicalDraft ?? medicalCertificate;
  const back = editing ? btn('Cancel', 'cancelMedicalEdit()') :
    goBtn('Back', activeRecord.submitted ? 'tracking' : activeRecord.cdeExamResult?.score >= cdePassingScore ? 'exam' : 'dashboard');
  const saved = draftSaveStates.get(activeRecord) === 'saved';

  return `<section class="card renewal-panel medical-panel" aria-labelledby="medical-title">
    <div class="titleline medical-heading">
      <h1 id="medical-title">Medical certificate</h1>
      <span class="renewal-saved" id="medical-draft-status" role="status">${med ? 'Completed' : saved && medicalDraft ? 'Draft saved' : ''}</span>
    </div>
    ${med && !editing ? `<p>Your medical certificate details are saved in this browser.</p>
      ${medicalCertificate ? `${info('Clinic name', esc(medicalCertificate.clinic))}
        ${info('Date issued', esc(medicalCertificate.issued))}
        ${info('Certificate file', esc(medicalCertificate.fileName))}
        <p><button type="button" class="btn" onclick="downloadMedicalCertificate()">Download saved file</button></p>` : ''}
      <p class="error" id="medical-error" role="alert"></p>
      <div class="renewal-actions medical-complete-actions"><span class="medical-edit-action">${activeRecord.visit ? '' : btn('Update certificate details or file', 'editMedicalCertificate()')}</span><span class="medical-navigation-actions">${back}${btn('Continue', 'continueFromMedical()', true)}</span></div>` : `
      <p>${editing ? 'Update the clinic details or attach a replacement certificate.' : 'Get a medical certificate from an LTO-accredited clinic. Enter its details and attach the certificate file.'}</p>
      <form class="medical-form" oninput="saveMedicalDraft(event)" onsubmit="submitMedicalCertificate(event)">
        <label class="field">Clinic name
          <input name="clinic" required maxlength="120" placeholder="Enter the clinic name" autocomplete="off" value="${esc(values?.clinic)}">
        </label>
        <label class="field medical-date">Date the certificate was issued
          <input type="date" name="issued" required max="${manilaDate()}" value="${esc(values?.issued)}">
        </label>
        <div class="field">
          <label for="medical-file">Certificate file</label>
          <div class="medical-upload">
            <input type="file" id="medical-file" name="certificate" accept=".pdf,.png,.jpg,.jpeg,${medicalFileTypes.join(',')}" aria-describedby="medical-file-help"${editing ? '' : ' required'}>
            <small id="medical-file-help">${editing ? 'Leave this blank to keep the current file. ' : ''}PDF, PNG, or JPG, up to 5 MB.</small>
          </div>
        </div>
        <p class="error" id="medical-error" role="alert"></p>
        <div class="renewal-actions">${back}<button type="submit" class="btn primary">${editing ? 'Save changes' : 'Continue'}</button></div>
      </form>`}
  </section>`;
}

function editMedicalCertificate() {
  if (!activeRecord.med || activeRecord.visit) return;
  const previous = {
    medicalDraft: activeRecord.medicalDraft,
    editMedicalCertificate: activeRecord.editMedicalCertificate,
  };
  if (!activeRecord.editMedicalCertificate) {
    activeRecord.medicalDraft = {
      clinic: activeRecord.medicalCertificate?.clinic ?? '',
      issued: activeRecord.medicalCertificate?.issued ?? '',
    };
  }
  activeRecord.editMedicalCertificate = true;
  if (save()) go('medical');
  else {
    Object.assign(activeRecord, previous);
    updateRenewalTaskMonitor();
    $('payment-pdf-error').textContent = 'Your certificate could not be updated. Please try again.';
  }
}

function cancelMedicalEdit() {
  const destination = activeRecord.submitted ? 'tracking' : 'medical';
  const previous = {
    medicalDraft: activeRecord.medicalDraft,
    editMedicalCertificate: activeRecord.editMedicalCertificate,
  };
  delete activeRecord.medicalDraft;
  delete activeRecord.editMedicalCertificate;
  if (save()) go(destination);
  else {
    Object.assign(activeRecord, previous);
    updateRenewalTaskMonitor();
    $('medical-error').textContent = 'Your changes could not be cancelled. Please try again.';
  }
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
  const record = activeRecord;
  const editing = Boolean(record.med && record.editMedicalCertificate);
  const previous = {
    med: record.med,
    medicalCertificate: record.medicalCertificate,
    medicalDraft: record.medicalDraft,
    editMedicalCertificate: record.editMedicalCertificate,
  };
  if (!clinicName) {
    error.textContent = 'Enter the clinic name.';
    clinic.focus();
    return;
  }
  if ((!file?.size && !editing) || (file && (!file.size || file.size > medicalFileLimit || !/\.(pdf|png|jpe?g)$/i.test(file.name) ||
      (file.type && !medicalFileTypes.includes(file.type))))) {
    error.textContent = 'Choose a PDF, PNG, or JPG file up to 5 MB.';
    certificate.focus();
    return;
  }

  const key = editing && file ? storageKey + ':medical:' + crypto.randomUUID() : medicalFileKey();
  const details = {
    clinic: clinicName,
    issued: issued.value,
    fileName: file?.name ?? previous.medicalCertificate?.fileName,
    fileKey: file ? key : previous.medicalCertificate?.fileKey,
  };
  const inputs = [clinic, issued, certificate, submit];
  inputs.forEach(input => { input.disabled = true; });
  error.textContent = '';
  $('medical-draft-status').textContent = 'Saving certificate…';

  try {
    if (file) await renewalAttachment(key, file);
    if (activeRecord !== record) return;
    record.medicalCertificate = details;
    record.med = true;
    delete record.medicalDraft;
    delete record.editMedicalCertificate;
    if (!save()) {
      Object.assign(record, previous);
      updateRenewalTaskMonitor();
      throw new Error('Could not save certificate details');
    }
    if (form.isConnected) editing && record.submitted ? go('tracking') : continueFromMedical();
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
    const file = await renewalAttachment(activeRecord.medicalCertificate?.fileKey ?? medicalFileKey());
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
