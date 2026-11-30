// YOU'VE BEEN DRAWING ALL DAY
// Built from the Figma screens (MacBook Pro 16", 1728 x 1117).
// Every screen is laid out at that size and scaled to fit the window.
// Every movement of the hand is secretly recorded; a faint trail of the
// earlier stages grows behind each screen, and at night it lights up.

const SW = 1728, SH = 1117;        // Figma frame size

let pts = [];                       // { x, y, t, click, step }  (window pixels)
let recording = false;
let t0 = 0;
let mode = 'day';                   // day | reveal
let stepIndex = 0;
let cleanups = [];
let mood = null;

let art = null, dayTrail = null, replayI = 1, revealDone = false;
let revealStyle = 'ink', revealPanel = null;
let focusStep = null, tipEl = null, focusCard = null;   // click a line in the reveal -> which part of the day
let screenEl, topbarEl, stage, S = 1;

// ---------------- the day ----------------
const STEPS = [
  { time: '07:00', label: 'log in',                     run: stepMood },
  { time: '07:30', label: 'Close last night’s tabs', run: stepTabs },
  { time: '10:00', label: 'check the news',             run: stepCookies },
  { time: '13:00', label: 'sort your notifications',    run: stepNotifications },
  { time: '16:00', label: 'organize your desktop',      run: stepFiles },
  { time: '19:00', label: 'order dinner',               run: stepDinner },
  { time: '23:58', label: 'go to sleep',                run: stepSleep },
];

// ---------------- setup ----------------
function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
  injectCSS();
  screenEl = mk('div', { id: 'screen' }, document.body);
  topbarEl = mk('div', { id: 'topbar' }, document.body);
  fitScreen();

  const rec = (e, click) => {
    if (!recording) return;
    pts.push({ x: e.clientX, y: e.clientY, t: performance.now() - t0, click, step: stepIndex });
  };
  document.addEventListener('pointermove', e => rec(e, false));
  document.addEventListener('pointerdown', e => rec(e, true));
  document.addEventListener('pointermove', revealHover);
  document.addEventListener('click', revealClick);
  tipEl = mk('div', { className: 'tip' }, document.body);

  showIntro();
}

function fitScreen() {
  S = Math.min(window.innerWidth / SW, window.innerHeight / SH);
  screenEl.style.transform = `translate(-50%, -50%) scale(${S})`;
  // the task bar always spans the whole window width
  topbarEl.style.width = (window.innerWidth / S) + 'px';
  topbarEl.style.transform = `scale(${S})`;
}

function draw() {
  if (mode === 'day') {
    background(228, 35, 8);              // #0E1015
    if (dayTrail) image(dayTrail, 0, 0);
    return;
  }
  background(232, 45, 5);               // #07080D
  if (!revealDone) {
    const per = max(1, ceil(pts.length / 420));
    for (let k = 0; k < per && replayI < pts.length; k++) drawSeg(art, replayI++);
    if (replayI >= pts.length) { revealDone = true; if (!revealPanel) showRevealPanel(); }
  }
  image(art, 0, 0);
}

// ---------------- flow ----------------
// ---------------- intro card ----------------
function showIntro() {
  cleanups.forEach(f => f()); cleanups = [];
  recording = false; mode = 'day'; pts = []; stepIndex = 0;
  screenEl.innerHTML = ''; topbarEl.innerHTML = '';
  if (dayTrail) dayTrail.clear();
  focusStep = null; focusCard = null; if (tipEl) tipEl.style.display = 'none'; document.body.style.cursor = '';
  const card = mk('div', { className: 'intro' }, screenEl, `
    <h1>A normal day</h1>
    <p>seven small tasks. nothing special.<br>just do them.</p>
    <div class="dashes">${STEPS.map(() => '<i></i>').join('')}</div>
    <div class="meta">7 tasks · about 3 minutes · use your mouse or trackpad</div>`);
  const b = mk('button', { className: 'btn' }, card, 'start my day');
  b.onclick = () => startDay();
}

function startDay() {
  pts = []; t0 = performance.now(); recording = true; mode = 'day'; mood = null;
  runStep(0);
}

function runStep(i) {
  cleanups.forEach(f => f()); cleanups = [];
  screenEl.innerHTML = '';
  topbarEl.innerHTML = '';
  stepIndex = i;
  if (i >= STEPS.length) return reveal();
  buildDayTrail();
  const s = STEPS[i];
  const dashes = STEPS.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join('');
  mk('div', { className: 'taskbar' }, topbarEl,
    `<span><b>${s.time}</b> — ${s.label}</span><div class="prog">${dashes}<em>${i + 1} of ${STEPS.length}</em></div>`);
  stage = mk('div', { className: 'stage' }, screenEl);
  s.run(() => setTimeout(() => runStep(i + 1), 400));
}

function setPill(text, badge, blue) {
  let p = screenEl.querySelector('.pill');
  if (!p) p = mk('div', { className: 'pill' }, screenEl);
  p.classList.toggle('blue', !!blue);
  p.innerHTML = `<span>${text}</span><b>${badge}</b>`;
}

// faint lines from the stages already finished; the newest is a little brighter
function buildDayTrail() {
  if (!dayTrail || dayTrail.width !== width || dayTrail.height !== height) {
    dayTrail = createGraphics(width, height);
    dayTrail.colorMode(HSB, 360, 100, 100, 100);
  }
  dayTrail.clear();
  dayTrail.strokeWeight(1.4);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (b.step >= stepIndex || a.step !== b.step) continue;
    dayTrail.stroke(0, 0, 100, b.step === stepIndex - 1 ? 14 : 7.5);
    dayTrail.line(a.x, a.y, b.x, b.y);
  }
}

// ---------------- 1. 07:00 log in (choose your mood) ----------------
const FACES = {
  okay:    '<circle cx="20" cy="23" r="2.6" fill="#0E1015"/><circle cx="36" cy="23" r="2.6" fill="#0E1015"/><path d="M20 36 h16" stroke="#0E1015" stroke-width="2.4" stroke-linecap="round"/>',
  tired:   '<path d="M15 23 q5 3 10 0 M31 23 q5 3 10 0" stroke="#0E1015" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M22 37 h12" stroke="#0E1015" stroke-width="2.4" stroke-linecap="round"/><path d="M40 10 h5 l-5 6 h5" stroke="#0E1015" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  anxious: '<circle cx="20" cy="23" r="2.6" fill="#0E1015"/><circle cx="36" cy="23" r="2.6" fill="#0E1015"/><path d="M18 37 q3 -3 5 0 t5 0 t5 0 t5 0" stroke="#0E1015" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M15 16 l5 -2 M41 16 l-5 -2" stroke="#0E1015" stroke-width="2" stroke-linecap="round"/>',
  ready:   '<circle cx="20" cy="22" r="2.6" fill="#0E1015"/><circle cx="36" cy="22" r="2.6" fill="#0E1015"/><path d="M18 32 q10 9 20 0" stroke="#0E1015" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
};
// [face, label as in Figma, color, hint, avatar x]
const MOOD_LIST = [
  ['okay', 'okay', '#BFD0A8', 'a normal morning', 352],
  ['tired', 'tried', '#9CC0EC', 'sleep more', 665],
  ['anxious', 'anxious', '#F2B36B', 'more notifications', 979],
  ['ready', 'ready', '#FFB4A2', 'bright and early', 1292],
];

function stepMood(done) {
  setPill('choose your mood', 'to log in');
  mk('div', { className: 'lockdate' }, stage, 'Mon Nov 30');
  mk('div', { className: 'locktime' }, stage, '7:00');
  mk('div', { className: 'question' }, stage, 'How are you this morning?');

  let picked = false;
  MOOD_LIST.forEach(([face, label, color, hint, x]) => {
    const col = mk('div', { className: 'mood' }, stage);
    place(col, x + 42 - 150, 777);
    const b = mk('button', { className: 'avatar', ariaLabel: label }, col, `<svg width="52" height="52" viewBox="0 0 56 56">${FACES[face]}</svg>`);
    b.style.background = color;
    mk('div', { className: 'mname' }, col, label);
    mk('div', { className: 'mhint' }, col, hint);
    b.onclick = () => {
      if (picked) return;                // one pick logs you in, no password
      picked = true; mood = face;
      stage.querySelectorAll('.mood').forEach(c => c.classList.toggle(c === col ? 'on' : 'off', true));
      setTimeout(done, 700);
    };
  });
}

