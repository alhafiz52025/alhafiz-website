// medical-complex.js - منظومة المجمع الطبي ومراكز التمكين + الموارد البشرية والرواتب
(function() {
  const MEDICAL_UNITS_META = [
    { key: 'clinic', label: 'العيادات الخارجية', icon: '🩺', desc: 'كشوفات طبية في كافة التخصصات بأسعار رمزية ومجاناً للحالات المعتمدة.' },
    { key: 'pharmacy', label: 'الصيدلية الداخلية', icon: '💊', desc: 'صرف الروشتات الإلكترونية والأدوية المزمنة مع ضبط العهدة والصلاحية.' },
    { key: 'lab_rad', label: 'معمل التحاليل والأشعة', icon: '🔬', desc: 'تحاليل طبية شاملة وأشعة تشخيصية مع إتاحة النتائج إلكترونياً.' },
    { key: 'surgery', label: 'جناح العمليات الجراحية', icon: '🏥', desc: 'غرف عمليات مجهزة للعمليات الصغرى والمتوسطة والكبرى والإفاقة.' },
    { key: 'dialysis', label: 'وحدة الغسيل الكلوي', icon: '🩸', desc: 'جلسات استصفاء دموي منتظمة بأحدث الماكينات وفلاتر عالية الكفاءة.' },
    { key: 'nicu', label: 'حضّانة الأطفال المبتسرين', icon: '🧸', desc: 'رعاية مركزة لحديثي الولادة والمبتسرين على مدار 24 ساعة.' },
    { key: 'workshop', label: 'مشغل الإنتاج والتمكين', icon: '🧵', desc: 'تدريب السيدات وإنتاج الملابس والمفروشات الطبية والتمكين الاقتصادي.' }
  ];

  const DEFAULT_MED_CFG = {
    visibility_mode: 'coming_soon',
    banner_title: '🏥 المجمع الطبي المتكامل ومراكز التمكين — تحت التجهيز والإنشاء',
    banner_subtitle: 'انتظرونا قريباً في مركز إهناسيا: عيادات خارجية، صيدلية، معمل تحاليل وأشعة، جناح عمليات، وحدة غسيل كلوي، حضّانة مبتسرين، ومشغل تمكين المرأة.',
    units: { clinic: 'coming_soon', pharmacy: 'coming_soon', lab_rad: 'coming_soon', surgery: 'coming_soon', dialysis: 'coming_soon', nicu: 'coming_soon', workshop: 'coming_soon' }
  };

  window.getMedicalComplexConfig = async function() {
    const cfg = window.SITE_CONFIG_CACHE || (typeof window.getFoundationSettings === 'function' ? await window.getFoundationSettings() : {});
    const mc = (cfg && cfg.medical_complex_config && typeof cfg.medical_complex_config === 'object') ? cfg.medical_complex_config : {};
    return { ...DEFAULT_MED_CFG, ...mc, units: { ...DEFAULT_MED_CFG.units, ...(mc.units || {}) } };
  };

  window.applyMedicalVisibilityInNav = async function() {
    const mc = await window.getMedicalComplexConfig();
    const isHidden = mc.visibility_mode === 'hidden';
    const navLink = document.getElementById('nav-link-medical');
    if (navLink) navLink.style.display = isHidden ? 'none' : 'block';
    document.querySelectorAll('#hf-mob-menu a').forEach(a => {
      if (a.textContent.includes('المجمع الطبي')) a.style.display = isHidden ? 'none' : 'block';
    });
  };

  window.renderPublicMedicalComplex = async function() {
    const root = document.getElementById('public-medical-complex-root');
    if (!root) return;
    const mc = await window.getMedicalComplexConfig();
    if (mc.visibility_mode === 'hidden') {
      root.innerHTML = '<div class="card" style="text-align:center; padding:30px;"><h3>🔒 هذا القسم قيد التجهيز الإداري حالياً</h3><button type="button" onclick="showSection(\'home\')" class="action-btn">العودة للرئيسية</button></div>';
      return;
    }

    const activeUnits = MEDICAL_UNITS_META.filter(u => (mc.units[u.key] || 'coming_soon') !== 'hidden');
    const openBookingUnits = MEDICAL_UNITS_META.filter(u => mc.units[u.key] === 'active');
    const isLiveMode = mc.visibility_mode === 'active' && openBookingUnits.length > 0;

    const unitsCardsHtml = activeUnits.map(u => {
      const st = mc.units[u.key];
      const badge = st === 'active'
        ? '<span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:12px; font-size:11px; font-weight:800;">✅ متاح للحجز</span>'
        : '<span style="background:#fef3c7; color:#92400e; padding:2px 8px; border-radius:12px; font-size:11px; font-weight:800;">🚧 قريباً</span>';
      return `<div style="background:var(--bg-color); border:1px solid var(--border); border-radius:12px; padding:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <strong style="font-size:15px; color:var(--primary-dark);">${u.icon} ${u.label}</strong>${badge}
        </div>
        <p style="font-size:12.5px; color:#475569; margin:0;">${u.desc}</p>
      </div>`;
    }).join('');

    root.innerHTML = `
      <div class="card" style="border-top:4px solid #047857;">
        <div style="background:linear-gradient(135deg, #064e3b, #047857); color:#fff; padding:20px; border-radius:12px; margin-bottom:16px;">
          <h2 style="margin:0 0 8px; font-size:21px;">${window.escapeHtml(mc.banner_title)}</h2>
          <p style="margin:0 0 12px; font-size:13.5px; opacity:0.95;">${window.escapeHtml(mc.banner_subtitle)}</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" onclick="showSection('donate')" class="action-btn" style="background:#f59e0b; color:#0f172a; font-weight:800;">💚 ساهم بسهم وقفي في التأسيس</button>
            ${isLiveMode ? '<button type="button" onclick="document.getElementById(\'med-public-booking-box\')?.scrollIntoView({behavior:\'smooth\'})" class="nav-btn" style="background:#fff; color:#064e3b; font-weight:800;">📅 احجز موعداً الآن</button>' : ''}
          </div>
        </div>
        <h3 class="section-title">🏥 أقسام ووحدات المجمع الطبي ومراكز التمكين</h3>
        <div class="grid-3" style="gap:12px; margin-bottom:18px;">${unitsCardsHtml}</div>
        ${isLiveMode ? `
          <div id="med-public-booking-box" class="grid-2" style="gap:16px; margin-top:16px;">
            <div style="background:#f8fafc; border:1.5px solid #10b981; border-radius:12px; padding:16px;">
              <h4 style="margin:0 0 10px; color:#064e3b;">📅 حجز موعد كشف / خدمة طبية أو تدريب</h4>
              <label>اختر الوحدة / القسم *</label>
              <select id="med-bk-unit">${openBookingUnits.map(u => `<option value="${u.key}">${u.icon} ${u.label}</option>`).join('')}</select>
              <label>التخصص أو الخدمة المطلوبة *</label>
              <input id="med-bk-spec" placeholder="مثال: باطنة / أطفال / تحاليل / جلسة غسيل / تدريب">
              <label>الاسم ثلاثياً *</label>
              <input id="med-bk-name" placeholder="اسم المريض أو المتدرب">
              <div class="grid-2">
                <div><label>الرقم القومي (14 رقماً) *</label><input id="med-bk-nid" maxlength="14"></div>
                <div><label>رقم الهاتف / واتساب *</label><input id="med-bk-phone" maxlength="11"></div>
              </div>
              <div class="grid-2">
                <div><label>السن</label><input id="med-bk-age" placeholder="35 سنة"></div>
                <div><label>تاريخ الزيارة *</label><input id="med-bk-date" type="date" value="${new Date().toISOString().slice(0, 10)}"></div>
              </div>
              <button type="button" onclick="submitPublicMedicalBooking()" class="action-btn" style="width:100%; margin-top:8px;">✅ تأكيد الحجز وإصدار التذكرة</button>
            </div>
            <div style="background:#f8fafc; border:1.5px solid #0284c7; border-radius:12px; padding:16px;">
              <h4 style="margin:0 0 10px; color:#0369a1;">🔍 الاستعلام عن التذكرة والنتائج الطبية والروشتة</h4>
              <input id="med-trk-query" placeholder="MED-2026-... أو الرقم القومي">
              <button type="button" onclick="trackPublicMedicalRecord()" class="action-btn" style="width:100%; background:#0284c7; margin-top:6px;">🔍 عرض الملف الطبي والنتائج</button>
              <div id="med-trk-result" style="margin-top:12px;"></div>
            </div>
          </div>
        ` : '<div style="background:#fffbeb; border:1px solid #f59e0b; border-radius:12px; padding:16px; text-align:center;"><strong style="color:#92400e; font-size:15px;">🚧 بوابة الحجز الإلكتروني ستُفتح فور استكمال التجهيزات وإعلان موعد الافتتاح الرسمي.</strong></div>'}
      </div>`;
  };
  window.submitPublicMedicalBooking = async function() {
    const unit = document.getElementById('med-bk-unit')?.value || 'clinic';
    const spec = (document.getElementById('med-bk-spec')?.value || '').trim() || 'كشف عام';
    const name = (document.getElementById('med-bk-name')?.value || '').trim();
    const nid = (document.getElementById('med-bk-nid')?.value || '').trim();
    const phone = (document.getElementById('med-bk-phone')?.value || '').trim();
    const age = (document.getElementById('med-bk-age')?.value || '').trim();
    const visitDate = document.getElementById('med-bk-date')?.value || new Date().toISOString().slice(0, 10);
    if (!name || nid.length !== 14 || !window.isValidEgyptPhone(phone)) return alert('⚠️ يرجى إدخال الاسم، الرقم القومي (14 رقماً)، ورقم هاتف صحيح.');

    let famRelation = '';
    if (typeof window.lookupFamilyEligibilityByNationalId === 'function') {
      const info = await window.lookupFamilyEligibilityByNationalId(nid);
      if (info && info.found) famRelation = `${info.relation} — أسرة: ${info.headName} (${info.trackingCode})`;
    }
    const defaultFees = { clinic: 30, lab_rad: 50, surgery: 0, dialysis: 0, nicu: 0, workshop: 0 };
    const fee = defaultFees[unit] || 30;
    const code = 'MED-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    const { count } = await window.supabaseClient.from('medical_tickets').select('*', { count: 'exact', head: true }).eq('visit_date', visitDate).eq('unit_type', unit);
    const queueNo = (count || 0) + 1;

    const { error } = await window.supabaseClient.from('medical_tickets').insert([{
      ticket_code: code, patient_name: name, national_id: nid, phone, age, unit_type: unit,
      specialty_or_service: spec, is_exempt_case: false, fee_amount: fee,
      payment_status: 'unpaid', visit_date: visitDate, queue_number: queueNo, status: 'waiting',
      vitals_json: { base_fee: fee, discount_pct: 0, family_relation: famRelation }
    }]);
    if (error) return alert('❌ تعذر إتمام الحجز: ' + error.message);
    window.triggerInstantWhatsApp(phone, `مؤسسة الحافظ - المجمع الطبي\nتم تأكيد حجزكم أ/ ${name}\nالتذكرة: ${code} | الدور: (${queueNo})\nالقسم: ${spec}\nيرجى التوجه لشباك الاستقبال لتحديد نسبة الإعفاء المستحقة.`);
    alert(`✅ تم الحجز بنجاح!\nالتذكرة: ${code}\nالدور: ${queueNo}`);
  };

  window.trackPublicMedicalRecord = async function() {
    const q = (document.getElementById('med-trk-query')?.value || '').trim().toUpperCase();
    const box = document.getElementById('med-trk-result');
    if (!q || !box) return;
    const { data } = await window.supabaseClient.from('medical_tickets').select('*').or(`ticket_code.eq.${q},national_id.eq.${q}`).order('created_at', { ascending: false }).limit(5);
    if (!data || data.length === 0) { box.innerHTML = '❌ لا توجد تذاكر مطابقة.'; return; }
    box.innerHTML = data.map(t => `<div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:10px; margin-bottom:6px; font-size:12px;">
      <strong>🎫 ${window.escapeHtml(t.ticket_code)} (دور: ${t.queue_number})</strong> — ${window.escapeHtml(t.specialty_or_service || '')}<br>
      ${t.diagnosis ? `<strong>🩺 التشخيص:</strong> ${window.escapeHtml(t.diagnosis)}<br>` : ''}
      ${t.lab_rad_results ? `<strong>🔬 النتائج:</strong> ${window.escapeHtml(t.lab_rad_results)}` : ''}
    </div>`).join('');
  };

  window.renderAdminMedicalComplexTab = async function() {
    const box = document.getElementById('admin-tab-medical');
    if (!box) return;
    const mc = await window.getMedicalComplexConfig();

    box.innerHTML = `
      <div class="card" style="border-top:4px solid #047857;">
        <h3 style="margin:0 0 10px; color:#064e3b;">🏥 إدارة المجمع الطبي ومراكز التمكين (التحكم في العرض + الوحدات السبع)</h3>
        <div style="background:#f0fdf4; border:1px solid #86efac; padding:12px; border-radius:10px; margin-bottom:14px; color:#0f172a;">
          <h4 style="margin:0 0 8px; color:#065f46;">⚙️ إعدادات الظهور للجمهور والتحكم في تشغيل الوحدات</h4>
          <div class="grid-3">
            <div>
              <label style="font-size:12px; font-weight:700;">حالة القسم في الموقع العام:</label>
              <select id="mc-vis-mode" style="margin:0;">
                <option value="hidden" ${mc.visibility_mode === 'hidden' ? 'selected' : ''}>🔒 مخفي عن الجمهور (تجهيز داخلي)</option>
                <option value="coming_soon" ${mc.visibility_mode === 'coming_soon' ? 'selected' : ''}>🚧 ظاهر (تحت الإنشاء — قريباً)</option>
                <option value="active" ${mc.visibility_mode === 'active' ? 'selected' : ''}>✅ مُفعّل بالكامل (فتح الحجز)</option>
              </select>
            </div>
            <div><label style="font-size:12px;">العنوان الترويجي:</label><input id="mc-banner-title" value="${window.escapeHtml(mc.banner_title)}" style="margin:0;"></div>
            <div><label style="font-size:12px;">الوصف المختصر:</label><input id="mc-banner-sub" value="${window.escapeHtml(mc.banner_subtitle)}" style="margin:0;"></div>
          </div>
          <div class="grid-4" style="margin-top:10px; gap:8px;">
            ${MEDICAL_UNITS_META.map(u => `
              <div style="background:#fff; padding:8px; border-radius:8px; border:1px solid #cbd5e1;">
                <label style="font-size:11.5px; font-weight:800;">${u.icon} ${u.label}</label>
                <select id="mc-unit-${u.key}" style="margin:4px 0 0; padding:4px; font-size:12px;">
                  <option value="hidden" ${mc.units[u.key] === 'hidden' ? 'selected' : ''}>🔒 مخفي</option>
                  <option value="coming_soon" ${mc.units[u.key] === 'coming_soon' ? 'selected' : ''}>🚧 قريباً</option>
                  <option value="active" ${mc.units[u.key] === 'active' ? 'selected' : ''}>✅ مفتوح للحجز</option>
                </select>
              </div>`).join('')}
          </div>
          <button type="button" onclick="saveMedicalComplexConfig()" class="action-btn" style="margin-top:10px;">💾 حفظ إعدادات الظهور والوحدات</button>
        </div>

        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
          <button type="button" onclick="switchMedicalSubView('tickets')" class="nav-btn btn-primary">🎫 الاستقبال والعيادات والمعمل والصيدلية</button>
          <button type="button" onclick="switchMedicalSubView('surgery')" class="nav-btn">🏥 جناح العمليات والإفاقة</button>
          <button type="button" onclick="switchMedicalSubView('wards')" class="nav-btn">🩸 الغسيل الكلوي والحضّانات</button>
          <button type="button" onclick="switchMedicalSubView('inventory')" class="nav-btn">💊 المخازن الطبية والصيدلية والمشغل</button>
          <button type="button" onclick="switchMedicalSubView('sterilization')" class="nav-btn">🧼 التعقيم والنفايات الطبية</button>
        </div>
        <div id="medical-sub-view-host"></div>
      </div>`;
    window.switchMedicalSubView('tickets');
  };

  window.saveMedicalComplexConfig = async function() {
    const units = {};
    MEDICAL_UNITS_META.forEach(u => { units[u.key] = document.getElementById('mc-unit-' + u.key)?.value || 'coming_soon'; });
    const nextCfg = {
      visibility_mode: document.getElementById('mc-vis-mode')?.value || 'coming_soon',
      banner_title: (document.getElementById('mc-banner-title')?.value || '').trim(),
      banner_subtitle: (document.getElementById('mc-banner-sub')?.value || '').trim(),
      units
    };
    const { error } = await window.supabaseClient.from('site_settings').upsert([{ id: 1, medical_complex_config: nextCfg }], { onConflict: 'id' });
    if (error) return alert('❌ تعذر الحفظ: ' + error.message);
    if (window.SITE_CONFIG_CACHE) window.SITE_CONFIG_CACHE.medical_complex_config = nextCfg;
    window.applyMedicalVisibilityInNav();
    alert('✅ تم حفظ إعدادات المجمع الطبي ووحداته بنجاح!');
  };
  let LAST_RECEPTION_FAMILY_INFO = null;

  window.switchMedicalSubView = async function(view) {
    const host = document.getElementById('medical-sub-view-host');
    if (!host || !window.supabaseClient) return;

    if (view === 'tickets') {
      const { data: tickets } = await window.supabaseClient.from('medical_tickets').select('*').order('created_at', { ascending: false }).limit(80);
      const stageLabels = {
        waiting: '1️⃣ بانتظار التمريض (الفرز)',
        in_clinic: '2️⃣ في العيادة (بانتظار الطبيب)',
        lab_rad: '3️⃣ محوّل للمعمل / الأشعة',
        return_to_clinic: '4️⃣ عودة للطبيب (بعد النتائج)',
        pharmacy: '5️⃣ محوّل للصيدلية لصرف الروشتة',
        completed: '✅ مكتملة (تم الصرف والخروج)'
      };

      host.innerHTML = `
        <div style="background:#f8fafc; padding:12px; border-radius:10px; border:1px solid #cbd5e1; margin-bottom:12px;">
          <strong>🎫 شباك الاستقبال والخزينة — إصدار تذكرة وفحص استحقاق الأسرة:</strong>
          <div class="grid-4" style="margin-top:8px;">
            <div><label style="font-size:11px;">الرقم القومي للمريض (14 رقماً) *</label><input id="adm-tk-nid" maxlength="14" placeholder="أدخل 14 رقماً لفحص الأسرة" oninput="checkReceptionNationalId(this.value)" style="margin:0;"></div>
            <div><label style="font-size:11px;">اسم المريض ثلاثياً *</label><input id="adm-tk-name" placeholder="الاسم الكامل *" style="margin:0;"></div>
            <div><label style="font-size:11px;">رقم الهاتف / واتساب *</label><input id="adm-tk-phone" maxlength="11" placeholder="010..." style="margin:0;"></div>
            <div><label style="font-size:11px;">الوحدة / القسم *</label><select id="adm-tk-unit" style="margin:0;">${MEDICAL_UNITS_META.map(u => `<option value="${u.key}">${u.label}</option>`).join('')}</select></div>
          </div>
          <div id="reception-family-banner" class="hidden" style="margin:8px 0; padding:8px 12px; border-radius:8px; font-size:12.5px; font-weight:700;"></div>
          <div class="grid-4" style="margin-top:8px;">
            <div><label style="font-size:11px;">التخصص / الفحص المطلوب *</label><input id="adm-tk-spec" placeholder="باطنة / أطفال / تحاليل..." style="margin:0;"></div>
            <div><label style="font-size:11px;">الرسوم الأساسية (ج.م)</label><input id="adm-tk-base-fee" type="number" value="30" oninput="recalcReceptionNetFee()" style="margin:0;"></div>
            <div>
              <label style="font-size:11px;">نسبة الإعفاء / الخصم</label>
              <select id="adm-tk-discount" onchange="recalcReceptionNetFee()" style="margin:0;">
                <option value="0">0% (بدون خصم)</option>
                <option value="25">25% خصم</option>
                <option value="50">50% خصم</option>
                <option value="75">75% خصم</option>
                <option value="100">100% إعفاء كامل (مجاني)</option>
              </select>
            </div>
            <div>
              <label style="font-size:11px;">الصافي المطلوب تحصيله</label>
              <div style="display:flex; gap:6px;">
                <input id="adm-tk-net-fee" type="number" value="30" readonly style="margin:0; font-weight:800; color:#047857; width:80px;">
                <button type="button" onclick="adminCreateMedicalTicket()" class="action-btn" style="margin:0; flex:1;">🎫 إصدار التذكرة</button>
              </div>
            </div>
          </div>
        </div>
        <div style="overflow-x:auto;">
          <table>
            <thead><tr><th>التذكرة / الدور</th><th>بيانات المريض والأسرة</th><th>المرحلة الحالية</th><th>الرسوم والخصم</th><th>الدورة الطبية والمطبوعات</th></tr></thead>
            <tbody>
              ${(tickets || []).map(t => {
                const v = t.vitals_json || {};
                const discPct = Number(v.discount_pct || (t.is_exempt_case ? 100 : 0));
                const famTag = v.family_relation ? `<br><span style="color:#065f46; font-size:11px; font-weight:700;">👨‍👩‍👧‍👦 ${window.escapeHtml(v.family_relation)}</span>` : '';
                return `
                <tr>
                  <td><strong>${window.escapeHtml(t.ticket_code)}</strong><br><small>دور: (${t.queue_number})</small></td>
                  <td><strong>${window.escapeHtml(t.patient_name)}</strong><br><small>قومي: ${window.escapeHtml(t.national_id || '-')} | ${window.escapeHtml(t.phone || '')}</small>${famTag}</td>
                  <td><strong style="color:#064e3b;">${stageLabels[t.status] || t.status}</strong><br><small>${window.escapeHtml(t.specialty_or_service || '')}</small></td>
                  <td style="font-size:12px;">${discPct === 100 ? '<span style="color:#166534; font-weight:800;">✅ إعفاء 100%</span>' : `<strong>${t.fee_amount} ج.م</strong>${discPct > 0 ? `<br><small style="color:#b45309;">(خصم ${discPct}%)</small>` : ''}`}</td>
                  <td>
                    <div style="display:flex; gap:4px; flex-wrap:wrap;">
                      <button type="button" onclick="openMedicalStageModal('${t.id}', 'triage')" class="nav-btn" style="font-size:11px; padding:4px 7px;">1️⃣ تمريض</button>
                      <button type="button" onclick="openMedicalStageModal('${t.id}', 'clinic')" class="nav-btn btn-gold" style="font-size:11px; padding:4px 7px;">2️⃣ عيادة الطبيب</button>
                      <button type="button" onclick="openMedicalStageModal('${t.id}', 'lab')" class="nav-btn" style="background:#0284c7; color:#fff; font-size:11px; padding:4px 7px;">3️⃣ معمل/أشعة</button>
                      <button type="button" onclick="openMedicalStageModal('${t.id}', 'pharmacy')" class="nav-btn" style="background:#047857; color:#fff; font-size:11px; padding:4px 7px;">4️⃣ صيدلية</button>
                    </div>
                    <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:5px;">
                      <button type="button" onclick="printOfficialMedicalDoc('${t.id}', 'ticket')" class="nav-btn" style="font-size:10.5px; padding:3px 6px;">🖨️ التذكرة</button>
                      <button type="button" onclick="printOfficialMedicalDoc('${t.id}', 'rx')" class="nav-btn" style="font-size:10.5px; padding:3px 6px;">🖨️ روشتة الطبيب</button>
                      <button type="button" onclick="printOfficialMedicalDoc('${t.id}', 'lab')" class="nav-btn" style="font-size:10.5px; padding:3px 6px;">🖨️ تقرير المعمل</button>
                      <button type="button" onclick="printOfficialMedicalDoc('${t.id}', 'summary')" class="nav-btn" style="background:#1e3a8a; color:#fff; font-size:10.5px; padding:3px 6px;">📄 سجل الحالة</button>
                    </div>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (view === 'surgery') {
      const { data: ops } = await window.supabaseClient.from('medical_operations').select('*').order('created_at', { ascending: false });
      host.innerHTML = `
        <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #cbd5e1; margin-bottom:10px;">
          <div class="grid-4">
            <input id="op-patient" placeholder="اسم المريض *" style="margin:0;">
            <input id="op-name" placeholder="اسم العملية الجراحية *" style="margin:0;">
            <input id="op-surgeon" placeholder="اسم الجراح *" style="margin:0;">
            <input id="op-blood" placeholder="فصيلة الدم (O+)" style="margin:0;">
          </div>
          <div class="grid-3" style="margin-top:6px;">
            <input id="op-date" type="date" value="${new Date().toISOString().slice(0, 10)}" style="margin:0;">
            <label style="font-size:12px;"><input type="checkbox" id="op-consent" style="width:auto;"> توقيع إقرار الموافقة المستنيرة</label>
            <button type="button" onclick="adminAddOperation()" class="action-btn" style="margin:0;">🏥 حجز غرفة العمليات</button>
          </div>
        </div>
        <table><thead><tr><th>المريض</th><th>العملية</th><th>الجراح</th><th>الفصيلة</th><th>الإقرار</th><th>الموعد</th></tr></thead>
          <tbody>${(ops || []).map(o => `<tr><td><strong>${window.escapeHtml(o.patient_name)}</strong></td><td>${window.escapeHtml(o.operation_name)}</td><td>${window.escapeHtml(o.surgeon_name || '-')}</td><td>${window.escapeHtml(o.blood_group || '-')}</td><td>${o.consent_signed ? '✅ موقع' : '⚠️ غير موقع'}</td><td>${window.escapeHtml(o.scheduled_date || '')}</td></tr>`).join('')}</tbody>
        </table>`;
    } else if (view === 'wards') {
      const { data: beds } = await window.supabaseClient.from('medical_ward_beds').select('*').order('ward_type');
      host.innerHTML = `<div class="grid-3" style="gap:10px;">${(beds || []).map(b => `
        <div style="background:${b.is_occupied ? '#fef2f2' : '#ecfdf5'}; border:1.5px solid ${b.is_occupied ? '#ef4444' : '#10b981'}; border-radius:10px; padding:12px;">
          <strong>${b.ward_type === 'nicu' ? '🧸' : '🩸'} ${window.escapeHtml(b.unit_label)}</strong>
          <div style="margin:6px 0; font-size:13px; font-weight:800; color:${b.is_occupied ? '#991b1b' : '#065f46'};">${b.is_occupied ? '🔴 مشغول: ' + window.escapeHtml(b.patient_name || '') : '🟢 متاح وجاهز'}</div>
          <button type="button" onclick="adminToggleWardBed('${b.id}', ${b.is_occupied})" class="nav-btn" style="font-size:11px;">${b.is_occupied ? '✅ تسجيل خروج' : '➕ تسكين مريض / طفل'}</button>
        </div>`).join('')}</div>`;
    } else if (view === 'inventory') {
      const { data: inv } = await window.supabaseClient.from('medical_inventory').select('*').order('item_name');
      host.innerHTML = `
        <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #cbd5e1; margin-bottom:10px;">
          <div class="grid-4">
            <select id="inv-store" style="margin:0;"><option value="pharmacy">💊 الصيدلية الداخلية</option><option value="medical_supplies">🩺 مستلزمات طبية وعمليات</option><option value="workshop_materials">🧵 خامات المشغل</option></select>
            <input id="inv-name" placeholder="اسم الصنف *" style="margin:0;">
            <input id="inv-qty" type="number" placeholder="الكمية *" style="margin:0;">
            <button type="button" onclick="adminAddMedicalInventory()" class="action-btn" style="margin:0;">➕ إضافة للمخزن</button>
          </div>
        </div>
        <table><thead><tr><th>المخزن</th><th>الصنف</th><th>الرصيد</th></tr></thead><tbody>${(inv || []).map(i => `<tr><td>${window.escapeHtml(i.store_type)}</td><td><strong>${window.escapeHtml(i.item_name)}</strong></td><td>${i.quantity}</td></tr>`).join('')}</tbody></table>`;
    } else if (view === 'sterilization') {
      const { data: logs } = await window.supabaseClient.from('medical_sterilization_logs').select('*').order('created_at', { ascending: false });
      host.innerHTML = `
        <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #cbd5e1; margin-bottom:10px;">
          <div class="grid-4">
            <select id="stz-type" style="margin:0;"><option value="sterilization">🧼 دورة تعقيم (CSSD)</option><option value="hazardous_waste">☣️ تسليم نفايات طبية خطرة</option></select>
            <input id="stz-unit" placeholder="القسم *" style="margin:0;">
            <input id="stz-details" placeholder="رقم الدورة / رقم الإيصال والوزن" style="margin:0;">
            <button type="button" onclick="adminAddSterilizationLog()" class="action-btn" style="margin:0;">💾 تسجيل</button>
          </div>
        </div>
        <table><thead><tr><th>النوع</th><th>القسم</th><th>التفاصيل</th><th>التاريخ</th></tr></thead><tbody>${(logs || []).map(l => `<tr><td>${l.log_type === 'sterilization' ? '🧼 تعقيم' : '☣️ نفايات طبية'}</td><td>${window.escapeHtml(l.unit_name)}</td><td>${window.escapeHtml(l.weight_or_details || '')}</td><td>${window.escapeHtml(l.log_date || '')}</td></tr>`).join('')}</tbody></table>`;
    }
  };
  window.checkReceptionNationalId = async function(rawNid) {
    const banner = document.getElementById('reception-family-banner');
    const discSel = document.getElementById('adm-tk-discount');
    const clean = String(rawNid || '').replace(/\D/g, '');
    if (!banner) return;
    if (clean.length < 14) {
      banner.classList.add('hidden');
      LAST_RECEPTION_FAMILY_INFO = null;
      return;
    }
    if (typeof window.lookupFamilyEligibilityByNationalId === 'function') {
      const info = await window.lookupFamilyEligibilityByNationalId(clean);
      LAST_RECEPTION_FAMILY_INFO = info;
      banner.classList.remove('hidden');
      if (info && info.found) {
        const stAr = info.isApproved ? 'معتمد بالمؤسسة ✅' : 'مسجل (قيد المراجعة) 🔍';
        banner.style.cssText = 'display:block; margin:8px 0; padding:8px 12px; border-radius:8px; background:#dcfce7; border:1px solid #16a34a; color:#14532d; font-size:12.5px; font-weight:700;';
        banner.innerHTML = `👨‍👩‍👧‍👦 مسجل بقاعدة البيانات: <u>${window.escapeHtml(info.relation)}</u> — أسرة: <strong>${window.escapeHtml(info.headName)}</strong> (ملف: ${window.escapeHtml(info.trackingCode)} | ${stAr}).`;
        if (discSel && info.isApproved) { discSel.value = '100'; window.recalcReceptionNetFee(); }
      } else {
        banner.style.cssText = 'display:block; margin:8px 0; padding:8px 12px; border-radius:8px; background:#fef9c3; border:1px solid #eab308; color:#713f12; font-size:12px; font-weight:700;';
        banner.innerHTML = 'ℹ️ غير مسجل ضمن أسر الحالات بالمنظومة (يُطبق السعر الرمزي أو أي خصم يحدده الاستقبال).';
      }
    }
  };

  window.recalcReceptionNetFee = function() {
    const base = Number(document.getElementById('adm-tk-base-fee')?.value || 0);
    const pct = Number(document.getElementById('adm-tk-discount')?.value || 0);
    const net = Math.max(0, Math.round((base - (base * pct / 100)) * 100) / 100);
    const netInp = document.getElementById('adm-tk-net-fee');
    if (netInp) netInp.value = net;
  };

  window.adminCreateMedicalTicket = async function() {
    const name = (document.getElementById('adm-tk-name')?.value || '').trim();
    const nid = (document.getElementById('adm-tk-nid')?.value || '').trim();
    const phone = (document.getElementById('adm-tk-phone')?.value || '').trim();
    const unit = document.getElementById('adm-tk-unit')?.value || 'clinic';
    const spec = (document.getElementById('adm-tk-spec')?.value || '').trim() || 'كشف عام';
    const baseFee = Number(document.getElementById('adm-tk-base-fee')?.value || 0);
    const discPct = Number(document.getElementById('adm-tk-discount')?.value || 0);
    const netFee = Number(document.getElementById('adm-tk-net-fee')?.value || 0);
    if (!name || !phone) return alert('⚠️ يرجى إدخال اسم المريض ورقم الهاتف.');

    const code = 'MED-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    const today = new Date().toISOString().slice(0, 10);
    const { count } = await window.supabaseClient.from('medical_tickets').select('*', { count: 'exact', head: true }).eq('visit_date', today).eq('unit_type', unit);
    const queueNo = (count || 0) + 1;

    const famRelation = (LAST_RECEPTION_FAMILY_INFO && LAST_RECEPTION_FAMILY_INFO.found)
      ? `${LAST_RECEPTION_FAMILY_INFO.relation} — أسرة: ${LAST_RECEPTION_FAMILY_INFO.headName} (${LAST_RECEPTION_FAMILY_INFO.trackingCode})`
      : '';

    const { data: inserted, error } = await window.supabaseClient.from('medical_tickets').insert([{
      ticket_code: code, patient_name: name, national_id: nid, phone, unit_type: unit,
      specialty_or_service: spec, is_exempt_case: discPct === 100, fee_amount: netFee,
      payment_status: discPct === 100 ? 'exempt' : 'paid', visit_date: today, queue_number: queueNo,
      status: 'waiting', vitals_json: { base_fee: baseFee, discount_pct: discPct, family_relation: famRelation }
    }]).select().single();

    if (error) return alert('❌ تعذر إصدار التذكرة: ' + error.message);
    LAST_RECEPTION_FAMILY_INFO = null;
    alert(`✅ تم إصدار التذكرة رقم: ${code} (الدور: ${queueNo}) وتحويلها لشاشة التمريض.`);
    if (inserted) window.printOfficialMedicalDoc(inserted.id, 'ticket');
    window.switchMedicalSubView('tickets');
  };
  window.openMedicalStageModal = async function(ticketId, stage) {
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', ticketId).single();
    if (!tk) return;
    const modal = document.getElementById('policy-modal');
    const body = document.getElementById('policy-modal-body');
    if (!modal || !body) return;

    const v = tk.vitals_json || {};
    const staffName = (window.currentUser && window.currentUser.name) ? window.currentUser.name : 'الطبيب المعالج';

    if (stage === 'triage') {
      body.innerHTML = `
        <h4 style="color:#064e3b; margin-top:0;">1️⃣ التمريض والفرز الطبي — ${window.escapeHtml(tk.patient_name)} (${tk.ticket_code})</h4>
        <div class="grid-4">
          <div><label>الضغط (BP):</label><input id="tr-bp" value="${window.escapeHtml(v.bp || '')}" placeholder="120/80"></div>
          <div><label>السكر (RBS):</label><input id="tr-sugar" value="${window.escapeHtml(v.sugar || '')}" placeholder="110"></div>
          <div><label>الحرارة (°C):</label><input id="tr-temp" value="${window.escapeHtml(v.temp || '')}" placeholder="37"></div>
          <div><label>الوزن (كجم):</label><input id="tr-weight" value="${window.escapeHtml(v.weight || '')}" placeholder="70"></div>
        </div>
        <label style="color:#b91c1c; font-weight:800;">⚠️ تنبيه الحساسية الدوائية أو الأمراض المزمنة:</label>
        <input id="tr-allergy" value="${window.escapeHtml(v.allergy || '')}" placeholder="حساسية بنسيلين / ضغط / سكر / لا يوجد">
        <button type="button" onclick="saveMedicalTriage('${tk.id}')" class="action-btn" style="width:100%; margin-top:8px;">✅ حفظ العلامات الحيوية وتحويل المريض للعيادة</button>`;
    } else if (stage === 'clinic') {
      const { data: phItems } = await window.supabaseClient.from('medical_inventory').select('*').eq('store_type', 'pharmacy');
      window.CURRENT_PHARMACY_STOCK = phItems || [];
      window.CURRENT_RX_LIST = Array.isArray(tk.prescription_json) ? [...tk.prescription_json] : [];
      const drugsList = window.MEDICAL_DRUGS_CATALOG || [];
      const labsAndRad = [...(window.MEDICAL_LAB_TESTS || []), ...(window.MEDICAL_RADIOLOGY_TESTS || [])];

      body.innerHTML = `
        <h4 style="color:#064e3b; margin:0 0 6px;">2️⃣ عيادة الطبيب (${window.escapeHtml(staffName)}) — ${window.escapeHtml(tk.patient_name)}</h4>
        <div style="background:#f0fdf4; border:1px solid #86efac; padding:8px 12px; border-radius:8px; font-size:12px; margin-bottom:8px;">
          <strong>🩺 العلامات الحيوية:</strong> الضغط: <b>${v.bp || '-'}</b> | السكر: <b>${v.sugar || '-'}</b> | الحرارة: <b>${v.temp || '-'}</b> | الوزن: <b>${v.weight || '-'} كجم</b>
          ${v.allergy ? `<div style="color:#b91c1c; font-weight:800; margin-top:4px;">🚨 تنبيه: ${window.escapeHtml(v.allergy)}</div>` : ''}
          ${tk.lab_rad_results ? `<div style="color:#0369a1; font-weight:700; margin-top:4px;">🔬 نتائج المعمل/الأشعة: ${window.escapeHtml(tk.lab_rad_results)}</div>` : ''}
        </div>
        <label>التشخيص الطبي السريري *</label>
        <input id="cl-diag" value="${window.escapeHtml(tk.diagnosis || '')}" placeholder="اكتب التشخيص الطبي...">
        <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px; border-radius:8px; margin:8px 0;">
          <strong>💊 إضافة صنف للروشتة الإلكترونية:</strong>
          <input list="dl-drugs-catalog" id="rx-drug-input" placeholder="اكتب أول حروف الدواء أو المادة الفعالة..." oninput="checkDrugStockAndAlternatives(this.value)" style="margin:6px 0;">
          <datalist id="dl-drugs-catalog">${drugsList.map(d => `<option value="${window.escapeHtml(d.trade)} — ${window.escapeHtml(d.ar)} (${window.escapeHtml(d.active)})"></option>`).join('')}</datalist>
          <div id="rx-stock-indicator" style="font-size:12px; margin-bottom:6px;"></div>
          <div class="grid-3">
            <input id="rx-qty" placeholder="العدد (1 علبة)" value="1 علبة" style="margin:0;">
            <input list="dl-dosages" id="rx-dose" placeholder="الجرعة والتكرار *" style="margin:0;">
            <input list="dl-durations" id="rx-dur" placeholder="المدة الزمنية *" value="5 أيام" style="margin:0;">
          </div>
          <datalist id="dl-dosages">${(window.RX_QUICK_DOSAGES || []).map(x => `<option value="${x}">`).join('')}</datalist>
          <datalist id="dl-durations">${(window.RX_QUICK_DURATIONS || []).map(x => `<option value="${x}">`).join('')}</datalist>
          <button type="button" onclick="addDrugToCurrentRx()" class="nav-btn btn-primary" style="margin-top:6px;">➕ إضافة للروشتة</button>
          <div id="rx-items-preview" style="margin-top:8px;"></div>
        </div>
        <div style="background:#eff6ff; border:1px solid #93c5fd; padding:10px; border-radius:8px; margin:8px 0;">
          <strong>🔬 طلب تحاليل طبية أو أشعة (اختياري):</strong>
          <input list="dl-labs-rad" id="cl-lab-req" value="${window.escapeHtml(tk.referred_to_unit || '')}" placeholder="اكتب أول حروف التحليل أو الأشعة..." style="margin:6px 0 0;">
          <datalist id="dl-labs-rad">${labsAndRad.map(x => `<option value="${window.escapeHtml(x)}">`).join('')}</datalist>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
          <button type="button" onclick="saveMedicalClinicDecision('${tk.id}', 'lab_rad')" class="action-btn" style="background:#0284c7; flex:1;">🔬 حفظ وتحويل للمعمل/الأشعة</button>
          <button type="button" onclick="saveMedicalClinicDecision('${tk.id}', 'pharmacy')" class="action-btn" style="background:#047857; flex:1;">💊 اعتماد الروشتة وتحويل للصيدلية</button>
        </div>`;
      window.renderCurrentRxPreview();
    } else if (stage === 'lab') {
      body.innerHTML = `
        <h4 style="color:#0369a1; margin-top:0;">3️⃣ شاشة المعمل والأشعة — ${window.escapeHtml(tk.patient_name)} (${tk.ticket_code})</h4>
        <div style="background:#eff6ff; padding:8px; border-radius:8px; font-size:12.5px; margin-bottom:8px;"><strong>المطلوب:</strong> ${window.escapeHtml(tk.referred_to_unit || tk.specialty_or_service || '')}</div>
        <textarea id="lab-res-text" rows="4" placeholder="أدخل نتائج التحاليل أو تقرير الأشعة...">${window.escapeHtml(tk.lab_rad_results || '')}</textarea>
        <button type="button" onclick="saveMedicalLabResults('${tk.id}')" class="action-btn" style="width:100%; background:#0284c7; margin-top:8px;">✅ حفظ النتائج وإعادة المريض للطبيب</button>`;
    } else if (stage === 'pharmacy') {
      const rx = Array.isArray(tk.prescription_json) ? tk.prescription_json : [];
      const rows = rx.length
        ? rx.map(r => `<tr><td><strong>${window.escapeHtml(r.drug)}</strong></td><td>${window.escapeHtml(r.qty)}</td><td>${window.escapeHtml(r.dose)}</td><td>${window.escapeHtml(r.dur)}</td></tr>`).join('')
        : '<tr><td colspan="4">لا توجد أصناف.</td></tr>';
      body.innerHTML = `
        <h4 style="color:#064e3b; margin-top:0;">4️⃣ شاشة الصيدلية الداخلية — صرف الروشتة (${tk.ticket_code})</h4>
        <table><thead><tr><th>الدواء</th><th>العدد</th><th>الجرعة</th><th>المدة</th></tr></thead><tbody>${rows}</tbody></table>
        <button type="button" onclick="dispenseMedicalPharmacy('${tk.id}')" class="action-btn" style="width:100%; margin-top:10px;">💊 تأكيد الصرف وخصم المتوفر وإغلاق التذكرة</button>`;
    }
    modal.classList.remove('hidden');
  };
  window.checkDrugStockAndAlternatives = function(rawVal) {
    const ind = document.getElementById('rx-stock-indicator');
    if (!ind) return;
    const q = String(rawVal || '').trim().toLowerCase();
    if (q.length < 2) { ind.innerHTML = ''; return; }

    const stock = window.CURRENT_PHARMACY_STOCK || [];
    const catalog = window.MEDICAL_DRUGS_CATALOG || [];
    const tradeName = q.split('—')[0].trim();
    const matchedStock = stock.find(s => String(s.item_name || '').toLowerCase().includes(tradeName) && Number(s.quantity) > 0);

    if (matchedStock) {
      ind.innerHTML = `<span style="color:#166534; font-weight:800;">🟢 متوفر بالصيدلية الداخلية (الرصيد: ${matchedStock.quantity} ${window.escapeHtml(matchedStock.unit || 'علبة')})</span>`;
      return;
    }

    const catItem = catalog.find(d => q.includes(d.trade.toLowerCase()) || q.includes(d.ar.toLowerCase()));
    let altHtml = '';
    if (catItem && catItem.active) {
      const sameActive = catalog.filter(d => d.active === catItem.active && d.trade !== catItem.trade);
      const availAlts = stock.filter(s => Number(s.quantity) > 0 && sameActive.some(a => String(s.item_name || '').toLowerCase().includes(a.trade.toLowerCase()) || String(s.item_name || '').toLowerCase().includes(a.ar.toLowerCase())));
      if (availAlts.length > 0) {
        altHtml = `<div style="margin-top:4px; background:#ecfdf5; padding:6px; border-radius:6px; border:1px solid #6ee7b7;">
          <strong>💡 بدائل متوفرة بالصيدلية (نفس المادة الفعالة: ${window.escapeHtml(catItem.active)}):</strong><br>
          ${availAlts.map(a => `<button type="button" onclick="document.getElementById('rx-drug-input').value='${window.escapeHtml(a.item_name)}'; checkDrugStockAndAlternatives('${window.escapeHtml(a.item_name)}');" class="nav-btn" style="font-size:11px; margin:3px 3px 0 0; background:#047857; color:#fff;">اختيار: ${window.escapeHtml(a.item_name)} (${a.quantity})</button>`).join('')}
        </div>`;
      }
    }
    ind.innerHTML = `<span style="color:#b91c1c; font-weight:800;">🔴 غير متوفر بالصيدلية (يمكن وصفه ليشتريه المريض من الخارج أو اختيار بديل متوفر):</span>${altHtml}`;
  };

  window.addDrugToCurrentRx = function() {
    const drug = (document.getElementById('rx-drug-input')?.value || '').trim();
    const qty = (document.getElementById('rx-qty')?.value || '').trim() || '1 علبة';
    const dose = (document.getElementById('rx-dose')?.value || '').trim() || 'قرص كل 12 ساعة';
    const dur = (document.getElementById('rx-dur')?.value || '').trim() || '5 أيام';
    if (!drug) return alert('⚠️ اختر الدواء أو اكتب اسمه أولاً.');
    window.CURRENT_RX_LIST = window.CURRENT_RX_LIST || [];
    window.CURRENT_RX_LIST.push({ drug, qty, dose, dur });
    document.getElementById('rx-drug-input').value = '';
    document.getElementById('rx-stock-indicator').innerHTML = '';
    window.renderCurrentRxPreview();
  };

  window.renderCurrentRxPreview = function() {
    const box = document.getElementById('rx-items-preview');
    if (!box) return;
    const list = window.CURRENT_RX_LIST || [];
    if (list.length === 0) { box.innerHTML = '<small style="color:#64748b;">لم تتم إضافة أدوية للروشتة بعد.</small>'; return; }
    box.innerHTML = `<table><thead><tr><th>الدواء</th><th>الكمية</th><th>الجرعة</th><th>المدة</th><th>حذف</th></tr></thead><tbody>
      ${list.map((r, idx) => `<tr><td><strong>${window.escapeHtml(r.drug)}</strong></td><td>${window.escapeHtml(r.qty)}</td><td>${window.escapeHtml(r.dose)}</td><td>${window.escapeHtml(r.dur)}</td><td><button type="button" onclick="window.CURRENT_RX_LIST.splice(${idx},1); renderCurrentRxPreview();" style="background:#dc2626;color:#fff;border:none;border-radius:4px;padding:2px 6px;">✕</button></td></tr>`).join('')}
    </tbody></table>`;
  };

  window.saveMedicalTriage = async function(id) {
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('vitals_json').eq('id', id).single();
    const prev = (tk && tk.vitals_json) || {};
    const nextVitals = {
      ...prev,
      bp: (document.getElementById('tr-bp')?.value || '').trim(),
      sugar: (document.getElementById('tr-sugar')?.value || '').trim(),
      temp: (document.getElementById('tr-temp')?.value || '').trim(),
      weight: (document.getElementById('tr-weight')?.value || '').trim(),
      allergy: (document.getElementById('tr-allergy')?.value || '').trim()
    };
    await window.supabaseClient.from('medical_tickets').update({ vitals_json: nextVitals, status: 'in_clinic' }).eq('id', id);
    document.getElementById('policy-modal')?.classList.add('hidden');
    window.switchMedicalSubView('tickets');
  };

  window.saveMedicalClinicDecision = async function(id, nextStatus) {
    const diag = (document.getElementById('cl-diag')?.value || '').trim();
    const labReq = (document.getElementById('cl-lab-req')?.value || '').trim();
    const docName = (window.currentUser && window.currentUser.name) ? window.currentUser.name : 'طبيب المجمع';
    await window.supabaseClient.from('medical_tickets').update({
      diagnosis: diag, prescription_json: window.CURRENT_RX_LIST || [],
      referred_to_unit: labReq, doctor_name: docName, status: nextStatus
    }).eq('id', id);
    document.getElementById('policy-modal')?.classList.add('hidden');
    window.switchMedicalSubView('tickets');
  };

  window.saveMedicalLabResults = async function(id) {
    const resTxt = (document.getElementById('lab-res-text')?.value || '').trim();
    if (!resTxt) return alert('⚠️ أدخل نتائج التحاليل أو تقرير الأشعة.');
    const labTech = (window.currentUser && window.currentUser.name) ? window.currentUser.name : 'أخصائي المعمل والأشعة';
    await window.supabaseClient.from('medical_tickets').update({ lab_rad_results: resTxt, lab_rad_file_url: labTech, status: 'return_to_clinic' }).eq('id', id);
    document.getElementById('policy-modal')?.classList.add('hidden');
    alert('✅ تم حفظ النتائج وإعادة التذكرة للطبيب للمناظرة.');
    window.switchMedicalSubView('tickets');
  };

  window.dispenseMedicalPharmacy = async function(id) {
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', id).single();
    if (!tk) return;
    const rx = Array.isArray(tk.prescription_json) ? tk.prescription_json : [];
    const { data: stock } = await window.supabaseClient.from('medical_inventory').select('*').eq('store_type', 'pharmacy');
    for (const r of rx) {
      const dName = String(r.drug || '').split('—')[0].trim().toLowerCase();
      const hit = (stock || []).find(s => String(s.item_name || '').toLowerCase().includes(dName) && Number(s.quantity) > 0);
      if (hit) {
        await window.supabaseClient.from('medical_inventory').update({ quantity: Math.max(0, Number(hit.quantity) - 1) }).eq('id', hit.id);
      }
    }
    await window.supabaseClient.from('medical_tickets').update({ pharmacy_dispensed: true, status: 'completed' }).eq('id', id);
    document.getElementById('policy-modal')?.classList.add('hidden');
    alert('✅ تم صرف المتوفر وخصمه آلياً من عهدة الصيدلية وإغلاق التذكرة.');
    window.switchMedicalSubView('tickets');
  };

  window.printOfficialMedicalDoc = async function(ticketId, docKind) {
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', ticketId).single();
    if (!tk) return;
    const cfg = await window.getFoundationSettings();
    const v = tk.vitals_json || {};
    const rx = Array.isArray(tk.prescription_json) ? tk.prescription_json : [];
    const curStaff = (window.currentUser && window.currentUser.name) ? window.currentUser.name : '';
    const docHeaderName = tk.doctor_name || curStaff || 'الطبيب المعالج';
    const labHeaderName = tk.lab_rad_file_url || curStaff || 'أخصائي المعمل والأشعة';

    let bodyHtml = '';
    if (docKind === 'ticket') {
      const disc = Number(v.discount_pct || (tk.is_exempt_case ? 100 : 0));
      bodyHtml = `<h3 style="text-align:center;text-decoration:underline;margin:8px 0;">🎫 تذكرة كشف / خدمة طبية وإيصال سداد</h3>
        <table><tr><th>رقم التذكرة</th><td><strong>${window.escapeHtml(tk.ticket_code)}</strong></td><th>رقم الدور</th><td><strong>(${tk.queue_number})</strong></td></tr>
        <tr><th>اسم المريض</th><td>${window.escapeHtml(tk.patient_name)}</td><th>الرقم القومي</th><td>${window.escapeHtml(tk.national_id || '-')}</td></tr>
        <tr><th>القسم / التخصص</th><td>${window.escapeHtml(tk.specialty_or_service || '')}</td><th>التاريخ</th><td>${window.escapeHtml(tk.visit_date || '')}</td></tr>
        <tr><th>الرسوم الأساسية</th><td>${v.base_fee || tk.fee_amount} ج.م</td><th>نسبة الإعفاء / الخصم</th><td><strong>${disc}%</strong></td></tr>
        <tr><th>الصافي المسدد</th><td colspan="3"><strong>${tk.fee_amount} جنيه مصري</strong> ${v.family_relation ? `(${window.escapeHtml(v.family_relation)})` : ''}</td></tr></table>`;
    } else if (docKind === 'rx') {
      const rxRows = rx.length ? rx.map((r, i) => `<tr><td>${i + 1}</td><td><strong>${window.escapeHtml(r.drug)}</strong></td><td>${window.escapeHtml(r.qty)}</td><td>${window.escapeHtml(r.dose)}</td><td>${window.escapeHtml(r.dur)}</td></tr>`).join('') : '<tr><td colspan="5">لا يوجد</td></tr>';
      bodyHtml = `<div style="background:#f0fdf4;border:1px solid #047857;border-radius:8px;padding:8px 12px;margin:8px 0;display:flex;justify-content:space-between;">
        <div><strong style="font-size:15px;color:#064e3b;">🩺 د. ${window.escapeHtml(docHeaderName)}</strong><br><small>${window.escapeHtml(tk.specialty_or_service || 'عيادات المجمع الطبي')}</small></div>
        <div style="text-align:left;font-size:12px;">تذكرة: <strong>${window.escapeHtml(tk.ticket_code)}</strong><br>التاريخ: ${window.escapeHtml(tk.visit_date || '')}</div></div>
        <table><tr><th>اسم المريض</th><td>${window.escapeHtml(tk.patient_name)}</td><th>الرقم القومي</th><td>${window.escapeHtml(tk.national_id || '-')}</td></tr>
        <tr><th>العلامات الحيوية</th><td colspan="3">الضغط: ${v.bp || '-'} | السكر: ${v.sugar || '-'} | الحرارة: ${v.temp || '-'} | الوزن: ${v.weight || '-'} كجم</td></tr>
        <tr><th>التشخيص الطبي</th><td colspan="3"><strong>${window.escapeHtml(tk.diagnosis || '-')}</strong></td></tr></table>
        <h4>℞ العلاج الموصوف (الروشتة الإلكترونية):</h4>
        <table><thead><tr><th>م</th><th>اسم الدواء</th><th>العدد</th><th>الجرعة</th><th>المدة</th></tr></thead><tbody>${rxRows}</tbody></table>
        <p style="margin-top:20px;text-align:left;"><strong>توقيع وختم الطبيب المعالج: ..............................</strong></p>`;
    } else if (docKind === 'lab') {
      bodyHtml = `<div style="background:#eff6ff;border:1px solid #0284c7;border-radius:8px;padding:8px 12px;margin:8px 0;display:flex;justify-content:space-between;">
        <div><strong style="font-size:15px;color:#0369a1;">🔬 معمل التحاليل الطبية ومركز الأشعة</strong><br><small>المسؤول الفني: ${window.escapeHtml(labHeaderName)}</small></div>
        <div style="text-align:left;font-size:12px;">تذكرة: <strong>${window.escapeHtml(tk.ticket_code)}</strong><br>التاريخ: ${window.escapeHtml(tk.visit_date || '')}</div></div>
        <table><tr><th>اسم المريض</th><td>${window.escapeHtml(tk.patient_name)}</td><th>الرقم القومي</th><td>${window.escapeHtml(tk.national_id || '-')}</td></tr>
        <tr><th>الفحص المطلوب</th><td colspan="3">${window.escapeHtml(tk.referred_to_unit || tk.specialty_or_service || '')}</td></tr>
        <tr><th>النتيجة والتقرير الطبي</th><td colspan="3"><strong>${window.escapeHtml(tk.lab_rad_results || 'قيد الفحص')}</strong></td></tr></table>
        <p style="margin-top:20px;text-align:left;"><strong>توقيع وختم أخصائي المعمل / الأشعة: ..............................</strong></p>`;
    } else {
      bodyHtml = `<h3 style="text-align:center;text-decoration:underline;margin:8px 0;">📄 بطاقة السجل الطبي الشامل للمريض</h3>
        <table><tr><th>اسم المريض</th><td><strong>${window.escapeHtml(tk.patient_name)}</strong></td><th>كود التذكرة</th><td>${window.escapeHtml(tk.ticket_code)}</td></tr>
        <tr><th>الرقم القومي</th><td>${window.escapeHtml(tk.national_id || '-')}</td><th>ربط الأسرة</th><td>${window.escapeHtml(v.family_relation || 'غير مربوط بأسرة')}</td></tr>
        <tr><th>الفرز والعلامات</th><td colspan="3">ضغط: ${v.bp || '-'} | سكر: ${v.sugar || '-'} | حرارة: ${v.temp || '-'} | وزن: ${v.weight || '-'} | حساسية: ${v.allergy || 'لا يوجد'}</td></tr>
        <tr><th>التشخيص والطبيب</th><td colspan="3">${window.escapeHtml(tk.diagnosis || '-')} (د. ${window.escapeHtml(docHeaderName)})</td></tr>
        <tr><th>التحاليل والأشعة</th><td colspan="3">${window.escapeHtml(tk.lab_rad_results || 'لا يوجد')}</td></tr>
        <tr><th>الأدوية المنصرفة</th><td colspan="3">${rx.map(r => `${r.drug} (${r.qty} - ${r.dose})`).join(' | ') || 'لا يوجد'}</td></tr>
        <tr><th>التسوية المالية</th><td colspan="3">الرسوم: ${v.base_fee || tk.fee_amount} ج.م | الخصم: ${v.discount_pct || 0}% | الصافي المسدد: <strong>${tk.fee_amount} ج.م</strong></td></tr></table>`;
    }

    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>${tk.ticket_code}</title><style>@page{size:A4;margin:14mm;}body{font-family:'Segoe UI',Tahoma,Arial;direction:rtl;margin:0;color:#0f172a;}.box{border:1px solid #cbd5e1;padding:18px 20px 46px;min-height:calc(100vh - 40px);box-sizing:border-box;position:relative;}.official-print-footer{position:fixed;bottom:14mm;left:14mm;right:14mm;}table{width:100%;border-collapse:collapse;margin:10px 0;font-size:12px;}th,td{border:1px solid #334155;padding:6px 8px;text-align:right;}th{background:#064e3b;color:#fff;}</style></head><body><div class="box">${window.getOfficialHeaderHtml(cfg)}${bodyHtml}${window.getOfficialFooterHtml(cfg)}</div><script>window.onload=function(){window.print();};<\/script></body></html>`;
    const w = window.open('', '_blank', 'width=950,height=1000');
    if (w) { w.document.open(); w.document.write(html); w.document.close(); }
  };

  window.adminAddOperation = async function() {
    const patient = (document.getElementById('op-patient')?.value || '').trim();
    const opName = (document.getElementById('op-name')?.value || '').trim();
    if (!patient || !opName) return alert('⚠️ أدخل اسم المريض واسم العملية.');
    await window.supabaseClient.from('medical_operations').insert([{ patient_name: patient, operation_name: opName, surgeon_name: (document.getElementById('op-surgeon')?.value || '').trim(), blood_group: (document.getElementById('op-blood')?.value || '').trim(), scheduled_date: document.getElementById('op-date')?.value, consent_signed: !!document.getElementById('op-consent')?.checked }]);
    window.switchMedicalSubView('surgery');
  };

  window.adminToggleWardBed = async function(id, occ) {
    if (occ) {
      if (!confirm('تأكيد تسجيل خروج الحالة؟')) return;
      await window.supabaseClient.from('medical_ward_beds').update({ is_occupied: false, patient_name: '' }).eq('id', id);
    } else {
      const pName = prompt('أدخل اسم المريض أو الطفل المبتسر:');
      if (!pName) return;
      await window.supabaseClient.from('medical_ward_beds').update({ is_occupied: true, patient_name: pName, admission_date: new Date().toISOString().slice(0, 10) }).eq('id', id);
    }
    window.switchMedicalSubView('wards');
  };

  window.adminAddMedicalInventory = async function() {
    const name = (document.getElementById('inv-name')?.value || '').trim();
    if (!name) return;
    await window.supabaseClient.from('medical_inventory').insert([{ store_type: document.getElementById('inv-store')?.value || 'pharmacy', item_name: name, quantity: Number(document.getElementById('inv-qty')?.value || 0) }]);
    window.switchMedicalSubView('inventory');
  };

  window.adminAddSterilizationLog = async function() {
    const details = (document.getElementById('stz-details')?.value || '').trim();
    await window.supabaseClient.from('medical_sterilization_logs').insert([{ log_type: document.getElementById('stz-type')?.value || 'sterilization', unit_name: (document.getElementById('stz-unit')?.value || '').trim() || 'العمليات', weight_or_details: details }]);
    window.switchMedicalSubView('sterilization');
  };

  window.renderAdminPayrollTab = async function() {
    const box = document.getElementById('admin-tab-payroll');
    if (!box || !window.supabaseClient) return;
    const { data: staff } = await window.supabaseClient.from('staff_payroll_profiles').select('*').order('created_at', { ascending: false });
    const curMonth = new Date().toISOString().slice(0, 7);
    const { data: sheets } = await window.supabaseClient.from('payroll_monthly_sheets').select('*').eq('month_year', curMonth);
    const contractLabels = { monthly: 'أجر شهري ثابت', percentage: 'نسبة', volunteer: 'تطوع بدون أجر', mixed: 'أساسي + نسبة' };

    const rowsHtml = (sheets && sheets.length > 0)
      ? sheets.map(s => `<tr><td><strong>${window.escapeHtml(s.staff_name)}</strong><br><small>${window.escapeHtml(s.job_title || '')}</small></td><td>${contractLabels[s.contract_type] || s.contract_type}</td><td>${Number(s.base_salary) + Number(s.allowances)} ج.م</td><td>${s.social_ins_worker} ج.م</td><td>${s.income_tax} ج.م</td><td><strong style="color:#047857;">${s.net_payable} ج.م</strong></td><td><small>${window.escapeHtml(s.payout_method || '')}: ${window.escapeHtml(s.account_or_wallet_no || '-')}</small></td></tr>`).join('')
      : (staff || []).map(st => `<tr><td><strong>${window.escapeHtml(st.staff_name)}</strong><br><small>${window.escapeHtml(st.job_title)}</small></td><td>${contractLabels[st.contract_type] || st.contract_type}</td><td>${Number(st.base_salary) + Number(st.allowances)} ج.م</td><td>${st.insured_salary > 0 ? Math.round(st.insured_salary * 0.11) + ' ج.م' : 'غير مؤمن'}</td><td>تُحسب عند التوليد</td><td><strong>—</strong></td><td><small>${window.escapeHtml(st.bank_name || '')} (${window.escapeHtml(st.account_or_wallet_no || '-')})</small></td></tr>`).join('');

    box.innerHTML = `<div class="card" style="border-top:4px solid #1e3a8a;">
      <h3 style="margin:0 0 10px;color:#1e3a8a;">💳 الموارد البشرية والرواتب والأجور والتأمينات (طبقاً للقانون المصري)</h3>
      <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:12px;margin-bottom:14px;">
        <div class="grid-4">
          <input id="pr-name" placeholder="الاسم الكامل *" style="margin:0;">
          <input id="pr-job" placeholder="المسمى الوظيفي *" style="margin:0;">
          <select id="pr-dept" style="margin:0;"><option>إدارة المؤسسة</option><option>العيادات الخارجية</option><option>الصيدلية</option><option>المعمل والأشعة</option><option>جناح العمليات</option><option>الغسيل الكلوي</option><option>حضّانة المبتسرين</option><option>مشغل الإنتاج</option></select>
          <select id="pr-contract" style="margin:0;"><option value="monthly">أجر شهري ثابت</option><option value="percentage">نسبة</option><option value="volunteer">تطوع بدون أجر</option><option value="mixed">أساسي + نسبة</option></select>
        </div>
        <div class="grid-4" style="margin-top:8px;">
          <input id="pr-base" type="number" placeholder="الراتب الأساسي" value="0" style="margin:0;">
          <input id="pr-allow" type="number" placeholder="البدلات الثابتة" value="0" style="margin:0;">
          <input id="pr-pct" type="number" placeholder="النسبة %" value="0" style="margin:0;">
          <input id="pr-ins-sal" type="number" placeholder="الأجر التأميني (0 لغير المؤمن)" value="0" style="margin:0;">
        </div>
        <div class="grid-4" style="margin-top:8px;">
          <select id="pr-payout" style="margin:0;"><option value="wallet">📱 محفظة إلكترونية</option><option value="instapay">⚡ InstaPay</option><option value="bank">🏦 تحويل بنكي</option><option value="cash">💵 نقدي</option></select>
          <input id="pr-bank" placeholder="اسم البنك / المحفظة" style="margin:0;">
          <input id="pr-acc" placeholder="رقم الحساب / المحفظة *" style="margin:0;">
          <button type="button" onclick="adminSaveStaffPayrollProfile()" class="action-btn" style="margin:0;background:#1e3a8a;">💾 حفظ</button>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h4 style="margin:0;color:#064e3b;">📋 مسير الرواتب لشهر (${curMonth})</h4>
        <button type="button" onclick="adminGenerateMonthlyPayroll('${curMonth}')" class="action-btn">⚙️ احتساب وتوليد مسير الرواتب (تأمينات 11% + ضرائب)</button>
      </div>
      <div style="overflow-x:auto;">
        <table><thead><tr><th>الاسم والوظيفة</th><th>التعاقد</th><th>الأساسي والبدلات</th><th>تأمينات (11%)</th><th>ضريبة كسب عمل</th><th>الصافي</th><th>بيانات التحويل</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      </div>
    </div>`;
  };

  window.adminSaveStaffPayrollProfile = async function() {
    const name = (document.getElementById('pr-name')?.value || '').trim();
    const job = (document.getElementById('pr-job')?.value || '').trim();
    if (!name || !job) return alert('⚠️ أدخل الاسم والمسمى الوظيفي.');
    const insSal = Number(document.getElementById('pr-ins-sal')?.value || 0);
    await window.supabaseClient.from('staff_payroll_profiles').insert([{ staff_name: name, job_title: job, department: document.getElementById('pr-dept')?.value || 'إدارة المؤسسة', contract_type: document.getElementById('pr-contract')?.value || 'monthly', base_salary: Number(document.getElementById('pr-base')?.value || 0), allowances: Number(document.getElementById('pr-allow')?.value || 0), percentage_rate: Number(document.getElementById('pr-pct')?.value || 0), insured_salary: insSal, is_insured: insSal > 0, payout_method: document.getElementById('pr-payout')?.value || 'wallet', bank_name: (document.getElementById('pr-bank')?.value || '').trim(), account_or_wallet_no: (document.getElementById('pr-acc')?.value || '').trim() }]);
    alert('✅ تم حفظ بيانات الموظف/الطبيب بنجاح.');
    window.renderAdminPayrollTab();
  };

  window.adminGenerateMonthlyPayroll = async function(monthYear) {
    const { data: staff } = await window.supabaseClient.from('staff_payroll_profiles').select('*').eq('is_active', true);
    if (!staff || staff.length === 0) return alert('⚠️ لا يوجد عاملون مسجلون بعد.');
    await window.supabaseClient.from('payroll_monthly_sheets').delete().eq('month_year', monthYear);
    const rows = staff.map(st => {
      if (st.contract_type === 'volunteer') return { month_year: monthYear, staff_profile_id: st.id, staff_name: st.staff_name, job_title: st.job_title, department: st.department, contract_type: 'volunteer', net_payable: 0, payout_method: 'تطوع بدون أجر', account_or_wallet_no: 'تبرع بالجهد' };
      const gross = Number(st.base_salary || 0) + Number(st.allowances || 0);
      const insSal = Number(st.insured_salary || 0);
      const workerIns = insSal > 0 ? Math.round(insSal * 0.11 * 100) / 100 : 0;
      const employerIns = insSal > 0 ? Math.round(insSal * 0.1875 * 100) / 100 : 0;
      const monthlyTax = Math.round(Math.max(0, gross - workerIns - 5000) * 0.10 * 100) / 100;
      const net = Math.max(0, Math.round((gross - workerIns - monthlyTax) * 100) / 100);
      return { month_year: monthYear, staff_profile_id: st.id, staff_name: st.staff_name, job_title: st.job_title, department: st.department, contract_type: st.contract_type, base_salary: st.base_salary, allowances: st.allowances, social_ins_worker: workerIns, social_ins_employer: employerIns, income_tax: monthlyTax, net_payable: net, payout_method: st.payout_method, account_or_wallet_no: st.account_or_wallet_no };
    });
    await window.supabaseClient.from('payroll_monthly_sheets').insert(rows);
    alert(`✅ تم توليد مسير الرواتب الإلكتروني لشهر (${monthYear}) بنجاح!`);
    window.renderAdminPayrollTab();
  };

  window.addEventListener('DOMContentLoaded', () => setTimeout(() => window.applyMedicalVisibilityInNav(), 500));
})();
