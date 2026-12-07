// Host notifications go to a Power Automate flow, which sends the email from your Microsoft 365 mailbox.
const Mail = (() => {
  function payload(visit, host, settings, test = false) {
    const when = new Date(visit.checkedInAt);
    const time = when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const first = host.name.split(/\s+/)[0];
    const subject = test ? 'Test: front desk notifications are working' : `${visit.name} is here to see you`;
    const details = [visit.company && `Company: ${visit.company}`, visit.purpose && `Reason: ${visit.purpose}`, visit.email && `Email: ${visit.email}`].filter(Boolean);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const html = test
      ? `<p>Hi ${esc(first)},</p><p>This is a test from the ${esc(settings.officeName)} front desk iPad. If you got this, visitor notifications are set up correctly.</p>`
      : `<div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;color:#292929">
          <p>Hi ${esc(first)},</p>
          <p style="font-size:18px;margin:16px 0"><strong>${esc(visit.name)}</strong> is waiting for you at the ${esc(settings.officeName)} front desk.</p>
          <p style="color:#555">Checked in at ${esc(time)}${details.length ? '<br>' + details.map(esc).join('<br>') : ''}</p>
          ${visit.photo ? '<p style="color:#555">Their check-in photo is attached.</p>' : ''}
          <p style="color:#888;font-size:12px;margin-top:24px">Sent automatically by the front desk iPad.</p></div>`;
    return {
      hostEmail: host.email, hostName: host.name, subject, html,
      visitorName: visit.name, visitorCompany: visit.company || '', visitorEmail: visit.email || '', purpose: visit.purpose || '',
      checkedInAt: visit.checkedInAt, office: settings.officeName,
      photoBase64: visit.photo ? visit.photo.split(',')[1] : '', photoFileName: visit.photo ? `${visit.name.replace(/[^\w]+/g, '-')}.jpg` : '',
      test,
    };
  }
  async function send(visit, host, settings, test = false) {
    const body = payload(visit, host, settings, test);
    if (!settings.flowUrl) return { status: 'not-configured', subject: body.subject };
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const r = await fetch(settings.flowUrl, { method: 'POST', // text/plain keeps this a "simple" request (no CORS preflight); the flow parses it with Parse JSON.
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body), signal: ctrl.signal });
      return r.ok ? { status: 'sent', subject: body.subject } : { status: 'failed', subject: body.subject, error: `Flow returned ${r.status}` };
    } catch (e) {
      return { status: 'failed', subject: body.subject, error: e.name === 'AbortError' ? 'Timed out' : (navigator.onLine ? 'Could not reach the flow (check the URL, or add the Response step from the setup guide)' : 'iPad is offline') };
    } finally { clearTimeout(timer); }
  }
  return { send, payload };
})();
