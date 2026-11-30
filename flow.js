const pesoFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const paymentService = "Driver’s License Renewal";
const gatewayMethods = { gcash: 'GCash', maya: 'Maya', card: 'Credit/Debit Card' };
const previousPaymentMethods = { wallet: 'E-Wallet', banking: 'Online Banking', online: 'Online payment' };

function expiryAnniversary(isoDate, years) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year + years, month, 0)).getUTCDate();
  return new Date(Date.UTC(year + years, month - 1, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

function renewalFees(expires = expiryDate(), date = manilaDate()) {
  const rows = [['License renewal fee', 585]];
  if (!expires || date <= expires) return rows;
  if (date <= expiryAnniversary(expires, 1)) rows.push(['Late renewal penalty', 75]);
  else if (date <= expiryAnniversary(expires, 2)) rows.push(['Late renewal penalty', 150]);
  else rows.push(['Late renewal penalty', 225], ['Application fee', 100]);
  return rows;
}

function feeTable(rows, totalLabel = 'Total') {
  const amount = feeTotal(rows);
  return `<table class="payment-fees" aria-label="Fee breakdown"><thead>
    <tr><th scope="col">Fee</th><th scope="col">Amount</th></tr></thead>
    <tbody>${rows.map(([label, value]) => `<tr><th scope="row">${esc(label)}</th><td>${pesoFormatter.format(value)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">${totalLabel}</th><td>${pesoFormatter.format(amount)}</td></tr></tfoot>
  </table>`;
}

const feeTotal = rows => rows.reduce((sum, [, value]) => sum + value, 0);

function paymentTransaction() {
  return activeRecord.paymentTransaction ?? null;
}

function paymentOrderSummary(rows) {
  const branch = appointmentOffices.get(activeRecord.office);
  const appointment = activeRecord.date && activeRecord.time
    ? `${friendlyDate(activeRecord.date)} · ${activeRecord.time} PHT`
    : 'No appointment selected';
  return `<section class="payment-order" aria-labelledby="payment-order-title">
    <h2 id="payment-order-title">Order summary</h2>
    <dl>
      <div><dt>Service</dt><dd>${paymentService}</dd></div>
      <div><dt>LTO branch</dt><dd>${esc(branch?.name ?? 'No branch selected')}</dd></div>
      <div><dt>Appointment</dt><dd>${esc(appointment)}</dd></div>
      <div class="payment-order-total"><dt>Total fee</dt><dd>${pesoFormatter.format(feeTotal(rows))}</dd></div>
    </dl>
  </section>`;
}

function paymentOption(key, label, description) {
  return `<label class="appointment-slot payment-option">
    <input type="radio" name="method" value="${key}" required>
    <span><strong>${label}</strong>${description ? `<small>${description}</small>` : ''}</span>
  </label>`;
}

function payment() {
  const rows = renewalFees();
  return `<section class="card renewal-panel payment-panel">
    <h1>Pay your fees</h1>
    <p>Review your appointment and choose how you want to pay.</p>
    ${paymentOrderSummary(rows)}
    ${feeTable(rows, 'Total fee')}
    <form id="payment-choice-form" onsubmit="continuePayment(event)">
      <fieldset class="appointment-choices">
        <legend>Payment method</legend>
        <div class="appointment-slots">
          ${paymentOption('online', 'Pay Online', 'Try a simulated online payment.')}
          ${paymentOption('office', 'Pay at LTO Office', 'Get a walk-in payment slip for your appointment.')}
        </div>
      </fieldset>
      <p class="error" id="payment-error" role="alert"></p>
      <div class="renewal-actions">
        ${goBtn('Back', 'appointment')}
        <button type="submit" class="btn primary">Continue</button>
      </div>
    </form>
  </section>`;
}

function onlinePayment() {
  return `<section class="card renewal-panel payment-panel">
    <h1>Mock Online Payment Gateway</h1>
    <p class="prototype-payment-banner"><strong>Prototype Mode:</strong> No real money will be charged.</p>
    ${paymentOrderSummary(renewalFees())}
    <form id="mock-payment-form" onsubmit="submitMockPayment(event)">
      <fieldset class="appointment-choices" id="mock-payment-fields">
        <legend>Simulated payment method</legend>
        <div class="appointment-slots">
          ${Object.entries(gatewayMethods).map(([key, name]) => paymentOption(key, name)).join('')}
        </div>
      </fieldset>
      <p class="error" id="payment-error" role="alert"></p>
      <p id="mock-payment-progress" role="status"></p>
      <div class="renewal-actions">
        ${goBtn('Back', 'payment')}
        <button type="submit" class="btn primary">Simulate Successful Payment</button>
      </div>
    </form>
  </section>`;
}

function commitPayment(changes) {
  const previous = Object.fromEntries(Object.keys(changes).map(key => [key, activeRecord[key]]));
  Object.assign(activeRecord, changes);
  if (save()) return true;
  Object.assign(activeRecord, previous);
  updateRenewalTaskMonitor();
  $('payment-error').textContent = 'Your payment record could not be saved in this browser. Please try again.';
  return false;
}

function paymentReady(record = activeRecord) {
  return storageKey && !record.submitted && record.bookingConfirmed !== false &&
    currentStep() === 4 && record.office && record.date && record.time;
}

function recordPayment(method) {
  if (!paymentReady()) return;
  const stored = readStore(storageKey).renewal;
  if (stored?.submitted && stored.paymentTransaction) {
    Object.assign(activeRecord, stored);
    go('tracking');
    return;
  }

  const id = crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase();
  const now = new Date().toISOString();
  const office = method === 'office';
  const transaction = {
    method,
    reference: 'MOCK-PAY-' + id,
    rows: renewalFees(),
    createdAt: now,
    ...(office ? { slipNumber: 'MOCK-SLIP-' + id } : { paidAt: now, receiptNumber: 'MOCK-OR-' + id }),
  };
  if (commitPayment({
    pay: office ? 'At office' : 'Paid', paymentTransaction: transaction, submitted: true,
    stage: 5, applicationReference: activeRecord.applicationReference ?? 'MOCK-RN-' + id,
  })) go('tracking');
}

function continuePayment(event) {
  event.preventDefault();
  if (!paymentReady()) return;
  const method = new FormData(event.currentTarget).get('method');
  if (method === 'online') return go('online-payment');
  if (method !== 'office') return;
  try {
    recordPayment('office');
  } catch {
    $('payment-error').textContent = 'The walk-in payment slip could not be created. Please try again.';
  }
}

function changePaymentMethod() {
  const document = paymentDocument();
  if (activeRecord.pay !== 'At office' || document?.method !== 'office') return;

  const previous = {
    pay: activeRecord.pay,
    submitted: activeRecord.submitted,
    stage: activeRecord.stage,
    paymentTransaction: activeRecord.paymentTransaction,
  };
  activeRecord.pay = 'Unpaid';
  activeRecord.submitted = false;
  activeRecord.stage = 4;
  delete activeRecord.paymentTransaction;
  if (save()) go('payment');
  else {
    Object.assign(activeRecord, previous);
    updateRenewalTaskMonitor();
    $('payment-pdf-error').textContent = 'Your payment method could not be changed. Please try again.';
  }
}

async function submitMockPayment(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('[type="submit"]');
  if (button.disabled || !paymentReady()) return;
  const method = new FormData(form).get('method');
  if (!Object.hasOwn(gatewayMethods, method)) return;

  const record = activeRecord;
  const fields = $('mock-payment-fields');
  const status = $('mock-payment-progress');
  const error = $('payment-error');
  error.textContent = '';
  fields.disabled = true;
  button.disabled = true;
  button.textContent = 'Processing…';
  status.textContent = 'Processing your simulated payment.';
  try {
    await new Promise(resolve => setTimeout(resolve, 600));
    if (form.isConnected && activeRecord === record) recordPayment(method);
  } catch {
    if (form.isConnected) error.textContent = 'The simulation could not finish. Please try again.';
  } finally {
    fields.disabled = false;
    button.disabled = false;
    button.textContent = 'Simulate Successful Payment';
    status.textContent = '';
  }
}

function paymentMethodDescription(transaction) {
  if (transaction.method === 'office') return 'Pay through walk-in';
  const name = gatewayMethods[transaction.method] ?? previousPaymentMethods[transaction.method] ?? 'online payment';
  return 'Paid through simulated ' + name;
}

function paymentStatusLabel() {
  const document = paymentDocument();
  return document ? paymentMethodDescription(document) : 'Not yet paid';
}

function evaluationLabel() {
  return 'Not processed by LTO';
}

function applicationSummaryRows() {
  return [
    ['Application reference', ref()],
    ['Applicant', activeRecord.name],
    ['Office appointment', appointmentSummary()],
    ['Payment', paymentStatusLabel()],
    ['LTO evaluation', evaluationLabel()],
  ];
}

function confirmationRows() {
  const details = activeRecord.applicationDraft;
  if (!details) return [];
  return [
    ...Object.entries(applicationFields).map(([key, label]) => [label, details[key]]),
  ];
}

function confirmedReceipt() {
  if (activeRecord.pay !== 'Paid') return null;
  const transaction = paymentTransaction();
  return transaction?.paidAt ? transaction : null;
}

function paymentDocument() {
  const transaction = paymentTransaction();
  if (activeRecord.pay === 'At office' && transaction?.slipNumber) return transaction;
  return confirmedReceipt();
}

function paymentDocumentTitle(document) {
  return document.method === 'office' ? 'Walk-in payment slip' : 'Simulated receipt';
}

function paymentPdfLabel(document) {
  return document?.method === 'office' ? 'Save application and payment slip' : 'Save application and receipt';
}

function paymentStatusBadge(document) {
  return document.method === 'office' ? badge('Pending Payment', 'warn') : badge('Paid', 'ok');
}

function confirmation() {
  const details = confirmationRows();
  const document = paymentDocument();
  const title = document ? paymentDocumentTitle(document) : 'Payment details';
  return `<section class="card renewal-panel">
    <h1>${document?.method === 'office' ? 'Application and payment slip' : 'Application and receipt'}</h1>
    <section class="application-group" aria-labelledby="confirmation-heading">
      <h2 id="confirmation-heading">Application confirmation</h2>
      ${applicationSummaryRows().map(([label, value]) => info(label, esc(value))).join('')}
    </section>
    ${details.length ? `<section class="application-group" aria-labelledby="confirmed-details">
      <h2 id="confirmed-details">Application details</h2>
      ${details.map(([label, value]) => info(label, esc(value))).join('')}
    </section>` : ''}
    <section class="payment-receipt" aria-labelledby="receipt-title">
      <h2 id="receipt-title">${title}</h2>
      ${document ? paymentDocumentDetails(document) : '<p>Your payment document is not yet available.</p>'}
    </section>
    <div class="renewal-actions">${goBtn('Back to application status', 'tracking')}${paymentPdfButton(document)}</div>
    <p class="error" id="payment-pdf-error" role="alert"></p>
  </section>`;
}

const paymentDateLabel = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' });
const paymentTimestamp = timestamp => paymentDateLabel.format(new Date(timestamp)) + ' PHT';

function paymentDocumentRows(transaction) {
  const office = transaction.method === 'office';
  return [
    [office ? 'Slip number' : 'Receipt number', office ? transaction.slipNumber :
      transaction.receiptNumber ?? transaction.reference.replace('-PAY-', '-OR-')],
    ['Application reference', ref()],
    ['Transaction reference', transaction.reference],
    [office ? 'Created on' : 'Paid on', paymentTimestamp(office ? transaction.createdAt : transaction.paidAt)],
    ['Payment', paymentMethodDescription(transaction)],
    ['Status', office ? 'Pending Payment' : 'Paid (simulated)'],
    ...(transaction.profile ? [['Test payment option', transaction.profile]] : []),
  ];
}

function paymentDocumentDetails(transaction) {
  const office = transaction.method === 'office';
  return `<p>${office ? 'Prototype payment slip. No payment has been recorded.' : 'Simulated receipt. No real money was charged.'}</p>
    ${paymentDocumentRows(transaction).map(([label, value]) => info(label, esc(value))).join('')}
    ${feeTable(transaction.rows, office ? 'Amount due' : 'Amount paid (simulated)')}`;
}

function paymentPdfButton(document) {
  return document ? btn(paymentPdfLabel(document), 'downloadRenewalPdf(this)', true) : '';
}

function tracking() {
  const document = paymentDocument();
  const office = document?.method === 'office';
  return `<section class="card renewal-panel payment-panel">
    <h1>Application status</h1>
    ${document ? `
      <section class="status-summary" aria-labelledby="payment-status-heading">
        <h2 id="payment-status-heading">Payment status</h2>
        ${paymentStatusBadge(document)}
        <p>${paymentMethodDescription(document)}</p>
      </section>
      <section class="payment-receipt" aria-labelledby="tracking-receipt-title">
        <h2 id="tracking-receipt-title">${paymentDocumentTitle(document)}</h2>
        ${paymentDocumentDetails(document)}
      </section>
      <div class="actions">
        ${goBtn(office ? 'View application and payment slip' : 'View application and receipt', 'confirmation')}
        ${office ? btn('Change payment method', 'changePaymentMethod()') : ''}
        ${paymentPdfButton(document)}
      </div>
      ${office ? '<p>You can choose another method until payment is made at the office.</p>' : ''}
      <p class="error" id="payment-pdf-error" role="alert"></p>`
      : `<p>Continue your renewal to select a payment method.</p>
         <div class="actions">${goBtn('Continue renewal', next(), true)}</div>`}
  </section>`;
}

function thankYou() {
  const office = paymentDocument()?.method === 'office';
  return `<section class="card renewal-panel" aria-labelledby="thank-you-title">
    <h1 id="thank-you-title">Thank you</h1>
    <p>${office ? 'Your practice application and walk-in payment slip are available in your PDF download.' :
      'Your practice application and simulated receipt are available in your PDF download.'}</p>
    ${info('Application reference', ref())}
    <div class="renewal-actions">${btn('Exit', 'signOut()', true)}</div>
  </section>`;
}
