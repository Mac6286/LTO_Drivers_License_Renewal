const legacyOfficeTimes = new Map([
  ['Quezon City', ['9:00 AM', '2:00 PM']],
  ['Makati', ['8:30 AM', '2:30 PM']],
  ['Pasig', ['9:30 AM', '1:30 PM']],
]);
const defaultOfficeTimes = ['9:00 AM', '2:00 PM'];
const bookingWindowDays = 30;
const bookingDateLabel = new Intl.DateTimeFormat('en-PH', { dateStyle: 'full', timeZone: 'UTC' });

function friendlyDate(isoDate) {
  return bookingDateLabel.format(new Date(isoDate + 'T00:00:00Z'));
}

function appointmentSummary() {
  const { office, date, time } = activeRecord;
  if (!office || !date || !time) return 'No appointment selected';
  const branch = appointmentOffices.get(office);
  return [branch?.name ?? office, branch?.address, friendlyDate(date), time].filter(Boolean).join(' · ');
}

const visitDetails = () => esc(appointmentSummary());

function appointmentDates() {
  const dates = [];
  const date = new Date(manilaDate() + 'T00:00:00Z');
  for (let offset = 0; offset < bookingWindowDays; offset++) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
    dates.push(date.toISOString().slice(0, 10));
  }
  return dates;
}

function savedAppointment() {
  const { date, time, bookingConfirmed } = activeRecord;
  return Boolean(date && time && bookingConfirmed !== false);
}

function municipalityInRegion(region, municipality) {
  const place = appointmentMunicipalities.get(municipality);
  return appointmentRegions.has(region) && place?.region === region ? place : null;
}

function officeInMunicipality(region, municipality, office) {
  const branch = appointmentOffices.get(office);
  return municipalityInRegion(region, municipality) && branch?.region === region &&
    branch.municipalityKey === municipality && !branch.noRenewal ? branch : null;
}

function appointmentSelection(record = activeRecord) {
  // Older drafts have an office or municipality, but no explicit region.
  const office = appointmentOffices.get(record.office);
  const municipality = record.appointmentMunicipality ?? office?.municipalityKey ?? '';
  const region = record.appointmentRegion ?? appointmentMunicipalities.get(municipality)?.region ?? '';
  return {
    region: appointmentRegions.has(region) ? region : '',
    municipality: municipalityInRegion(region, municipality) ? municipality : '',
    office: officeInMunicipality(region, municipality, record.office)?.id ?? '',
  };
}

function selectionOptions(placeholder, options, selected = '') {
  return `<option value="">${placeholder}</option>` + options.map(([value, label]) =>
    `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`).join('');
}

function municipalityOptions(region, selected = '') {
  const places = Array.from(appointmentMunicipalities)
    .filter(([, place]) => place.region === region)
    .map(([key, place]) => [key, place.name])
    .sort(([, a], [, b]) => a.localeCompare(b, 'en-PH'));
  return selectionOptions('Select City/Municipality', places, selected);
}

function officeChoices(region, municipality, selected = '') {
  const offices = (municipalityInRegion(region, municipality)?.offices ?? [])
    .filter(branch => branch.region === region && branch.municipalityKey === municipality);
  return {
    count: offices.length,
    options: selectionOptions('Select LTO Office', offices.map(({ id, name }) => [id, name]), selected),
  };
}

function officeMatchMessage(region, municipality, count) {
  if (!region) return 'Select a region to see its cities and municipalities.';
  if (!municipality) return 'Select a city or municipality to see its LTO offices.';
  if (!count) return 'No renewal offices are listed for this city or municipality.';
  return count === 1 ? '1 office in this city or municipality.' : `${count} offices in this city or municipality.`;
}

function resetAppointmentOffices() {
  const { appointmentRegion: region, appointmentMunicipality: municipality } = activeRecord;
  const choices = officeChoices(region, municipality);
  const officeSelect = $('appointment-office');
  officeSelect.innerHTML = choices.options;
  officeSelect.value = '';
  officeSelect.disabled = !municipality;
  $('office-match-count').textContent = officeMatchMessage(region, municipality, choices.count);
  changeAppointmentOffice('');
}

