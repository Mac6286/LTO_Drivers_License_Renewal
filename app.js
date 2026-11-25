const steps = ['Check if you can renew', 'Complete your checklist', 'Review your information', 'Book an appointment', 'Review fees and pay', 'Track your renewal'];
const desc = ['Find the renewal steps for your sample license.', 'Check which documents your sample applicant needs.', 'Make sure your name and contact details are correct.', 'Choose an office, date, and time.', 'See your total and make a practice payment.', 'See what happens after you submit.'];
const faq=[['Who can renew in this prototype?','Select a fictional applicant. The eligibility assessment explains the route for that record, including advance renewal and unsettled violations.'],['How do I verify a medical certificate?','Open Medical Certificate in your checklist. Select a sample record, then verify it. A pending clinic submission can be retried with the corrected demo record.'],['Do I need Comprehensive Driver’s Education?','Your selected demonstration record determines whether learning modules and the sample assessment appear.'],['What if my license expired more than two years ago?','The special renewal profile follows a separate examination procedure with theoretical and practical examinations.'],['Can I correct my application?','Return to Application Review to edit your fictional details before payment. Save Draft keeps your progress in this browser.'],['How do I change an appointment?','Before paying, reopen Appointment, select a branch, and choose an available day and time.'],['What happens if my payment is pending?','Use Check Payment Status to reconcile the existing transaction. A pending payment cannot be charged a second time.'],['Where can I track my application?','Open My Renewal and choose Track Application. The timeline shows the next action and remaining in-person steps.'],['How do I recover a demo account?','Choose Forgot password on the sign-in screen to see the sample username and password.']];

function activate(index, route = 'dashboard') {
  scenarioIndex = Number(index);
  db.active = scenarioIndex;
  loadRecord();
  save();
  resetBooking();
  if (dialog.open) dialog.close();
  go(route);
}

function startDemo() {
  if (db.active == null) activate(SCENARIO.STANDARD, 'eligibility');
  else go(next());
}
function selector() {
  const choices = names.map((name, index) =>
    `<option value="${index}"${index === scenarioIndex ? ' selected' : ''}>${name}</option>`).join('');
  modal('Choose a demo account', `<p>Each sample applicant has a different renewal checklist. This browser saves each applicant’s progress separately.</p>
    <label class="field">Renewal scenario<select id="sc">${choices}</select></label>
    ${btn('Open demo account', "activate($('sc').value)", true)}`);
}
function account() {
  if (db.active == null) return go('login');
  modal(esc(activeRecord.name), `<p>${names[scenarioIndex]}</p><div class="actions">
    ${btn('Switch demo account', 'selector()')}
    ${btn('Sign out', "delete db.active;save();dialog.close();go('home')")}
  </div>`);
}

function header() {
  const active = route => page === route ? ' aria-current="page"' : '';
  return `<div class="notice"><div class="wrap">${ic('info')}<span>Unofficial demo. No real applications or payments.</span></div></div>
    <header class="site-header"><div class="wrap head">
      <a class="brand" href="#home" aria-label="Renewal Desk home">
        <img class="lto-logo" src="download.png" width="148" height="148" alt="Land Transportation Office logo">
        <span><strong>Renewal Desk</strong><small>Driver’s license renewal</small></span>
      </a>
      <div class="mobile-tools">
        <a class="nav quick-help" href="#help"${active('help')}>Help</a>
        <button type="button" class="btn" id="menu-button" aria-controls="site-navigation" aria-expanded="false" onclick="toggleMenu()">${ic('menu')} Menu</button>
      </div>
      <nav id="site-navigation" class="site-nav" aria-label="Main navigation">
        <a class="nav" href="#home"${active('home')}>Home</a>
        <a class="nav" href="#dashboard"${active('dashboard')}>My renewal</a>
        <a class="nav" href="#help"${active('help')}>Help center</a>
        <button type="button" class="nav" onclick="closeMenu(true);languages()">${ic('globe')} Language</button>
        ${btn('Demo account', 'closeMenu(true);account()', false, 'user')}
      </nav>
    </div></header>`;
}

