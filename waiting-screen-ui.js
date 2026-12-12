// waiting-screen-ui.js - واجهة شاشة الانتظار والنداء الآلي والشريط المتواصل
(function() {
  if (!location.pathname.includes('waiting-screen') && !location.search.includes('screen=waiting')) return;

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));

  window.addEventListener('DOMContentLoaded', () => {
    document.title = 'شاشة الانتظار والنداء الآلي — المجمع الطبي لمؤسسة الحافظ';
    document.body.style.cssText = 'margin:0; font-family:Segoe UI,Tahoma,Arial,sans-serif; background:#0f172a; color:#fff; height:100vh; height:100dvh; display:grid; grid-template-rows:auto minmax(0,1fr) auto; overflow:hidden;';

    const defaultMsg = '🏥 أهلاً بكم في المجمع الطبي لمؤسسة الحافظ للتنمية والخدمات بإهناسيا • 🩺 يرجى متابعة رقم الدور والتذكرة واسم العيادة • 💊 التحويل للصيدلية أو المعمل يتم بنفس رقم التذكرة.';
    let baseTickerText = defaultMsg;
    let activeAlert = null;
    let recentCalls = [];
    let lastCallKey = '';

    document.body.innerHTML = [
      '<div id="sound-overlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.96);z-index:99999;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:20px;">',
        '<h2 style="font-size:28px;margin-bottom:8px;">📺 شاشة النداء الآلي — المجمع الطبي لمؤسسة الحافظ</h2>',
        '<p style="color:#cbd5e1;margin-bottom:24px;font-size:16px;">اضغط لتشغيل الشاشة وتفعيل النغمة والنداء الصوتي لرقم الدور والتذكرة واسم الطبيب</p>',
        '<button id="btn-start-ws" style="background:#16a34a;color:#fff;border:none;padding:18px 40px;font-size:22px;font-weight:800;border-radius:14px;cursor:pointer;">🔊 تشغيل الشاشة والصوت الآن</button>',
      '</div>',
      '<header style="background:#064e3b;padding:12px 24px;display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid #f59e0b;">',
        '<div><b style="font-size:22px;display:block;">🏥 المجمع الطبي لمؤسسة الحافظ للتنمية والخدمات</b><span style="font-size:13px;color:#a7f3d0;">مركز إهناسيا — محافظة بني سويف</span></div>',
        '<div id="ws-clock" style="font-size:24px;font-weight:800;color:#facc15;direction:ltr;"></div>',
      '</header>',
      '<div style="min-height:0;display:grid;grid-template-columns:1.6fr 1fr;gap:16px;padding:16px;overflow:hidden;">',
        '<div id="main-call-card" style="background:linear-gradient(145deg,#065f46,#047857);border:4px solid #34d399;border-radius:20px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:20px;min-height:0;">',
          '<div id="disp-badge" style="font-size:24px;font-weight:800;color:#d1fae5;">النداء الحالي</div>',
          '<div id="disp-queue" style="font-size:96px;font-weight:900;color:#facc15;margin:6px 0;line-height:1.1;">—</div>',
          '<div id="disp-code" style="font-size:26px;background:rgba(0,0,0,0.38);padding:8px 24px;border-radius:12px;font-weight:800;margin-top:6px;">بانتظار استدعاء العيادة</div>',
          '<div id="disp-clinic" style="font-size:28px;background:#fff;color:#064e3b;padding:12px 28px;border-radius:14px;font-weight:900;margin-top:16px;">يرجى الانتظار في الصالة</div>',
        '</div>',
        '<div style="background:#1e293b;border-radius:20px;padding:16px;border:2px solid #334155;overflow-y:auto;min-height:0;">',
          '<h3 style="margin:0 0 12px;font-size:20px;color:#facc15;border-bottom:1px solid #334155;padding-bottom:8px;">📋 آخر التذاكر المستدعاة</h3>',
          '<div id="history-list"></div>',
        '</div>',
      '</div>',
      '<footer id="ws-ticker-bar" style="background:#064e3b;border-top:3px solid #f59e0b;padding:10px 14px;display:flex;align-items:center;gap:12px;overflow:hidden;">',
        '<span id="ws-ticker-badge" style="flex-shrink:0;background:rgba(0,0,0,0.28);color:#fef08a;padding:4px 12px;border-radius:999px;font-size:14px;font-weight:800;">المجمع الطبي</span>',
        '<div style="overflow:hidden;white-space:nowrap;flex:1;font-size:20px;font-weight:800;color:#fef08a;direction:ltr;">',
          '<div id="ws-ticker-track" style="display:inline-flex;width:max-content;animation:wsContinuousTicker 28s linear infinite;">',
            '<span class="ws-ticker-copy" style="direction:rtl;padding:0 40px;"></span>',
            '<span class="ws-ticker-copy" style="direction:rtl;padding:0 40px;"></span>',
          '</div>',
        '</div>',
      '</footer>',
      '<style>@keyframes wsContinuousTicker { 0% { transform: translateX(-50%); } 100% { transform: translateX(0%); } }</style>'
    ].join('');

    const clockEl = document.getElementById('ws-clock');
    const tickClock = () => { clockEl.textContent = new Date().toLocaleTimeString('ar-EG'); };
    tickClock();
    setInterval(tickClock, 1000);

        let lastRenderedTicker = '';
    function applyTicker() {
      const bar = document.getElementById('ws-ticker-bar');
      const badge = document.getElementById('ws-ticker-badge');
      const now = Date.now();
      if (activeAlert && activeAlert.expires_at && new Date(activeAlert.expires_at).getTime() <= now) {
        activeAlert = null;
      }
      let displayTxt = baseTickerText;
      if (activeAlert && activeAlert.message) {
        const isEmerg = activeAlert.kind === 'emergency';
        bar.style.background = isEmerg ? '#991b1b' : '#92400e';
        badge.textContent = isEmerg ? 'تنبيه طارئ' : (activeAlert.unit_name || 'تنبيه');
        displayTxt = activeAlert.message;
      } else {
        bar.style.background = '#064e3b';
        badge.textContent = 'المجمع الطبي';
      }

      if (displayTxt === lastRenderedTicker) return;
      lastRenderedTicker = displayTxt;

      document.querySelectorAll('.ws-ticker-copy').forEach((el) => { el.textContent = displayTxt; });

      const track = document.getElementById('ws-ticker-track');
      if (track) {
        requestAnimationFrame(() => {
          const halfWidth = track.scrollWidth / 2 || window.innerWidth;
          const pixelsPerSecond = 45; // سرعة هادئة جداً ومريحة للقراءة
          const durationSec = Math.max(25, Math.round(halfWidth / pixelsPerSecond));
          track.style.setProperty('animation', `wsContinuousTicker ${durationSec}s linear infinite`, 'important');
        });
      }
    }

    applyTicker();

    async function syncSettingsTicker() {
      if (!window.supabaseClient) return;
      const { data } = await window.supabaseClient.from('site_settings').select('waiting_ticker_text').eq('id', 1).maybeSingle();
      baseTickerText = (data && data.waiting_ticker_text && data.waiting_ticker_text.trim())
        ? data.waiting_ticker_text.trim()
        : defaultMsg;
      applyTicker();
    }

    function extractShortTicket(fullCode) {
      const s = String(fullCode || '').trim();
      const digitsOnly = s.replace(/\D/g, '');
      if (digitsOnly.length >= 4) return digitsOnly.slice(-4);
      const parts = s.split('-');
      return parts.length > 1 ? parts[parts.length - 1] : s;
    }

    function speakArabicSmart(spokenText) {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();

      const voices = window.speechSynthesis.getVoices() || [];
      const arVoice = voices.find(v => /ar-EG/i.test(v.lang)) ||
                      voices.find(v => /^ar/i.test(v.lang));

      const u = new SpeechSynthesisUtterance(spokenText);
      if (arVoice) {
        u.voice = arVoice;
        u.lang = arVoice.lang;
      } else {
        u.lang = 'ar-EG';
      }
      u.rate = 0.88;
      u.pitch = 1.0;
      window.speechSynthesis.speak(u);
    }

    function speakCall(queueNo, ticketLabel, destinationLabel, visitKind, isUrgent) {
      if (typeof window.playClinicNotificationTone === 'function') window.playClinicNotificationTone();
      setTimeout(() => {
        const urgentPrefix = isUrgent ? 'نداء عاجل، ' : '';
        const qNumClean = String(queueNo || '').trim();
        const qPart = (qNumClean && qNumClean !== '0') ? ('الحالة رقم ' + qNumClean + '، ') : '';
        const shortCode = extractShortTicket(ticketLabel);
        const destClean = String(destinationLabel || 'العيادة').trim();
        const kindClean = String(visitKind || '').trim();
        const fullDestSpoken = kindClean ? (destClean + ' ' + kindClean) : destClean;
        const spoken = urgentPrefix + qPart + 'تذكرة رقم ' + shortCode + '، التوجه إلى ' + fullDestSpoken;
        speakArabicSmart(spoken);
      }, 650);
    }

    function renderCall(call) {
      if (!call) return;
      let rawTicket = String(call.ticket_code || '').trim();
      let queueNum = String(call.queue_number || '').trim();

      // تفكيك الصيغة المدمجة (queue|ticket) القادمة من hall_events
      if (rawTicket.includes('|')) {
        const [q, t] = rawTicket.split('|');
        queueNum = q.trim();
        rawTicket = t.trim();
      }

      const shortCode = extractShortTicket(rawTicket);
      const hasValidQueue = Boolean(queueNum && queueNum !== '0' && queueNum !== rawTicket);
      const queueLabel = hasValidQueue
        ? ('الحالة رقم (' + queueNum + ')')
        : ('تذكرة رقم (' + shortCode + ')');

      let clinicName = String(call.clinic_name || call.unit_name || 'العيادة').trim();
      let visitKind = String(call.visit_kind || '').trim();
      if (!visitKind && clinicName.includes('—')) {
        const p = clinicName.split('—').map(s => s.trim());
        clinicName = p[0];
        visitKind = p[1] || '';
      } else if (!visitKind && !clinicName.includes('للكشف') && !clinicName.includes('لإعادة') && !clinicName.includes('لجلسة') && !clinicName.includes('للتحاليل') && !clinicName.includes('لصرف')) {
        visitKind = 'للكشف';
      }

      const isUrgent = Boolean(call.is_urgent);
      const destinationDisplay = visitKind ? (clinicName + ' ' + visitKind) : clinicName;
      const key = String(call.called_at || call.created_at || '') + '|' + rawTicket + '|' + queueNum + '|' + destinationDisplay;
      if (!rawTicket || key === lastCallKey) return;
      lastCallKey = key;

      const card = document.getElementById('main-call-card');
      const badgeEl = document.getElementById('disp-badge');
      if (card && badgeEl) {
        card.style.background = isUrgent ? 'linear-gradient(145deg,#991b1b,#dc2626)' : 'linear-gradient(145deg,#065f46,#047857)';
        card.style.borderColor = isUrgent ? '#facc15' : '#34d399';
        badgeEl.textContent = isUrgent ? '🚨 نداء عاجل / أولوية قصوى' : 'النداء الحالي';
      }

      document.getElementById('disp-queue').textContent = queueLabel;
      document.getElementById('disp-code').textContent = 'تذكرة رقم: ' + shortCode + ' (' + rawTicket + ')';
      document.getElementById('disp-clinic').textContent = 'التوجه إلى: ' + destinationDisplay;

      const entry = { ticketCode: shortCode, queueLabel: queueNum || shortCode, destinationFull: destinationDisplay, isUrgent: isUrgent };
      recentCalls = [entry, ...recentCalls.filter((c) => c.ticketCode !== shortCode)].slice(0, 6);
      document.getElementById('history-list').innerHTML = recentCalls.map((c) => [
        '<div style="background:#0f172a;border-right:6px solid ' + (c.isUrgent ? '#ef4444' : '#f59e0b') + ';padding:12px;border-radius:10px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">',
          '<div><b style="font-size:19px;display:block;">' + (c.isUrgent ? '🚨 ' : '') + 'تذكرة ' + esc(c.ticketCode) + '</b><span style="color:#94a3b8;font-size:14px;">' + esc(c.destinationFull) + '</span></div>',
          '<div style="background:#facc15;color:#0f172a;font-size:20px;font-weight:900;padding:5px 12px;border-radius:8px;">' + esc(c.queueLabel) + '</div>',
        '</div>'
      ].join('')).join('');

      speakCall(queueNum, rawTicket, clinicName, visitKind, isUrgent);
    }

    async function syncHallEvents() {
      if (!window.supabaseClient) { applyTicker(); return; }
      const { data } = await window.supabaseClient.from('hall_events').select('*').eq('active', true).order('created_at', { ascending: false }).limit(15);
      const rows = Array.isArray(data) ? data : [];
      const now = Date.now();
const validAlerts = rows.filter((r) => (r.kind === 'emergency' || r.kind === 'notice') && (!r.expires_at || new Date(r.expires_at).getTime() > now));
activeAlert = validAlerts.find((r) => r.kind === 'emergency') || validAlerts[0] || null;
applyTicker();
      const latestCall = rows.find((r) => r.kind === 'call' && r.ticket_code);
      if (latestCall) {
        renderCall({
          ticket_code: latestCall.ticket_code,
          queue_number: '',
          clinic_name: latestCall.unit_name,
          is_urgent: Boolean(latestCall.message && latestCall.message.includes('عاجل')),
          created_at: latestCall.created_at
        });
      }
}
syncSettingsTicker();
syncHallEvents();
setInterval(syncSettingsTicker, 15000);
setInterval(syncHallEvents, 4000);
document.getElementById('btn-start-ws').onclick = () => {
document.getElementById('sound-overlay').style.display = 'none';
const bc = new BroadcastChannel('alhafiz_waiting_screen');
bc.onmessage = (ev) => { if (ev.data && ev.data.type === 'CALL_PATIENT') renderCall(ev.data.payload); };
      setInterval(async () => {
        if (!window.supabaseClient) return;
        const { data } = await window.supabaseClient.rpc('get_public_waiting_calls');
        if (Array.isArray(data) && data[0]) {
          renderCall({
            ticket_code: data[0].ticket_code,
            queue_number: data[0].queue_number,
            clinic_name: data[0].clinic_name,
            called_at: data[0].created_at
          });
        }
      }, 3000);
};
});
})();
