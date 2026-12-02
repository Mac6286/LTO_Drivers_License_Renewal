const legacyOfficeTimes = new Map([
  ['Quezon City', ['9:00 AM', '2:00 PM']],
  ['Makati', ['8:30 AM', '2:30 PM']],
  ['Pasig', ['9:30 AM', '1:30 PM']],
]);
const defaultOfficeTimes = ['9:00 AM', '2:00 PM'];
const bookingWindowDays = 30;
const bookingDateLabel = new Intl.DateTimeFormat('en-PH', { dateStyle: 'full', timeZone: 'UTC' });
const appointmentMonthLabel = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' });
let appointmentCalendarMonth = '';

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

function appointmentDateStatus(day) {
  const index = appointmentDates().indexOf(day);
  if (index === -1) return savedAppointment() && activeRecord.date === day ? 'available' : 'unavailable';
  if (index % 5 === 4 && !(savedAppointment() && activeRecord.date === day)) return 'full';
  return 'available';
}

function appointmentCalendar() {
  const dates = appointmentDates();
  const selectedDate = activeRecord.date && savedAppointment() ? activeRecord.date : dates[0] ?? manilaDate();
  appointmentCalendarMonth ||= selectedDate.slice(0, 7);
  const [year, month] = appointmentCalendarMonth.split('-').map(Number);
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const minMonth = manilaDate().slice(0, 7);
  const maxMonth = dates[dates.length - 1]?.slice(0, 7) ?? minMonth;
  const cells = Array.from({ length: firstDay.getUTCDay() }, () =>
    '<span class="appointment-calendar-empty" aria-hidden="true"></span>');

  for (let dayNumber = 1; dayNumber <= dayCount; dayNumber++) {
    const day = `${year}-${String(month).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
    const status = appointmentDateStatus(day);
    const selected = day === activeRecord.date;
    const unavailableLabel = status === 'full' ? 'Fully booked' : status === 'unavailable' ? 'Unavailable' : '';
    cells.push(`<button type="button" class="appointment-calendar-day${status === 'full' ? ' fully-booked' : ''}${selected ? ' selected' : ''}"
        aria-label="${esc(friendlyDate(day) + (unavailableLabel ? ', ' + unavailableLabel : ''))}"
        aria-pressed="${selected}"${status !== 'available' ? ' disabled' : ''}
        onclick="changeAppointmentDate('${day}')"><span>${dayNumber}</span>${status === 'full' ? '<small>Full</small>' : ''}</button>`);
  }

  return `<div class="appointment-calendar" aria-label="Appointment dates">
    <div class="appointment-calendar-header">
      <button type="button" class="btn" aria-label="Previous month"${appointmentCalendarMonth <= minMonth ? ' disabled' : ''}
        onclick="changeAppointmentCalendarMonth(-1)">‹</button>
      <h2 aria-live="polite">${appointmentMonthLabel.format(firstDay)}</h2>
      <button type="button" class="btn" aria-label="Next month"${appointmentCalendarMonth >= maxMonth ? ' disabled' : ''}
        onclick="changeAppointmentCalendarMonth(1)">›</button>
    </div>
    <div class="appointment-calendar-grid" role="group" aria-label="Days of the week">
      ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, index) =>
        `<span class="appointment-calendar-weekday" aria-label="${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][index]}">${day}</span>`).join('')}
      ${cells.join('')}
    </div>
    <p class="appointment-calendar-legend"><span class="calendar-legend-full" aria-hidden="true"></span> Fully booked</p>
  </div>`;
}

function changeAppointmentCalendarMonth(offset) {
  const [year, month] = appointmentCalendarMonth.split('-').map(Number);
  const nextMonth = new Date(Date.UTC(year, month - 1 + offset, 1));
  appointmentCalendarMonth = `${nextMonth.getUTCFullYear()}-${String(nextMonth.getUTCMonth() + 1).padStart(2, '0')}`;
  $('appointment-calendar-container').innerHTML = appointmentCalendar();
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
  const back = activeRecord.submitted ? 'tracking' : activeRecord.applicationReady ? 'application-review' : 'application';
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
      <p class="appointment-directory-note">Availability shown is illustrative and may not reflect the branch’s current schedule. Check the <a class="link" href="https://lto.gov.ph/directory/" target="_blank" rel="noopener">official LTO directory</a> before visiting.</p>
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
  appointmentCalendarMonth = '';
  return `<div class="appointment-address">
      <strong>${esc(branch.name)}</strong>
      <p>${esc(branch.address)}</p>
      ${branch.url ? `<a class="link" href="${esc(branch.url)}" target="_blank" rel="noopener">${branch.region === 'BARMM' ? 'Bangsamoro Land Transportation Office' : 'Check office services'}</a>` : ''}
    </div>
    <fieldset class="appointment-calendar-field">
      <legend>Appointment date</legend>
      <p>Select an available date. Fully booked dates are greyed out and cannot be selected.</p>
      <div id="appointment-calendar-container">${appointmentCalendar()}</div>
    </fieldset>
    <div id="appointment-times">${appointmentTimes()}</div>`;
}

function timesForDate(office, date) {
  const branch = appointmentOffices.get(office);
  if (!branch || branch.noRenewal) return [];
  const times = appointmentDateStatus(date) === 'available' ? (legacyOfficeTimes.get(office) ?? defaultOfficeTimes) : [];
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
  appointmentCalendarMonth = '';
  save();
  $('appointment-options').innerHTML = appointmentOptions();
  $('appointment-error').textContent = '';
}

function changeAppointmentDate(date) {
  if (appointmentDateStatus(date) !== 'available') return;
  activeRecord.date = date;
  activeRecord.time = '';
  activeRecord.bookingConfirmed = false;
  save();
  $('appointment-calendar-container').innerHTML = appointmentCalendar();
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
  const day = activeRecord.date;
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
  if (save()) go(activeRecord.submitted ? 'tracking' : 'payment');
  else {
    Object.assign(activeRecord, previous);
    updateRenewalTaskMonitor();
    reject('Your appointment could not be saved. Please try again.');
  }
}
