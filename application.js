const applicationFields = {
  driver: 'Full name on your license',
  birthDate: 'Date of birth',
  address: 'Current address',
  mobile: 'Mobile number',
  email: 'Email address',
  licenseType: 'License type',
  expires: 'License expiry date',
  licenseNumber: 'Driver’s license number',
};
const birthDateStart = '1900-01-01';
const applicationDateLabel = new Intl.DateTimeFormat('en-PH', { dateStyle: 'long', timeZone: 'UTC' });

function applicationValues() {
  return activeRecord.applicationDraft ?? Object.fromEntries(
    Object.keys(applicationFields).map(key => [key, ''])
  );
}

function application() {
  const values = applicationValues();
  const field = (key, attributes, hint = '') => `
    <label class="field">${applicationFields[key]}
      <input id="application-${key}" name="${key}" required ${attributes} value="${esc(values[key])}"${hint ? ` aria-describedby="hint-${key}"` : ''}>
      ${hint ? `<small id="hint-${key}">${hint}</small>` : ''}
    </label>`;
  return `<section class="card renewal-panel application-panel">
    <div class="titleline application-heading">
      <h1>Driver’s license renewal application</h1>
      <span class="renewal-saved" id="application-draft-status" role="status">${activeRecord.applicationDraft && draftSaveStates.get(activeRecord) === 'saved' ? 'Draft saved' : ''}</span>
    </div>
    <p>Enter the details from your current license and review them on the next page.</p>
    <form oninput="saveApplicationDraft(this); updateMobileNumberHint(this.elements.mobile)" onsubmit="openApplicationReview(event)" autocomplete="off">
      <fieldset class="application-group">
        <legend>Your details</legend>
        <div class="application-grid">
          ${field('driver', 'maxlength="100" placeholder="Enter your full name"')}
          ${field('birthDate', `type="date" min="${birthDateStart}" max="${manilaDate()}"`)}
        </div>
        ${field('address', 'maxlength="180" placeholder="Enter your current address"', 'Include your street, barangay, city or municipality, and province or Metro Manila.')}
        <div class="application-grid">
          ${field('mobile', 'type="tel" maxlength="20" placeholder="Enter your mobile number"', 'Use 11 digits starting with 09 or +63 followed by 10 digits.')}
          ${field('email', 'type="email" maxlength="254" placeholder="Enter your email address"')}
        </div>
      </fieldset>
      <fieldset class="application-group">
        <legend>Your current license</legend>
        ${field('licenseNumber', 'maxlength="40" placeholder="Enter your license number"', 'Enter the number printed on your license.')}
        <label class="field">License type
          <select name="licenseType" required>
            <option value="">Select your license type</option>
            ${['Non-professional', 'Professional'].map(type =>
              `<option value="${type}"${values.licenseType === type ? ' selected' : ''}>${type}</option>`).join('')}
          </select>
        </label>
        ${field('expires', 'type="date"', 'Use the expiry date printed on your license.')}
      </fieldset>
      <p class="error" id="application-error" role="alert" tabindex="-1"></p>
      <div class="renewal-actions">
        ${goBtn('Back', 'medical')}
        <button type="submit" class="btn primary">Review application</button>
      </div>
    </form>
  </section>`;
}

function readApplicationForm(form) {
  return Object.fromEntries(Object.keys(applicationFields).map(key => [key, form.elements[key].value]));
}

function updateMobileNumberHint(input) {
  const hint = $('hint-mobile');
  if (!hint) return;
  const value = input.value.replace(/[\s()-]/g, '');
  const digits = value.replace(/\D/g, '').length;
  const extraDigits = value.startsWith('09') && digits > 11 || value.startsWith('+63') && digits > 12;
  hint.textContent = extraDigits
    ? 'This number has extra digits. Use 11 digits starting with 09 or +63 followed by 10 digits.'
    : 'Use 11 digits starting with 09 or +63 followed by 10 digits.';
  hint.classList.toggle('mobile-number-warning', extraDigits);
}

function saveApplicationDraft(form) {
  const draft = readApplicationForm(form);
  const previous = applicationValues();
  if (!Object.keys(applicationFields).some(key => draft[key] !== previous[key])) return;
  activeRecord.applicationDraft = draft;
  activeRecord.applicationReady = false;
  activeRecord.reviewed = false;
  $('application-draft-status').textContent = save() ? 'Draft saved' : 'Draft could not be saved';
  $('application-error').textContent = '';
}