// ---------------- 2. 07:30 close last night's tabs ----------------
function stepTabs(done) {
  const names = ['flights to Seoul', 'p5.js reference', 'Gmail (34)', 'Linkedin', 'cheap desk lamps', 'Workday risd',
                 'How do make blur effects in photoshop', 'Wikipedia — Sleep', 'how to sleep earlier'];
  setPill('close all the tabs', names.length + ' left', true);
  const win = mk('div', { className: 'win' }, stage, `
    <div class="tabbar"><span class="dots"><i></i><i></i><i></i></span><div class="tabs"></div></div>
    <div class="addrrow"><div class="search">${ICON_SEARCH}<span></span>${ICON_CLEAR}</div></div>
    <div class="tabpage"><div class="meta">opened at 2:47 AM</div><div class="ttl">Organize your tab from last night.</div></div>`);
  place(win, 54, 170); size(win, 1620, 903);
  const tabs = win.querySelector('.tabs'), ttl = win.querySelector('.ttl');

  names.forEach((n, i) => {
    const t = mk('div', { className: 'tab' + (i === names.length - 1 ? ' active' : '') }, tabs, `<span>${n}</span>`);
    const x = mk('button', { className: 'x', ariaLabel: 'Close ' + n }, t, '×');
    x.onclick = () => {
      const wasActive = t.classList.contains('active');
      t.remove();
      const left = tabs.querySelectorAll('.tab');
      if (wasActive && left.length) left[left.length - 1].classList.add('active');
      setPill('close all the tabs', left.length + ' left', true);
      if (!left.length) { ttl.textContent = 'nothing left open.'; done(); }
    };
  });

  const draft = mk('div', { className: 'draft' }, stage, `
    <div class="dhead"><b>Draft — to Professor</b><button class="x big" aria-label="Close draft">×</button></div>
    <div class="dbody"><div>To: </div><div class="muted">Subject </div><p>Hi,<br>I’m so sorry, but I wasn’t able to</p></div>`);
  place(draft, 946, 566); size(draft, 568, 467);
  draft.querySelector('.x').onclick = () => draft.remove();
}

// ---------------- 3. 10:00 check the news ----------------
function stepCookies(done) {
  setPill('read today’s top story', '1 thing in the way');
  const win = mk('div', { className: 'win' }, stage, `
    <div class="tabbar plain"><span class="dots"><i></i><i></i><i></i></span><div class="search wide">${ICON_SEARCH}<span></span>${ICON_CLEAR}</div></div>
    <div class="news">
      <div class="mast"><div class="masttitle">News</div><div class="mastdate">MONDAY, NOVEMBER 30  ·  LOCAL  ·  WEATHER: OVERCAST</div></div>
      <div class="story">
        <h2>Anonymous Discovers Has Been Drawing All Day</h2>
        <div class="byline">By Chaewon Lee  ·  4 min read</div>
        <p>Opening his laptop on an ordinary Monday, a local man made a strange discovery: every click, scroll and hesitation since breakfast had quietly added up to a drawing.</p>
        <p>“I thought I was just answering emails,” he said.</p>
      </div>
    </div>
    <div class="scrim"></div>`);
  place(win, 54, 170); size(win, 1620, 903);

  const banner = mk('div', { className: 'banner' }, win, `${ICON_COOKIE}
    <div class="bmsg"><b>We value your privacy</b><span>We and our 847 partners use cookies to improve your experience, personalize ads and remember you forever.</span></div>`);
  const manage = mk('button', { className: 'link' }, banner, 'manage options');
  const accept = mk('button', { className: 'btn' }, banner, 'Accept all');
  accept.onclick = done;

  manage.onclick = () => {
    banner.remove();
    const names = ['analytics', 'personalization', 'advertising', 'partners (847)'];
    setPill('turn off every cookie', names.length + ' left');
    let off = 0;
    names.forEach(n => {
      const t = mk('div', { className: 'toggle' }, stage, `<span>${n}</span>`);
      const sw = mk('button', { className: 'switch on' }, t, 'ON');
      place(t, random(120, SW - 420), random(260, SH - 200));
      sw.onclick = () => {
        if (!sw.classList.contains('on')) return;
        sw.classList.remove('on'); sw.textContent = 'OFF'; off++;
        setPill('turn off every cookie', (names.length - off) + ' left');
        if (off === names.length) {
          setPill('confirm your choices', 'bottom right');
          const c = mk('button', { className: 'btn' }, stage, 'confirm my choices');
          place(c, SW - 320, SH - 120);
          c.onclick = done;
        }
      };
    });
  };
}

// ---------------- 4. 13:00 sort your notifications ----------------
// each card is placed, sized and stacked exactly like the Figma frame.
// cards are drawn at a 344px base and scaled (Mom 1.4x, Group chat 1.15x, Calendar 1.1x).
// [icon, title, body, figma x, figma y, scale, dark]   — top of the stack first
const NOTIF_LIST = [
  ['mom',     'Mom',             'did you eat?',                                                633, 572, 1.4,  false],
  ['chat',    'Group chat (28)', 'Jayleen: Can we meet on Friday?',                              683, 586, 1.15, false],
  ['battery', 'Low Battery',     'Your Mac will sleep soon unless plugged into a power outlet.', 713, 594, 1,    true],
  ['cal',     'Calendar',        'Crit at 1:30 — Room 412',                                     675, 600, 1.1,  false],
  ['insta',   'Instagram',       '3 new likes on your post',                                    735, 595, 1,    false],
  ['duo',     'Duolingo',        'It’s time for your daily Spanish lesson. <br>Take 5 minutes now', 700, 596, 1, false],
];
function stepNotifications(done) {
  const zones = {};
  [['Reply now', 'answer while it’s fresh', 60, 200], ['Later', 'you’ll remember. probably.', 1228, 200],
   ['Mute', 'no more from them today', 60, 757], ['Ignore', 'swipe it out of your life', 1228, 757]].forEach(([n, h, x, y]) => {
    const z = mk('div', { className: 'zone' }, stage, `<b>${n}</b><span>${h}</span><div class="zlist"></div>`);
    place(z, x, y); zones[n] = z;
  });
  const inc = mk('div', { className: 'incoming' }, stage, 'incoming'); place(inc, 831, 712);

  let left = NOTIF_LIST.length;
  setPill('drag each notification where it belongs', left + ' left');

  // build bottom-up so the DOM order matches the Figma layer order
  const cards = NOTIF_LIST.map(([icon, title, body, x, y, k, dark], i) => {
    const c = mk('div', { className: 'notif' + (dark ? ' dark' : '') }, null,
      `<img class="nicon ${icon}" src="${NOTIF_ICONS[icon]}" alt=""><div class="ntext"><b>${title}</b><span>${body}</span></div><em>now</em>`);
    place(c, x, y);
    c.dataset.title = title; c.dataset.k = k;
    c.style.zIndex = 100 - i;
    return c;
  });
  [...cards].reverse().forEach(c => stage.appendChild(c));

  const pose = (c, lifted) => {
    const k = +c.dataset.k, top = c === cards[0];
    c.style.transform = `rotate(${top && !lifted ? 3 : 0}deg) scale(${k})`;
  };
  const restack = () => {
    cards.forEach(c => { c.classList.toggle('top', c === cards[0]); pose(c); });
    if (cards[0]) makeDraggable(cards[0], () => {
      const c = cards[0];
      for (const [, z] of Object.entries(zones)) {
        if (overlaps(c, z)) {
          c.remove(); cards.shift();
          mk('div', { className: 'mini' }, z.querySelector('.zlist'), c.dataset.title);
          left--; setPill('drag each notification where it belongs', left + ' left');
          if (!cards.length) return done();
          restack();
          return;
        }
      }
      pose(c);
    }, () => pose(cards[0], true));
  };
  restack();
}

