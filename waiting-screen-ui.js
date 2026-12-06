// waiting-screen-ui.js - واجهة شاشة الانتظار والنداء الآلي والشريط المتواصل
(function() {
  if (!location.pathname.includes('waiting-screen') && !location.search.includes('screen=waiting')) return;

  window.addEventListener('DOMContentLoaded', () => {
    document.title = 'شاشة الانتظار والنداء الآلي — المجمع الطبي لمؤسسة الحافظ';
    document.body.style.cssText = 'margin:0; font-family:Segoe UI,Tahoma,Arial,sans-serif; background:#0f172a; color:#fff; height:100vh; display:flex; flex-direction:column; overflow:hidden;';
    const defaultMsg = '🏥 أهلاً بكم في المجمع الطبي لمؤسسة الحافظ للتنمية والخدمات بإهناسيا • 🩺 الكشف مجاني تماماً للأسر المسجلة والأولى بالرعاية • 💧 احرص على شرب كميات كافية من المياه يومياً • 💊 لا تتناول أي مضاد حيوي دون استشارة الطبيب المختص.';

    document.body.innerHTML =
      '<div id="sound-overlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.95);z-index:99999;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;">' +
        '<h2>📺 شاشة النداء الآلي — المجمع الطبي لمؤسسة الحافظ</h2>' +
        '<p style="color:#cbd5e1;margin-bottom:20px;">اضغط لتشغيل الشاشة وتفعيل النغمة والنداء الصوتي</p>' +
        '<button id="btn-start-ws" style="background:#16a34a;color:#fff;border:none;padding:16px 36px;font-size:22px;font-weight:800;border-radius:12px;cursor:pointer;">🔊 تشغيل الشاشة والصوت الآن</button>' +
      '</div>' +
      '<header style="background:#064e3b;padding:12px 24px;display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid #f59e0b;flex-shrink:0;">' +
        '<div><strong style="font-size:22px;">🏥 المجمع الطبي لمؤسسة الحافظ للتنمية والخدمات</strong><div style="font-size:13px;color:#a7f3d0;">مركز إهناسيا — محافظة بني سويف</div></div>' +
        '<div id="ws-clock" style="font-size:22px;font-weight:800;color:#facc15;"></div>' +
      '</header>' +
      '<div style="flex:1;min-height:0;display:grid;grid-template-columns:1.6fr 1fr;gap:16px;padding:16px;">' +
        '<div style="background:linear-gradient(145deg,#065f46,#047857);border:4px solid #34d399;border-radius:20px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:20px;">' +
          '<div style="font-size:24px;font-weight:700;color:#d1fae5;">النداء الحالي</div>' +
          '<div id="disp-queue" style="font-size:80px;font-weight:900;color:#facc15;margin:6px 0;">—</div>' +
          '<div id="disp-code" style="font-size:26px;background:rgba(0,0,0,0.35);padding:6px 20px;border-radius:12px;font-weight:800;">بانتظار استدعاء الطبيب</div>' +
          '<div id="disp-name" style="font-size:38px;font-weight:800;margin:12px 0;">أهلاً بكم في المجمع الطبي</div>' +
          '<div id="disp-clinic" style="font-size:28px;background:#fff;color:#064e3b;padding:8px 24px;border-radius:14px;font-weight:900;">يرجى الانتظار في الصالة</div>' +
        '</div>' +
        '<div style="background:#1e293b;border-radius:20px;padding:16px;border:2px solid #334155;overflow-y:auto;">' +
          '<h3 style="margin:0 0 12px;font-size:20px;color:#facc15;border-bottom:1px solid #334155;padding-bottom:8px;">📋 آخر الحالات المستدعاة</h3>' +
          '<div id="history-list"></div>' +
        '</div>' +
      '</div>' +
      '<div style="background:#064e3b;border-top:3px solid #f59e0b;padding:10px 0;overflow:hidden;white-space:nowrap;font-size:20px;font-weight:800;color:#fef08a;flex-shrink:0;direction:ltr;">' +
        '<div id="ws-ticker-track" style="display:inline-flex;width:max-content;animation:wsContinuousTicker 28s linear infinite;">' +
          '<span class="ws-ticker-copy" style="direction:rtl;padding:0 40px;">' + defaultMsg + '</span>' +
          '<span class="ws-ticker-copy" style="direction:rtl;padding:0 40px;">' + defaultMsg + '</span>' +
        '</div>' +
      '</div>' +
      '<style>@keyframes wsContinuousTicker { 0% { transform: translateX(-50%); } 100% { transform: translateX(0%); } }</style>';
    setInterval(() => { document.getElementById('ws-clock').textContent = new Date().toLocaleTimeString('ar-EG'); }, 1000);
    let recentCalls = [], lastSpokenAt = '';

    function syncTickerText() {
      if (!window.supabaseClient) return;
      window.supabaseClient.from('site_settings').select('waiting_ticker_text').eq('id', 1).single().then(({ data }) => {
        if (data && data.waiting_ticker_text && data.waiting_ticker_text.trim()) {
          const txt = data.waiting_ticker_text.trim();
          document.querySelectorAll('.ws-ticker-copy').forEach(el => { el.textContent = txt; });
        }
      });
    }
    syncTickerText();
    setInterval(syncTickerText, 15000);

    function renderCall(call) {
      if (!call || call.called_at === lastSpokenAt) return;
      lastSpokenAt = call.called_at;
      document.getElementById('disp-queue').textContent = 'دور (' + call.queue_number + ')';
      document.getElementById('disp-code').textContent = 'كود التذكرة: ' + call.ticket_code;
      document.getElementById('disp-name').textContent = call.patient_name;
      document.getElementById('disp-clinic').textContent = 'التوجه إلى: ' + call.clinic_name;

      recentCalls = [call, ...recentCalls.filter(c => c.ticket_code !== call.ticket_code)].slice(0, 5);
      document.getElementById('history-list').innerHTML = recentCalls.map(c =>
        '<div style="background:#0f172a;border-right:6px solid #f59e0b;padding:12px;border-radius:10px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">' +
          '<div><strong style="font-size:19px;display:block;">' + c.patient_name + '</strong><span style="color:#94a3b8;font-size:14px;">' + c.clinic_name + ' — ' + c.ticket_code + '</span></div>' +
          '<div style="background:#facc15;color:#0f172a;font-size:20px;font-weight:900;padding:5px 12px;border-radius:8px;">' + c.queue_number + '</div>' +
        '</div>'
      ).join('');

      if (typeof window.playClinicNotificationTone === 'function') window.playClinicNotificationTone();
      if ('speechSynthesis' in window) {
        setTimeout(() => {
          window.speechSynthesis.cancel();
          const spoken = 'تذكرة رقم ' + call.queue_number + '، كود ' + String(call.ticket_code || '').replace(/-/g, ' ') + '، ' + call.patient_name + '، التوجه إلى ' + call.clinic_name;
          const u = new SpeechSynthesisUtterance(spoken);
          u.lang = 'ar-EG'; u.rate = 0.88; window.speechSynthesis.speak(u);
        }, 700);
      }
    }

    document.getElementById('btn-start-ws').onclick = () => {
      document.getElementById('sound-overlay').style.display = 'none';
      const bc = new BroadcastChannel('alhafiz_waiting_screen');
      bc.onmessage = (ev) => { if (ev.data && ev.data.type === 'CALL_PATIENT') renderCall(ev.data.payload); };
      setInterval(async () => {
        if (!window.supabaseClient) return;
        const { data } = await window.supabaseClient.rpc('get_public_waiting_calls');
        if (Array.isArray(data) && data[0]) renderCall(data[0]);
      }, 3000);
    };
  });
})();