function applicationIssue(values) {
  for (const [key, label] of Object.entries(applicationFields)) {
    if (!values[key]) return [key, 'Fill in ' + label.toLowerCase() + '.'];
  }
  if (values.birthDate < birthDateStart || values.birthDate > manilaDate()) {
    return ['birthDate', 'Enter a valid date of birth.'];
  }
  const mobile = values.mobile.replace(/[\s()-]/g, '');
  if (/^(?:09\d{10,}|\+639\d{10,})$/.test(mobile)) {
    return ['mobile', 'This number has extra digits. Use 11 digits starting with 09 or +63 followed by 10 digits.'];
  }
  if (!/^(?:09\d{9}|\+639\d{9})$/.test(mobile)) {
    return ['mobile', 'Enter a Philippine mobile number starting with 09 or +63.'];
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    return ['email', 'Enter a valid email address.'];
  }
  if (!/^[A-Z0-9][A-Z0-9 -]{2,39}$/.test(values.licenseNumber)) {
    return ['licenseNumber', 'Enter the license number printed on your card.'];
  }
  if (!['Non-professional', 'Professional'].includes(values.licenseType)) {
    return ['licenseType', 'Select the license type printed on your card.'];
  }
}

function openApplicationReview(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const draft = readApplicationForm(form);
  for (const key of Object.keys(draft)) draft[key] = draft[key].trim();
  draft.licenseNumber = draft.licenseNumber.toUpperCase();

  const issue = applicationIssue(draft);
  if (issue) {
    const [key, message] = issue;
    $('application-error').textContent = message;
    form.elements[key].focus();
    return;
  }
  activeRecord.applicationDraft = draft;
  activeRecord.applicationReady = true;
  activeRecord.reviewed = false;
  if (save()) go('application-review');
  else {
    activeRecord.applicationReady = false;
    showApplicationSaveError();
  }
}

function applicationReview() {
  const details = activeRecord.applicationDraft;
  const medical = activeRecord.medicalCertificate;
  return `<section class="card renewal-panel application-panel">
    <h1>Review your application</h1>
    <p>Check your details before booking an appointment. Select Edit details if you need to make a correction.</p>
    <section class="application-group" aria-labelledby="review-personal">
      <h2 id="review-personal">Your details</h2>
      ${info(applicationFields.driver, esc(details.driver))}
      ${info(applicationFields.birthDate, applicationDateLabel.format(new Date(details.birthDate)))}
      ${info(applicationFields.address, esc(details.address))}
      ${info(applicationFields.mobile, esc(details.mobile))}
      ${info(applicationFields.email, esc(details.email))}
    </section>
    <section class="application-group" aria-labelledby="review-license">
      <h2 id="review-license">Your current license</h2>
      ${info(applicationFields.licenseNumber, esc(details.licenseNumber))}
      ${info(applicationFields.licenseType, esc(details.licenseType))}
      ${info(applicationFields.expires, applicationDateLabel.format(new Date(details.expires)))}
    </section>
    <section class="application-group" aria-labelledby="review-requirements">
      <h2 id="review-requirements">Completed requirements</h2>
      ${requirementChecklist().filter(([, complete]) => complete).map(([title]) => info(title, badge('Completed', 'ok'))).join('')}
      ${medical ? info('Clinic', esc(medical.clinic)) + info('Certificate issued', esc(medical.issued)) : ''}
    </section>
    <form onsubmit="confirmApplication(event)">
      <label class="check">
        <input type="checkbox" required name="confirm">
        I checked my details and they are correct.
      </label>
      <p class="error" id="application-error" role="alert" tabindex="-1"></p>
      <div class="renewal-actions">
        ${goBtn('Edit details', 'application')}
        <button type="submit" class="btn primary">Continue to appointment</button>
      </div>
    </form>
  </section>`;
}

function showApplicationSaveError() {
  const error = $('application-error');
  error.textContent = 'Your application could not be saved in this browser. Please try again.';
  error.focus();
}

function confirmApplication(event) {
  event.preventDefault();
  if (!event.currentTarget.elements.confirm.checked || !activeRecord.applicationReady) return;
  const { stage, name, email, expires, licenseType, reviewed } = activeRecord;
  activeRecord.stage = Math.max(stage, 3);
  activeRecord.name = activeRecord.applicationDraft.driver;
  activeRecord.email = activeRecord.applicationDraft.email;
  activeRecord.expires = activeRecord.applicationDraft.expires;
  activeRecord.licenseType = activeRecord.applicationDraft.licenseType;
  activeRecord.reviewed = true;
  if (save()) go('appointment');
  else {
    Object.assign(activeRecord, { stage, name, email, expires, licenseType, reviewed });
    updateRenewalTaskMonitor();
    showApplicationSaveError();
  }
}
