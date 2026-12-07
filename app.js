// Kiosk flow: welcome → name → host → (photo) → reason → done. Also "I'm leaving" checkout.
const UI = (() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const colors = ['#0C62FB', '#0F1C41', '#002FAF', '#DA052B', '#6DA1FD', '#3a4a7a'];
  const colorFor = s => colors[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % colors.length];
  const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  const avatar = (n, photo) => `<span class="avatar" style="background:${colorFor(n)}">${photo ? `<img src="${photo}" alt="">` : esc(initials(n))}</span>`;
  return { $, $$, esc, avatar };
})();

(() => {
  const { $, $$, esc, avatar } = UI;
  const IDLE_MS = 60_000, DONE_MS = 8_000;
  const st = { hostId: null, purpose: null, photo: null, history: [] };
  let current = 'welcome', S = Store.settings();

  const flow = () => ['details', 'host', ...(S.askPhoto ? ['photo'] : []), 'purpose'];
  function paintDots() {
    const f = flow();
    $$('.dots[data-step]').forEach(ol => {
      const screen = ol.closest('.screen').id.slice(2), i = f.indexOf(screen);
      ol.innerHTML = f.map((_, k) => `<li class="${k <= i ? 'on' : ''}"></li>`).join('');
    });
  }
  const next = from => flow()[flow().indexOf(from) + 1];

  // ---------- navigation ----------
  function go(name, push = true) {
    if (push && current !== name) st.history.push(current);
    if (current === 'photo' && name !== 'photo') stopCamera();
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 's-' + name));
    current = name;
    if (name === 'details') setTimeout(() => $('#name').focus(), 350);
    if (name === 'host') renderHosts();
    if (name === 'photo') startCamera();
    if (name === 'purpose') renderSummary();
    if (name === 'checkout') renderOnsite();
  }
  function reset() {
    Object.assign(st, { hostId: null, purpose: null, photo: null, history: [] });
    $('#f-details').reset(); $('#details-next').disabled = true; $('#host-q').value = '';
    $$('.chip').forEach(c => c.classList.remove('sel')); $('#submit').disabled = true;
    document.activeElement?.blur(); applySettings(); go('welcome', false);
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-go],[data-back],[data-cancel]'); if (!t || t.closest('.admin')) return;
    if (t.dataset.go) go(t.dataset.go);
    else if (t.hasAttribute('data-back')) go(st.history.pop() || 'welcome', false);
    else reset();
  });
  let idle; const bump = () => { clearTimeout(idle); if (current !== 'welcome' && current !== 'done' && $('#admin').hidden) idle = setTimeout(reset, IDLE_MS); };
  ['touchstart', 'click', 'keydown', 'input'].forEach(ev => document.addEventListener(ev, bump, { passive: true }));

  const tick = () => $('#clock').textContent = new Date().toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  tick(); setInterval(tick, 15_000);

  function applySettings() {
    S = Store.settings();
    $('#welcome-title').textContent = S.welcomeTitle;
    $('#welcome-msg').textContent = S.welcomeMessage;
    $('#email-field').hidden = !S.askEmail;
    $('#setup-hint').hidden = !!(S.flowUrl && Store.hosts().length);
    paintDots();
  }
  window.addEventListener('frontdesk:settings', applySettings);
  applySettings();

  // ---------- details ----------
  $('#name').addEventListener('input', e => $('#details-next').disabled = e.target.value.trim().split(/\s+/).join('').length < 2);
  $('#f-details').addEventListener('submit', e => { e.preventDefault(); if (!$('#details-next').disabled) { document.activeElement.blur(); go('host'); } });

  // ---------- host ----------
  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function renderHosts() {
    const q = norm($('#host-q').value.trim());
    const all = Store.hosts();
    const words = s => norm(s).split(/[\s\-&\/]+/);
    const list = !q ? all : all.filter(h => norm(h.name).startsWith(q) || words(h.name).some(w => w.startsWith(q)) || words(h.team).some(w => w.startsWith(q)));
    $('#host-grid').innerHTML = list.map(h => `<button class="host ${h.id === st.hostId ? 'sel' : ''}" data-host="${h.id}">${avatar(h.name)}<span><b>${esc(h.name)}</b><small>${esc(h.team || '')}</small></span></button>`).join('');
    $('#host-empty').hidden = list.length > 0;
  }
  $('#host-q').addEventListener('input', renderHosts);
  $('#host-grid').addEventListener('click', e => {
    const b = e.target.closest('[data-host]'); if (!b) return;
    st.hostId = b.dataset.host; renderHosts(); document.activeElement.blur();
    setTimeout(() => go(next('host')), 180);
  });

  // ---------- photo ----------
  let stream = null;
  async function startCamera() {
    $('#snap').hidden = true; $('#video').hidden = false; $('#cam-msg').hidden = true;
    $('#photo-take').hidden = false; $('#photo-retake').hidden = $('#photo-use').hidden = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 } }, audio: false });
      $('#video').srcObject = stream;
    } catch { $('#video').hidden = true; $('#cam-msg').hidden = false; $('#photo-take').hidden = true; }
  }
  function stopCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
  $('#photo-take').addEventListener('click', () => {
    const v = $('#video'), c = document.createElement('canvas'), w = 480, h = Math.round(w * v.videoHeight / v.videoWidth) || 360;
    c.width = w; c.height = h; const g = c.getContext('2d'); g.translate(w, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, w, h);
    $('#snap').src = c.toDataURL('image/jpeg', 0.72); $('#snap').hidden = false; $('#video').hidden = true;
    $('#photo-take').hidden = true; $('#photo-retake').hidden = $('#photo-use').hidden = false;
  });
  $('#photo-retake').addEventListener('click', () => { $('#snap').hidden = true; $('#video').hidden = false; $('#photo-take').hidden = false; $('#photo-retake').hidden = $('#photo-use').hidden = true; });
  $('#photo-use').addEventListener('click', () => { st.photo = $('#snap').src; go('purpose'); });
  $('#photo-skip').addEventListener('click', () => { st.photo = null; go('purpose'); });

  // ---------- purpose + submit ----------
  function renderSummary() {
    const h = Store.hosts().find(x => x.id === st.hostId), n = $('#name').value.trim(), co = $('#company').value.trim();
    $('#summary').innerHTML = `${avatar(n, st.photo)}<span><b>${esc(n)}</b> visiting <b>${esc(h?.name || '')}</b>${co ? `<br><small>${esc(co)}</small>` : ''}</span>`;
  }
  $('#chips').addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    st.purpose = c.textContent; $$('.chip').forEach(x => x.classList.toggle('sel', x === c)); $('#submit').disabled = false;
  });
  $('#submit').addEventListener('click', async () => {
    const btn = $('#submit'); btn.disabled = true; btn.textContent = 'Checking in…';
    const host = Store.hosts().find(x => x.id === st.hostId);
    const visit = {
      id: Store.uid(), name: $('#name').value.trim().replace(/\s+/g, ' '), company: $('#company').value.trim(), email: S.askEmail ? $('#email').value.trim() : '',
      purpose: st.purpose, hostId: host.id, hostName: host.name, hostEmail: host.email, photo: st.photo,
      checkedInAt: new Date().toISOString(), checkedOutAt: null, mail: { status: 'sending' },
    };
    await Store.putVisit(visit);
    const mail = await Mail.send(visit, host, S);
    visit.mail = { ...mail, at: new Date().toISOString(), tries: 1 }; await Store.putVisit(visit);
    const first = visit.name.split(' ')[0], hostFirst = host.name.split(/\s+/)[0];
    $('#done-title').textContent = `Welcome, ${first}.`;
    $('#done-msg').textContent = mail.status === 'sent'
      ? `We’ve let ${hostFirst} know you’re here. Please have a seat and they’ll be right with you.`
      : `You’re checked in. Please let the front desk know you’re here to see ${hostFirst}.`;
    btn.textContent = 'Check in'; showDone();
  });
  function showDone(ms = DONE_MS) {
    go('done', false); st.history = []; clearTimeout(idle);
    const bar = $('#countdown-bar'); bar.classList.remove('run'); void bar.offsetWidth; bar.style.animationDuration = ms + 'ms'; bar.classList.add('run');
    setTimeout(() => current === 'done' && reset(), ms);
  }

  // ---------- checkout ----------
  const isToday = iso => new Date(iso).toDateString() === new Date().toDateString();
  async function renderOnsite() {
    const list = (await Store.allVisits()).filter(v => !v.checkedOutAt && isToday(v.checkedInAt));
    $('#onsite').innerHTML = list.map(v => { const p = v.name.split(' '); return `<button data-visit="${v.id}"><span>${esc(p[0] + (p[1] ? ' ' + p[p.length - 1][0] + '.' : ''))}</span><small>visiting ${esc(v.hostName)}</small></button>`; }).join('');
    $('#onsite-empty').hidden = list.length > 0;
  }
  $('#onsite').addEventListener('click', async e => {
    const b = e.target.closest('[data-visit]'); if (!b) return;
    const v = await Store.getVisit(b.dataset.visit); v.checkedOutAt = new Date().toISOString(); await Store.putVisit(v);
    $('#done-title').textContent = `Goodbye, ${v.name.split(' ')[0]}.`; $('#done-msg').textContent = 'You’re checked out. Thanks for visiting!';
    showDone(5000);
  });

  // ---------- retry emails that failed in the last 10 minutes (e.g. Wi-Fi blip) ----------
  async function retryFailed() {
    if (!S.flowUrl || !navigator.onLine) return;
    const cutoff = Date.now() - 10 * 60_000;
    for (const v of await Store.allVisits()) {
      if (v.mail?.status !== 'failed' || new Date(v.checkedInAt) < cutoff || (v.mail.tries || 0) >= 4) continue;
      const host = Store.hosts().find(h => h.id === v.hostId) || { name: v.hostName, email: v.hostEmail };
      const r = await Mail.send(v, host, S); v.mail = { ...r, at: new Date().toISOString(), tries: (v.mail.tries || 1) + 1 }; await Store.putVisit(v);
    }
  }
  setInterval(retryFailed, 60_000); window.addEventListener('online', retryFailed);
  Store.purgeOld(); setInterval(() => Store.purgeOld(), 6 * 3600_000);

  // ---------- hidden admin entry: press and hold the logo 2s ----------
  let hold;
  const startHold = e => { e.preventDefault(); hold = setTimeout(() => window.dispatchEvent(new Event('frontdesk:admin')), 2000); };
  const endHold = () => clearTimeout(hold);
  $('#logo').addEventListener('touchstart', startHold, { passive: false }); $('#logo').addEventListener('mousedown', startHold);
  ['touchend', 'touchcancel', 'mouseup', 'mouseleave'].forEach(ev => $('#logo').addEventListener(ev, endHold));

  window.FrontDesk = { reset };
})();
