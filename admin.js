// Admin: PIN pad, visitor log, hosts (spreadsheet import), email flow, settings. All on this iPad.
(() => {
  const { $, $$, esc, avatar } = UI;
  const time = iso => iso ? new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
  const dateTime = iso => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const isToday = iso => new Date(iso).toDateString() === new Date().toDateString();
  const flash = el => { el.hidden = false; setTimeout(() => el.hidden = true, 1800); };
  const changed = () => window.dispatchEvent(new Event('frontdesk:settings'));

  // ---------- PIN pad ----------
  let entry = '';
  $('#pin-pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}">${k}</button>`).join('');
  const paint = () => $$('#pin-dots i').forEach((d, i) => d.classList.toggle('on', i < entry.length));
  window.addEventListener('frontdesk:admin', () => {
    entry = ''; paint(); $('#pin-note').textContent = Store.settings().pinHash ? 'Enter PIN' : 'Enter PIN (default 1234)'; $('#pin-overlay').hidden = false;
  });
  $('#pin-cancel').addEventListener('click', () => $('#pin-overlay').hidden = true);
  $('#pin-pad').addEventListener('click', async e => {
    const k = e.target.closest('[data-k]')?.dataset.k; if (k == null) return;
    entry = k === '⌫' ? entry.slice(0, -1) : (entry + k).slice(0, 4); paint();
    if (entry.length === 4) {
      if (await Store.checkPin(entry)) { $('#pin-overlay').hidden = true; openAdmin(); }
      else { $('#pin-dots').classList.add('shake'); setTimeout(() => { $('#pin-dots').classList.remove('shake'); entry = ''; paint(); }, 400); }
    }
  });

  let timer;
  function openAdmin() { $('#admin').hidden = false; refresh(); fillForms(); clearInterval(timer); timer = setInterval(refresh, 20_000); }
  $('#admin-close').addEventListener('click', () => { $('#admin').hidden = true; clearInterval(timer); changed(); window.FrontDesk.reset(); });
  $$('.side nav button').forEach(b => b.addEventListener('click', () => {
    $$('.side nav button').forEach(x => x.classList.toggle('on', x === b));
    $$('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + b.dataset.tab));
  }));

  // ---------- visitors ----------
  let visits = [], filter = 'today';
  async function refresh() { visits = await Store.allVisits(); renderVisitors(); renderHosts(); }
  $$('.pill').forEach(b => b.addEventListener('click', () => { filter = b.dataset.f; $$('.pill').forEach(x => x.classList.toggle('on', x === b)); renderVisitors(); }));
  $('#v-q').addEventListener('input', renderVisitors);
  const mailTag = m => ({ sent: '<span class="tag here">Sent</span>', failed: `<span class="tag bad" title="${esc(m.error || '')}">Failed</span>`, 'not-configured': '<span class="tag gray">Not set up</span>' }[m?.status] || '<span class="tag gray">…</span>');
  function renderVisitors() {
    $('#today-date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const week = Date.now() - 7 * 864e5;
    $('#st-onsite').textContent = visits.filter(v => !v.checkedOutAt && isToday(v.checkedInAt)).length;
    $('#st-today').textContent = visits.filter(v => isToday(v.checkedInAt)).length;
    $('#st-week').textContent = visits.filter(v => new Date(v.checkedInAt) > week).length;
    const q = $('#v-q').value.trim().toLowerCase();
    const list = visits.filter(v => (filter === 'all' || (filter === 'today' ? isToday(v.checkedInAt) : !v.checkedOutAt && isToday(v.checkedInAt)))
      && (!q || [v.name, v.company, v.hostName].join(' ').toLowerCase().includes(q)));
    $('#v-rows').innerHTML = list.map(v => `<tr>
      <td><div class="who">${avatar(v.name, v.photo)}<div><b>${esc(v.name)}</b><small>${esc([v.company, v.email].filter(Boolean).join(' · '))}</small></div></div></td>
      <td>${esc(v.hostName)}</td><td>${v.purpose ? `<span class="tag">${esc(v.purpose)}</span>` : ''}</td>
      <td>${filter === 'all' ? dateTime(v.checkedInAt) : time(v.checkedInAt)}</td>
      <td>${v.checkedOutAt ? time(v.checkedOutAt) : '<span class="tag here">On site</span>'}</td>
      <td>${mailTag(v.mail)}</td>
      <td>${v.checkedOutAt ? '' : `<button class="act" data-out="${v.id}">Check out</button>`}</td></tr>`).join('');
    $('#v-none').hidden = list.length > 0;
  }
  $('#v-rows').addEventListener('click', async e => {
    const b = e.target.closest('[data-out]'); if (!b) return;
    const v = await Store.getVisit(b.dataset.out); v.checkedOutAt = new Date().toISOString(); await Store.putVisit(v); refresh();
  });
  $('#csv').addEventListener('click', async () => {
    const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = [['Name', 'Company', 'Email', 'Reason', 'Host', 'Host email', 'Checked in', 'Checked out', 'Email status']]
      .concat(visits.map(v => [v.name, v.company, v.email, v.purpose, v.hostName, v.hostEmail, v.checkedInAt, v.checkedOutAt || '', v.mail?.status || '']));
    const file = new File([rows.map(r => r.map(q).join(',')).join('\n')], `visitor-log-${new Date().toISOString().slice(0, 10)}.csv`, { type: 'text/csv' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch {} }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name }); a.click();
  });

  // ---------- hosts ----------
  function renderHosts() {
    const all = Store.hosts(), q = $('#h-q').value.trim().toLowerCase();
    const list = q ? all.filter(h => [h.name, h.email, h.team].join(' ').toLowerCase().includes(q)) : all;
    $('#h-count').textContent = `${all.length}`;
    $('#h-rows').innerHTML = list.map(h => `<tr><td><div class="who">${avatar(h.name)}<b>${esc(h.name)}</b></div></td><td>${esc(h.email)}</td><td>${esc(h.team)}</td><td><button class="act danger" data-del="${h.id}">Remove</button></td></tr>`).join('');
    const sel = $('#test-host'), cur = sel.value;
    sel.innerHTML = all.length ? all.map(h => `<option value="${h.id}">${esc(h.name)} (${esc(h.email)})</option>`).join('') : '<option value="">Add a host first</option>';
    if (cur) sel.value = cur;
  }
  $('#h-q').addEventListener('input', renderHosts);
  const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  $('#host-form').addEventListener('submit', e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    const name = f.name.trim(), email = f.email.trim().toLowerCase();
    if (!name || !validEmail(email)) return;
    const hosts = Store.hosts().filter(h => h.email !== email); hosts.push({ id: Store.uid(), name, email, team: f.team.trim() });
    Store.saveHosts(hosts); e.target.reset(); renderHosts(); changed();
  });
  $('#h-rows').addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    const h = Store.hosts().find(x => x.id === b.dataset.del);
    if (confirm(`Remove ${h.name} from the host list?`)) { Store.saveHosts(Store.hosts().filter(x => x.id !== h.id)); renderHosts(); changed(); }
  });

  // Spreadsheet import (CSV or Excel). Merges by email: updates existing hosts, adds new ones.
  function loadXLSX() {
    return window.XLSX ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/xlsx.mini.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === ',' || c === ';' || c === '\t') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }
  function rowsToHosts(rows) {
    const head = rows[0].map(h => String(h).trim().toLowerCase());
    const find = (...keys) => head.findIndex(h => keys.some(k => typeof k === 'string' ? h === k : k.test(h)));
    const iName = find('name', 'full name', 'display name', 'employee name', 'employee', 'host');
    const iFirst = find('first name', 'first', 'given name', 'firstname', 'preferred name');
    const iLast = find('last name', 'last', 'surname', 'lastname', 'family name');
    const iEmail = find(/e-?mail/, 'upn', /user ?principal/, /^mail$/);
    const iTeam = find('team', 'department', 'practice', 'group', 'office', 'title', 'job title');
    if (iEmail < 0 || (iName < 0 && iFirst < 0)) throw new Error('Couldn’t find the columns. The first row needs headers like “Name” (or “First name” and “Last name”) and “Email”.');
    const out = []; let skipped = 0;
    for (const r of rows.slice(1)) {
      const name = (iName >= 0 ? String(r[iName] ?? '') : `${r[iFirst] ?? ''} ${iLast >= 0 ? r[iLast] ?? '' : ''}`).trim().replace(/\s+/g, ' ');
      const email = String(r[iEmail] ?? '').trim().toLowerCase();
      if (!name || !validEmail(email)) { skipped++; continue; }
      out.push({ name, email, team: iTeam >= 0 ? String(r[iTeam] ?? '').trim() : '' });
    }
    return { out, skipped };
  }
  $('#import').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    const box = $('#import-result'); box.className = 'notice'; box.hidden = false; box.textContent = 'Reading spreadsheet…';
    try {
      let rows;
      if (/\.xlsx?$/i.test(file.name)) { await loadXLSX(); const wb = XLSX.read(await file.arrayBuffer()); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }); rows = rows.filter(r => r.some(x => String(x).trim())); }
      else rows = parseCSV((await file.text()).replace(/^﻿/, ''));
      if (rows.length < 2) throw new Error('The spreadsheet looks empty.');
      const { out, skipped } = rowsToHosts(rows);
      const byEmail = new Map(Store.hosts().map(h => [h.email, h])); let added = 0, updated = 0;
      for (const h of out) { const ex = byEmail.get(h.email); if (ex) { Object.assign(ex, { name: h.name, team: h.team || ex.team }); updated++; } else { byEmail.set(h.email, { id: Store.uid(), ...h }); added++; } }
      Store.saveHosts([...byEmail.values()]); renderHosts(); changed();
      box.textContent = `Imported ${file.name}: ${added} added, ${updated} updated${skipped ? `, ${skipped} rows skipped (missing name or email)` : ''}. ${Store.hosts().length} hosts total.`;
    } catch (err) { box.className = 'notice bad'; box.textContent = err.message || 'Couldn’t read that file.'; }
  });

  // ---------- email ----------
  function fillForms() {
    const s = Store.settings();
    $('#flow-form').flowUrl.value = s.flowUrl;
    const f = $('#settings-form');
    for (const k of ['officeName', 'welcomeTitle', 'welcomeMessage', 'retentionDays']) f[k].value = s[k];
    f.askPhoto.checked = s.askPhoto; f.askEmail.checked = s.askEmail;
  }
  $('#flow-form').addEventListener('submit', e => {
    e.preventDefault(); const url = e.target.flowUrl.value.trim();
    if (url && !/^https:\/\//i.test(url)) { $('#test-result').textContent = 'The flow URL should start with https://'; return; }
    Store.saveSettings({ flowUrl: url }); flash(e.target.querySelector('.saved')); changed();
  });
  $('#test-send').addEventListener('click', async () => {
    const host = Store.hosts().find(h => h.id === $('#test-host').value); const out = $('#test-result');
    if (!host) { out.textContent = 'Add a host first.'; return; }
    const s = Store.settings(); if (!s.flowUrl) { out.textContent = 'Save the flow URL first.'; return; }
    out.textContent = 'Sending…';
    const r = await Mail.send({ name: 'Test Visitor', checkedInAt: new Date().toISOString() }, host, s, true);
    out.textContent = r.status === 'sent' ? `Sent. ${host.name} should get a test email within a minute.` : `Didn’t send: ${r.error}`;
  });

  // ---------- settings ----------
  $('#settings-form').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target;
    Store.saveSettings({ officeName: f.officeName.value.trim() || 'Slalom', welcomeTitle: f.welcomeTitle.value.trim(), welcomeMessage: f.welcomeMessage.value.trim(),
      askPhoto: f.askPhoto.checked, askEmail: f.askEmail.checked, retentionDays: Math.max(1, +f.retentionDays.value || 90) });
    flash(f.querySelector('.saved')); changed();
  });
  $('#pin-form').addEventListener('submit', async e => {
    e.preventDefault(); const p = e.target.pin.value; if (!/^\d{4}$/.test(p)) return;
    await Store.setPin(p); e.target.reset(); flash(e.target.querySelector('.saved'));
  });
})();
