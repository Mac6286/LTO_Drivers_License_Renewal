let month = 0;
const slotsLost = new Set();

function resetBooking() {
  resetBookingMonth();
  slotsLost.clear();
}
const offices = {
  'Quezon City': '12 Sample Avenue, Quezon City',
  Makati: '28 Demo Street, Makati City',
  Pasig: '6 Example Road, Pasig City',
};

const officeNames = Object.keys(offices);
const firstBookingYear = 2026;
const firstBookingMonth = 11;
const lastBookingOffset = 5;
const bookDay = new Intl.DateTimeFormat('en-PH', { dateStyle: 'full' });

function appointment() {
  return `${heading('Book your appointment', 'Choose a sample office, date, and time for your visit.')}
    <div class="card">
      <h2>Choose an office</h2>
      <label class="field">Find an office
        <input id="search" type="search" placeholder="For example, Quezon City" oninput="filterOffice()">
      </label>
      <label class="field">LTO office<select id="office" onchange="changeOffice(this.value)"></select></label>
      <p id="office-results" role="status"></p>
      <div id="booking"></div>
    </div>`;
}

function filterOffice() {
  const query = $('search').value.trim().toLowerCase();
  const found = officeNames.filter(name => offices[name].toLowerCase().includes(query));
  const choices = activeRecord.office && !found.includes(activeRecord.office) ? [activeRecord.office, ...found] : found;
  const office = $('office');
  office.innerHTML = '<option value="">Select a sample office</option>' + options(choices);
  office.value = activeRecord.office;
  $('office-results').textContent = found.length ? '' : 'No matching offices. Try Makati, Pasig, or Quezon City.';
}

function changeOffice(office) {
  activeRecord.office = office;
  activeRecord.date = '';
  activeRecord.time = '';
  activeRecord.bookingConfirmed = false;
  month = 0;
  save();
  booking();
}

function resetBookingMonth() {
  if (!activeRecord.date) {
    month = 0;
    return;
  }
  const [year, selectedMonth] = activeRecord.date.split('-').map(Number);
  const offset = (year - firstBookingYear) * 12 + selectedMonth - 1 - firstBookingMonth;
  month = Math.min(lastBookingOffset, Math.max(0, offset)) || 0;
}