// ---------------- 5. 16:00 organize your desktop ----------------
// drag a file into Homework or the Trash, or click it for options (Open / Rename / Move to…)
const FILE_PEEK = {
  'final_final2.psd': '<div class="pk-art" style="background:linear-gradient(135deg,#FFB4A2,#7C9CFF)"></div><p>Layer 47 copy copy copy</p>',
  'IMG_4021.jpg': '<div class="pk-art" style="background:radial-gradient(circle at 40% 45%,#F2D39A 0 22%,#B07A4A 23% 30%,#3A3D44 31%)"></div><p>a slightly blurry photo of lunch</p>',
  'sketch.js': '<pre>function draw() {\n  // TODO: fix this before crit\n  background(0);\n}</pre>',
  'notes.txt': '<pre>- drink water\n- reply to mom\n- buy rice\n- sleep earlier (!!)</pre>',
  'reading.pdf': '<div class="pk-doc"><b>The Handmade Web</b><span>JR Carpenter</span><i></i><i></i><i></i><i></i></div><p>page 1 of 14 · still on page 1</p>',
  'Screenshot 2026-11-15.png': '<div class="pk-art" style="background:#1F2329;border:1px solid #3A3F49"><div style="margin:18% auto;width:60%;height:50%;background:#2C313A;border-radius:8px"></div></div><p>a screenshot of something you meant to remember</p>',
};
const ICON_TRASH = '<svg width="62" height="70" viewBox="0 0 62 70"><defs><linearGradient id="tc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9ECF1"/><stop offset="1" stop-color="#B9C0CB"/></linearGradient></defs><path d="M8 17h46l-4.2 47a4 4 0 0 1-4 3.6H16.2a4 4 0 0 1-4-3.6Z" fill="url(#tc)"/><g stroke="#8E96A3" stroke-width="2" stroke-linecap="round"><path d="M21 26l1.6 33M31 26v33M41 26l-1.6 33"/></g><rect x="4" y="9" width="54" height="8" rx="3" fill="#D5DAE2"/><path d="M23 9V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3" fill="none" stroke="#D5DAE2" stroke-width="3"/></svg>';

function stepFiles(done) {
  const files = [['final_final2.psd', 567, 350], ['IMG_4021.jpg', 804, 458], ['sketch.js', 1107, 458],
                 ['notes.txt', 1599, 476], ['reading.pdf', 523, 805], ['Screenshot 2026-11-15.png', 184, 872]];
  let left = files.length;
  const pill = () => setPill('drag every file into the folder', left + ' left');
  pill();
  // three drop targets, placed like the Figma frame
  const targets = {
    hw:     mk('div', { className: 'folder' }, stage, `${ICON_FOLDER}<b>Homework</b><small>0 items</small>`),
    design: mk('div', { className: 'folder' }, stage, `${ICON_FOLDER}<b>Design</b><small>0 items</small>`),
    trash:  mk('div', { className: 'folder trash' }, stage, `${ICON_TRASH}<b>Trash</b><small>0 items</small>`),
  };
  place(targets.hw, 40, 210); place(targets.design, 1364, 210); place(targets.trash, 1364, 843);
  Object.values(targets).forEach(t => size(t, 300, 210));
  const counts = { hw: 0, design: 0, trash: 0 };
  let menu = null, peek = null;
  const closeMenu = () => { if (menu) { menu.remove(); menu = null; } };
  const closePeek = () => { if (peek) { peek.remove(); peek = null; } };

  const putAway = (f, where) => {
    closeMenu(); closePeek();
    f.remove(); counts[where]++; left--;
    const box = targets[where];
    box.querySelector('small').textContent = counts[where] + (counts[where] === 1 ? ' item' : ' items');
    box.classList.remove('got'); void box.offsetWidth; box.classList.add('got');
    pill();
    if (left === 0) setTimeout(done, 300);
  };

  const rename = f => {
    closeMenu();
    const span = f.querySelector('span');
    const input = mk('input', { className: 'rename', value: span.textContent });
    span.replaceWith(input);
    input.focus(); input.select();
    input.onpointerdown = e => e.stopPropagation();
    const commit = () => { span.textContent = input.value.trim() || span.textContent; f.dataset.name = span.textContent; input.replaceWith(span); };
    input.onkeydown = e => { if (e.key === 'Enter') input.blur(); };
    input.onblur = commit;
  };

  const open = f => {
    closeMenu(); closePeek();
    peek = mk('div', { className: 'peek' }, stage, `
      <div class="pk-bar"><span class="dots"><i></i><i></i><i></i></span><b>${f.dataset.name}</b></div>
      <div class="pk-body">${FILE_PEEK[f.dataset.orig]}</div>
      <div class="pk-row"><button class="ghost" data-a="close">close</button>
        <button class="ghost" data-a="trash">Move to Trash</button><button class="ghost" data-a="design">Move to “Design”</button>
        <button class="btn small" data-a="hw">Move to “Homework”</button></div>`);
    place(peek, SW / 2 - 360, 240);
    peek.querySelectorAll('button').forEach(b => b.onclick = () => {
      if (b.dataset.a === 'close') closePeek(); else putAway(f, b.dataset.a);
    });
  };

  const openMenu = f => {
    closeMenu();
    menu = mk('div', { className: 'ctx' }, stage, `
      <button data-a="open">Open</button>
      <button data-a="rename">Rename…</button>
      <hr>
      <button data-a="hw">Move to “Homework”</button>
      <button data-a="design">Move to “Design”</button>
      <button data-a="trash">Move to Trash</button>`);
    place(menu, min(f.offsetLeft + 150, SW - 280), min(f.offsetTop + 30, SH - 260));
    menu.querySelectorAll('button').forEach(b => b.onclick = e => {
      e.stopPropagation();
      const a = b.dataset.a;
      if (a === 'open') open(f); else if (a === 'rename') rename(f); else putAway(f, a);
    });
  };

  stage.onpointerdown = e => { if (e.target === stage) { closeMenu(); } };

  files.forEach(([n, cx, y]) => {
    const f = mk('div', { className: 'file' }, stage, `${ICON_DOC}<span>${n}</span>`);
    f.dataset.name = n; f.dataset.orig = n;
    place(f, cx - 90, y);
    makeDraggable(f, () => {
      for (const [k, t] of Object.entries(targets)) if (overlaps(f, t)) return putAway(f, k);
    }, closeMenu, () => openMenu(f));
    f.oncontextmenu = e => { e.preventDefault(); openMenu(f); };
  });
}

// ---------------- 6. 19:00 order dinner ----------------
function stepDinner(done) {
  const foods = [
    ['pasta', 16, 30, '#F4C9A0'], ['acaibowl', 13, 15, '#C3A1DE'], ['pho', 14, 25, '#F2D39A'], ['pizza', 19, 35, '#F4A58C'],
    ['chicken', 12, 20, '#E8C17A'], ['steak', 15, 20, '#B9DCA2'], ['bibimbap', 17, 30, '#F0A878'], ['whatever’s fastest', 11, 10, '#D3D6DC'],
    ['mac and cheese', 16, 30, '#F4C9A0'],
  ];
  const picked = new Map();
  setPill('pick two things, then check out', '0 of 2 picked');

  const win = mk('div', { className: 'win dinner' }, stage, `
    <div class="tabbar plain"><span class="dots"><i></i><i></i><i></i></span><div class="search wide">${ICON_SEARCH}<span></span>${ICON_CLEAR}</div><span class="deliver">deliver to: dorm, room 812</span></div>
    <div class="dwrap">
      <div class="menu"><h3>Good evening. What’s for dinner?</h3><div class="chips"><span class="chip on">all</span></div><div class="grid"></div></div>
      <div class="order"><h4>Your order</h4><div class="lines"></div><div class="divider"></div>
        <div class="line muted"><span>delivery</span><span>$3.99</span></div>
        <div class="line total"><span>total</span><b>$3.99</b></div><div class="slot"></div></div>
    </div>`);
  place(win, 54, 172); size(win, 1620, 900);
  const grid = win.querySelector('.grid'), lines = win.querySelector('.lines'), total = win.querySelector('.total b'), slot = win.querySelector('.slot');
  const checkout = mk('button', { className: 'btn checkout' }, slot, 'checkout →');
  checkout.disabled = true;

  foods.forEach(([name, price, mins, color]) => {
    const c = mk('button', { className: 'food' }, grid, `<i style="background:${color}"></i><b>${name}</b><span>$${price} · ${mins} min</span><em class="check">✓</em>`);
    c.onclick = () => {
      if (picked.has(name)) { picked.delete(name); c.classList.remove('sel'); }
      else { picked.set(name, price); c.classList.add('sel'); }
      const sum = [...picked.values()].reduce((a, b) => a + b, 0);
      lines.innerHTML = [...picked].map(([n, p]) => `<div class="line"><span>${n}</span><span>$${p}.00</span></div>`).join('');
      total.textContent = '$' + (sum + 3.99).toFixed(2);
      checkout.disabled = picked.size < 2;
      setPill('pick two things, then check out', Math.min(picked.size, 2) + ' of 2 picked');
    };
  });

  // the checkout button runs away a few times, leaving "checkout was here"
  const says = ['not yet…', 'are you sure?', 'really?', 'ok fine.'];
  let dodges = 0, bubble = null;
  const dodge = e => {
    if (checkout.disabled || dodges >= says.length) return;
    const r = checkout.getBoundingClientRect();
    if (dist(e.clientX, e.clientY, r.left + r.width / 2, r.top + r.height / 2) > 80 * S + 20) return;
    if (dodges === 0) {
      slot.innerHTML = '<div class="was">checkout was here</div>';
      stage.appendChild(checkout); checkout.classList.add('loose');
    }
    place(checkout, random(120, 1100), random(300, 980));
    if (!bubble) bubble = mk('div', { className: 'bubble' }, stage);
    bubble.textContent = says[dodges];
    place(bubble, parseFloat(checkout.style.left) + 240, parseFloat(checkout.style.top) + 6);
    dodges++;
  };
  document.addEventListener('pointermove', dodge);
  cleanups.push(() => document.removeEventListener('pointermove', dodge));
  checkout.onclick = () => { if (!checkout.disabled) done(); };
}

