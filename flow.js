function application() {
  return `${heading('Review your application', 'Check the sample details below. This browser saves your draft.')}
    <form class="card" onsubmit="reviewForm(event)">
      <h2>Your details</h2>
      <label class="field">Sample driver name
        <input required id="driver" maxlength="60" value="${esc(activeRecord.name)}">
      </label>
      <label class="field">Sample email address
        <input required id="email" type="email" value="${esc(activeRecord.email)}" aria-describedby="sampleEmail">
        <small id="sampleEmail">Use a fictional address ending in @example.test.</small>
      </label>
      <h2>License details</h2>
      ${info('License type', cls())}
      ${info('Demo license number', 'DEMO-•••-' + (101 + scenarioIndex))}
      ${info('Renewal category', names[scenarioIndex])}
      <label class="check"><input required id="confirm" type="checkbox"${activeRecord.reviewed ? ' checked' : ''}>I have checked the details above.</label>
      <p class="error" role="alert" id="formerr"></p>
      <div class="actions">
        <button type="submit" class="btn primary">Continue to appointment</button>
        ${btn('Save draft', 'draft()')}
        ${goBtn('Back to requirements', 'requirements')}
      </div>
    </form>`;
}
const sampleEmailPattern = /^[^\s@]+@example\.test$/i;

function capture() {
  const name = $('driver').value.trim();
  const email = $('email').value.trim();
  if (name) activeRecord.name = name;
  if (sampleEmailPattern.test(email)) activeRecord.email = email;
  save();
}
function draft() {
  capture();
  toast('Valid draft fields saved');
}
function reviewForm(event) {
  event.preventDefault();
  if (!$('driver').value.trim() || !sampleEmailPattern.test($('email').value.trim())) {
    $('formerr').textContent = 'Enter a sample name and an email ending in @example.test.';
    (!$('driver').value.trim() ? $('driver') : $('email')).focus();
    return;
  }
  capture();
  activeRecord.reviewed = true;
  save();
  modal('Confirm application details', `${info('Applicant', esc(activeRecord.name))}
    ${info('Email', esc(activeRecord.email))}${info('Renewal category', names[scenarioIndex])}
    <div class="actions">
      ${btn('Book an appointment', "dialog.close();advance(3,'appointment')", true)}
      ${btn('Edit details', 'dialog.close()')}
    </div>`);
}

const pesoFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const peso = value => pesoFormatter.format(value);

function feeRows() {
  const fees = [['Illustrative renewal fee', 580]];
  if (scenarioIndex === SCENARIO.EXAMINATIONS) {
    fees.push(['Illustrative late penalty', 225], ['Illustrative examination charge', 100]);
  }
  fees.push(['Demo provider fee', 20]);
  return fees;
}

