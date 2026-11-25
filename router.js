let page = '';

function go(route) {
  if (location.hash !== '#' + route) {
    location.hash = route;
    return;
  }
  render();
  focusMain();
}

const views = { home, help, login, dashboard, eligibility, requirements, medical, learning, exam, application, appointment, payment, confirmation, tracking };
const viewSteps = { eligibility: 0, requirements: 1, medical: 1, learning: 1, exam: 1, application: 2, appointment: 3, payment: 4, confirmation: 5 };
const viewTitles = {
  home: 'Driver’s license renewal', login: 'Demo account', help: 'Help center', dashboard: 'My renewal',
  eligibility: 'Eligibility', requirements: 'Requirements', medical: 'Medical certificate', learning: 'Learning',
  exam: 'Assessment', application: 'Application', appointment: 'Appointment', payment: 'Payment',
  confirmation: 'Confirmation', tracking: 'Application status',
};
const filipinoGuidance = {
  home: 'Simulan ang pag-renew o ipagpatuloy ang iyong aplikasyon.',
  login: 'Pumili ng halimbawang account upang magpatuloy.',
  dashboard: 'Tingnan ang iyong rekord at ipagpatuloy ang pag-renew.',
  eligibility: 'Suriin ang resulta para sa iyong lisensya.',
  requirements: 'Kumpletuhin ang mga kinakailangan.',
  medical: 'Pumili ng halimbawang sertipiko at beripikahin ito.',
  learning: 'Tapusin ang dalawang aralin.',
  exam: 'Sagutin ang dalawang tanong.',
  application: 'Suriin at kumpirmahin ang impormasyon.',
  appointment: 'Pumili ng opisina, petsa, at oras.',
  payment: 'Suriin ang mga bayarin bago kumpirmahin.',
  confirmation: 'Dalhin ang iyong mga dokumento sa opisina.',
  tracking: 'Tingnan ang katayuan ng aplikasyon.',
  help: 'Piliin ang tanong na nais mong basahin.',
};

function progress(step) {
  return `<div class="progress-block">
    <p class="progress-label"><span>Step ${step + 1} of ${stages.length}</span><strong>${stages[step]}</strong></p>
    <div class="progress" aria-hidden="true">
      ${stages.map((_, i) => `<span class="${i === step ? 'current' : i < currentStep() ? 'done' : ''}"></span>`).join('')}
    </div>
  </div>`;
}

function breadcrumb(route) {
  const hasDashboard = route !== 'dashboard' && route !== 'help' && route !== 'login';
  return `<nav class="breadcrumb" aria-label="Breadcrumb">
    <ol><li><a class="link" href="#home">Home</a></li>
      ${hasDashboard ? '<li><a class="link" href="#dashboard">My renewal</a></li>' : ''}
      <li aria-current="page">${viewTitles[route]}</li>
    </ol>
  </nav>`;
}

function routeForHash() {
  const requested = location.hash.slice(1) || 'home';
  if (!Object.hasOwn(views, requested)) return 'home';
  if (['home', 'help', 'login'].includes(requested)) return requested;
  if (db.active == null) return 'login';
  if ((viewSteps[requested] || 0) > activeRecord.stage) return next();
  if (['learning', 'exam'].includes(requested) && scenarioIndex !== SCENARIO.EDUCATION) return 'requirements';
  if ((activeRecord.pay === 'Pending' || activeRecord.pay === 'Paid') && Object.hasOwn(viewSteps, requested) && viewSteps[requested] < 4) return next();
  if (requested === 'payment' && currentStep() < 4) return 'appointment';
  return requested;
}

function render() {
  const route = routeForHash();
  const interior = route !== 'home';
  const guided = Object.hasOwn(viewSteps, route) || route === 'dashboard' || route === 'tracking';
  const openingAppointment = route === 'appointment' && page !== route;
  page = route;
  if (openingAppointment) resetBookingMonth();
  document.title = viewTitles[route] + ' | Renewal Desk';
  const guidance = db.fil ? note(filipinoGuidance[route], 'fil') : '';

  app.innerHTML = `${header()}
    <main tabindex="-1" id="main"${interior ? ' class="interior"' : ''}>
      ${interior ? breadcrumb(route) : ''}
      ${guided ? progress(viewSteps[route] ?? currentStep()) : ''}
      ${guidance && !interior ? `<div class="wrap language-note">${guidance}</div>` : guidance}
      ${views[route]()}
    </main>
    <footer class="foot">
      <div class="wrap">
        <div><strong>Renewal Desk</strong><p>An unofficial LTO design demo for practice.</p></div>
        <a class="link" href="#help">Help and official LTO links</a>
      </div>
    </footer>`;
  if (route === 'appointment') {
    filterOffice();
    booking();
  }
}

function focusMain() {
  window.scrollTo(0, 0);
  const heading = $('main').querySelector('h1');
  heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
}

window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close();
  render();
  focusMain();
});
window.addEventListener('pagehide', () => { if (page === 'application') capture(); });
document.addEventListener('input', event => {
  if (page === 'application' && ['driver', 'email'].includes(event.target.id)) capture();
});
document.addEventListener('click', event => {
  if (event.target.closest('.skip')) {
    event.preventDefault();
    $('main').focus();
  }
  if (event.target.closest('a')?.getAttribute('href') === location.hash) closeMenu(true);
  if (!event.target.closest('.head')) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open) closeMenu(true);
});
render();