function changeAppointmentRegion(region) {
  activeRecord.appointmentRegion = appointmentRegions.has(region) ? region : '';
  activeRecord.appointmentMunicipality = '';
  const municipalitySelect = $('appointment-municipality');
  municipalitySelect.innerHTML = municipalityOptions(activeRecord.appointmentRegion);
  municipalitySelect.value = '';
  municipalitySelect.disabled = !activeRecord.appointmentRegion;
  resetAppointmentOffices();
}

function changeAppointmentMunicipality(municipality) {
  const region = $('appointment-region').value;
  activeRecord.appointmentRegion = appointmentRegions.has(region) ? region : '';
  activeRecord.appointmentMunicipality = municipalityInRegion(region, municipality) ? municipality : '';
  resetAppointmentOffices();
}

function appointment() {
  const { region, municipality, office } = appointmentSelection();
  const choices = officeChoices(region, municipality, office);
  const back = activeRecord.applicationReady ? 'application-review' : 'application';
  return `<section class="card renewal-panel appointment-panel">
    <h1>Choose an LTO office and appointment</h1>
    <p>Choose a region, then a city or municipality and an LTO office. Pick an appointment date and time after selecting an office.</p>
    <form onsubmit="confirmBooking(event)">
      <label class="field">Region
        <select id="appointment-region" name="region" required onchange="changeAppointmentRegion(this.value)">
          ${selectionOptions('Select Region', Array.from(appointmentRegions), region)}
        </select>
      </label>
      <label class="field">City / Municipality
        <select id="appointment-municipality" name="municipality" required onchange="changeAppointmentMunicipality(this.value)"${region ? '' : ' disabled'}>
          ${municipalityOptions(region, municipality)}
        </select>
      </label>
      <label class="field">LTO Office
        <select id="appointment-office" name="office" required aria-describedby="office-match-count" onchange="changeAppointmentOffice(this.value)"${municipality ? '' : ' disabled'}>
          ${choices.options}
        </select>
      </label>
      <p id="office-match-count" class="office-match-count" role="status">${officeMatchMessage(region, municipality, choices.count)}</p>
      <div id="appointment-options">${office ? appointmentOptions() : ''}</div>
      <p class="appointment-directory-note">Appointment times on this page are for practice. Check the <a class="link" href="https://lto.gov.ph/directory/" target="_blank" rel="noopener">official LTO directory</a> before visiting.</p>
      <p class="error" role="alert" tabindex="-1" id="appointment-error"></p>
      <div class="renewal-actions">
        ${goBtn('Back', back)}
        <button class="btn primary" type="submit">Continue to payment</button>
      </div>
    </form>
  </section>`;
}

function appointmentOptions() {
  const { office, date } = activeRecord;
  const branch = appointmentOffices.get(office);
  if (!branch) return '';
  if (branch.noRenewal) return `<div class="appointment-address">
      <strong>${esc(branch.name)}</strong>
      <p>${esc(branch.address)}</p>
      <p>Choose another office for driver’s license renewal.</p>
    </div>`;
  const dates = appointmentDates();
  if (savedAppointment() && !dates.includes(date)) dates.unshift(date);
  return `<div class="appointment-address">
      <strong>${esc(branch.name)}</strong>
      <p>${esc(branch.address)}</p>
      ${branch.url ? `<a class="link" href="${esc(branch.url)}" target="_blank" rel="noopener">${branch.region === 'BARMM' ? 'Bangsamoro Land Transportation Office' : 'Check office services'}</a>` : ''}
    </div>
    <label class="field" for="appointment-date">Appointment date
      <select id="appointment-date" name="appointmentDate" required onchange="changeAppointmentDate(this.value)">
        <option value="">Choose a date</option>
        ${dates.map(day => `<option value="${esc(day)}"${day === date ? ' selected' : ''}>${friendlyDate(day)}</option>`).join('')}
      </select>
    </label>
    <div id="appointment-times">${appointmentTimes()}</div>`;
}

