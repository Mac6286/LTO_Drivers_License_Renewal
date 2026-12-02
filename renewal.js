function renewalLanding() {
  return activeRecord.guideSeen || activeRecord.checked || activeRecord.stage > 0 ? 'dashboard' : 'before-start';
}

function startRenewalTasks() {
  activeRecord.guideSeen = true;
  save();
  go('dashboard');
}

function beforeStart() {
  const guidance = [
    ['Review the requirements and upload your license',
      "Have the front and back of your current driver's license ready. If the card is lost, prepare an Affidavit of Loss and apply for a duplicate."],
    ['Pass the CDE exam',
      'Complete the Comprehensive Driver’s Education (CDE) exam before continuing.'],
    ['Get a medical certificate from an accredited clinic',
      'Visit an LTO-accredited clinic. Enter the clinic name and issue date, then attach your certificate.'],
    ['Review applicable fees and payment options',
      'Review the fees and choose an online payment method or request a payment slip for the LTO office. Online payments are not processed here.'],
    ['See which steps need an office visit',
      'For the LTMS web renewal route, book an LTO office, date, and time. Bring your license, proof of payment, and the original documents required for your case. The office handles any required checks and biometric capture.'],
  ];
  return `<section class="card renewal-panel" aria-labelledby="renewal-guide-title">
    <h1 id="renewal-guide-title">Renew my driver's license</h1>
    <h2>Before you start</h2>
    <ol class="renewal-list renewal-guide">
      ${guidance.map(([title, description], index) => `<li><details>
        <summary><span class="row-number" aria-hidden="true">${index + 1}</span>${title}</summary>
        <p>${description}</p>
      </details></li>`).join('')}
    </ol>
    <div class="renewal-actions guide-actions">
      ${btn('Continue', 'startRenewalTasks()', true)}
    </div>
  </section>`;
}

function renewalTasks() {
  const record = activeRecord;
  const cdeStarted = Boolean(record.cdeExamDraft || record.cdeExamResult || record.attempt || record.lessons.some(Boolean));
  const step = currentStep();
  const paymentRecord = paymentDocument();
  const appointmentBooked = Boolean(appointmentSelection(record).office && record.date && record.time && currentStep() >= 4 && record.bookingConfirmed !== false);
  const finished = 'Completed';
  const notStarted = 'Not started';
  const inProgress = 'In progress';
  return [
    {
      title: 'Requirements and license documents',
      status: !needsLicenseEvidence(record) ? finished : record.checked ? inProgress : notStarted,
      route: record.checked ? 'license' : 'requirements',
      editRoute: 'license',
      action: record.checked ? 'Continue to license documents' : 'View requirements',
    },
    {
      title: 'CDE online validation exam',
      status: record.cde ? finished : !needsCdeExam(record) ? 'Not recorded' : cdeStarted ? inProgress : notStarted,
      route: 'exam',
      editRoute: 'exam',
      action: record.cdeExamDraft ? 'Continue CDE exam' : record.cdeExamResult || record.cde ? 'Review CDE result' : 'Start CDE exam',
    },
    {
      title: 'Medical certificate',
      status: record.med ? finished : record.medicalDraft ? inProgress : notStarted,
      hint: record.med ? '' : needsCdeExam(record) ? 'Available after you pass the CDE exam.' : 'Add your clinic details and certificate.',
      route: 'medical',
      editRoute: 'medical',
      action: record.medicalDraft ? 'Continue medical certificate' : 'Add medical certificate',
    },
    {
      title: 'Renewal application',
      status: step >= 3 || record.submitted ? finished : step === 2 ? inProgress : notStarted,
      route: record.applicationReady && !record.reviewed ? 'application-review' : 'application',
      editRoute: 'application',
      action: record.applicationReady && !record.reviewed ? 'Review application' : step === 2 ? 'Continue application' : 'Start application',
    },
    {
      title: 'Office and appointment',
      status: appointmentBooked ? finished : record.office ? inProgress : notStarted,
      hint: appointmentBooked ? visitDetails() : '',
      route: 'appointment',
      editRoute: 'appointment',
      action: 'Book an appointment',
    },
    {
      title: 'Pay fees and keep the payment record',
      status: paymentRecord?.method === 'office' ? 'Pending Payment' : paymentRecord ? finished : notStarted,
      route: paymentRecord ? 'tracking' : 'payment',
      editRoute: 'tracking',
      action: paymentRecord ? 'View application status' : 'Choose a payment method',
    },
  ];
}

function openRenewalTask(route) {
  if (route === 'application' && activeRecord.checked && activeRecord.stage === 1 &&
      requirementChecklist().every(([, verified]) => verified)) {
    advance(2, 'application');
    return;
  }
  go(route);
}

function renewalTaskProgress(tasks) {
  return tasks.filter(task => task.status === 'Completed').length;
}

function renewalTaskBadge(status) {
  const tone = status === 'Completed' ? 'ok' :
    ['Action needed', 'Pending Payment', 'Pay at the office', 'Payment failed'].includes(status) ? 'warn' : '';
  return badge(status, tone);
}