// ---------------- 7. 23:58 go to sleep ----------------
function stepSleep(done) {
  setPill('end your day', 'last one');
  const card = mk('div', { className: 'sleepcard' }, stage, '<p>long day.</p>');
  const b = mk('button', { className: 'btn' }, card, 'turn off the lights');
  b.onclick = () => { document.body.classList.add('lights-off'); setTimeout(done, 1200); };
}

// ---------------- reveal ----------------
function reveal() {
  cleanups.forEach(f => f()); cleanups = [];
  recording = false;
  screenEl.innerHTML = '';
  topbarEl.innerHTML = '';
  document.body.classList.remove('lights-off');
  if (pts.length < 2) return showIntro();
  mode = 'reveal';
  art = createGraphics(width, height);
  art.colorMode(HSB, 360, 100, 100, 100);
  replayI = 1; revealDone = false; revealStyle = 'ink'; revealPanel = null;
  focusStep = null; focusCard = null;
}

function totalT() { return max(1, pts[pts.length - 1].t); }
function dayHue(t) { return map(t, 0, totalT(), 48, 245); }   // morning yellow -> night blue

// alpha multiplier: when one part of the day is picked, everything else fades back
function focusMul(st) { return focusStep === null || st === focusStep ? 1 : 0.1; }

function drawSeg(g, i) {
  const a = pts[i - 1], b = pts[i];
  const dt = max(b.t - a.t, 1);
  const d = dist(a.x, a.y, b.x, b.y);
  const hu = dayHue(b.t);
  const m = focusMul(b.step);
  g.blendMode(ADD);
  if (dt > 350 && d < 30) {
    g.noFill(); g.stroke(hu, 40, 100, 30 * m); g.strokeWeight(1);
    g.circle(b.x, b.y, min(sqrt(dt) * 0.9, 140));
  }
  if (d > 0) {
    const speed = d / dt;
    g.stroke(hu, 70, 100, 50 * m);
    g.strokeWeight(constrain(map(speed, 0, 2.5, 5, 0.6), 0.6, 5));
    g.line(a.x, a.y, b.x, b.y);
  }
  if (b.click) {
    g.stroke(hu, 15, 100, 80 * m); g.strokeWeight(1);
    for (let k = 0; k < 10; k++) {
      const an = k / 10 * TWO_PI;
      g.line(b.x + cos(an) * 3, b.y + sin(an) * 3, b.x + cos(an) * 12, b.y + sin(an) * 12);
    }
  }
  g.blendMode(BLEND);
}

function showRevealPanel() {
  let px = 0, longest = 0, longestStep = 0;
  for (let i = 1; i < pts.length; i++) {
    px += dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    const gap = pts[i].t - pts[i - 1].t;
    if (gap > longest) { longest = gap; longestStep = pts[i].step; }
  }
  const meters = (px * 0.0002646).toFixed(2);
  const clicks = pts.filter(p => p.click).length;
  const secs = Math.round(totalT() / 1000);
  const dur = floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
  const where = STEPS[min(longestStep, STEPS.length - 1)].label;
  const panel = revealPanel = mk('div', { className: 'reveal' }, screenEl, `
    <h1>YOU’VE BEEN DRAWING ALL DAY</h1>
    <p>It was behind every screen, the whole time. Each line is one part of your day: logging in, closing tabs, refusing cookies, sorting notifications, moving files, choosing dinner.</p>
    <p class="mode-note"></p>
    <p class="hint">↳ click any line or star to see which part of your day it came from.</p>
    <div class="stats">
      your hand traveled <b>${meters} m</b> in ${dur}<br>
      ${clicks} clicks · longest hesitation <b>${(longest / 1000).toFixed(1)}s</b> (while trying to "${where}")
    </div>
    <div class="row">
      <button class="ghost mode" data-a="ink">ink</button>
      <button class="ghost mode" data-a="constellation">constellation</button>
      <button class="ghost" data-a="save">save image</button>
      <button class="btn small" data-a="again">new day</button>
    </div>`);
  panel.style.left = '40px'; panel.style.bottom = '40px';
  mk('div', { className: 'timebar' }, screenEl, '<div><span>07:00</span><span>23:58</span></div><i></i>');
  panel.querySelectorAll('button').forEach(b => b.onclick = () => {
    const a = b.dataset.a;
    if (a === 'ink' || a === 'constellation') setRevealStyle(a);
    if (a === 'save') saveCanvas('my-day-' + revealStyle, 'png');
    if (a === 'again') { revealPanel = null; showIntro(); }
    if (a === 'all') setFocus(null);
  });
  updateModeNote();
}

const MODE_NOTES = {
  ink: '<b>ink</b> — every movement, as one line. Fast moves are thin, slow ones pool thick, circles are where you hesitated.',
  constellation: '<b>constellation</b> — only the moments you stopped or clicked, joined in the order they happened. Bigger stars are longer pauses.'
};
function updateModeNote() {
  if (!revealPanel) return;
  revealPanel.querySelector('.mode-note').innerHTML = MODE_NOTES[revealStyle];
  revealPanel.querySelectorAll('.mode').forEach(b => b.classList.toggle('on', b.dataset.a === revealStyle));
}

function setRevealStyle(st) {
  revealStyle = st;
  art.clear();
  if (st === 'constellation') { renderConstellation(art); revealDone = true; }
  else { replayI = 1; revealDone = false; }   // replay the ink drawing; panel stays
  updateModeNote();
}

// ---- which part of the day is this line from? ----
function nearestStep(x, y) {
  let best = 16, st = -1;                 // within 16px of a line
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (a.step !== b.step) continue;
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
    const u = L ? constrain(((x - a.x) * dx + (y - a.y) * dy) / L, 0, 1) : 0;
    const d = dist(x, y, a.x + u * dx, a.y + u * dy);
    if (d < best) { best = d; st = b.step; }
  }
  return st;
}
function inPanel(e) { return e.target.closest && e.target.closest('.reveal, .focuscard'); }

function revealHover(e) {
  if (mode !== 'reveal' || !revealDone || !revealPanel) return;
  const st = inPanel(e) ? -1 : nearestStep(e.clientX, e.clientY);
  document.body.style.cursor = st >= 0 ? 'pointer' : '';
  if (st < 0) { tipEl.style.display = 'none'; return; }
  tipEl.innerHTML = `<b>${STEPS[st].time}</b> ${STEPS[st].label}`;
  tipEl.style.display = 'block';
  tipEl.style.left = (e.clientX + 16) + 'px'; tipEl.style.top = (e.clientY + 16) + 'px';
}
function revealClick(e) {
  if (mode !== 'reveal' || !revealDone || !revealPanel || inPanel(e)) return;
  const st = nearestStep(e.clientX, e.clientY);
  setFocus(st < 0 || st === focusStep ? null : st);
}

