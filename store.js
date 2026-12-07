// Everything is stored on this iPad: settings + hosts in localStorage, visits (with photos) in IndexedDB.
const Store = (() => {
  const LS = 'frontdesk:';
  const defaults = {
    officeName: 'Slalom',
    welcomeTitle: 'Welcome to Slalom.',
    welcomeMessage: 'Please check in and we’ll let your host know you’re here.',
    flowUrl: '',            // Power Automate "When an HTTP request is received" URL
    askPhoto: true,         // offer an optional photo step
    askEmail: true,
    pinHash: '',            // empty = default PIN 1234
    retentionDays: 90,      // visits older than this are deleted automatically
  };
  const get = (k, d) => { try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => localStorage.setItem(LS + k, JSON.stringify(v));

  const settings = () => ({ ...defaults, ...get('settings', {}) });
  const saveSettings = patch => set('settings', { ...settings(), ...patch });
  const hosts = () => get('hosts', []);
  const saveHosts = list => set('hosts', list.slice().sort((a, b) => a.name.localeCompare(b.name)));
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('frontdesk|' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  async function checkPin(pin) { const h = settings().pinHash; return h ? (await sha(pin)) === h : pin === '1234'; }
  async function setPin(pin) { saveSettings({ pinHash: await sha(pin) }); }

  // ---- IndexedDB for visits ----
  let dbp;
  function db() {
    return dbp ||= new Promise((res, rej) => {
      const r = indexedDB.open('frontdesk', 1);
      r.onupgradeneeded = () => { const s = r.result.createObjectStore('visits', { keyPath: 'id' }); s.createIndex('checkedInAt', 'checkedInAt'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => { const t = d.transaction('visits', mode); const s = t.objectStore('visits'); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); });
  }
  const putVisit = v => tx('readwrite', s => s.put(v));
  const getVisit = id => tx('readonly', s => s.get(id));
  const allVisits = async () => (await tx('readonly', s => s.getAll())).sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
  const deleteVisit = id => tx('readwrite', s => s.delete(id));
  async function purgeOld() {
    const days = settings().retentionDays; if (!days) return;
    const cutoff = new Date(Date.now() - days * 864e5).toISOString();
    for (const v of await allVisits()) if (v.checkedInAt < cutoff) await deleteVisit(v.id);
  }
  // Ask Safari not to evict our data when storage is low.
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

  return { settings, saveSettings, hosts, saveHosts, uid, checkPin, setPin, putVisit, getVisit, allVisits, deleteVisit, purgeOld };
})();
