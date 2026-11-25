const additionalRequirements = {
  [SCENARIO.EXAMINATIONS]: 'Additional examinations',
  [SCENARIO.REORIENTATION]: 'Driver’s Reorientation Course',
  [SCENARIO.ADVANCE]: 'Advance-renewal documents',
};

function eligibility() {
  const clearanceNeeded = scenarioIndex === SCENARIO.VIOLATION && !activeRecord.cleared;
  const status = clearanceNeeded ? 'Action required' :
    scenarioIndex === SCENARIO.STANDARD ? 'Eligible' : 'Additional requirements';
  const continueButton = clearanceNeeded
    ? btn('Apply sample violation clearance', 'clearViolation()', true)
    : btn('Continue to Requirements', 'confirmEligibility()', true);
  return `${heading('Renewal eligibility', 'Review the assessment for your selected demonstration record.')}
    <div class="card">
      ${badge(status)}<h2>${names[scenarioIndex]}</h2><p>${reasons[scenarioIndex]}</p>
      ${info('License expiration', exp())}
      ${info('CDE requirement', scenarioIndex === SCENARIO.EDUCATION ? 'Required' : 'Not required in this record')}
      ${info('Examination', scenarioIndex === SCENARIO.EXAMINATIONS ? 'Theoretical and practical' : 'No additional exam')}
      ${info('Unsettled violations', clearanceNeeded ? 'Clearance required' : 'None outstanding')}
      ${note('This assessment uses fictional rules and records. Confirm actual eligibility with LTO.')}
      <br>${continueButton}
    </div>`;
}

function requirementChecklist() {
  const items = [
    ['Existing driver’s license', true, 'Matched to your fictional driver record.', ''],
    ['Medical certificate', activeRecord.med, 'Verify the certificate submitted by the sample clinic.', 'medical'],
  ];
  if (scenarioIndex === SCENARIO.EDUCATION) {
    items.push(['CDE certificate', activeRecord.cde, 'Complete the sample lessons and assessment.', 'learning']);
  }
  const additional = additionalRequirements[scenarioIndex];
  if (additional) items.push([additional, activeRecord.extra, reasons[scenarioIndex], 'extra']);
  return items;
}
function requirements() {
  const checklist = requirementChecklist();
  const done = checklist.filter(([, verified]) => verified).length;
  const items = checklist.map(([title, verified, description, route]) => {
    const status = verified ? 'Verified' : route === 'medical' ? 'Pending verification' : 'Action required';
    let action = '';
    if (route === 'extra') action = btn(verified ? 'Review record' : 'Review procedure', 'extra()');
    else if (route === 'medical') action = goBtn(verified ? 'View certificate' : 'Verify certificate', route);
    else if (route === 'learning') action = goBtn(verified ? 'Review lessons' : 'Open lessons', route);
    return `<div class="item"><div>
      <h3>${title}</h3><p>${description}</p>${badge(status, verified ? 'ok' : 'warn')}
    </div>${action}</div>`;
  });
  return `${heading('Your requirements checklist', 'Review the items your sample applicant needs to complete.')}
    <section class="card">
      <div class="titleline"><h2>Documents and requirements</h2>${badge(done + ' of ' + checklist.length + ' verified')}</div>
      ${items.join('')}
      ${done === checklist.length
        ? `<div class="actions">${btn('Continue to application', "advance(2,'application')", true)}</div>`
        : note('Complete the outstanding items to continue to your application.') }
    </section>`;
}
function extra(){modal('Additional renewal procedure','<p>'+reasons[scenarioIndex]+'</p><p>Use the fictional completion record to simulate verification of this requirement.</p>'+btn('Verify sample completion record',"activeRecord.extra=true;save();dialog.close();render()",true))}
function medical(){return heading('Medical certificate verification','Use a fictional certificate number to check the clinic submission.')+'<div class="card"><label class="field">Sample clinic record<select onchange="$(\'cert\').value=this.value">'+['Verified','Pending','Expired','Mismatch','Temporary','Invalid'].map((x,i)=>'<option value="MED-00'+(i+1)+'">'+x+' · MED-00'+(i+1)+'</option>').join('')+'</select></label><label class="field">Medical Certificate Number<input id="cert" value="MED-001" placeholder="MED-001"></label>'+btn('Verify Certificate','verify()',true)+'<div id="result" role="status">'+(activeRecord.med?note('Verified · Sample clinic record on file.'):'')+'</div><br>'+goBtn('Return to Renewal Checklist','requirements')+'</div>'}
const certificateErrors = {
  'MED-002': 'Awaiting clinic submission. Choose the verified sample record after the simulated clinic update.',
  'MED-003': 'Certificate expired. Select the renewed sample record MED-001 and verify again.',
  'MED-004': 'Applicant details do not match. Choose the corrected clinic record MED-001.',
  'MED-005': 'Temporary verification error. Select the recovered record MED-001 and retry.',
};