function toggleMenu() {
  const open = $('site-navigation').classList.toggle('open');
  $('menu-button').setAttribute('aria-expanded', String(open));
}

function closeMenu(restoreFocus = false) {
  const nav = $('site-navigation');
  if (!nav.classList.contains('open')) return;
  toggleMenu();
  if (restoreFocus) $('menu-button').focus();
}
function languages() {
  modal('Language assistance', `<p>Turn on Filipino guidance to see a short instruction at each step. Forms and sample records use English.</p>
    <div class="actions">
      ${btn('English', 'setLang(false)', !db.fil)}
      ${btn('Filipino', 'setLang(true)', db.fil)}
    </div>`);
}
function setLang(useFilipino) {
  db.fil = useFilipino;
  save();
  dialog.close();
  render();
  focusMain();
}

function home() {
  const documents = [
    ['id', 'Current driver’s license', 'Have your license ready.'],
    ['medical', 'Medical certificate', 'This comes from an LTO-accredited clinic.'],
    ['book', 'Driver’s education certificate', 'The demo checklist tells you if you need one.'],
  ];
  return `<section class="hero wrap" aria-labelledby="home-title">
    <div class="hero-copy">
      <h1 id="home-title">Renew your driver’s license</h1>
      <p>Practice checking your requirements, booking an appointment, and tracking your renewal.</p>
      <div class="actions">
        ${btn(db.active == null ? 'Start demo renewal' : 'Resume demo renewal', 'startDemo()', true, 'id')}
        <a class="btn" href="#${db.active == null ? 'login' : 'dashboard'}">${ic('folder')} My demo application</a>
      </div>
    </div>
    <img class="art" src="license-art.svg" width="500" height="280" alt="">
  </section>
  <div class="wrap main-grid">
    <section class="panel journey" aria-labelledby="steps-title">
      <h2 id="steps-title">Renew in six steps</h2>
      <ol class="step-list" role="list">
        ${steps.map((title, index) => `<li class="step"><span class="num" aria-hidden="true">${index + 1}</span>
          <div><h3>${title}</h3><p>${desc[index]}</p></div></li>`).join('')}
      </ol>
    </section>
    <div class="stack preparation">
      <section class="panel prep" aria-labelledby="prep-title">
        <h2 id="prep-title">Before you start</h2>
        <ul class="req-list" role="list">
          ${documents.map(([icon, title, description]) => `<li class="req">${iconbox(icon)}
            <div><h3>${title}</h3><p>${description}</p></div></li>`).join('')}
        </ul>
        ${note('Plan to visit an LTO office in person to finish your renewal.')}
      </section>
      <section class="panel help-card">
        <div class="row">${ic('help')}<h2>Need help?</h2></div>
        <p>Get help with a step or find official LTO links.</p>
        <a class="btn" href="#help">Visit the help center</a>
      </section>
    </div>
    <section class="panel home-faq">
      <h2>Common questions</h2>
      ${questions(faq.slice(0, 3))}
    </section>
  </div>`;
}
function login() {
  return `${heading('Open a demo account', 'Choose a sample applicant to practice or pick up where you left off.')}
    <section class="card intro-card">
      <h2>Choose how to start</h2>
      <div class="actions">
        ${btn('Open standard renewal', 'activate(SCENARIO.STANDARD)', true)}
        ${btn('Choose another scenario', 'selector()')}
      </div>
    </section>
    <section class="card">
      <h2>Sample sign-in</h2>
      <p>You can also use the sample username and password below.</p>
      <details class="account-form">
        <summary>Show sample sign-in form</summary>
        ${note('Username: <strong>juan@example.test</strong> or <strong>DEMO-001</strong><br>Password: <strong>RenewalDemo</strong>')}
        <form onsubmit="loginSubmit(event)" novalidate>
          <label class="field">Sample email or LTO client number
            <input id="username" autocomplete="off" autocapitalize="none" spellcheck="false" value="${db.remember ? 'juan@example.test' : ''}" aria-describedby="ue">
          </label>
          <p id="ue" class="error" role="alert"></p>
          <label class="field">Sample password
            <input id="pw" type="password" autocomplete="off" aria-describedby="pe">
          </label>
          <p id="pe" class="error" role="alert"></p>
          <label class="check"><input type="checkbox" onchange="$('pw').type=this.checked?'text':'password'">Show password</label>
          <label class="check"><input id="rem" type="checkbox"${db.remember ? ' checked' : ''}>Remember sample username</label>
          <div class="actions">
            <button type="submit" class="btn primary">Sign in</button>
            <button type="button" class="link" onclick="recover()">Forgot password?</button>
          </div>
        </form>
      </details>
    </section>`;
}
function loginSubmit(event) {
  event.preventDefault();
  const username = $('username');
  const password = $('pw');
  const validUsername = ['juan@example.test', 'DEMO-001'].includes(username.value.trim());
  const validPassword = password.value === 'RenewalDemo';
  username.setAttribute('aria-invalid', String(!validUsername));
  password.setAttribute('aria-invalid', String(!validPassword));
  $('ue').textContent = validUsername ? '' : 'Enter juan@example.test or DEMO-001.';
  $('pe').textContent = validPassword ? '' : 'Enter the sample password RenewalDemo.';
  if (validUsername && validPassword) {
    db.remember = $('rem').checked;
    activate(SCENARIO.STANDARD);
  } else {
    (validUsername ? password : username).focus();
  }
}
function recover(){modal('Reset Password','<p>This demo uses a fixed fictional account. Sign in with <b>juan@example.test</b> and password <b>RenewalDemo</b>. No email is sent.</p>')}

