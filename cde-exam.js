const cdeLetters = ['A', 'B', 'C', 'D'];
const cdeExamQuestions = cdeQuestions.slice(0, 3);
const cdePassingPercent = 80;
const cdePassingScore = Math.ceil(cdeExamQuestions.length * cdePassingPercent / 100);

function exam() {
  const { cdeExamDraft, cdeExamResult, cde } = activeRecord;
  if (cdeExamDraft && (cdeExamDraft.index >= cdeExamQuestions.length || cdeExamDraft.answers.length > cdeExamQuestions.length)) {
    activeRecord.cdeExamDraft = {
      index: Math.min(cdeExamDraft.index, cdeExamQuestions.length - 1),
      answers: cdeExamDraft.answers.slice(0, cdeExamQuestions.length),
    };
    save();
  }
  return `<section class="card cde-exam" aria-labelledby="cde-title">
    <h1 id="cde-title">Comprehensive Driver's Education (CDE) Exam</h1>
    <p class="cde-intro">Three questions · 80% passing score</p>
    ${activeRecord.cdeExamDraft ? cdeQuestionView(activeRecord.cdeExamDraft) : cdeExamResult ? cdeResultView(cdeExamResult) :
      cde ? `<div class="cde-content"><p>The CDE exam is already complete for this record.</p>
        <div class="renewal-actions">
          ${goBtn('Continue to medical certificate', 'medical', true)}
        </div></div>` : cdeStartView()}
  </section>`;
}

function cdeStartView() {
  return `<div class="cde-content">
    <h2>Before you begin</h2>
    <p>Choose the one best answer for each question. Each correct answer is worth 1 point.</p>
    <p>You need <strong>${cdePassingScore} of ${cdeExamQuestions.length} correct (${cdePassingPercent}%)</strong> to pass. There is no time limit.</p>
    ${cdeReviewer()}
    <div class="renewal-actions">
      ${goBtn('Back to license documents', 'license')}
      ${btn('Start exam', 'confirmCdeStart()', true)}
    </div>
  </div>`;
}

function cdeQuestionView({ index, answers }) {
  const { prompt, choices } = cdeExamQuestions[index];
  const last = index === cdeExamQuestions.length - 1;
  return `<form class="cde-content" onsubmit="submitCdeQuestion(event)">
    <p class="cde-position">Question ${index + 1} of ${cdeExamQuestions.length}</p>
    <fieldset class="cde-question">
      <legend id="cde-question" tabindex="-1">${esc(prompt)}</legend>
      ${choices.map((choice, option) => {
        const letter = cdeLetters[option];
        return `<label class="cde-choice">
          <input type="radio" name="answer" value="${letter}" required${answers[index] === letter ? ' checked' : ''} onchange="saveCdeAnswer(this.value)">
          <span><strong>${letter}.</strong> ${esc(choice)}</span>
        </label>`;
      }).join('')}
    </fieldset>
    <div class="renewal-actions">
      ${index ? btn('Previous question', 'previousCdeQuestion()') : goBtn('Back to renewal tasks', 'dashboard')}
      <button type="submit" class="btn primary">${last ? 'Submit exam' : 'Next question'}</button>
    </div>
  </form>`;
}

function cdeResultView({ answers }) {
  const examScore = cdeExamQuestions.filter((question, index) => question.answer === answers[index]).length;
  const passed = examScore >= cdePassingScore;
  return `<div class="cde-content">
    <div class="cde-result">
      ${badge(passed ? 'Passed' : 'Try again', passed ? 'ok' : 'warn')}
      <h2 id="cde-result" tabindex="-1">${examScore} of ${cdeExamQuestions.length} correct (${Math.round(examScore * 100 / cdeExamQuestions.length)}%)</h2>
      <p>${passed ? 'You reached the passing score.' : 'You need at least ' + cdePassingScore + ' correct answers to pass.'}</p>
    </div>
    ${passed ? `<details class="cde-review">
      <summary>Review answers and explanations</summary>
      <ol>
        ${cdeExamQuestions.map(({ prompt, choices, answer, explanation }, index) => `<li>
          <strong>${esc(prompt)}</strong>
          ${badge(answers[index] === answer ? 'Correct' : 'Incorrect', answers[index] === answer ? 'ok' : 'warn')}
          <p>Your answer: ${answers[index]}.</p>
          <p>Correct answer: ${answer}. ${esc(choices[cdeLetters.indexOf(answer)])}</p>
          <p>${esc(explanation)}</p>
        </li>`).join('')}
      </ol>
    </details>` : ''}
    ${passed ? '' : cdeReviewer()}
    <div class="renewal-actions">
      ${goBtn('Back to renewal tasks', 'dashboard')}
      ${passed ? goBtn('Continue to medical certificate', 'medical', true) : ''}
      ${passed ? '' : btn('Retake exam', 'confirmCdeStart()', true)}
    </div>
  </div>`;
}

