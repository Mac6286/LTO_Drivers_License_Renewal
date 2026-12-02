const replacementGuide = 'https://www.lto.gov.ph/wp-content/uploads/2024/05/LTO_CC_05-30-2024.pdf';
const licensePortal = 'https://portal.lto.gov.ph/ords/f?p=1200:HOME';
const licenseFileLimit = 5 * 1024 * 1024;
const cardFileTypes = ['image/jpeg', 'image/png'];
const affidavitFileTypes = [...cardFileTypes, 'application/pdf'];

function licenseUploadField(name, label, affidavit = false) {
  const accepts = (affidavit ? affidavitFileTypes : cardFileTypes).join(',');
  const formats = affidavit ? 'PDF, JPG, or PNG' : 'JPG or PNG';
  return `<div class="field">
    <label for="license-${name}">${label}</label>
    <div class="medical-upload">
      <input id="license-${name}" name="${name}" type="file" accept="${accepts}" aria-describedby="license-${name}-help">
      <small id="license-${name}-help">${formats}, up to 5 MB.</small>
    </div>
  </div>`;
}

function driverLicense() {
  const evidence = activeRecord.licenseEvidence;
  return `<section class="card renewal-panel" aria-labelledby="license-title">
    <h1 id="license-title">Driver’s license documents</h1>
    <p>Upload the required license images or Affidavit of Loss. Files are stored in this browser and are not sent to LTO.</p>
    ${evidence ? `<div role="status">${note(evidence.kind === 'lost'
      ? 'Affidavit of Loss saved and duplicate application recorded.'
      : 'Front and back of the license saved.')}
      <small class="saved-file-list">Saved files: ${evidence.names.map(esc).join(', ')}</small></div>` : ''}
    <form id="license-form" onsubmit="saveLicenseEvidence(event)">
      <fieldset class="appointment-choices">
        <legend>Do you have your current license card?</legend>
        <div class="appointment-slots">
          <label class="appointment-slot"><input type="radio" name="licenseKind" required value="card"${evidence?.kind === 'card' ? ' checked' : ''} onchange="showLicenseFields(this.form)">I have my license card</label>
          <label class="appointment-slot"><input type="radio" name="licenseKind" required value="lost"${evidence?.kind === 'lost' ? ' checked' : ''} onchange="showLicenseFields(this.form)">My license is lost</label>
        </div>
      </fieldset>
      <div id="license-card-fields"${evidence?.kind !== 'card' ? ' hidden' : ''}>
        ${licenseUploadField('front', 'Front of your license card')}
        ${licenseUploadField('back', 'Back of your license card')}
      </div>
      <div id="license-lost-fields"${evidence?.kind !== 'lost' ? ' hidden' : ''}>
        <p>To apply for a duplicate license, prepare the original Affidavit of Loss, a completed application form, and a valid ID with photo and signature. Bring the original ID and a photocopy.</p>
        <p><a class="link" href="${replacementGuide}" target="_blank" rel="noopener">View the LTO duplicate license checklist</a> · <a class="link" href="${licensePortal}" target="_blank" rel="noopener">Open the official LTO portal</a></p>
        ${licenseUploadField('affidavit', 'Affidavit of Loss', true)}
        <label class="check duplicate-license-check"><input type="checkbox" name="duplicateApplied"${evidence?.kind === 'lost' ? ' checked' : ''}>I’ve applied for a duplicate license.</label>
        <p>Your confirmation is stored in this browser. Apply for the duplicate through LTO.</p>
      </div>
      <p id="license-error" class="error" role="alert" tabindex="-1"></p>
      <div class="renewal-actions">
        ${goBtn(activeRecord.submitted ? 'Cancel' : 'Back', activeRecord.submitted ? 'tracking' : 'requirements')}
        <button type="submit" class="btn primary">Continue to CDE exam</button>
      </div>
    </form>
  </section>`;
}

function showLicenseFields(form) {
  const lost = form.elements.licenseKind.value === 'lost';
  $('license-card-fields').hidden = form.elements.licenseKind.value !== 'card';
  $('license-lost-fields').hidden = !lost;
  $('license-error').textContent = '';
}

async function saveLicenseEvidence(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled || !storageKey) return;
  const record = activeRecord;
  const previous = record.licenseEvidence;
  const kind = form.elements.licenseKind.value;
  const lost = kind === 'lost';
  const fields = lost ? ['affidavit'] : ['front', 'back'];
  const files = fields.map(name => form.elements[name].files[0]);
  const types = lost ? affidavitFileTypes : cardFileTypes;
  const error = $('license-error');
  if (!['card', 'lost'].includes(kind)) return;
  if (lost && !form.elements.duplicateApplied.checked) {
    error.textContent = 'Apply for a duplicate license before continuing.';
    error.focus();
    return;
  }
  if (previous?.kind === kind && files.every(file => !file)) return go(record.submitted ? 'tracking' : 'exam');
  if (!files.every(file => file?.size && file.size <= licenseFileLimit && types.includes(file.type))) {
    error.textContent = lost ? 'Upload an Affidavit of Loss as a PDF, JPG, or PNG up to 5 MB.' :
      'Upload a JPG or PNG of each side of your license card. Each file must be 5 MB or smaller.';
    error.focus();
    return;
  }

  const key = storageKey + ':license:' + crypto.randomUUID();
  button.disabled = true;
  error.textContent = '';
  try {
    await renewalAttachment(key, files);
    if (activeRecord !== record) return;
    record.licenseEvidence = { kind, key, names: files.map(file => file.name) };
    if (!save()) {
      record.licenseEvidence = previous;
      updateRenewalTaskMonitor();
      throw new Error('Could not save license details');
    }
    if (form.isConnected) go(record.submitted ? 'tracking' : 'exam');
  } catch {
    if (form.isConnected) {
      error.textContent = 'Your documents could not be saved. Try again in this browser.';
      error.focus();
    }
  } finally {
    button.disabled = false;
  }
}