async function verify() {
  if (busy) return;
  const code = $('cert').value.trim();
  const target = $('result');
  const record = activeRecord;
  busy = true;
  target.textContent = 'Verifying certificate…';
  try {
    await delay();
    if (code === 'MED-001') {
      record.med = true;
      persist(record);
      target.innerHTML = note('Certificate verified · Sample clinic: Mabuhay Demo Clinic. Fictional record matched to ' + esc(record.name) + '.');
    } else {
      const error = Object.hasOwn(certificateErrors, code) ? certificateErrors[code] :
        'Certificate not found. Check the number or select a sample clinic record and retry.';
      target.innerHTML = note(error);
    }
  } finally {
    busy = false;
  }
}

function learning(){return heading('Comprehensive Driver’s Education',cls()+' category · Demonstration course')+'<div class="card"><h2>Learning modules</h2><p>'+activeRecord.lessons.filter(Boolean).length+' of 2 lessons completed.</p>'+[['Sharing the road','Before a turn, check mirrors and blind spots and give pedestrians time to cross.'],['Preparing for your visit','Review your appointment and bring the original documents listed in your renewal checklist.']].map(([t,d],i)=>'<details><summary>'+t+' · '+(activeRecord.lessons[i]?'Completed':'Continue learning')+'</summary><p>'+d+'</p>'+btn('Mark lesson complete','activeRecord.lessons['+i+']=true;save();render()')+'</details>').join('')+'<br>'+goBtn('Examination information','exam',true)+' '+goBtn('Return to Renewal Checklist','requirements')+'</div>'}

function exam() {
  const questions = [
    ['Before turning, what should you check?', 'Mirrors and blind spots', 'Only the dashboard'],
    ['What should you bring to the visit?', 'A payment screenshot only', 'Original documents on the checklist'],
  ];
  return `${heading('Sample assessment', 'Answer both questions correctly to complete this demo requirement.')}
    <div class="card">
      <h2>Assessment details</h2>
      <p>Complete both sample lessons before starting.</p>
      ${info('Previous attempt', activeRecord.attempt || 'No attempt yet')}
      ${activeRecord.lessons.every(Boolean) ? btn('Start sample assessment', "$('quiz').hidden=false;$('q0').focus()", true) : goBtn('Continue learning', 'learning', true)}
      <form hidden id="quiz" onsubmit="grade(event)">
        ${questions.map(([question, ...answers], index) => `<label class="field">${question}
          <select id="q${index}" required><option value="" selected disabled>Choose an answer</option>${options(answers)}</select>
        </label>`).join('')}
        <button type="submit" class="btn primary">Check my answers</button>
      </form>
      <p id="grade" role="status"></p>
      <div class="actions">${goBtn('Back to requirements', 'requirements')}</div>
    </div>`;
}
function grade(event) {
  event.preventDefault();
  const correctAnswers = [1, 2];
  const score = correctAnswers.filter((answer, index) => $('q' + index).selectedIndex === answer).length;
  const passed = score === correctAnswers.length;
  activeRecord.attempt = `${score}/${correctAnswers.length} · ${passed ? 'Passed' : 'Review lessons and retry'}`;
  if (passed) activeRecord.cde = true;
  save();
  $('grade').textContent = activeRecord.attempt;
}

function clearViolation() {
  activeRecord.cleared = true;
  save();
  render();
  toast('Demo clearance applied');
}

function confirmEligibility() {
  activeRecord.checked = true;
  advance(1, 'requirements');
}