const total = () => feeRows().reduce((sum, [, amount]) => sum + amount, 0);
function payment() {
  const pending = activeRecord.pay === 'Pending';
  const paid = activeRecord.pay === 'Paid';
  const failed = activeRecord.pay === 'Failed';
  const retry = failed ? 'Retry demo payment' : 'Confirm demo payment';
  let controls;
  if (paid) {
    controls = `<div class="actions">${goBtn('View confirmation', 'confirmation', true)}</div>`;
  } else if (pending) {
    controls = `${note('Your payment is pending. Check the existing transaction to continue.')}
      <div class="actions">${btn('Check payment status', 'pay(true)', true)}</div>`;
  } else {
    controls = `<label class="field">Demo payment method
        <select id="method">${options(['Demo e-wallet', 'Demo bank transfer'])}</select>
      </label>
      <label class="field">Practice payment result
        <select id="outcome">${options(['Successful', 'Pending', 'Failed'])}</select>
      </label>
      ${failed ? note('The practice payment failed. Choose a payment result and try again.') : ''}
      <div class="actions">
        ${btn(retry, 'pay(false)', true)}
        ${goBtn('Back to appointment', 'appointment')}
      </div>`;
  }
  return `${heading('Review fees and payment', 'The fees below are examples. This site only simulates payment.')}
    <section class="card">
      <h2>Payment summary</h2>
      ${feeRows().map(([label, value]) => info(label, peso(value))).join('')}
      ${info('Total', '<strong>' + peso(total()) + '</strong>')}
      ${info('Appointment', visitDetails())}
      ${info('Payment status', badge(activeRecord.pay, pending || failed ? 'warn' : paid ? 'ok' : ''))}
      ${controls}
      <p role="status" id="paystatus"></p>
    </section>`;
}
async function pay(reconcile) {
  const record = activeRecord;
  if (busy || record.pay === 'Paid' || (record.pay === 'Pending') !== reconcile) return;

  const outcome = reconcile ? 'Successful' : $('outcome').value;
  const status = $('paystatus');
  busy = true;
  status.textContent = reconcile ? 'Checking existing transaction…' : 'Processing demo payment…';
  status.parentElement.querySelectorAll('button,select').forEach(control => { control.disabled = true; });
  try {
    await delay();
    record.pay = outcome === 'Successful' ? 'Paid' : outcome;
    if (outcome !== 'Failed') record.submitted = true;
    if (record.pay === 'Paid') record.stage = 5;
    persist(record);
  } finally {
    busy = false;
  }

  if (activeRecord !== record || page !== 'payment') return;
  if (record.pay === 'Paid') go('confirmation');
  else render();
}
function summary() {
  return [
    info('Application reference', ref()),
    info('Applicant', esc(activeRecord.name)),
    info('Renewal category', names[scenarioIndex]),
    info('Visit', visitDetails()),
    info('Demo payment', activeRecord.pay + ' · ' + peso(total())),
  ].join('');
}
function confirmation() {
  return `${heading('Demo application submitted', 'Your practice payment went through. The next step is your office visit.')}
    <section class="card">
      <div class="titleline"><h2>Application confirmation</h2>${badge('Sample only')}</div>
      ${summary()}
      ${note('Bring your driver’s license and the original documents from your checklist. The office completes any required in-person checks.')}
      <div class="actions">
        ${goBtn('Track application', 'tracking', true)}
        ${goBtn('My renewal', 'dashboard')}
        ${btn('Print demo summary', 'window.print()')}
      </div>
    </section>`;
}
function tracking() {
  const step = currentStep();
  const paid = activeRecord.pay === 'Paid';
  const pending = activeRecord.pay === 'Pending';
  const complete = activeRecord.visit === 2;
  const milestones = [
    ['Application started', true],
    ['Eligibility checked', activeRecord.checked],
    ['Requirements complete', activeRecord.stage >= 2],
    ['Appointment booked', step >= 4],
    ['Application submitted', activeRecord.submitted],
    ['Payment confirmed', paid],
    ['In-person visit complete', activeRecord.visit >= 1],
    ['Renewal complete', complete],
  ];
  const status = complete ? 'Renewal complete' : paid ?
    activeRecord.visit ? 'Awaiting issuance' : 'Awaiting your office visit' :
    pending ? 'Payment pending' : 'Application in progress';
  const nextAction = complete ? 'Your sample renewal is complete.' : paid ?
    activeRecord.visit ? 'The sample office can now finalize your renewal.' : 'Bring your original documents to the sample office.' :
    'Next step is ' + stages[step].toLowerCase() + '.';
  let action = goBtn('Continue renewal', next(), true);
  if (complete) action = goBtn('View confirmation', 'confirmation', true);
  else if (paid) action = btn(activeRecord.visit ? 'Simulate renewal completion' : 'Simulate in-person visit', 'activeRecord.visit++;save();render();focusMain()', true);

  return `${heading('Application status', 'See what you have completed and what to do next.')}
    <section class="card">
      <h2>${ref()}</h2>
      ${info('Current status', status)}
      ${info('Last updated', new Date(activeRecord.updated).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }) + ' PHT')}
      ${info('Appointment', activeRecord.time ? visitDetails() : 'No appointment selected')}
      ${info('Demo payment', activeRecord.pay + (activeRecord.pay !== 'Unpaid' ? ' · ' + peso(total()) : ''))}
      <ol class="track">${milestones.map(([label, done]) =>
        `<li><strong>${label}</strong> ${badge(done ? 'Complete' : 'Upcoming', done ? 'ok' : '')}</li>`).join('')}</ol>
      ${note(nextAction)}
      <div class="actions">${action}</div>
    </section>`;
}