function dashboard() {
  const step = currentStep();
  const progress = stages.map((stage, index) => {
    const done = index < step || (index === 5 && activeRecord.visit === 2);
    const status = done ? 'Complete' : index > step ? 'Upcoming' :
      activeRecord.pay === 'Pending' && index === 4 ? 'Payment pending' : 'Current step';
    return info(stage, badge(status, done ? 'ok' : ''));
  });
  return `${heading('My renewal', 'Continue your demo application or check its status.')}
    <div class="cols">
      <section class="card intro-card">
        <h2>${activeRecord.visit === 2 ? 'Demo renewal complete' : 'Your next step'}</h2>
        <p>${activeRecord.visit === 2 ? 'You can review your completed application.' : stages[step] + ' · ' + (activeRecord.submitted ? 'Application submitted' : 'Draft application')}</p>
        <div class="actions">
          ${goBtn(activeRecord.visit === 2 ? 'View confirmation' : 'Continue renewal', next(), true)}
          ${goBtn('Track application', 'tracking')}
        </div>
      </section>
      <section class="card">
        <h2>${esc(activeRecord.name)}</h2>
        ${info('Demo license', cls() + ' · DEMO-•••-' + (101 + scenarioIndex))}
        ${info('Expires', exp())}
        ${info('Renewal category', names[scenarioIndex])}
        ${info('Eligibility', activeRecord.checked ? 'Assessed' : scenarioIndex === SCENARIO.VIOLATION ? 'Action required' : 'Assessment needed')}
      </section>
    </div>
    <section class="card"><h2>Renewal progress</h2>${progress.join('')}</section>`;
}

function help() {
  return `${heading('Renewal help center', 'Find help for each step in the demo and links to official LTO services.')}
    <section class="card"><h2>Frequently asked questions</h2>${questions(faq)}</section>
    <section class="card">
      <h2>Official LTO services</h2>
      <p>Go to LTO for current requirements, fees, and actual renewals.</p>
      <div class="resources">
        <a class="link" href="https://portal.lto.gov.ph/ords/f?p=1200:HOME::::::">Official LTMS portal</a>
        <a class="link" href="https://lto.gov.ph/">Land Transportation Office website</a>
      </div>
    </section>`;
}
