const faq=[['How do I add a medical certificate?','Open Medical certificate in your renewal tasks. Enter the clinic name and issue date, attach the certificate file, and select Continue. The file is stored in this browser.'],['Do I need Comprehensive Driver’s Education?','Complete the CDE exam before continuing to the medical certificate.'],['Can I correct my application?','Choose Edit details on the review page. After making a correction, select Review application and check the updated details before continuing.'],['How do I change an appointment?','Before paying, reopen Appointment, select a branch, and choose an available day and time.'],['How do I pay?','Choose Pay Online to record a payment selection, or Pay at LTO Office to get a payment slip. Online payments are not processed here. View your payment record on Application status.'],['Where can I track my application?','Open Renewal tasks in the header, then choose View all renewal tasks. The checklist shows each task and what to do next.']];

function account() {
  if (!sessionUser) return go('login');
  modal('Your account', `<div class="account-panel">
    <div class="account-identity">
      <span class="account-icon">${ic('user')}</span>
      <div>
        <h3>Renewal Desk account</h3>
        <p>Signed in</p>
      </div>
    </div>
    <p class="error" id="account-error" role="alert"></p>
  </div>`, btn('Sign out', 'signOut(this)'));
}


function header(compact = false) {
  const active = route => page === route ? ' aria-current="page"' : '';
  const hasMonitor = Boolean(sessionUser && !['login', 'register'].includes(page));
  return `<div class="notice${compact ? ' compact-notice' : ''}"><div class="wrap">${ic('info')}<span>Independent service — not affiliated with LTO. Applications and payments are not submitted.</span></div></div>
    <header class="site-header${hasMonitor ? ' with-task-monitor' : ''}${compact ? ' compact-header' : ''}"><div class="wrap head">
      <a class="brand" href="#${sessionUser ? renewalLanding() : 'login'}" aria-label="Renewal Desk">
        <img class="lto-logo" src="download.png" width="148" height="148" alt="Land Transportation Office logo">
        <span><strong>Renewal Desk</strong><small>Driver’s license renewal</small></span>
      </a>
      ${hasMonitor ? renewalTaskMonitor() : ''}
      ${compact ? '' : `<div class="mobile-tools">
        <a class="nav quick-help" href="#help"${active('help')}>Help</a>
        <button type="button" class="btn" id="menu-button" aria-controls="site-navigation" aria-expanded="false" onclick="toggleMenu()">${ic('menu')} Menu</button>
      </div>
      <nav id="site-navigation" class="site-nav" aria-label="Main navigation">
        <a class="nav" href="#help"${active('help')}>Help center</a>
        ${sessionUser ? `<button type="button" class="btn" aria-haspopup="dialog" onclick="closeMenu(true); account()">${ic('user')} Account</button>` : `<a class="btn" href="#login">${ic('user')} Sign in</a>`}
      </nav>`}
    </div></header>`;
}

function toggleMenu() {
  const open = $('site-navigation').classList.toggle('open');
  $('menu-button').setAttribute('aria-expanded', String(open));
  if (open) closeTaskMonitor();
}

function closeMenu(restoreFocus = false) {
  const nav = $('site-navigation');
  if (!nav?.classList.contains('open')) return;
  toggleMenu();
  if (restoreFocus) $('menu-button').focus();
}
function login() {
  return `<section class="entry-card sign-in-card" aria-labelledby="sign-in-title">
    <div class="sign-in-heading">
      <img class="sign-in-art" src="license-art.svg" width="500" height="280" alt="">
      <h1 id="sign-in-title">Sign in to Renewal Desk</h1>
      <p>Access your driver’s license renewal application and appointments.</p>
    </div>
    <form id="sign-in-form" onsubmit="submitAccountForm(event, 'login')" oninput="clearSignInFieldError(event.target)" method="post" novalidate>
      <div class="field">
        <label for="username">Email or username</label>
        <input id="username" name="username" placeholder="Enter your email or username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="254" aria-describedby="username-error" required>
        <p class="error auth-field-error" id="username-error"></p>
      </div>
      ${passwordField()}
      <div class="sign-in-options">
        <label class="remember-me"><input type="checkbox" name="remember"> Remember me</label>
        <a class="link" href="#help" aria-haspopup="dialog" onclick="event.preventDefault(); passwordHelp()">Forgot password?</a>
      </div>
      <p class="error" role="alert" tabindex="-1"></p>
      <button class="btn primary sign-in-button" type="submit">Sign in</button>
    </form>
    <a class="btn create-account-button" href="#register">Create an account</a>
  </section>`;
}

function passwordHelp() {
  modal('Forgot password?', `<p>Contact the Renewal Desk administrator for help recovering your account. Password reset email is not available.</p>
    <div class="actions">
      <a class="btn" href="#register">Create an account</a>
    </div>`);
}

function passwordField(registration = false) {
  return `<div class="field">
    <label for="password">Password</label>
    <div class="password-field">
      <input id="password" name="password" type="password" placeholder="${registration ? 'Choose a password' : 'Enter your password'}" autocomplete="${registration ? 'new-password' : 'current-password'}" maxlength="256" required oninput="syncPasswordToggle(this)" ${registration ? 'minlength="12" aria-describedby="password-hint"' : 'aria-describedby="password-error"'}>
      <button type="button" class="password-toggle" aria-controls="password" aria-label="Show password" hidden onclick="togglePassword(this)">${ic('eyeOff')}</button>
    </div>
    ${registration ? '<p id="password-hint" class="password-hint">Use at least 12 characters.</p>' : '<p class="error auth-field-error" id="password-error"></p>'}
  </div>`;
}

function register() {
  return `<section class="entry-card sign-in-card" aria-labelledby="register-title">
    <h1 id="register-title">Create an account</h1>
    <p class="account-intro">Use an email address you control and a unique password. Registration does not send email.</p>
    <form onsubmit="submitAccountForm(event, 'register')" oninput="validatePasswordConfirmation(this)" method="post">
      <div class="field">
        <label for="register-email">Email address</label>
        <input id="register-email" name="email" type="email" placeholder="Enter your email address" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="254" required>
      </div>
      ${passwordField(true)}
      <div class="field">
        <label for="confirm-password">Confirm password</label>
        <input id="confirm-password" name="confirmPassword" type="password" placeholder="Re-enter your password" autocomplete="new-password" maxlength="256" minlength="12" required>
      </div>
      <p class="error" role="alert" tabindex="-1"></p>
      <button class="btn primary sign-in-button" type="submit">Create account</button>
    </form>
    <p class="account-switch">Already have an account? <a class="link" href="#login">Sign in</a></p>
  </section>`;
}

function help() {
  return `<div class="help-back">${btn('Back', 'returnFromHelp()')}</div>
    ${heading('Renewal help center', 'Find guidance for each step and links to official LTO services.')}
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
