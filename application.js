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
const applicationFieldHints = {
  birthDate: 'Enter the date of birth printed on your records. You must be at least 16 years old.',
  address: 'Include your street, barangay, city or municipality, and province or Metro Manila.',
  mobile: 'Use 11 digits starting with 09 or +63 followed by 10 digits.',
  email: 'Enter a valid email address.',
  licenseNumber: 'Enter the license number printed on your card.',
  expires: 'Enter the expiry date printed on your license.',
};

function applicationValues() {
  return activeRecord.applicationEditDraft ?? activeRecord.applicationDraft ?? Object.fromEntries(
    Object.keys(applicationFields).map(key => [key, ''])
  );
}

function latestEligibleBirthDate() {
  const [year, month, day] = manilaDate().split('-').map(Number);
  const birthYear = year - 16;
  const lastDay = new Date(Date.UTC(birthYear, month, 0)).getUTCDate();
  return new Date(Date.UTC(birthYear, month - 1, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

function application() {
  const values = applicationValues();
  const field = (key, attributes, hint = '') => {
    const issue = hint && applicationFieldIssue(key, values[key]);
    return `
    <label class="field">${applicationFields[key]}
      <input id="application-${key}" name="${key}" required ${attributes} value="${esc(values[key])}"${hint ? ` aria-describedby="hint-${key}"` : ''}${issue ? ' aria-invalid="true"' : ''}>
      ${hint ? `<small id="hint-${key}" class="${issue ? 'application-field-warning' : ''}" aria-live="polite">${issue ?? hint}</small>` : ''}
    </label>`;
  };
  return `<section class="card renewal-panel application-panel">
    <div class="titleline application-heading">
      <h1>Driver’s license renewal application</h1>
      <span class="renewal-saved" id="application-draft-status" role="status">${activeRecord.applicationDraft && draftSaveStates.get(activeRecord) === 'saved' ? 'Draft saved' : ''}</span>
    </div>
    <p>${activeRecord.submitted ? 'Update your details and review the changes before saving.' : 'Enter the details from your current license and review them on the next page.'}</p>
    <form oninput="saveApplicationDraft(this); updateApplicationFieldHint(event.target)" onsubmit="openApplicationReview(event)" autocomplete="off">
      <fieldset class="application-group">
        <legend>Your details</legend>
        <div class="application-grid">
          ${field('driver', 'maxlength="100" placeholder="Enter your full name"')}
          ${field('birthDate', `type="date" min="${birthDateStart}" max="${latestEligibleBirthDate()}"`, applicationFieldHints.birthDate)}
        </div>
        ${field('address', 'maxlength="180" placeholder="Enter your current address"', applicationFieldHints.address)}
        <div class="application-grid">
          ${field('mobile', 'type="tel" maxlength="20" placeholder="Enter your mobile number"', applicationFieldHints.mobile)}
          ${field('email', 'type="email" maxlength="254" placeholder="Enter your email address"', applicationFieldHints.email)}
        </div>
      </fieldset>
      <fieldset class="application-group">
        <legend>Your current license</legend>
        ${field('licenseNumber', 'maxlength="40" placeholder="Enter your license number"', applicationFieldHints.licenseNumber)}
        <label class="field">License type
          <select name="licenseType" required>
            <option value="">Select your license type</option>
            ${['Non-professional', 'Professional'].map(type =>
              `<option value="${type}"${values.licenseType === type ? ' selected' : ''}>${type}</option>`).join('')}
          </select>
        </label>
        ${field('expires', 'type="date"', applicationFieldHints.expires)}
      </fieldset>
      <p class="error" id="application-error" role="alert" tabindex="-1"></p>
      <div class="renewal-actions">
        ${activeRecord.submitted ? btn('Cancel', 'cancelApplicationEdit()') : goBtn('Back', 'medical')}
        <button type="submit" class="btn primary">${activeRecord.submitted ? 'Review changes' : 'Review application'}</button>
      </div>
    </form>
  </section>`;
}

function readApplicationForm(form) {
  return Object.fromEntries(Object.keys(applicationFields).map(key => [key, form.elements[key].value]));
}

function startApplicationEdit() {
  if (!activeRecord.submitted || activeRecord.visit) return;
  const previous = activeRecord.applicationEditDraft;
  activeRecord.applicationEditDraft = { ...(previous ?? activeRecord.applicationDraft) };
  if (save()) go('application');
  else {
    if (previous) activeRecord.applicationEditDraft = previous;
    else delete activeRecord.applicationEditDraft;
    updateRenewalTaskMonitor();
    $('payment-pdf-error').textContent = 'Your application could not be opened for editing. Please try again.';
  }
}

function cancelApplicationEdit() {
  if (!activeRecord.submitted) return;
  const previous = {
    applicationEditDraft: activeRecord.applicationEditDraft,
    applicationReady: activeRecord.applicationReady,
    reviewed: activeRecord.reviewed,
  };
  delete activeRecord.applicationEditDraft;
  activeRecord.applicationReady = true;
  activeRecord.reviewed = true;
  if (save()) go('tracking');
  else {
    Object.assign(activeRecord, previous);
    updateRenewalTaskMonitor();
    $('application-error').textContent = 'Your changes could not be cancelled. Please try again.';
  }
}

function applicationFieldIssue(key, value) {
  if (!value) return null;
  if (key === 'birthDate') {
    if (value < birthDateStart || value > manilaDate()) return 'Enter a valid date of birth.';
    if (value > latestEligibleBirthDate()) return 'You must be at least 16 years old.';
  }
  if (key === 'mobile') {
    const mobile = value.replace(/[\s()-]/g, '');
    if (/^(?:09\d{10,}|\+639\d{10,})$/.test(mobile)) {
      return 'This number has extra digits. Use 11 digits starting with 09 or +63 followed by 10 digits.';
    }
    if (!/^(?:09\d{9}|\+639\d{9})$/.test(mobile)) {
      return 'Enter a Philippine mobile number starting with 09 or +63.';
    }
  }
  if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return 'Enter a valid email address.';
  }
  if (key === 'licenseNumber' && !/^[A-Z0-9][A-Z0-9 -]{2,39}$/.test(value.toUpperCase())) {
    return 'Use 3–40 letters, numbers, spaces, or hyphens.';
  }
  if (key === 'expires' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return 'Enter a valid expiry date from your license.';
  }
  return null;
}

function updateApplicationFieldHint(input) {
  const hint = $('hint-' + input.name);
  if (!hint) return;
  const issue = applicationFieldIssue(input.name, input.value.trim());
  hint.textContent = issue ?? applicationFieldHints[input.name];
  hint.classList.toggle('application-field-warning', Boolean(issue));
  if (issue) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function saveApplicationDraft(form) {
  const draft = readApplicationForm(form);
  const previous = applicationValues();
  if (!Object.keys(applicationFields).some(key => draft[key] !== previous[key])) return;
  activeRecord[activeRecord.submitted ? 'applicationEditDraft' : 'applicationDraft'] = draft;
  activeRecord.applicationReady = false;
  activeRecord.reviewed = false;
  $('application-draft-status').textContent = save() ? 'Draft saved' : 'Draft could not be saved';
  $('application-error').textContent = '';
}

function applicationIssue(values) {
  for (const [key, label] of Object.entries(applicationFields)) {
    if (!values[key]) return [key, 'Fill in ' + label.toLowerCase() + '.'];
  }
  for (const key of ['birthDate', 'mobile', 'email', 'licenseNumber', 'expires']) {
    const issue = applicationFieldIssue(key, values[key]);
    if (issue) return [key, issue];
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
    form.elements[key].setAttribute('aria-invalid', 'true');
    form.elements[key].focus();
    return;
  }
  activeRecord[activeRecord.submitted ? 'applicationEditDraft' : 'applicationDraft'] = draft;
  activeRecord.applicationReady = true;
  activeRecord.reviewed = false;
  if (save()) go('application-review');
  else {
    activeRecord.applicationReady = false;
    showApplicationSaveError();
  }
}

function applicationReview() {
  const details = activeRecord.applicationEditDraft ?? activeRecord.applicationDraft;
  const medical = activeRecord.medicalCertificate;
  return `<section class="card renewal-panel application-panel">
    <h1>Review your application</h1>
    <p>${activeRecord.submitted ? 'Review the updated details before saving your changes.' : 'Check your details before booking an appointment. Select Edit details if you need to make a correction.'}</p>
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
        <span>I checked my details and they are correct.</span>
        <input type="checkbox" required name="confirm">
      </label>
      <p class="error" id="application-error" role="alert" tabindex="-1"></p>
      <div class="renewal-actions">
        ${goBtn('Edit details', 'application')}
        <button type="submit" class="btn primary">${activeRecord.submitted ? 'Save changes' : 'Continue to appointment'}</button>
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
  const wasSubmitted = activeRecord.submitted;
  const previous = {
    stage: activeRecord.stage,
    name: activeRecord.name,
    email: activeRecord.email,
    expires: activeRecord.expires,
    licenseType: activeRecord.licenseType,
    reviewed: activeRecord.reviewed,
    applicationDraft: activeRecord.applicationDraft,
    applicationEditDraft: activeRecord.applicationEditDraft,
  };
  const previousPaymentRows = activeRecord.paymentTransaction?.rows;
  if (wasSubmitted) {
    activeRecord.applicationDraft = activeRecord.applicationEditDraft ?? activeRecord.applicationDraft;
    delete activeRecord.applicationEditDraft;
  }
  activeRecord.stage = Math.max(activeRecord.stage, 3);
  activeRecord.name = activeRecord.applicationDraft.driver;
  activeRecord.email = activeRecord.applicationDraft.email;
  activeRecord.expires = activeRecord.applicationDraft.expires;
  activeRecord.licenseType = activeRecord.applicationDraft.licenseType;
  activeRecord.reviewed = true;
  if (activeRecord.paymentTransaction) activeRecord.paymentTransaction.rows = renewalFees(activeRecord.expires);
  if (save()) go(wasSubmitted ? 'tracking' : 'appointment');
  else {
    Object.assign(activeRecord, previous);
    if (activeRecord.paymentTransaction) activeRecord.paymentTransaction.rows = previousPaymentRows;
    updateRenewalTaskMonitor();
    showApplicationSaveError();
  }
}
