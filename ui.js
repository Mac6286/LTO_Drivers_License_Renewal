const $ = id => document.getElementById(id);
const app = $('app');
const dialog = $('dialog');
const icons={
  eye: 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z M9.5 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  eyeOff: 'm3 3 18 18 M10 6.2a11 11 0 0 1 2-.2c6.4 0 10 6 10 6a15 15 0 0 1-2.8 3.1 M6.1 7.7A15 15 0 0 0 2 12s3.6 6 10 6c1.5 0 2.9-.3 4.1-.8 M10.2 10.2a2.5 2.5 0 0 0 3.6 3.6',
  road:'M3 20 9 4h6l6 16M12 5v3m0 4v3m0 4v2',shield:'M12 3 4 6v5c0 5 4 8 8 10 4-2 8-5 8-10V6z M8 12l3 3 5-6',id:'M3 5h18v14H3z M6 15c0-3 5-3 5 0 M7 9a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0 M14 9h4m-4 4h4',file:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6',folder:'M3 6h7l2 3h9v11H3z',user:'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M4 21c0-9 16-9 16 0',help:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',medical:'M3 7h18v13H3z M8 7V4h8v3 M12 10v6m-3-3h6',info:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M12 11v6m0-10h.01',book:'M2 5c4-1 7-1 10 1 3-2 6-2 10-1v14c-4-1-7-1-10 1-3-2-6-2-10-1z M12 6v14',menu:'M3 6h18M3 12h18M3 18h18',globe:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M2 12h20 M12 2c-6 6-6 14 0 20 6-6 6-14 0-20'};
const ic=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => htmlEntities[character]);
const btn = (label, action, primary = false, icon = '') =>
  `<button type="button" class="btn${primary ? ' primary' : ''}" onclick="${action}">${icon ? ic(icon) : ''}${label}</button>`;
const goBtn=(s,r,p=false,i='')=>btn(s,"go('"+r+"')",p,i);
const badge=(s,c='')=>'<span class="badge '+c+'">'+s+'</span>';
const note = (message, language = '') =>
  `<div class="note"${language ? ` lang="${language}"` : ''}>${ic('info')}<span>${message}</span></div>`;
const options = choices => choices.map(choice => '<option>' + esc(choice) + '</option>').join('');

let toastTimeout;
function toast(message) {
  const region = $('toast');
  region.textContent = message;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => { region.textContent = ''; }, 2800);
}
function modal(title, content, extraActions = '') {
  dialog.innerHTML = `<h2 id="dialog-title" tabindex="-1">${title}</h2>${content}
    <div class="dialog-close">${btn('Close', 'dialog.close()')}${extraActions}</div>`;
  if (!dialog.open) dialog.showModal();
  $('dialog-title').focus();
}


function questions(list){return list.map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('')}

function heading(title, description) {
  return `<div class="page-heading"><h1>${title}</h1><p>${description}</p></div>`;
}
function info(t,v){return '<div class="item"><b>'+t+'</b><span>'+v+'</span></div>'}