function setFocus(st) {
  focusStep = st;
  art.clear();
  if (revealStyle === 'constellation') renderConstellation(art);
  else for (let i = 1; i < pts.length; i++) drawSeg(art, i);
  if (focusCard) { focusCard.remove(); focusCard = null; }
  if (st === null) return;
  // numbers for just this part of the day
  const part = pts.filter(p => p.step === st);
  let px = 0;
  for (let i = 1; i < pts.length; i++) if (pts[i].step === st && pts[i - 1].step === st) px += dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  const secs = part.length ? Math.round((part[part.length - 1].t - part[0].t) / 1000) : 0;
  const clicks = part.filter(p => p.click).length;
  focusCard = mk('div', { className: 'focuscard' }, screenEl, `
    <small>part ${st + 1} of ${STEPS.length}</small>
    <h2><b>${STEPS[st].time}</b> — ${STEPS[st].label}</h2>
    <p>${(px * 0.0002646).toFixed(2)} m · ${clicks} ${clicks === 1 ? 'click' : 'clicks'} · ${floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</p>
    <button class="ghost" data-a="all">show the whole day</button>`);
  place(focusCard, 40, 40);
  focusCard.querySelector('button').onclick = () => setFocus(null);
}

function renderConstellation(g) {
  g.clear();
  g.blendMode(ADD);
  // faint full path underneath
  g.strokeWeight(0.6);
  for (let i = 1; i < pts.length; i++) {
    g.stroke(dayHue(pts[i].t), 40, 100, 8 * focusMul(pts[i].step));
    g.line(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
  // stars = clicks + hesitations, joined in order
  const stars = [];
  for (let i = 1; i < pts.length; i++) {
    const dt = pts[i].t - pts[i - 1].t;
    if (pts[i].click || dt > 350) stars.push({ ...pts[i], w: pts[i].click ? 3 : min(2 + sqrt(dt) * 0.12, 9) });
  }
  for (let i = 1; i < stars.length; i++) {
    g.stroke(dayHue(stars[i].t), 30, 100, 35 * focusMul(stars[i].step));
    g.strokeWeight(0.8);
    g.line(stars[i - 1].x, stars[i - 1].y, stars[i].x, stars[i].y);
  }
  g.noStroke();
  for (const st of stars) {
    const m = focusMul(st.step);
    g.fill(dayHue(st.t), 25, 100, 90 * m);
    g.circle(st.x, st.y, st.w * 2);
    g.fill(dayHue(st.t), 40, 100, 15 * m);
    g.circle(st.x, st.y, st.w * 7);
  }
  g.blendMode(BLEND);
}

// ---------------- icons ----------------
const ICON_SEARCH = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="10.5" cy="10.5" r="6.5" stroke="#8B92A0" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="#8B92A0" stroke-width="2.4" stroke-linecap="round"/></svg>';
const ICON_CLEAR = '<svg width="14" height="14" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#8B92A0"/><path d="M8.5 8.5l7 7m0-7-7 7" stroke="#171A21" stroke-width="2.2" stroke-linecap="round"/></svg>';
const ICON_COOKIE = '<svg width="44" height="44" viewBox="0 0 44 44"><path d="M22 3a19 19 0 1 0 19 19 6 6 0 0 1-7-6 6 6 0 0 1-6-7 6 6 0 0 1-6-6z" fill="#D9A15B"/><circle cx="15" cy="17" r="2.6" fill="#7A4A1E"/><circle cx="26" cy="27" r="2.6" fill="#7A4A1E"/><circle cx="14" cy="29" r="2" fill="#7A4A1E"/><circle cx="31" cy="18" r="1.8" fill="#7A4A1E"/></svg>';
const ICON_FOLDER = '<svg width="76" height="62" viewBox="0 0 76 62"><path d="M4 8a4 4 0 0 1 4-4H26l6 6H68a4 4 0 0 1 4 4V54a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z" fill="#7FA9DF"/><path d="M4 18a4 4 0 0 1 4-4H68a4 4 0 0 1 4 4V54a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z" fill="#9CC0EC"/><path d="M4 22H72" stroke="#B9D4F4" stroke-width="1.5"/></svg>';
const ICON_DOC = '<svg width="60" height="76" viewBox="0 0 60 76"><defs><linearGradient id="dg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D9DCE1"/></linearGradient></defs><path d="M3 2H40L57 19V73a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" fill="url(#dg)" stroke="#B8BDC6" stroke-width="1.2"/><path d="M40 2V18a1 1 0 0 0 1 1H57" fill="#C9CDD4" stroke="#B8BDC6" stroke-width="1.2"/><g stroke="#9AA1AC" stroke-width="1.4" stroke-linecap="round"><path d="M10 28H48M10 34H44M10 40H48M10 46H38M10 56H30"/></g></svg>';

// ---------------- helpers ----------------
function mk(tag, props, parent, html) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (k === 'ariaLabel') el.setAttribute('aria-label', v); else el[k] = v; }
  if (html !== undefined) el.innerHTML = html;
  if (parent) parent.appendChild(el);
  return el;
}
function place(el, x, y) { el.style.left = x + 'px'; el.style.top = y + 'px'; }
function size(el, w, h) { el.style.width = w + 'px'; el.style.height = h + 'px'; }
function overlaps(a, b) {
  const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect();
  return !(r1.right < r2.left || r1.left > r2.right || r1.bottom < r2.top || r1.top > r2.bottom);
}
// window point -> Figma screen point
function toScreen(e) {
  const r = screenEl.getBoundingClientRect();
  return { x: (e.clientX - r.left) / S, y: (e.clientY - r.top) / S };
}
function makeDraggable(el, onDrop, onGrab, onClick) {
  let ox = 0, oy = 0, drag = false, sx = 0, sy = 0, moved = false;
  el.onpointerdown = e => {
    if (e.button === 2) return;                  // right click opens the menu instead
    const p = toScreen(e);
    drag = true; moved = false; sx = p.x; sy = p.y; ox = p.x - el.offsetLeft; oy = p.y - el.offsetTop;
    el.setPointerCapture(e.pointerId); el.classList.add('lift');
    if (onGrab) onGrab();
  };
  el.onpointermove = e => {
    if (!drag) return;
    const p = toScreen(e);
    if (dist(p.x, p.y, sx, sy) > 4) moved = true;
    if (moved) place(el, p.x - ox, p.y - oy);
  };
  el.onpointerup = () => {
    if (!drag) return; drag = false; el.classList.remove('lift');
    if (!moved && onClick) onClick(); else onDrop();
  };
}