function confirmCdeStart() {
  dialog.innerHTML = `<h2 id="dialog-title" tabindex="-1">Are you sure you want to start the exam?</h2>
    <p>Choose Back if you’d like more time to study the reviewer.</p>
    <div class="renewal-actions">
      ${btn('Back', 'dialog.close()')}
      ${btn('Start', 'dialog.close();startCdeExam()', true)}
    </div>`;
  dialog.showModal();
  $('dialog-title').focus();
}

function cdeReviewer() {
  return `<details class="cde-study">
    <summary>LTO driver’s license renewal reviewer</summary>
    <section>
      <h3>1. Right of way and turning</h3>
      <ul>
        <li><strong>Uncontrolled intersection:</strong> If two vehicles arrive at about the same time and both are traveling at lawful speeds, the driver on the left yields to the vehicle on the right.</li>
        <li><strong>Leaving a private driveway:</strong> Yield to highway traffic from both directions. Using your turn signal tells others what you intend to do, but you still have to wait for a safe gap.</li>
        <li><strong>Pedestrian crosswalk:</strong> In a business or residential area, yield to a pedestrian crossing at a crosswalk where no traffic light or officer is directing traffic. Stop if needed.</li>
        <li><strong>Emergency vehicle with a siren:</strong> Move as close as practical to the right edge, keep the intersection clear, and stop until the vehicle passes. Follow any directions from a traffic officer.</li>
        <li><strong>Before turning:</strong> Check that you can turn safely. Give a clear signal before turning if another road user may be affected.</li>
      </ul>
      <p><strong>Remember:</strong> At an uncontrolled intersection, think “yield to the right.” At a private driveway, check and yield in both directions.</p>
    </section>
    <section>
      <h3>2. Overtaking, speed, and headlights</h3>
      <ul>
        <li><strong>Limited view:</strong> If a bend blocks your view of oncoming traffic, stay behind the vehicle ahead. Wait until you can see far enough to pass and return to your lane safely.</li>
        <li><strong>Being overtaken:</strong> Give way when the driver behind signals audibly. Keep from accelerating until the other vehicle has completely passed.</li>
        <li><strong>No-overtaking zone:</strong> Wait until you are out of the zone and can pass lawfully and safely. An empty-looking road or a wave from the driver ahead does not change the restriction.</li>
        <li><strong>Driving in heavy rain:</strong> A posted speed limit is a maximum. Slow down when visibility drops so you can stop within the clear distance ahead.</li>
        <li><strong>Meeting an oncoming vehicle at night:</strong> Switch from high beams to low beams so you do not dazzle the other driver.</li>
      </ul>
      <p><strong>Example:</strong> If the limit is 60 km/h but heavy rain makes it hard to see, choose a lower speed that gives you enough room to stop safely.</p>
    </section>
    <section>
      <h3>3. Parking and crash responsibilities</h3>
      <ul>
        <li>Keep crosswalks clear. Parking on a pedestrian crosswalk is prohibited.</li>
        <li>Keep fire hydrants accessible. Parking within 4 meters of a fire hydrant is prohibited.</li>
        <li>Before leaving a parked vehicle unattended on a public road, turn off the engine and set the parking brake.</li>
        <li>If you are involved in a crash and it is safe to stay, stop and help anyone who is injured. Call for emergency assistance as needed. Show your driver’s license and provide your name and address and those of the vehicle owner. The law allows limited exceptions to remaining at the scene, including leaving to summon medical help.</li>
      </ul>
      <p><strong>Remember:</strong> Crosswalk = keep clear. Fire hydrant = 4 meters.</p>
    </section>
    <section>
      <h3>4. Distracted driving</h3>
      <ul>
        <li><strong>Red light:</strong> The restriction on picking up your phone to read or send ordinary messages also applies while you are temporarily stopped at a red light.</li>
        <li><strong>Hands-free calls:</strong> You may use a hands-free setup if the device does not obstruct your line of sight. Putting a call on speaker while holding the phone is still handheld use.</li>
        <li><strong>Emergency exception:</strong> Using your phone to call emergency services to report an injury crash is allowed. Calling to say you will be late is an ordinary call.</li>
      </ul>
    </section>
    <section>
      <h3>5. Seat belts, child restraints, and helmets</h3>
      <ul>
        <li><strong>Seat belts:</strong> In the private sedan scenario, both the driver and the adult front-seat passenger must buckle up.</li>
        <li><strong>Child restraints:</strong> For a routine trip in a covered private car, a child aged 12 or younger who is under 150 cm needs an appropriate child restraint in the rear seat. A child who is at least 150 cm tall may use a regular seat belt if it properly secures them.</li>
        <li><strong>Motorcycle helmets:</strong> On a two-wheel motorcycle, both the driver and passenger must wear standard protective motorcycle helmets, even on a short trip.</li>
      </ul>
      <p><strong>Example:</strong> A 7-year-old who is 120 cm tall rides in an appropriate child restraint in the rear seat.</p>
    </section>
    <section>
      <h3>6. Drunk-driving tests</h3>
      <ul>
        <li>Field sobriety tests are initial checks. If a driver fails any of the tests in the alcohol testing procedure, the officer proceeds with an alcohol breath analyzer.</li>
        <li>For motorcycle drivers, any alcohol concentration reading above 0.0% is conclusive proof of driving under the influence of alcohol under the implementing rules.</li>
      </ul>
    </section>
    <section>
      <h3>7. License validity and renewal</h3>
      <ul>
        <li>You need a valid driver’s license to drive on a public road. Booking a renewal appointment does not extend an expired license.</li>
        <li>Check the vehicle categories on your license. If it authorizes you to drive passenger cars, verify that it also authorizes motorcycle driving before riding a motorcycle on a public road.</li>
        <li>A driver who otherwise qualifies and has committed no traffic violations during the five years before license expiration is entitled to a 10-year renewal.</li>
      </ul>
      <p><strong>Remember:</strong> The 5 years are the period reviewed for traffic violations. The 10 years are the validity period of the renewed license.</p>
    </section>
  </details>`;
}

