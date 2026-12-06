// waiting-screen-ui.js - واجهة شاشة الانتظار والنداء الآلي المستقلة عن توجيه السيرفر
(function() {
  if (!location.pathname.includes('waiting-screen') && !location.search.includes('screen=waiting')) return;

  window.addEventListener('DOMContentLoaded', () => {
    document.title = 'شاشة الانتظار والنداء الآلي — المجمع الطبي لمؤسسة الحافظ';
    document.body.style.cssText = 'margin:0; font-family:Segoe UI,Tahoma,Arial,sans-serif; background:#0f172a; color:#fff; height:100vh; display:flex; flex-direction:column; overflow:hidden;';
    document.body.innerHTML = `
      <div id="sound-overlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.95);z-index:99999;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;">
        <h2>📺 شاشة النداء الآلي — المجمع الطبي لمؤسسة الحافظ</h2>
        <p style="color:#cbd5e1;margin-bottom:20px;">اضغط لتشغيل الشاشة وتفعيل النغمة والنداء الصوتي</p>
        <button id="btn-start-ws" style="background:#16a34a;color:#fff;border:none;padding:16px 36px;font-size:22px;font-weight:800;border-radius:12px;cursor:pointer;">🔊 تشغيل الشاشة والصوت الآن</button>
      </div>
      <header style="background:#064e3b;padding:14px 24px;display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid #f59e0b;">
        <div><strong style="font-size:24px;">🏥 المجمع الطبي لمؤسسة الحافظ للتنمية والخدمات</strong><div style="font-size:14px;color:#a7f3d0;">مركز إهناسيا — محافظة بني سويف</div></div>
        <div id="ws-clock" style="font-size:22px;font-weight:800;color:#facc15;"></div>
      </header>
      <div style="flex:1;display:grid;grid-template-columns:1.6fr 1fr;gap:20px;padding:20px;">
        <div style="background:linear-gradient(145deg,#065f46,#047857);border:4px solid #34d399;border-radius:20px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:24px;">
          <div style="font-size:26px;font-weight:700;color:#d1fae5;">النداء الحالي</div>
          <div id="disp-queue" style="font-size:86px;font-weight:900;color:#facc15;margin:8px 0;">—</div>
          <div id="disp-code" style="font-size:28px;background:rgba(0,0,0,0.35);padding:8px 24px;border-radius:12px;font-weight:800;">بانتظار استدعاء الطبيب</div>
          <div id="disp-name" style="font-size:42px;font-weight:800;margin:16px 0;">أهلاً بكم في المجمع الطبي</div>
          <div id="disp-clinic" style="font-size:30px;background:#fff;color:#064e3b;padding:10px 28px;border-radius:14px;font-weight:900;">يرجى الانتظار في الصالة</div>
        </div>
        <div style="background:#1e293b;border-radius:20px;padding:20px;border:2px solid #334155;">
          <h3 style="margin:0 0 16px;font-size:22px;color:#facc15;border-bottom:1px solid #334155;padding-bottom:10px;">📋 آخر الحالات المستدعاة</h3>
          <div id="history-list"></div>
        </div>
      </div>`;

    setInterval(() => { document.getElementById('ws-clock').textContent = new Date().toLocaleTimeString('ar-EG'); }, 1000);
    let recentCalls = [], lastSpokenAt = '';

    function renderCall(call) {
      if (!call || call.called_at === lastSpokenAt) return;
      lastSpokenAt = call.called_at;
      document.getElementById('disp-queue').textContent = `دور (${call.queue_number})`;
      document.getElementById('disp-code').textContent = `كود التذكرة: ${call.ticket_code}`;
      document.getElementById('disp-name').textContent = call.patient_name;
      document.getElementById('disp-clinic').textContent = `التوجه إلى: ${call.clinic_name}`;
      recentCalls = [call, ...recentCalls.filter(c => c.ticket_code !== call.ticket_code)].slice(0, 5);
      document.getElementById('history-list').innerHTML = recentCalls.map(c => `<div style="background:#0f172a;border-right:6px solid #f59e0b;padding:12px;border-radius:10px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;"><div><strong style="font-size:19px;display:block;">${c.patient_name}</strong><span style="color:#94a3b8;font-size:14px;">${c.clinic_name} — ${c.ticket_code}</span></div><div style="background:#facc15;color:#0f172a;font-size:20px;font-weight:900;padding:5px 12px;border-radius:8px;">${c.queue_number}</div></div>`).join('');
      if (typeof window.playClinicNotificationTone === 'function') window.playClinicNotificationTone();
      if ('speechSynthesis' in window) {
        setTimeout(() => {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(`تذكرة رقم ${call.queue_number}، كود ${String(call.ticket_code || '').replace(/-/g, ' ')}، ${call.patient_name}، التوجه إلى ${call.clinic_name}`);
          u.lang = 'ar-EG'; u.rate = 0.88; window.speechSynthesis.speak(u);
        }, 700);
      }
    }

    document.getElementById('btn-start-ws').onclick = () => {
      document.getElementById('sound-overlay').style.display = 'none';
      const bc = new BroadcastChannel('alhafiz_waiting_screen');
      bc.onmessage = (ev) => { if (ev.data?.type === 'CALL_PATIENT') renderCall(ev.data.payload); };
      setInterval(async () => {
        if (!window.supabaseClient) return;
        const today = new Date().toISOString().slice(0, 10);
        const { data } = await window.supabaseClient.from('medical_tickets').select('*').eq('visit_date', today).order('created_at', { ascending: false }).limit(15);
        const rows = (data || []).filter(r => r.vitals_json?.last_called_at).sort((a, b) => String(b.vitals_json.last_called_at).localeCompare(String(a.vitals_json.last_called_at)));
        if (rows[0]) renderCall({ ticket_code: rows[0].ticket_code, queue_number: rows[0].queue_number, patient_name: rows[0].patient_name, clinic_name: rows[0].vitals_json.last_called_dept || rows[0].specialty_or_service || 'العيادة', called_at: rows[0].vitals_json.last_called_at });
      }, 3000);
    };
  });
})();
