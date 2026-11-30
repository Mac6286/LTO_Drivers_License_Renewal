function requirementChecklist() {
  return [
    ['Existing driver’s license', Boolean(activeRecord.licenseEvidence), 'Upload the front and back of your current card. If it is lost, prepare an Affidavit of Loss and apply for a duplicate.', 'license'],
    ['CDE exam', activeRecord.cde, 'Pass the practice exam after completing the license document step.', 'exam'],
    ['Medical certificate', activeRecord.med, 'Prepare a certificate from an LTO-accredited clinic. You will add it after the CDE exam.', 'medical'],
  ];
}
function requirements() {
  const checklist = requirementChecklist();
  const done = checklist.filter(([, verified]) => verified).length;
  const items = checklist.map(([title, verified, description, route]) => {
    const status = verified ? 'Completed' :
      { license: 'Required', exam: 'After license documents', medical: 'After CDE exam' }[route];
    return `<div class="item"><div>
      <h3>${title}</h3><p>${description}</p>${badge(status, verified ? 'ok' : 'warn')}
    </div></div>`;
  });
  return `${heading('Your requirements checklist', 'Review what you need before starting your renewal.')}
    <section class="card">
      <div class="titleline"><h2>Documents and requirements</h2>${badge(done + ' of ' + checklist.length + ' complete')}</div>
      ${items.join('')}
      <div class="renewal-actions">
        <a class="btn" href="#dashboard" aria-label="Back to renewal tasks">Back</a>
        ${btn('Continue to license documents', 'reviewRequirements()', true)}
      </div>
    </section>`;
}
function learning(){return heading('Comprehensive Driver’s Education',cls()+' category · Demonstration course')+'<div class="card"><h2>Learning modules</h2><p>'+activeRecord.lessons.filter(Boolean).length+' of 2 lessons completed.</p>'+[['Sharing the road','Before a turn, check mirrors and blind spots and give pedestrians time to cross.'],['Preparing for your visit','Review your appointment and bring the original documents listed in your renewal checklist.']].map(([t,d],i)=>'<details><summary>'+t+' · '+(activeRecord.lessons[i]?'Completed':'Continue learning')+'</summary><p>'+d+'</p>'+btn('Mark lesson complete','activeRecord.lessons['+i+']=true;save();render()')+'</details>').join('')+'<br>'+goBtn('Open CDE exam','exam',true)+' '+goBtn('Return to Renewal Checklist','requirements')+'</div>'}

function reviewRequirements() {
  activeRecord.checked = true;
  advance(1, 'license');
}