function dateStr(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function friendlyDate(isoDate) {
  return bookDay.format(new Date(isoDate + 'T12:00:00'));
}

function visitDetails() {
  return activeRecord.date ? esc(activeRecord.office) + ' · ' + friendlyDate(activeRecord.date) + ' · ' + esc(activeRecord.time) : 'No appointment selected';
}

function availability(date) {
  if (date.getDay() === 0 || date.getDay() === 6) return 'Closed';
  return (date.getDate() + officeNames.indexOf(activeRecord.office)) % 6 === 0 ? 'Fully booked' : 'Available';
}

function moveMonth(offset) {
  month += offset;
  const focusId = month === 0 ? 'month-next' : month === lastBookingOffset ? 'month-previous' :
    offset < 0 ? 'month-previous' : 'month-next';
  booking(focusId);
}

function pickDate(date, focusId) {
  if (date !== activeRecord.date) {
    activeRecord.date = date;
    activeRecord.time = '';
    activeRecord.bookingConfirmed = false;
    save();
  }
  booking(focusId);
}

function pickTime(time, focusId) {
  activeRecord.time = time;
  activeRecord.bookingConfirmed = false;
  save();
  booking(focusId);
}

function booking(focusId) {
  const target = $('booking');
  if (!activeRecord.office) {
    target.innerHTML = note('Select an office to see the available dates.');
    return;
  }

  const first = new Date(firstBookingYear, firstBookingMonth + month, 1);
  const length = new Date(firstBookingYear, firstBookingMonth + month + 1, 0).getDate();
  const label = first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  const dates = Array.from({ length }, (_, index) => {
    const day = index + 1;
    const date = new Date(first.getFullYear(), first.getMonth(), day);
    return { day, id: dateStr(date), status: availability(date), label: bookDay.format(date) };
  });
  const available = dates.filter(date => date.status === 'Available');
  const days = dates.map(({ day, id, status, label: dateName }) => {
    const selected = id === activeRecord.date;
    return `<button type="button" id="date-${id}" aria-label="${dateName}, ${status}" aria-pressed="${selected}"
      class="day${status === 'Fully booked' ? ' booked' : ''}${selected ? ' chosen' : ''}"
      ${status === 'Available' ? `onclick="pickDate('${id}', 'date-${id}')"` : 'disabled'}>${day}</button>`;
  });

  const times = (activeRecord.office === 'Makati' ? ['8:30 AM', '11:00 AM', '2:30 PM'] :
    activeRecord.office === 'Pasig' ? ['9:30 AM', '1:30 PM', '3:00 PM'] :
    ['9:00 AM', '10:00 AM', '2:00 PM']).filter(time => !slotsLost.has(activeRecord.office + activeRecord.date + time));
  const timeButtons = times.map((time, index) =>
    `<button type="button" class="btn${activeRecord.time === time ? ' primary' : ''}" id="time-${index}"
      aria-pressed="${activeRecord.time === time}" onclick="pickTime('${time}', 'time-${index}')">${time}</button>`).join('');
  const selectedInMonth = available.some(date => date.id === activeRecord.date);

  target.innerHTML = `${note(offices[activeRecord.office] + ' · Sample office hours are Monday to Friday, 8 AM to 4 PM.')}
    <div class="datehead">
      <button type="button" class="btn" id="month-previous" onclick="moveMonth(-1)" aria-label="Previous month"${month === 0 ? ' disabled' : ''}>Previous</button>
      <b id="month-label" aria-live="polite">${label}</b>
      <button type="button" class="btn" id="month-next" onclick="moveMonth(1)" aria-label="Next month"${month === lastBookingOffset ? ' disabled' : ''}>Next</button>
    </div>
    <label class="field date-picker">Available dates
      <select id="mobile-date" onchange="pickDate(this.value, 'mobile-date')">
        <option value="" disabled${selectedInMonth ? '' : ' selected'}>Choose a date</option>
        ${available.map(date => `<option value="${date.id}"${date.id === activeRecord.date ? ' selected' : ''}>${date.label}</option>`).join('')}
      </select>
    </label>
    <div class="calendar-region">
      <div class="calendar" role="group" aria-labelledby="month-label">
        ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => `<b aria-hidden="true">${day}</b>`).join('')}
        ${'<span aria-hidden="true"></span>'.repeat(first.getDay())}${days.join('')}
      </div>
      <p><small>Crossed-out dates are fully booked. The office is closed on weekends.</small></p>
    </div>
    ${activeRecord.date ? `<section class="appointment-times" aria-labelledby="time-title">
      <h3 id="time-title">Choose a time for ${friendlyDate(activeRecord.date)}</h3>
      ${times.length ? `<div class="actions">${timeButtons}</div>` : note('Every time on this date is booked. Choose another date.')}
    </section>` : note('Choose an available date to see visit times.')}
    ${activeRecord.time ? `<section class="appointment-review" aria-labelledby="visit-title">
      <h2 id="visit-title">Review your visit</h2>
      ${info('Appointment', visitDetails())}
      ${note('Bring your driver’s license and the original documents from your checklist.')}
      <div class="actions">
        ${btn('Continue to fees', 'confirmBooking()', true)}
        ${btn('Simulate a booking conflict', 'loseSlot()')}
      </div>
    </section>` : ''}`;

  if (focusId) $(focusId)?.focus();
}

function confirmBooking() {
  if (!activeRecord.office || !activeRecord.date || !activeRecord.time) return;
  activeRecord.bookingConfirmed = true;
  advance(4, 'payment');
}

function loseSlot() {
  slotsLost.add(activeRecord.office + activeRecord.date + activeRecord.time);
  activeRecord.time = '';
  activeRecord.bookingConfirmed = false;
  save();
  booking();
  const time = $('time-0');
  if (time) time.focus();
  else {
    const desktopDate = $('date-' + activeRecord.date);
    if (desktopDate?.offsetParent) desktopDate.focus();
    else $('mobile-date').focus();
  }
  toast('That time was taken. Choose another time or date.');
}