function monitorTaskRows(tasks) {
  return tasks.map(task => {
    const completed = task.status === 'Completed';
    const canEdit = completed && !activeRecord.visit;
    const route = canEdit ? task.editRoute : completed ? 'tracking' : task.route;
    const action = canEdit ? 'Edit' : completed ? 'View' : 'Open';
    return `<li${completed ? ' class="task-completed"' : ''}>
      <a class="task-monitor-link" href="#${route}" aria-label="${action} ${task.title} (${task.status})">
        <span>${task.title}</span>
        <span class="task-monitor-action">
          <span class="task-monitor-status">${renewalTaskBadge(task.status)}</span>
          <span class="task-monitor-action-label" aria-hidden="true">${action}</span>
        </span>
      </a>
    </li>`;
  }).join('');
}

function renewalTaskMonitor() {
  const tasks = renewalTasks();
  const completed = renewalTaskProgress(tasks);
  return `<details class="renewal-task-monitor" id="renewal-task-monitor">
    <summary onclick="closeMenu()">
      <span>Renewal tasks completed</span>
      <span class="monitor-count" aria-live="polite"><span id="monitor-count">${completed} of ${tasks.length}</span></span>
    </summary>
    <div class="task-monitor-panel">
      <ul id="monitor-task-rows" role="list">${monitorTaskRows(tasks)}</ul>
      ${goBtn('View all renewal tasks', 'dashboard')}
    </div>
  </details>`;
}

function updateRenewalTaskMonitor() {
  const count = $('monitor-count');
  if (!count) return;
  const tasks = renewalTasks();
  const completed = renewalTaskProgress(tasks);
  const text = completed + ' of ' + tasks.length;
  if (count.textContent !== text) count.textContent = text;
  const rows = $('monitor-task-rows');
  const markup = monitorTaskRows(tasks);
  if (rows.innerHTML !== markup) rows.innerHTML = markup;
}

function closeTaskMonitor(restoreFocus = false) {
  const monitor = $('renewal-task-monitor');
  if (!monitor?.open) return false;
  monitor.open = false;
  if (restoreFocus) monitor.querySelector('summary').focus();
  return true;
}

function dashboard() {
  const tasks = renewalTasks();
  const completed = renewalTaskProgress(tasks);
  const payment = tasks[5];
  const pending = activeRecord.submitted ? payment : tasks.find(task => task.status !== 'Completed');
  const paid = activeRecord.pay === 'Paid';
  const saved = draftSaveStates.get(activeRecord);
  const saveLabel = saved === 'failed' ? 'Progress not saved on this device' :
    activeRecord.submitted ? 'Application submitted' : saved === 'saved' ? 'Draft saved on this device' : '';
  const current = paid ? null : pending;
  const visit = activeRecord.visit;
  const visitMessage = visit === 2 ? 'Renewal complete' : visit ? 'Awaiting license issuance' : 'Office visit scheduled';
  const action = current ? btn(current.action, "openRenewalTask('" + current.route + "')", true) :
    goBtn('View application status', 'tracking', true);

  return `<section class="card renewal-panel" aria-labelledby="renewal-tasks-title">
    <h1 id="renewal-tasks-title">Your renewal tasks</h1>
    <ul class="renewal-meta">
      <li>Driver’s license renewal</li>
      ${saveLabel ? `<li class="${saved === 'failed' ? 'error' : 'renewal-saved'}">${saveLabel}</li>` : ''}
      <li>${completed} of ${tasks.length} required tasks complete</li>
    </ul>
    <ol class="renewal-list task-list">
      ${tasks.map((task, index) => {
        const classes = [
          task === current ? 'task-current' : '',
          task.status === 'Completed' ? 'task-completed' : '',
        ].filter(Boolean).join(' ');
        return `<li${classes ? ` class="${classes}"` : ''}${task === current ? ' aria-current="step"' : ''}>
          <span class="row-number" aria-hidden="true">${index + 1}</span>
          <div class="task-description"><div class="task-title-row"><strong>${task.title}</strong>
            <span class="task-title-actions">${task.status === 'Completed' && !activeRecord.visit
              ? `<a class="link" href="#${task.editRoute}" aria-label="Edit ${task.title}">Edit</a>` : ''}
              ${renewalTaskBadge(task.status)}</span>
          </div>${task.hint ? `<small>${task.hint}</small>` : ''}
          </div>
        </li>`;
      }).join('')}
    </ol>
    ${paid ? `<div class="note post-payment" role="status"><div><strong>${visitMessage}</strong>
      ${visit === 0 ? `<p>${visitDetails()}</p><p>Bring your license, proof of payment, and the original documents listed for your case.</p>
        <ul>${requirementChecklist().map(([title]) => `<li>${title}</li>`).join('')}</ul>` : ''}
    </div></div>` : ''}
    <div class="renewal-actions">
      ${goBtn('Back', 'before-start')}
      ${action}
    </div>
  </section>`;
}