function injectCSS() {
  const css = `
    html, body { margin:0; padding:0; overflow:hidden; background:#0E1015; }
    canvas { display:block; }
    body { font-family:-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", system-ui, sans-serif; color:#ECEDEF; user-select:none; }
    button { font:inherit; cursor:pointer; color:inherit; }
    .muted { color:#8B92A0; }
    #screen { position:fixed; left:50%; top:50%; width:${SW}px; height:${SH}px; transform-origin:center; z-index:5; }
    #screen > * { position:absolute; }
    .stage { inset:0; } .stage > * { position:absolute; }
    body::after { content:''; position:fixed; inset:0; background:#000; opacity:0; pointer-events:none; transition:opacity 1s; z-index:9; }
    body.lights-off::after { opacity:1; }

    #topbar { position:fixed; left:0; top:0; transform-origin:0 0; z-index:6; }
    .taskbar { width:100%; height:64px; box-sizing:border-box; padding:0 28px; display:flex; align-items:center; justify-content:space-between;
               background:#15181F; border-bottom:1px solid #2A2F3A; font-size:20px; z-index:3; }
    .prog { display:flex; align-items:center; gap:8px; } .prog i { width:36px; height:5px; border-radius:3px; background:#3A404D; }
    .prog i.done { background:#ECEDEF; } .prog i.now { background:#8B92A0; }
    .prog em { font-style:normal; font-size:17px; color:#8B92A0; margin-left:6px; }
    .pill { left:50%; top:91px; transform:translateX(-50%); display:flex; align-items:center; gap:14px; padding:12px 14px 12px 26px; border-radius:999px;
            background:#ECEDEF; color:#0E1015; font-size:20px; font-weight:500; white-space:nowrap; z-index:3; }
    .pill.blue { background:#7C9CFF; }
    .pill b { background:#FFB4A2; border-radius:999px; padding:4px 12px; font-size:17px; }
    .btn { border:none; border-radius:12px; padding:16px 30px; background:#FFB4A2; color:#0E1015; font-size:18px; font-weight:600; }
    .btn:disabled { opacity:.35; cursor:default; }
    .shake { animation:shake .4s; } @keyframes shake { 20%,60% { transform:translateX(-10px); } 40%,80% { transform:translateX(10px); } }

    /* 1 mood */
    .lockdate { left:0; width:${SW}px; top:193px; text-align:center; font-size:36px; font-weight:600; color:rgba(255,255,255,.92); }
    .locktime { left:0; width:${SW}px; top:228px; text-align:center; font-family:ui-rounded, "SF Pro Rounded", -apple-system, system-ui; font-size:128px; font-weight:600; line-height:1.15; color:rgba(255,255,255,.88); }
    .question { left:0; width:${SW}px; top:707px; text-align:center; font-size:20px; font-weight:500; color:rgba(255,255,255,.9); }
    .mood { width:300px; display:flex; flex-direction:column; align-items:center; }
    .avatar { width:84px; height:84px; border-radius:50%; border:none; display:flex; align-items:center; justify-content:center; transition:transform .2s, box-shadow .2s; }
    .mood.on .avatar { transform:scale(1.15); box-shadow:0 0 0 4px rgba(255,255,255,.6); }
    .mname { margin-top:10px; font-size:21px; font-weight:600; color:rgba(255,255,255,.85); }
    .mhint { margin-top:10px; font-size:15px; color:rgba(255,255,255,.6); }
    .intro { left:50%; top:50%; transform:translate(-50%,-50%); width:780px; box-sizing:border-box; padding:100px 60px 84px; border-radius:36px; text-align:center;
      background:#1F2329; border:1px solid #2C313A; box-shadow:0 30px 80px rgba(0,0,0,.45); }
    .intro h1 { margin:0 0 22px; font-size:42px; font-weight:700; letter-spacing:-.01em; }
    .intro p { margin:0 0 30px; font-size:22px; line-height:1.3; color:#B4BAC5; }
    .intro .dashes { display:flex; justify-content:center; gap:10px; margin-bottom:28px; } .intro .dashes i { width:66px; height:6px; border-radius:3px; background:#3A3F49; }
    .intro .meta { font-size:22px; color:#8B92A0; margin-bottom:46px; }
    .intro .btn { font-size:20px; font-weight:500; padding:16px 30px; }
    .tip { position:fixed; display:none; z-index:20; pointer-events:none; padding:7px 12px; border-radius:8px; background:rgba(20,22,30,.92); border:1px solid #2C313A; font-size:14px; color:#ECEDEF; white-space:nowrap; }
    .tip b { color:#FFB4A2; font-weight:600; margin-right:4px; }
    .reveal .hint { font-size:15px; color:#FFB4A2; margin:0 0 12px; }
    .focuscard { min-width:380px; box-sizing:border-box; padding:22px 26px; border-radius:16px; background:rgba(12,14,22,.86); border:1px solid #FFB4A2; }
    .focuscard small { font-size:14px; color:#8B92A0; letter-spacing:.06em; text-transform:uppercase; }
    .focuscard h2 { margin:6px 0 8px; font-size:26px; font-weight:500; } .focuscard h2 b { color:#FFB4A2; font-weight:700; }
    .focuscard p { margin:0 0 16px; font-size:17px; color:#B4BAC5; }
    .folder.got { animation:got .45s; } .trash svg { margin-bottom:-4px; }
    @keyframes got { 40% { transform:scale(1.06); border-color:#FFB4A2; } }
    .ctx { width:250px; padding:6px; border-radius:12px; background:rgba(40,43,52,.96); border:1px solid #474C58; box-shadow:0 18px 40px rgba(0,0,0,.45); z-index:3; }
    .ctx button { display:block; width:100%; text-align:left; border:none; background:none; padding:9px 14px; border-radius:7px; font-size:17px; }
    .ctx button:hover { background:#7C9CFF; color:#0E1015; }
    .ctx hr { border:none; border-top:1px solid #474C58; margin:5px 8px; }
    .rename { width:170px; font:inherit; font-size:17px; text-align:center; border:2px solid #7C9CFF; border-radius:6px; background:#0E1015; color:#fff; outline:none; padding:2px 4px; }
    .peek { width:720px; border-radius:18px; overflow:hidden; background:#1F2329; border:1px solid #3A3F49; box-shadow:0 30px 80px rgba(0,0,0,.5); z-index:4; }
    .pk-bar { display:flex; align-items:center; gap:16px; padding:14px 18px; background:#262A31; font-size:16px; } .pk-bar b { font-weight:500; }
    .pk-bar .dots { display:flex; gap:7px; } .pk-bar .dots i { width:12px; height:12px; border-radius:50%; background:#4A505D; }
    .pk-body { padding:26px 30px 10px; } .pk-body p { margin:14px 0 0; font-size:16px; color:#8B92A0; text-align:center; }
    .pk-art { height:280px; border-radius:10px; }
    .pk-body pre { margin:0; padding:22px; border-radius:10px; background:#0E1015; font:16px/1.6 ui-monospace, "SF Mono", Menlo, monospace; color:#B4BAC5; white-space:pre-wrap; }
    .pk-doc { height:280px; border-radius:10px; background:#F4F4F2; color:#1F2329; padding:34px 44px; box-sizing:border-box; display:flex; flex-direction:column; gap:10px; }
    .pk-doc b { font-size:26px; } .pk-doc span { font-size:15px; color:#6B7280; margin-bottom:10px; } .pk-doc i { height:8px; border-radius:4px; background:#D9DCE1; }
    .pk-row { display:flex; justify-content:flex-end; gap:10px; padding:20px 30px 26px; } .pk-row button { white-space:nowrap; }
    .mood.off { opacity:.35; transition:opacity .3s; }

    /* windows */
    .win { background:#171A21; border:1px solid #2A2F3A; border-radius:16px; overflow:hidden; box-shadow:0 24px 70px rgba(0,0,0,.45); }
    .tabbar { display:flex; align-items:flex-end; gap:16px; padding:12px 14px 0 16px; background:#1D2129; height:56px; box-sizing:border-box; }
    .tabbar.plain { align-items:center; padding:0 18px; height:53px; border-bottom:1px solid #2A2F3A; }
    .dots { display:flex; gap:8px; align-self:center; padding-right:8px; } .dots i { width:12px; height:12px; border-radius:50%; background:#FF5F57; }
    .tabbar:not(.plain) .dots { padding-bottom:12px; }
    .dots i:nth-child(2) { background:#FEBC2E; } .dots i:nth-child(3) { background:#28C840; }
    .tabs { flex:1; display:flex; gap:3px; min-width:0; }
    .tab { flex:1; min-width:0; height:42px; box-sizing:border-box; display:flex; align-items:center; gap:6px; padding:0 8px 0 14px; border-radius:10px 10px 0 0; background:#232834; font-size:14px; color:#C9CDD5; }
    .tab span { flex:1; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
    .tab.active { background:#171A21; }
    .x { border:none; background:none; color:#8B92A0; width:24px; height:24px; border-radius:6px; font-size:15px; padding:0; }
    .x.big { font-size:19px; } .x:hover { background:#3A404D; color:#ECEDEF; }
    .addrrow { padding:10px 18px; border-bottom:1px solid #2A2F3A; }
    .search { display:flex; align-items:center; gap:8px; height:24px; padding:0 8px; border-radius:7px; background:#232834; }
    .search span { flex:1; } .search.wide { flex:1; }
    .tabpage { padding:60px 108px; } .meta { font-size:17px; color:#8B92A0; } .ttl { margin-top:16px; font-size:21px; color:#B4BAC5; }
    .draft { background:#171A21; border:1px solid #2A2F3A; border-radius:16px; overflow:hidden; box-shadow:0 24px 60px rgba(0,0,0,.5); }
    .dhead { display:flex; justify-content:space-between; align-items:center; padding:12px 16px; background:#1D2129; border-bottom:1px solid #2A2F3A; font-size:16px; }
    .dbody { padding:20px 24px; font-size:19px; color:#C9CDD5; line-height:30px; } .dbody p { margin:46px 0 0; line-height:1.6; }

    /* 3 news */
    .news { filter:blur(4px); text-align:left; }
    .mast { text-align:center; padding:20px 0 16px; border-bottom:1px solid #3A404D; }
    .masttitle { font-size:40px; font-weight:700; } .mastdate { margin-top:6px; font-size:12px; font-weight:500; color:#8B92A0; white-space:pre; }
    .story { max-width:1240px; margin:44px auto 0; padding:0 40px; }
    .story h2 { margin:0; font-size:52px; line-height:1.1; } .byline { margin-top:14px; font-size:17px; color:#8B92A0; white-space:pre; }
    .story p { font-size:21px; line-height:1.55; color:#C9CDD5; max-width:1180px; }
    .scrim { position:absolute; inset:53px 0 0 0; background:rgba(0,0,0,.45); }
    .banner { position:absolute; left:40px; right:40px; bottom:32px; display:flex; align-items:center; gap:22px; padding:24px 24px 24px 28px; border-radius:18px; background:#232834; box-shadow:0 20px 50px rgba(0,0,0,.5); }
    .bmsg { flex:1; display:flex; flex-direction:column; gap:4px; } .bmsg b { font-size:21px; font-weight:600; } .bmsg span { font-size:18px; color:#B4BAC5; }
    .link { background:none; border:none; color:#8B92A0; text-decoration:underline; font-size:15px; }
    .toggle { display:flex; align-items:center; gap:14px; padding:16px 18px; border-radius:16px; background:#171A21; border:1px solid #2A2F3A; font-size:18px; box-shadow:0 20px 50px rgba(0,0,0,.4); }
    .switch { border:none; border-radius:999px; padding:7px 16px; background:#3A404D; font-size:14px; font-weight:700; }
    .switch.on { background:#3FAF7A; color:#06140D; }

    /* 4 notifications */
    .zone { width:440px; height:300px; box-sizing:border-box; padding:22px 26px; border:2px dashed #7C9CFF; border-radius:24px; background:rgba(23,26,33,.72); display:flex; flex-direction:column; gap:6px; }
    .zone b { font-size:24px; font-weight:600; } .zone > span { font-size:16px; color:#8B92A0; }
    .zlist { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; } .mini { font-size:14px; background:#232834; border-radius:999px; padding:5px 12px; }
    .incoming { font-size:15px; font-weight:500; color:#8B92A0; }
    .notif { width:344px; box-sizing:border-box; display:flex; gap:13px; align-items:flex-start; padding:12px 9px 12px 13px; border-radius:16px;
             background:rgba(245,245,245,.82); -webkit-backdrop-filter:blur(14px) saturate(1.4); backdrop-filter:blur(14px) saturate(1.4);
             color:#000; box-shadow:0 8px 40px rgba(0,0,0,.12), inset 0 0 0 .5px rgba(255,255,255,.6); transform-origin:0 0;
             cursor:grab; touch-action:none; transition:transform .2s; font-family:-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", system-ui, sans-serif; }
    .notif.dark { background:rgba(51,51,51,.55); color:#F5F5F5; border-radius:20px; padding:12px 9px 12px 10px; gap:13px;
                  box-shadow:0 8px 48px rgba(0,0,0,.45), 0 0 0 .5px #A6A6A6; }
    .notif:not(.top) { pointer-events:none; }
    .nicon { width:32px; height:32px; flex:none; display:block; border-radius:7px; } .nicon.battery { border-radius:0; } .nicon.battery { width:35px; height:47px; margin:1px 0 0; }
    .ntext { flex:1; min-width:0; font-size:13px; line-height:16px; } .ntext b { display:block; font-weight:700; } .ntext span { display:block; color:#1A1A1A; }
    .notif.dark .ntext span { color:#F5F5F5; }
    .notif em { font-style:normal; font-size:11px; line-height:14px; color:#BFBFBF; flex:none; width:22px; } .notif.dark em { color:#8B8B8B; }
    .lift { cursor:grabbing; opacity:.92; }

    /* 5 desktop */
    .folder { box-sizing:border-box; border:3px dashed #4A505D; border-radius:18px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; }
    .folder b { font-size:22px; font-weight:400; } .folder small { font-size:17px; color:#8B92A0; }
    .file { width:180px; display:flex; flex-direction:column; align-items:center; gap:10px; text-align:center; font-size:17px; cursor:grab; touch-action:none; }

    /* 6 dinner */
    .dinner { display:flex; flex-direction:column; } .deliver { font-size:16px; color:#8B92A0; }
    .dwrap { flex:1; display:flex; min-height:0; }
    .menu { flex:1; padding:28px 36px; } .menu h3 { margin:0; font-size:30px; }
    .chips { margin:20px 0; } .chip { display:inline-block; font-size:16px; font-weight:500; padding:6px 16px; border-radius:999px; background:#FFB4A2; color:#0E1015; }
    .grid { display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:20px; }
    .food { position:relative; display:flex; flex-direction:column; gap:6px; text-align:left; padding:14px 14px 16px; border-radius:18px; border:1px solid #2A2F3A; background:#171A21; }
    .food i { display:block; width:100%; height:96px; border-radius:12px; } .food b { font-size:20px; font-weight:600; margin-top:4px; } .food span { font-size:15px; color:#8B92A0; }
    .food .check { display:none; position:absolute; right:8px; top:8px; width:30px; height:30px; border-radius:50%; background:#7C9CFF; color:#fff; font-style:normal; font-size:16px; align-items:center; justify-content:center; }
    .food.sel { border:3px solid #7C9CFF; padding:12px 12px 14px; } .food.sel .check { display:flex; }
    .order { width:380px; box-sizing:border-box; padding:28px; background:#1D2129; border-left:1px solid #2A2F3A; display:flex; flex-direction:column; gap:14px; }
    .order h4 { margin:0; font-size:24px; } .line { display:flex; justify-content:space-between; font-size:18px; }
    .lines { display:flex; flex-direction:column; gap:14px; } .divider { height:1px; background:#2A2F3A; }
    .total { font-weight:700; } .slot { margin-top:auto; }
    .checkout { width:100%; } .checkout.loose { width:auto; transform:rotate(-4deg); transition:left .15s, top .15s; z-index:6; box-shadow:0 14px 34px rgba(0,0,0,.5); }
    .was { border:2px dashed #4A505D; border-radius:14px; padding:16px; text-align:center; font-size:18px; font-weight:500; color:#6E7583; }
    .bubble { background:#171A21; border:1px solid #2A2F3A; border-radius:12px; padding:8px 14px; font-size:16px; z-index:6; }

    /* 7 sleep */
    .sleepcard { left:${SW / 2 - 220}px; top:${SH / 2 - 120}px; width:440px; box-sizing:border-box; padding:64px 40px 60px; border-radius:22px; text-align:center;
                 background:rgba(23,26,33,.88); border:1px solid #2A2F3A; box-shadow:0 24px 60px rgba(0,0,0,.4); }
    .sleepcard p { margin:0 0 34px; font-size:24px; color:#B4BAC5; } .sleepcard .btn { font-size:22px; font-weight:500; padding:14px 28px; }

    /* reveal */
    .reveal { width:560px; box-sizing:border-box; padding:28px 30px; border-radius:18px; background:rgba(12,14,22,.82); border:1px solid #262A36; }
    .reveal h1 { margin:0 0 12px; font-size:22px; letter-spacing:.05em; } .reveal p { margin:0 0 12px; font-size:18px; line-height:1.5; color:#B4BAC5; }
    .reveal .stats { margin:4px 0 20px; font-size:18px; line-height:1.6; color:#ECEDEF; } .reveal .stats b { font-weight:700; }
    .reveal .row { display:flex; gap:10px; } .ghost { border:1px solid #3A4050; background:none; border-radius:10px; padding:10px 18px; font-size:16px; color:#E3E6EC; }
    .btn.small { padding:10px 18px; font-size:16px; border-radius:10px; }
    .reveal { width:640px; } .reveal .mode-note { font-size:16px; color:#8B92A0; } .reveal .mode-note b { color:#ECEDEF; font-weight:600; }
    .ghost.mode.on { border-color:#FFB4A2; color:#FFB4A2; }
    .timebar { right:48px; bottom:44px; width:280px; } .timebar div { display:flex; justify-content:space-between; font-size:14px; color:#8B92A0; margin-bottom:8px; }
    .timebar i { display:block; height:5px; border-radius:3px; background:linear-gradient(90deg, rgb(255,219,77) 0%, rgb(173,255,77) 20%, rgb(77,255,97) 40%, rgb(77,255,214) 60%, rgb(77,179,255) 80%, rgb(91,77,255) 100%);   /* same hues as the drawing: morning 48 -> night 245 */ }
  `;
  mk('style', {}, document.head, css);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  fitScreen();
  if (mode === 'day') buildDayTrail();
}

