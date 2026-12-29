import type * as M from './models.js';
import { findAll } from './dom.js';
import { icon } from './icons.js';
const pref = 'orethium.motion';
const os = window.matchMedia('(prefers-reduced-motion: reduce)');
let sessionMotion: string|null|undefined;
function allowed() {
  let choice=sessionMotion;
  if(choice===undefined){
    try{choice=localStorage.getItem(pref)}catch{/* Use the system preference. */}
  }
  return choice==='on'||(!os.matches&&choice!=='off');
}
const $ = (s: string) => document.querySelector<HTMLElement>(s);
let stepTimer: ReturnType<typeof setTimeout>,
  observer: IntersectionObserver,
  current: string,
  savedStep = 0,
  manual = false;
function refreshToggle() {
  const active = allowed();
  document.documentElement.dataset.motion = active ? 'on' : 'off';
  for (const button of findAll(document, '[data-motion-toggle]', HTMLButtonElement)) {
    const name = active ? 'Pause animations' : 'Play animations';
    button.innerHTML = icon(active ? 'pause' : 'play', 16);
    button.setAttribute('aria-label', name);
    button.title = name;
  }
}
function motionButton() {
  const name = allowed() ? 'Pause animations' : 'Play animations';
  return `<button type="button" class="glass iconbtn motion-toggle" data-motion-toggle aria-label="${name}" title="${name}">${icon(allowed() ? 'pause' : 'play', 16)}</button>`;
}
// The light paths use the same coordinate space as the panoramic illustration.
function atmosphere(city = false) {
  const stars = Array.from({ length: 52 }, (_, i) => {
    const u = ((i * 173 + 19) % 977) / 977,
      v = ((i * 113 + 31) % 587) / 587;
    return `<circle class="spark group${i % 5}" cx="${Math.round(290 + u * 1010)}" cy="${Math.round(6 + v * v * 135)}" r="${i % 8 === 0 ? 1.65 : 0.88}"/>`;
  }).join('');
  const windows = Array.from(
    { length: 27 },
    (_, i) =>
      `<circle class="windowlight group${i % 5}" r="${i % 4 ? 0.95 : 1.5}" cx="${578 + ((i * 131) % 720)}" cy="${328 + ((i * 31) % 12) - Math.max(0, (i - 12) * 0.68)}"/>`,
  ).join('');
  return `<span class="night" aria-hidden="true"><svg class="lights" width="100%" height="100%" viewBox="0 0 1312 389" preserveAspectRatio="none">
  <g fill="#edeeff">${stars}</g>
  <path class="meteor" d="M661 -9L391 123" stroke="#bcb5ff" pathLength="100"/>
  <path class="meteor other" d="M1160 -24L775 136" stroke="#ffbce6" pathLength="100"/>
  ${
    city
      ? `<g fill="#9bfaff">${windows}</g>
  <g fill="none" stroke-linecap="round">
  <path class="edge inner-edge" d="M798 245 C760 179 997 42 1092 61 C1197 80 1002 232 854 251 Q810 258 798 245Z" pathLength="1000" stroke="#bfFFFF"/>
  <path class="edge outer-edge" d="M696 267 C654 197 943 -12 1147 14 C1306 45 1165 217 953 278 Q774 329 696 267Z" pathLength="1000" stroke="#ffc7ff"/>
  <path class="boat" d="M445 348Q820 351 1070 342" pathLength="500" stroke="#bdfaff" />
  <path class="highway" d="M1087 304C1104 312 1251 312 1331 359" pathLength="500" stroke="#ffb2da"/></g>
  <g class="glints" fill="#fff"><path class="glint" d="M879 82l2 10 10 2-10 2-2 10-2-10-10-2 10-2Z"/><path class="glint delay" d="M1108 161l2 10 10 2-10 2-2 10-2-10-10-2 10-2Z"/></g>`
      : ''
  }
  </svg></span>`;
}
function journey(flow: string[][], state: M.State, online: boolean, ready: boolean, art: string) {
  const active = state.validators.map((v) => online && v.online && v.height === state.height);
  const count = active.filter(Boolean).length;
  const left = 'M155 151H226Q242 151 255 138L292 101Q305 88 321 88H412';
  const right = 'M155 151H187Q210 151 234 127L322 39Q341 20 358 20H548Q573 20 586 33L629 88';
  const wires = state.validators.map((v,i) => {
    const input = i % 2 ? right : left;
    const output = i % 2 ? left : 'M155 151H187Q210 151 234 127L319 42Q331 30 350 30H548Q573 30 586 43L629 88';
    return `<g class="${active[i] ? 'connected' : 'offRoute'}" ${i<2 ? '' : 'transform="translate(0 302) scale(1 -1)"'}>
     <path class="p-wire" d="${input}"/>
     ${active[i] ? `<path class="packet" d="${input}" pathLength="300"/>` : ''}
     <g transform="translate(1040 0) scale(-1 1)" class="${active[i] && ready ? 'p-received' : 'offRoute'}">
      <path class="p-wire" d="${output}"/>
      ${active[i] && ready ? `<path class="packet committed" d="${output}" pathLength="300"/>` : ''}
     </g>
    </g>`;
  }).join('');
  const validators = state.validators.map((v,i) => {
    const x = i%2 ? 629 : 411, y = i<2 ? 86 : 207;
    return `<g transform="translate(${x} ${y})" class="p-node ${active[i] ? '' : 'inactive'}">
      <use href="#p-peer" transform="scale(.65)"/>
      <text y="52" text-anchor="middle">V0${v.id}</text>
    </g>`;
  }).join('');
  const pad = `<g id="p-pad">
    <path d="M-110 0v10l110 56 110-56V0Z" fill="url(#p-side)" stroke="currentColor" stroke-opacity=".55"/>
    <path d="M-110 0L0 -55 110 0 0 56Z" fill="url(#p-top)" stroke="currentColor" stroke-width="2"/>
    <path d="M-97 0L0 -48 97 0 0 49Z" fill="#0d172b" stroke="currentColor" stroke-opacity=".5"/>
    <path d="M-82 0L0 -41 82 0 0 41Z" fill="currentColor" opacity=".14"/>
    <path class="p-shine" d="M-49 34L0 59 49 34" fill="none" stroke="#fff" stroke-width="2"/>
  </g>`;
  const wallet = `<g class="p-wallet" transform="translate(145 171)">
    <use href="#p-pad"/>
    <g transform="matrix(1 .34 0 1 -4 -46)">
      <rect x="-62" y="-49" width="118" height="90" rx="12" fill="url(#p-orchid)" stroke="#decfff" stroke-width="2"/>
      <path d="M-46 -42H38M-46 -36H45" stroke="#453982" stroke-width="4" stroke-linecap="round"/>
      <rect x="-50" y="-62" width="95" height="45" rx="6" transform="rotate(-9)" fill="#5372ef" stroke="#b3d6ff"/>
      <path d="M-57 -43L30 -56" stroke="#1a2a62" stroke-width="6"/>
      <rect x="-58" y="-31" width="109" height="78" rx="10" fill="url(#p-orchid)" stroke="#967cef" stroke-width="2"/>
      <rect x="-51" y="-25" width="94" height="65" rx="7" fill="none" stroke="#dbcfff" stroke-dasharray="3 4"/>
      <rect x="13" y="-9" width="48" height="33" rx="9" fill="#493680" stroke="#e0d4ff" stroke-width="2"/>
      <circle cx="27" cy="7" r="6" fill="#e3dbff" stroke="#fcf7ff"/>
    </g>
    <g class="p-coin"><g transform="translate(40 -90) skewY(-16)">
      <ellipse rx="27" ry="32" cx="-5" fill="#a77126" stroke="#f9b752" stroke-width="2"/>
      <ellipse rx="26" ry="32" fill="url(#p-gold)" stroke="#fff4a9" stroke-width="2"/>
      <ellipse rx="21" ry="26" fill="#d08f32" stroke="#fff4a9" stroke-width="1.5"/>
      <ellipse transform="rotate(28)" rx="9" ry="16" fill="none" stroke="#fff6bc" stroke-width="5"/>
      <path d="M-15 10Q1 9 16 -9" fill="none" stroke="#ffde7e" stroke-width="3"/>
    </g></g>
  </g>`;
  const block = `<g class="p-block ${ready ? '' : 'pendingblock'}" transform="translate(895 171)">
    <use href="#p-pad"/>
    <g transform="translate(0 -65)" stroke="currentColor" stroke-linejoin="round" stroke-width="2">
      <path d="M-62 -16L0 -48 62 -16 0 16Z" fill="url(#p-jade)"/>
      <path d="M-62 -16V47L0 79V16Z" fill="#16435a"/><path d="M62 -16V47L0 79V16Z" fill="#0e303f"/>
      <path d="M-62 37L0 69 62 37M-62 27L0 59 62 27M-44 2V17L-28 25V10ZM12 15V45M20 11V41M28 7V37M36 3V33M44 -1V29M52 -5V25" fill="none" opacity=".48"/>
      <path d="M-45 -16L0 -39 45 -16 0 7Z" fill="#123d4b" stroke="#bcfff4"/>
      <path d="${ready ? 'M-19 -16L-7 -9 18 -23' : 'M-8 -22V-11M8 -22V-11'}" stroke="#b9fff4" stroke-linecap="round" stroke-width="5" fill="none"/>
      <path class="p-shine" d="M-60 -15L0 16 60 -15"/>
    </g>
  </g>`;
  return `<div class="journey panel stellarRoute ${ready ? '' : 'waiting'}" data-step="0">
    <div class="maplegend"><span>${icon('scan', 16)}Interactive walkthrough</span><span>${count} / 4 synced</span></div>
    <div class="p-banner"><svg class="paymentArt" viewBox="0 0 1040 302" aria-hidden="true">
     ${art}
     <defs>
      <linearGradient id="p-gold" x2="1" y2="1"><stop stop-color="#fa9f38"/><stop offset=".5" stop-color="#fff3a9"/><stop offset="1" stop-color="#f4a934"/></linearGradient>
      <linearGradient id="p-orchid" x2=".8" y2="1"><stop stop-color="#e2ccff"/><stop offset=".35" stop-color="#9474e8"/><stop offset="1" stop-color="#453088"/></linearGradient>
      <linearGradient id="p-jade" x2="1" y2="1"><stop stop-color="#cefff8"/><stop offset=".5" stop-color="#59e8d8"/><stop offset="1" stop-color="#24a6ab"/></linearGradient>
      ${pad}
     </defs>
     ${wires}${validators}${wallet}${block}
    </svg></div>
    <div class="phasebuttons" role="group" aria-label="Payment steps">${flow.map(([glyph,t], i) => `<button type="button" data-phase="${i}" aria-pressed="${!i}"><b>0${1+i}</b><span>${t}</span>${icon(glyph,19)}</button>`).join('')}</div>
    <div class="walktext">${flow.map(([,t,p,url],i)=>`<div data-info="${i}" ${i?'hidden':''}><span class="walk-symbol" aria-hidden="true">${icon(flow[i][0],21)}</span><p>${p}</p><a class="textlink" href="${url}">${['Signing guide','Node design','Open explorer'][i]}${icon('arrow-up-right',16)}</a></div>`).join('')}</div>
    <div class="walkfoot"><span>${icon('badge-info',15)}${ready ? 'Illustration · No funds sent' : 'Waiting for three linked validators'}</span><button type="button" class="textlink" data-next-phase>Next step ${icon('arrow-right',15)}</button></div>
  </div>`;
}
function showStep(step:number) {
  const panel = $('.journey');
  if (!panel) return;
  panel.dataset.step = String(step);
  savedStep = step;
  for (const el of panel.querySelectorAll<HTMLElement>('[data-phase]'))
    el.setAttribute('aria-pressed', String(+el.dataset.phase! === step));
  for (const el of panel.querySelectorAll<HTMLElement>('[data-info]')) el.hidden = +el.dataset.info! !== step;
}
function schedule() {
  clearInterval(stepTimer);
  const panel = $('.journey');
  if (!panel || !allowed() || manual || document.hidden) return;
  stepTimer = setInterval(() => {
    const rect = panel.getBoundingClientRect();
    if (
      rect.bottom > 90 &&
      rect.top < innerHeight &&
      !panel.matches(':hover,:focus-within') &&
      !document.querySelector('dialog[open]')
    )
      showStep((savedStep + 1) % 3);
  }, 5800);
}
function initMotion() {
  refreshToggle();
  if (current !== location.pathname) {
    manual = false;
    savedStep = 0;
    current = location.pathname;
  }
  showStep(savedStep);
  schedule();
  observer?.disconnect();
  if (!allowed() || !('IntersectionObserver' in window)) return;
  observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('arriving');
          observer.unobserve(e.target);
        }
      }),
    { rootMargin: '0px 0px 35px' },
  );
  for (const el of document.querySelectorAll(
    '.fieldnotes,.docpromo,.journey,.deepdive,.appcard,.learnpanel,.chapter,.panel.faq',
  )) {
    if (el.getBoundingClientRect().top >= innerHeight) observer.observe(el);
  }
}
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  if (event.target.closest('[data-motion-toggle]')) {
    const choice=allowed()?'off':'on';
    try{localStorage.setItem(pref,choice);sessionMotion=undefined}catch{sessionMotion=choice}
    manual = false;
    initMotion();
  }
  const step = event.target.closest('[data-phase]');
  if (step || event.target.closest('[data-next-phase]')) {
    manual = true;
    clearInterval(stepTimer);
    showStep(step ? +step.getAttribute('data-phase')! : (savedStep + 1) % 3);
  }
});
document.addEventListener('visibilitychange', schedule);
os.addEventListener('change', initMotion);
refreshToggle();
export { motionButton, atmosphere, journey, initMotion };