function startCdeExam() {
  activeRecord.cde = false;
  activeRecord.cdeExamDraft = { index: 0, answers: [] };
  save();
  showCdeQuestion();
}

function showCdeQuestion() {
  render();
  $('cde-question').focus();
}

function saveCdeAnswer(answer) {
  const draft = activeRecord.cdeExamDraft;
  if (!draft || !cdeLetters.includes(answer)) return;
  draft.answers[draft.index] = answer;
  save();
}

function previousCdeQuestion() {
  const draft = activeRecord.cdeExamDraft;
  if (!draft || draft.index === 0) return;
  draft.index -= 1;
  save();
  showCdeQuestion();
}

function submitCdeQuestion(event) {
  event.preventDefault();
  const draft = activeRecord.cdeExamDraft;
  const answer = new FormData(event.currentTarget).get('answer');
  if (!draft || !cdeLetters.includes(answer)) return;
  draft.answers[draft.index] = answer;

  const unanswered = cdeExamQuestions.findIndex((_, index) => !cdeLetters.includes(draft.answers[index]));
  if (draft.index < cdeExamQuestions.length - 1 || unanswered !== -1) {
    draft.index = draft.index < cdeExamQuestions.length - 1 ? draft.index + 1 : unanswered;
    save();
    showCdeQuestion();
    return;
  }

  const score = cdeExamQuestions.filter((question, index) => question.answer === draft.answers[index]).length;
  activeRecord.cdeExamResult = { score, answers: draft.answers };
  delete activeRecord.cdeExamDraft;
  if (score >= cdePassingScore) activeRecord.cde = true;
  save();
  render();
  $('cde-result').focus();
}
