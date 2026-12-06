// field-and-clinic-addons.js - GPS الباحثين، بطاقة QR للمستفيد، والحجز المسبق وسحب العينات المنزلية
(function() {
  // 1. دالة التقاط إحداثيات GPS للباحث الميداني وحفظها في ملف الأسرة
  window.captureResearcherCaseGPS = function(familyId) {
    if (!navigator.geolocation) return alert('⚠️ متصفح الهاتف لا يدعم تحديد الموقع الجغرافي (GPS).');
    const btn = document.getElementById('btn-capture-gps-' + familyId);
    if (btn) btn.textContent = '⏳ جارٍ تحديد الموقع بدقة...';

    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      const mapUrl = `https://google.com{lat},${lng}`;

      if (window.supabaseClient && familyId) {
        const { data: fam } = await window.supabaseClient.from('families').select('housing_data').eq('id', familyId).single();
        const updatedHousing = { ...(fam?.housing_data || {}), gps_lat: lat, gps_lng: lng, gps_map_url: mapUrl, gps_captured_at: new Date().toISOString() };
        await window.supabaseClient.from('families').update({ housing_data: updatedHousing }).eq('id', familyId);
      }
      if (btn) {
        btn.style.background = '#15803d';
        btn.textContent = `✅ تم حفظ الموقع (${lat}, ${lng})`;
      }
      alert(`✅ تم تسجيل إحداثيات المنزل بنجاح!\nرابط الخريطة: ${mapUrl}`);
    }, (err) => {
      if (btn) btn.textContent = '📍 تحديد موقع المنزل بالـ GPS';
      alert('❌ تعذر تحديد الموقع، تأكد من تفعيل خدمة الموقع (Location) في الهاتف: ' + err.message);
    }, { enableHighAccuracy: true, timeout: 15000 });
  };

  // 2. طباعة بطاقة المستفيد برمز QR Code لمنع الازدواجية في الصرف والمجمع الطبي
  window.printBeneficiaryQrCard = async function(familyId) {
    if (!window.supabaseClient) return;
    const { data: fam } = await window.supabaseClient.from('families').select('*').eq('id', familyId).single();
    if (!fam) return alert('⚠️ تعذر العثور على بيانات الأسرة.');

    const hName = fam.applicant_name || (fam.husband_data?.name) || 'مستفيد معتمد';
    const nid = fam.husband_data?.national_id || fam.wife_data?.national_id || '—';
    const area = `${fam.center_city || 'إهناسيا'} - ${fam.village_hamlet || ''}`;
    const qrUrl = 'https://qrserver.com' + encodeURIComponent(fam.tracking_code);

    const w = window.open('', '_blank', 'width=520,height=650');
    w.document.write(`
      <html lang="ar" dir="rtl"><head><title>بطاقة مستفيد - ${fam.tracking_code}</title></head>
      <body style="font-family:Tahoma,Arial,sans-serif; padding:20px; background:#f8fafc;">
        <div style="border:3px solid #064e3b; border-radius:16px; background:#fff; padding:18px; max-width:420px; margin:auto; text-align:center;">
          <div style="background:#064e3b; color:#fff; padding:10px; border-radius:10px;">
            <strong style="font-size:16px; display:block;">مؤسسة الحافظ للتنمية والخدمات</strong>
            <small style="color:#a7f3d0;">بطاقة مستفيد معتمد — إشهار 2202 لسنة 2025</small>
          </div>
          <img src="${qrUrl}" alt="QR" style="width:170px; height:170px; margin:14px auto; border:2px solid #cbd5e1; padding:6px; border-radius:10px;">
          <div style="font-size:18px; font-weight:900; color:#065f46; background:#ecfdf5; padding:6px; border-radius:8px; margin-bottom:10px;">كود الحالة: ${fam.tracking_code}</div>
          <div style="text-align:right; font-size:14px; line-height:1.9; color:#0f172a; border-top:1px dashed #cbd5e1; padding-top:10px;">
            <div><strong>الاسم:</strong> ${hName}</div>
            <div><strong>الرقم القومي:</strong> ${nid}</div>
            <div><strong>العنوان:</strong> ${area}</div>
          </div>
          <div style="margin-top:12px; font-size:11px; color:#64748b; background:#fefce8; padding:6px; border-radius:6px;">
            تُبرز هذه البطاقة عند صرف المساعدات أو الكشف بالمجمع الطبي لتسجيل الخدمة ومنع الازدواجية
          </div>
        </div>
        <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
      </body></html>`);
    w.document.close();
  };

  // 3. حقن زر GPS للباحث وزر بطاقة QR تلقائياً داخل نوافذ تقييم وتفاصيل الحالات
  const fieldObserver = new MutationObserver(() => {
    const evalBtn = document.querySelector('button[onclick*="saveResearcherEvaluation"]');
    if (evalBtn && !document.getElementById('hf-injected-gps-wrap')) {
      const m = evalBtn.getAttribute('onclick').match(/['"]([^'"]+)['"]/);
      if (m && m[1]) {
        const wrap = document.createElement('div');
        wrap.id = 'hf-injected-gps-wrap';
        wrap.style.cssText = 'margin:10px 0; display:flex; gap:8px; flex-wrap:wrap;';
        wrap.innerHTML = `<button type="button" id="btn-capture-gps-${m[1]}" onclick="captureResearcherCaseGPS('${m[1]}')" class="nav-btn" style="background:#0284c7; color:#fff; font-weight:800;">📍 تسجيل موقع المنزل بالـ GPS</button>`;
        evalBtn.parentElement.insertBefore(wrap, evalBtn);
      }
    }
  });
  fieldObserver.observe(document.body, { childList: true, subtree: true });
  // 4. بوابة الحجز المسبق للعيادات وطلب سحب العينات المنزلية لغير القادرين على الحركة
  window.submitPublicClinicOrHomeLab = async function() {
    const kind = document.getElementById('pub-med-kind')?.value || 'clinic_booking';
    const name = (document.getElementById('pub-med-name')?.value || '').trim();
    const nid = (document.getElementById('pub-med-nid')?.value || '').trim();
    const phone = (document.getElementById('pub-med-phone')?.value || '').trim();
    const spec = (document.getElementById('pub-med-spec')?.value || '').trim();
    const dateVal = document.getElementById('pub-med-date')?.value || new Date().toISOString().slice(0, 10);
    const address = (document.getElementById('pub-med-addr')?.value || '').trim();

    if (!name || phone.length < 11) return alert('⚠️ يرجى كتابة اسم المريض ثلاثياً ورقم الهاتف (11 رقماً).');
    if (kind === 'home_lab' && !address) return alert('⚠️ يرجى كتابة العنوان بالتفصيل لإرسال فني سحب العينات للمنزل.');

    const prefix = kind === 'home_lab' ? 'HLAB' : 'BOK';
    const code = `${prefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const serviceLabel = kind === 'home_lab' ? `🧪 سحب عينة منزلية: ${spec || 'تحاليل طبية'}` : `🩺 حجز عيادة: ${spec || 'كشف عام'}`;

    const { error } = await window.supabaseClient.from('medical_tickets').insert([{
      ticket_code: code,
      patient_name: name,
      national_id: nid || null,
      phone: phone,
      unit_type: kind === 'home_lab' ? 'lab' : 'clinics',
      specialty_or_service: serviceLabel,
      visit_date: dateVal,
      status: 'waiting',
      payment_status: 'pending_booking',
      notes: kind === 'home_lab' ? `طلب سحب عينة منزلية - العنوان: ${address}` : 'حجز مسبق عبر الموقع'
    }]);

    if (error) return alert('❌ تعذر تسجيل الحجز: ' + error.message);

    alert(`✅ تم تسجيل طلبك بنجاح!\nكود المتابعة الخاص بك: ${code}\nسيتم التواصل معك لتأكيد الموعد.`);
    if (typeof window.triggerInstantWhatsApp === 'function') {
      window.triggerInstantWhatsApp('01000880156', `حجز جديد بالمجمع الطبي لمؤسسة الحافظ:\nالكود: ${code}\nالنوع: ${serviceLabel}\nالمريض: ${name}\nالهاتف: ${phone}${address ? '\nالعنوان: ' + address : ''}`);
    }
    ['pub-med-name', 'pub-med-nid', 'pub-med-phone', 'pub-med-spec', 'pub-med-addr'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  };

  window.addEventListener('DOMContentLoaded', () => {
    const anchor = document.getElementById('donate') || document.querySelector('main');
    if (!anchor || document.getElementById('public-medical-booking-card')) return;
    const today = new Date().toISOString().slice(0, 10);
    const sec = document.createElement('section');
    sec.id = 'public-medical-booking-card';
    sec.style.cssText = 'max-width:1100px; margin:24px auto; padding:20px; background:#fff; border:2px solid #0f766e; border-radius:16px; box-shadow:0 6px 20px rgba(0,0,0,0.06);';
    sec.innerHTML = `
      <h3 style="margin:0 0 6px; color:#064e3b;">🏥 الحجز المسبق بالمجمع الطبي وطلب سحب عينات من المنزل</h3>
      <p style="margin:0 0 14px; font-size:13.5px; color:#475569;">احجز موعد كشفك مسبقاً لتجنب الانتظار، أو اطلب فني معمل لسحب التحاليل من المنزل لكبار السن وغير القادرين على الحركة.</p>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:10px;">
        <div><label style="font-size:12px; font-weight:700;">نوع الطلب *</label>
          <select id="pub-med-kind" onchange="document.getElementById('pub-med-addr-wrap').style.display = this.value==='home_lab' ? 'block' : 'none';" style="margin:0;">
            <option value="clinic_booking">🩺 حجز موعد كشف بعيادات المجمع</option>
            <option value="home_lab">🧪 طلب سحب عينات من المنزل (لغير القادرين)</option>
          </select>
        </div>
        <div><label style="font-size:12px; font-weight:700;">اسم المريض ثلاثياً *</label><input id="pub-med-name" placeholder="الاسم الكامل" style="margin:0;"></div>
        <div><label style="font-size:12px; font-weight:700;">الرقم القومي (لفحص الإعفاء)</label><input id="pub-med-nid" maxlength="14" placeholder="14 رقماً (اختياري)" style="margin:0;"></div>
        <div><label style="font-size:12px; font-weight:700;">رقم الهاتف / واتساب *</label><input id="pub-med-phone" maxlength="11" placeholder="010..." style="margin:0;"></div>
        <div><label style="font-size:12px; font-weight:700;">التخصص أو التحليل المطلوب *</label><input id="pub-med-spec" placeholder="باطنة / أطفال / عظام / صورة دم..." style="margin:0;"></div>
        <div><label style="font-size:12px; font-weight:700;">التاريخ المفضل *</label><input type="date" id="pub-med-date" value="${today}" min="${today}" style="margin:0;"></div>
      </div>
      <div id="pub-med-addr-wrap" style="display:none; margin-top:10px;">
        <label style="font-size:12px; font-weight:700; color:#b91c1c;">العنوان بالتفصيل لسحب العينة المنزلية (القرية / الشارع / علامة مميزة) *</label>
        <input id="pub-med-addr" placeholder="مثال: منشأة عبد الصمد - بجوار المسجد الكبير" style="margin:0;">
      </div>
      <button type="button" onclick="submitPublicClinicOrHomeLab()" class="action-btn" style="margin-top:12px; background:#0f766e;">✅ تأكيد الحجز وإصدار الكود</button>`;
    anchor.parentNode.insertBefore(sec, anchor);
  });
  // 5. شريط استقبال المجمع الطبي: فحص كود/QR المستفيد + اعتماد الحجوزات المسبقة وسحب العينات المنزلية
  window.quickLookupByQrOrCode = async function() {
    const code = prompt('امسح باركود (QR) بطاقة المستفيد أو أدخل كود الحالة / الحجز (مثل HF-... أو BOK-... أو HLAB-...):');
    if (!code || !code.trim()) return;
    const clean = code.trim().toUpperCase();

    if (clean.startsWith('HF-')) {
      const { data: fam } = await window.supabaseClient.from('families').select('*').eq('tracking_code', clean).single();
      if (!fam) return alert('❌ كود الأسرة غير موجود.');
      const historyCount = Array.isArray(fam.aid_history) ? fam.aid_history.length : 0;
      alert(`✅ بيانات المستفيد المعتمد:\nالاسم: ${fam.applicant_name || fam.husband_data?.name || '—'}\nالحالة: ${fam.status}\nعدد مرات الصرف السابقة: ${historyCount}\n(النظام يمنع تكرار الصرف تلقائياً)`);
    } else {
      const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('ticket_code', clean).single();
      if (!tk) return alert('❌ كود الحجز غير موجود.');
      const confirmActivate = confirm(`📋 حجز مسبق / سحب عينة منزلية:\nالمريض: ${tk.patient_name}\nالخدمة: ${tk.specialty_or_service}\nالهاتف: ${tk.phone}\nملاحظات: ${tk.notes || '—'}\n\nهل تريد تفعيل التذكرة وإصدار رقم دور الآن؟`);
      if (confirmActivate) {
        const today = new Date().toISOString().slice(0, 10);
        const { data: todayRows } = await window.supabaseClient.from('medical_tickets').select('queue_number').eq('visit_date', today);
        const nextQ = Math.max(0, ...(todayRows || []).map(r => Number(r.queue_number || 0))) + 1;
        await window.supabaseClient.from('medical_tickets').update({ queue_number: nextQ, visit_date: today, payment_status: 'paid' }).eq('id', tk.id);
        alert(`✅ تم تفعيل التذكرة بنجاح! رقم الدور الجديد: (${nextQ})`);
        if (typeof window.switchMedicalSubView === 'function') window.switchMedicalSubView('tickets');
      }
    }
  };

  // حقن زر (📷 مسح QR / تفعيل حجز مسبق) تلقائياً في شباك استقبال المجمع الطبي
  const recObserver = new MutationObserver(() => {
    const shiftBtn = document.querySelector('button[onclick="printDailyShiftClosing()"]');
    if (shiftBtn && !document.getElementById('btn-rec-qr-scan')) {
      const btn = document.createElement('button');
      btn.id = 'btn-rec-qr-scan';
      btn.type = 'button';
      btn.className = 'nav-btn';
      btn.style.cssText = 'background:#7c3aed; color:#fff; font-size:11.5px; font-weight:800;';
      btn.textContent = '📷 فحص QR مستفيد / تفعيل حجز مسبق';
      btn.onclick = window.quickLookupByQrOrCode;
      shiftBtn.parentElement.insertBefore(btn, shiftBtn);
    }
  });
  recObserver.observe(document.body, { childList: true, subtree: true });
})();