function timesForDate(office, date) {
  const branch = appointmentOffices.get(office);
  if (!branch || branch.noRenewal) return [];
  const times = appointmentDates().includes(date) ? (legacyOfficeTimes.get(office) ?? defaultOfficeTimes) : [];
  if (savedAppointment() && !times.includes(activeRecord.time)) return [activeRecord.time, ...times];
  return times;
}

function appointmentTimes() {
  const { office, date, time } = activeRecord;
  const times = timesForDate(office, date);
  if (!times.length) return '<p>Choose a date to see the times for that day.</p>';
  return `<fieldset class="appointment-choices booking-times" aria-describedby="appointment-hint">
    <legend>Available times</legend>
    <p id="appointment-hint">${friendlyDate(date)} · Philippine time</p>
    <div class="appointment-slots">
      ${times.map(option => `<label class="appointment-slot">
        <input type="radio" name="slot" value="${esc(option)}" required${option === time ? ' checked' : ''} onchange="selectAppointmentTime(this.value)">
        <span>${esc(option)}</span>
      </label>`).join('')}
    </div>
  </fieldset>`;
}

function changeAppointmentOffice(office) {
  const region = $('appointment-region').value;
  const municipality = $('appointment-municipality').value;
  activeRecord.office = officeInMunicipality(region, municipality, office)?.id ?? '';
  activeRecord.date = '';
  activeRecord.time = '';
  activeRecord.bookingConfirmed = false;
  save();
  $('appointment-options').innerHTML = appointmentOptions();
  $('appointment-error').textContent = '';
}

function changeAppointmentDate(date) {
  activeRecord.date = date;
  activeRecord.time = '';
  activeRecord.bookingConfirmed = false;
  save();
  $('appointment-times').innerHTML = appointmentTimes();
  $('appointment-error').textContent = '';
}

function selectAppointmentTime(time) {
  const { office, date } = activeRecord;
  if (!timesForDate(office, date).includes(time)) return;
  activeRecord.time = time;
  activeRecord.bookingConfirmed = false;
  $('appointment-error').textContent = '';
  save();
}

function confirmBooking(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const { region, municipality, office } = form.elements;
  const branch = officeInMunicipality(region.value, municipality.value, office.value);
  const day = form.elements.appointmentDate?.value;
  const chosenTime = new FormData(form).get('slot');
  const error = $('appointment-error');
  const reject = (message, input) => {
    error.textContent = message;
    (input?.disabled ? error : input ?? error).focus();
  };

  if (!appointmentRegions.has(region.value)) return reject('Select a region.', region);
  if (!municipalityInRegion(region.value, municipality.value)) {
    return reject('Select a city or municipality in that region.', municipality);
  }
  if (!branch || branch.id !== activeRecord.office) {
    return reject('Select an LTO office in the chosen region and city or municipality.', office);
  }
  if (!day || day !== activeRecord.date || !timesForDate(branch.id, day).includes(chosenTime)) {
    return reject('Choose an available appointment date and time.');
  }

  const previous = {
    appointmentRegion: activeRecord.appointmentRegion,
    appointmentMunicipality: activeRecord.appointmentMunicipality,
    time: activeRecord.time,
    stage: activeRecord.stage,
    bookingConfirmed: activeRecord.bookingConfirmed,
  };
  activeRecord.appointmentRegion = region.value;
  activeRecord.appointmentMunicipality = municipality.value;
  activeRecord.time = chosenTime;
  activeRecord.stage = Math.max(previous.stage, 4);
  activeRecord.bookingConfirmed = true;
  if (save()) go('payment');
  else {
    Object.assign(activeRecord, previous);
    updateRenewalTaskMonitor();
    reject('Your appointment could not be saved. Please try again.');
  }
}