// ---------------- notification app icons (exported from the Figma file) ----------------
const NOTIF_ICONS = {
  insta: 'data:image/png;base64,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',
  chat: 'data:image/png;base64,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',
  mom: 'data:image/png;base64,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',
  battery: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEYAAABeCAYAAACeq2JyAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAJ1ElEQVR4Xu1cX2gcxxn/vpnd+3/SSa1aidrkwTQF9w9xrdgltY1dUgxu/VIqlab4yWBqQ01VGqjz0JpCIZSS4EBb/NAXy9BiUQyJo740xDQhpMGJg0vtGBwc7MqSKst31ul0p9ud+co3u3c6y7KjVbrejb0/ELc3mtud7zffv5nZGYAECRIkSJAgQYIECRIkSLAcCDHD0NCQHBwczNXrdVmv1ymbzVKj0ZBEpLPZbP3o0aNNeJSIGRoaktu3b9+slP5ZtVrbVq8v2kwGEAiQSCk7vdhVzL5tZ9PH3jx79p9jY2MKHnZixsfH05cvf/iLW7OVn7hKlQCl4IYJQNCCQKMGobjE1ULI+e584cXBb3z9N7t27XIhJAiIAa5dm9h761b5Ocd1exClRCTkP0IXATQKAgTUCCilcnWxPFd99vz5f38HQkTkxBARlsvlYaWVkCnUlgWulKiEQIUCSSCSdy2UJYVr25ZGhDRp54enTp2SEBIsiBiISC+99Mff9fb2vprLpYtS2oVUKtVr27IbAKSUVtrTIrSVomr1duXC/MLclNbyysWLFwkeBmKIyPi04eFho6mHDh3C3t7e9MLCwn8ty1oAgH5E6wvptLVg2/ZtIiIhRAoRmRhLKac2U86/7zY+/5FSqp5OixQRLfK9EM2t6VPjfM+cOdMzOzu7c35+/luI+DgRZVheImLHqRExjYgZRMkmVJRSFllTEJHrsLMxWkXkyey6TkUpVUMU0nGcBa31HBE1iUj5JFUty5ooFAp/r9Vq7x0+fNgQFxtiiAhHR0c3z8zMvHDz5s2vOY6TZ0Jaz2RBW8Ky4Mt6e6V2UUf5fTVDSkmWZdWy2ezf+vr6jhw8ePAjiAsxo6OjX5qYmDgzOzu7oVgswrp16yCfz2OH2t8BnxxDFv/fU5YlTWmV+aR0kgTLyarVanD9+nWoVquUz+ffWb9+/ff3799/A6Im5vjx43a1Wn11cnLy6Q0bNuDWrVthYGCAexIeBFzXhampKTh37hxcuXJF9/T0vLFjx46927Ztq0KUzjeVSj0xNzf3zZ6eHtyyZYvRFq21+XsQEEKYjuBnVyoVrFQqT124cGEXALwMUeYxjUZjsNFoZPr6+qC/v7/tSx4k2PT4+QMDA7i4uCgbjcZGCIBQiHEcp0cphbZtA/9FQQyDTZefr5TiNpQgamKISLI638vRPki0ns95EERNjNa6HV2iRgcxGDkxUsq27URlRp8UIszUnzqSuKgRNCKGQkwnWr4magRtR7DaAREHjWm5Fq11IFkDVQ6KODhg1hS/DYFkDVT5UYII056JKLDT+3/DH3wGbkcoxDwMCIUYRAx1aeNTS4xSqh2Kona+LcTClKSU8WCjw+fFghgI775rdr6xSPDIHxLEBUxMUC0OhRj052/jAj/7lpETQzHTGN+MAskaqPJqkUqlIC7w16XY+WLkxFDMNMZH9MQAgImNHCJ5vjUOGhN0lB8KMa7rBksaYohQiEFE80LPWvKHuCCsViuIGeKS+bpxGysFRSjEkIe4ESNCq7xatBbvmZyoo9JaEQoxnZoSNEyGhaBBIFjtVSLogO2Rcb7UXFpwi9rHdCzRBpI1UOXVgiyKjWPpMOlAsgaqvBbExcfEZawUR8RnokprHamPaQ0g19KGR2bagYg4ucJIiVkWDSBq+H6O342FqIlx4kDI3cBoiRFC8Ovr2HrlLEp0+BgKstUgFGKAlyIjJuSTOuBwiJHeIDJoY8JAa1oz6GA2FGJ0wBn5MLHWzgmFmBaiNiezGwPXlkIEJmbnzp2Zj6sjvX1IS8QgAAkJZNkAlv/J34Vlytn0SFpAK37aQJb/3eosX1an81NYYHRWeMSsRWsCvS194MCB3MTExPHh4eFXiGh8bGxsfqV62h/jtwdwzQbg9BSQv6MGQXgNNpz5+Q6TeEf7sWP3zf0+l2D2lJodyRqo5zOAXb2GnVYeA2ERUy6X847j7L569eoPent7z+7Zs+e58fHxd5e3EBENMV6DEOTsNOgXfg1ysW560iPkTtH4Wq9Q3r7nsrKWlJ2/YQimhQDs7/0I4NvfNd/XYtKBiMlkMlitVlkjrJmZmaczmczm3bt3/zmXy/3+9OnTH7Tb3rEvyTSaX2vVLgi3YUoICaRv8kyUIF9AP90QGoEnCZhefgmVbyo6r1k3NHokG6KXfsMVhJSgwAF5twqG42Oy2ayWUmqeJhRCIO8ymZ2dPTgzM/Pa8PDwsyMjI1muJ5VqM8OCaG4TW5cnhXkok9MyJ88PeOW8Cb0lgiHHb2Tntblq1/fMsTXbQq31LEOXv1tuDYEgEDGNRsOTsyMs80iaSbJtW3R3dxtClJTmvsbVMCe87164y8zj3h24mvjBdVasZwb2ClDbnjq2ocMzJR/oui6y1ti2fTOfz79cKpWOnTx58l+t6QZEbHZOhlOqCPC5dUDXPuQCgPYsI2ek3tVd/XnPHu4UdhnVfDP+nZUB+mw/kGDHCyBM5ivcUH2MUkrYtu0WCoW3SqXSz6WU7/EBFJ0hMUc0Zdu2XlxcFNW5OSh2d2u59xlQ42MIM9MgiFCgMudZUGsW1Fd5/4svJPezMqph7o7sXRQgIfsl/rmnCIZnMqt8lC4AbHqKrMe/Ijg+NRp1s0KQEnIuyAtNgYhJp9PNYrH4j3w+/xchxCtjY2MrHlnSk8u9UywWr5TL5S9eunSJBp98EsRXnwB87DGCShl4iMnC3dXjHfpAyxrYGaD5/Avz3a/UKpcagPIFor5edK00TU1OweUPLrN2U6FUfAsCYBXWfAdw3759uRMnTix8HPt/OHbsxxPT0y/aqVRq06ZNsHHjRpXOZv2wgu0ON46Ts1LkDMQ4ZZTsmU024ikLn3/hhRt2WKxcHJBZW7wPEr6D5aGrACRX443/3MDz778L169dh2Iu/1qxq2t4ZGSkAiERs2pwE3/7/PMj5Urll65Shf7+furq6nKEEOx/LCZWa8078tmYWHAjvtmJ5i27GC9DvOxhNmEDE4csN2htjgvh52imwpgSsi9Rrla223SsyYlJUa8tQKGr8EapVHpmZGRkEgIgNGIYr79+1Dr3ptxRV+qntYWFLy82m1kzxehpiMMH5/CxA0TkALKFGOe5lARxPWbCc+lsKOZcGQDkFMU2jgmBt9N5Ud6kvODYUjrZXO5mPpP5K9r2n44cOVKGgAiVmBb4OJPbUxcHms30QEqkM4KIT0MBcjkvU67dbDqOEKr1joQUmhTHeItDv0YpBIHDYzBHgE4r0ponEVytNdVFQ6YzGaSmJTjj1o7TdOV8LaUK0wd+dbR+h0+PGzErwRvt4v1bspJI3q/WJGyCBAkSJEiQIEGCBAkSJEgAYeB/BtGNYSCMS+8AAAAOdEVYdFNvZnR3YXJlAEZpZ21hnrGWYwAAAABJRU5ErkJggg==',
  duo: 'data:image/png;base64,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',
  cal: 'data:image/png;base64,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',
};
