let page = '';
let helpReturnPage = '';

function go(route) {
  if (location.hash !== '#' + route) {
    location.hash = route;
    return;
  }
  render();
  focusMain();
}

const views = { help, login, register, 'before-start': beforeStart, dashboard, eligibility: requirements, requirements, license: driverLicense, medical, learning, exam, application, 'application-review': applicationReview, appointment, payment, 'online-payment': onlinePayment, confirmation, tracking, 'thank-you': thankYou };
const viewSteps = { eligibility: 0, requirements: 0, license: 1, medical: 1, learning: 1, exam: 1, application: 2, 'application-review': 2, appointment: 3, payment: 4, 'online-payment': 4, confirmation: 4, 'thank-you': 5 };
const viewTitles = {
  dashboard: 'Renewal tasks',
  'before-start': 'Before you start',
  register: 'Create an account',
  login: 'Sign in', help: 'Help center',
  eligibility: 'Requirements', requirements: 'Requirements', license: 'License documents', medical: 'Medical certificate', learning: 'Learning',
  exam: 'CDE exam', application: 'Application', 'application-review': 'Review application', appointment: 'Appointment', payment: 'Payment', 'online-payment': 'Online payment',
  confirmation: 'Application status', tracking: 'Application status', 'thank-you': 'Thank you',
};
const editableRoutes = ['application', 'application-review', 'license', 'medical', 'exam', 'appointment'];
function returnFromHelp() {
  go(helpReturnPage || (sessionUser ? renewalLanding() : 'login'));
}

function progress(step) {
  return `<div class="progress-block">
    <p class="progress-label"><span>Step ${step + 1} of ${stages.length}</span><strong>${stages[step]}</strong></p>
    <div class="progress" aria-hidden="true">
      ${stages.map((_, i) => `<span class="${i === step ? 'current' : i < currentStep() ? 'done' : ''}"></span>`).join('')}
    </div>
  </div>`;
}

function breadcrumb(route) {
  if (route === 'dashboard') return '';
  const parent = sessionUser ? '<a class="link" href="#dashboard">Renewal tasks</a>' : '<a class="link" href="#login">Sign in</a>';
  return `<nav class="breadcrumb" aria-label="Breadcrumb">
    <ol><li>${parent}</li>
      <li aria-current="page">${viewTitles[route]}</li>
    </ol>
  </nav>`;
}

function routeForHash() {
  const requested = location.hash.slice(1);
  if (!Object.hasOwn(views, requested)) return sessionUser ? renewalLanding() : 'login';
  if (['help', 'login', 'register'].includes(requested)) return requested;
  if (!sessionUser) return 'login';
  if (requested === 'thank-you' && !paymentDocument()) return 'tracking';
  if ((viewSteps[requested] || 0) > currentStep()) return next();
  if (activeRecord.visit && editableRoutes.includes(requested)) return 'tracking';
  if (activeRecord.submitted || activeRecord.pay === 'Paid') {
    if (Object.hasOwn(viewSteps, requested) && viewSteps[requested] < 4 &&
        !editableRoutes.includes(requested)) return 'tracking';
  } else if (requested === 'confirmation') return next();
  if (['payment', 'online-payment'].includes(requested) && (activeRecord.submitted || paymentDocument())) return 'tracking';
  if (['exam', 'learning', 'medical'].includes(requested) && needsLicenseEvidence()) return 'license';
  if (requested === 'medical' && needsCdeExam()) return 'exam';
  if (requested === 'application-review' && !activeRecord.applicationReady) return 'application';
  return requested;
}

function render() {
  const route = routeForHash();
  const entry = ['login', 'register'].includes(route);
  const guided = (route !== 'exam' && Object.hasOwn(viewSteps, route)) || route === 'tracking';
  if (route === 'help' && page !== 'help') helpReturnPage = page;
  page = route;
  document.title = viewTitles[route] + ' | Renewal Desk';

  app.innerHTML = `${header(entry)}
    <main tabindex="-1" id="main" class="${entry ? 'entry-main entry-' + route : 'interior'}">
      ${entry ? '' : breadcrumb(route)}
      ${guided ? progress(viewSteps[route] ?? currentStep()) : ''}
      ${views[route]()}
    </main>
    ${entry ? '' : `<footer class="foot">
      <div class="wrap">
        <div><strong>Renewal Desk</strong><p>Independent renewal guidance. Not an LTO service.</p></div>
        ${route === 'help' ? '' : '<a class="link" href="#help">Help and official LTO links</a>'}
      </div>
    </footer>`}`;
}

function focusMain() {
  window.scrollTo(0, 0);
  const heading = $('main')?.querySelector('h1');
  if (!heading) return;
  heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
}

window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close();
  render();
  focusMain();
});
document.addEventListener('click', event => {
  if (event.target.closest('.skip')) {
    event.preventDefault();
    $('main')?.focus();
  }
  if (event.target.closest('a')?.getAttribute('href') === location.hash) closeMenu(true);
  if (!event.target.closest('.head')) closeMenu();
  if (!event.target.closest('#renewal-task-monitor')) closeTaskMonitor();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || dialog.open) return;
  if (!closeTaskMonitor(true)) closeMenu(true);
});
restoreSession().then(render);
