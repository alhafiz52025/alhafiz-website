// medical-complex.js - منظومة المجمع الطبي ومقر المؤسسة + الإقرارات القانونية + الرواتب
(function() {
  const MEDICAL_UNITS_META = [
    { key: 'clinic', label: 'العيادات الخارجية', icon: '🩺', desc: 'كشوفات طبية في 12 تخصصاً بأسعار رمزية ومجاناً للحالات المعتمدة.' },
    { key: 'physio', label: 'العلاج الطبيعي والتأهيل', icon: '🦴', desc: 'جلسات علاج طبيعي وتأهيل حركي بأحدث الأجهزة.' },
    { key: 'lab_rad', label: 'معمل التحاليل والأشعة', icon: '🔬', desc: 'تحاليل طبية شاملة وأشعة تشخيصية مع إتاحة النتائج إلكترونياً.' },
    { key: 'pharmacy', label: 'الصيدلية الداخلية', icon: '💊', desc: 'صرف الروشتات الإلكترونية والاستعلام الفوري عن توفر الأدوية.' },
    { key: 'surgery', label: 'جناح العمليات الجراحية', icon: '🏥', desc: 'غرف عمليات مجهزة للعمليات الصغرى والمتوسطة والكبرى والإفاقة.' },
    { key: 'dialysis', label: 'وحدة الغسيل الكلوي', icon: '🩸', desc: 'جلسات استصفاء دموي منتظمة بأحدث الماكينات وفلاتر عالية الكفاءة.' },
    { key: 'nicu', label: 'حضّانة الأطفال المبتسرين', icon: '🧸', desc: 'رعاية مركزة لحديثي الولادة والمبتسرين على مدار 24 ساعة.' },
    { key: 'workshop', label: 'مشغل الإنتاج والتمكين', icon: '🧵', desc: 'تدريب السيدات وإنتاج الملابس والمفروشات الطبية والتمكين الاقتصادي.' },
    { key: 'hospitality', label: 'قاعة الاجتماعات وغرف الضيافة', icon: '🏛️', desc: 'قاعة اجتماعات مجهزة وغرف إقامة لاستقبال الوفود الرسمية والجمعيات الشريكة.' }
  ];

  const CLINIC_SPECIALTIES = [
    'باطنة عامة', 'أطفال وحديثي الولادة', 'عظام ومفاصل', 'قلب وأوعية دموية',
    'نساء وتوليد', 'جراحة عامة', 'أنف وأذن وحنجرة', 'رمد وعيون',
    'جلدية وتناسلية', 'أسنان', 'مخ وأعصاب', 'مسالك بولية'
  ];

  const DEFAULT_MED_CFG = {
    visibility_mode: 'coming_soon',
    banner_title: '🏥 المجمع الطبي المتكامل ومراكز التمكين — تحت التجهيز والإنشاء',
    banner_subtitle: 'انتظرونا قريباً في مركز إهناسيا: عيادات خارجية، علاج طبيعي، صيدلية، معمل تحاليل وأشعة، جناح عمليات، وحدة غسيل كلوي، حضّانة مبتسرين، مشغل تمكين، وقاعة اجتماعات وضيافة.',
    units: { clinic: 'coming_soon', physio: 'coming_soon', lab_rad: 'coming_soon', pharmacy: 'coming_soon', surgery: 'coming_soon', dialysis: 'coming_soon', nicu: 'coming_soon', workshop: 'coming_soon', hospitality: 'coming_soon' }
  };

  const esc = (v) => (typeof window.escapeHtml === 'function' ? window.escapeHtml(v ?? '') : String(v ?? ''));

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
    // الصيدلية للاستعلام عن الدواء فقط وليست للحجز
    const bookableUnits = MEDICAL_UNITS_META.filter(u => mc.units[u.key] === 'active' && u.key !== 'pharmacy');
    const isLiveMode = bookableUnits.length > 0;
    const isPharmacyActive = mc.units.pharmacy === 'active';

    const unitsCardsHtml = activeUnits.map(u => {
      const st = mc.units[u.key];
      const badge = st === 'active'
        ? '<span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:12px; font-size:11px; font-weight:800;">✅ متاح الآن</span>'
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
          <h2 style="margin:0 0 8px; font-size:21px;">${esc(mc.banner_title)}</h2>
          <p style="margin:0 0 12px; font-size:13.5px; opacity:0.95;">${esc(mc.banner_subtitle)}</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" onclick="showSection('donate')" class="action-btn" style="background:#f59e0b; color:#0f172a; font-weight:800;">💚 ساهم بسهم وقفي في التأسيس</button>
            ${isLiveMode ? '<button type="button" onclick="document.getElementById(\'med-public-booking-box\')?.scrollIntoView({behavior:\'smooth\'})" class="nav-btn" style="background:#fff; color:#064e3b; font-weight:800;">📅 احجز موعداً الآن</button>' : ''}
          </div>
        </div>
        <h3 class="section-title">🏥 أقسام ووحدات المجمع الطبي ومقر المؤسسة</h3>
        <div class="grid-3" style="gap:12px; margin-bottom:18px;">${unitsCardsHtml}</div>

        ${isPharmacyActive ? `
          <div style="background:#ecfdf5; border:1.5px solid #059669; border-radius:12px; padding:14px; margin-bottom:16px;">
            <h4 style="margin:0 0 6px; color:#064e3b;">💊 الاستعلام الفوري عن توفر دواء بالصيدلية الداخلية</h4>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <input list="dl-pub-drugs" id="pub-drug-query" placeholder="اكتب أول حروف الدواء (مثال: Panadol أو سيتال)..." style="flex:1; margin:0;">
              <datalist id="dl-pub-drugs">${(window.MEDICAL_DRUGS_CATALOG || []).map(d => `<option value="${esc(d.trade)} — ${esc(d.ar)}"></option>`).join('')}</datalist>
              <button type="button" onclick="checkPublicPharmacyAvailability()" class="action-btn" style="margin:0;">🔍 فحص التوفر</button>
            </div>
            <div id="pub-drug-avail-result" style="margin-top:8px; font-size:13px; font-weight:700;"></div>
          </div>
        ` : ''}

        ${isLiveMode ? `
          <div id="med-public-booking-box" class="grid-2" style="gap:16px; margin-top:16px;">
            <div style="background:#f8fafc; border:1.5px solid #10b981; border-radius:12px; padding:16px;">
              <h4 style="margin:0 0 10px; color:#064e3b;">📅 حجز موعد كشف / خدمة / حضّانة / تدريب / قاعة</h4>
              <label>اختر الوحدة / القسم *</label>
              <select id="med-bk-unit" onchange="onPublicMedicalUnitChange()">${bookableUnits.map(u => `<option value="${u.key}">${u.icon} ${u.label}</option>`).join('')}</select>
              <div id="med-unit-capacity-banner" style="margin:6px 0;"></div>
              <div id="med-bk-dynamic-fields"></div>
              <label>الاسم ثلاثياً (أو اسم الجهة للقاعة) *</label>
              <input id="med-bk-name" placeholder="الاسم الكامل">
              <div class="grid-2">
                <div><label>الرقم القومي (14 رقماً) *</label><input id="med-bk-nid" maxlength="14"></div>
                <div><label>رقم الهاتف / واتساب *</label><input id="med-bk-phone" maxlength="11"></div>
              </div>
              <div class="grid-2">
                <div><label>السن / ملاحظة</label><input id="med-bk-age" placeholder="مثال: 35 سنة"></div>
                <div><label>تاريخ الحجز المفضل *</label><input id="med-bk-date" type="date" value="${new Date().toISOString().slice(0, 10)}"></div>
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
    if (isLiveMode) window.onPublicMedicalUnitChange();
  };

  window.checkPublicPharmacyAvailability = async function() {
    const q = (document.getElementById('pub-drug-query')?.value || '').trim().toLowerCase();
    const res = document.getElementById('pub-drug-avail-result');
    if (!q || !res || !window.supabaseClient) return;
    const trade = q.split('—')[0].trim();
    const { data: stock } = await window.supabaseClient.from('medical_inventory').select('*').eq('store_type', 'pharmacy');
    const hit = (stock || []).find(s => String(s.item_name || '').toLowerCase().includes(trade) && Number(s.quantity) > 0);
    if (hit) {
      res.innerHTML = `<span style="color:#166534;">🟢 الدواء متوفر حالياً بالصيدلية الداخلية للمجمع الطبي.</span>`;
      return;
    }
    const cat = (window.MEDICAL_DRUGS_CATALOG || []).find(d => q.includes(d.trade.toLowerCase()) || q.includes(d.ar.toLowerCase()));
    let altMsg = '';
    if (cat && cat.active) {
      const same = (window.MEDICAL_DRUGS_CATALOG || []).filter(d => d.active === cat.active && d.trade !== cat.trade);
      const availAlt = (stock || []).find(s => Number(s.quantity) > 0 && same.some(a => String(s.item_name || '').toLowerCase().includes(a.trade.toLowerCase())));
      if (availAlt) altMsg = ` — 💡 يتوفر بديل بنفس المادة الفعالة (${esc(cat.active)}): <strong>${esc(availAlt.item_name)}</strong>`;
    }
    res.innerHTML = `<span style="color:#b91c1c;">🔴 الدواء غير متوفر حالياً بالصيدلية${altMsg}</span>`;
  };

  window.onPublicMedicalUnitChange = async function() {
    const unit = document.getElementById('med-bk-unit')?.value || 'clinic';
    const capBox = document.getElementById('med-unit-capacity-banner');
    const dynBox = document.getElementById('med-bk-dynamic-fields');
    if (!dynBox) return;

    if (capBox && (unit === 'nicu' || unit === 'dialysis') && window.supabaseClient) {
      const { data: beds } = await window.supabaseClient.from('medical_ward_beds').select('*').eq('ward_type', unit);
      const free = (beds || []).filter(b => !b.is_occupied);
      if (free.length > 0) {
        capBox.innerHTML = `<div style="background:#dcfce7;color:#14532d;padding:6px 10px;border-radius:8px;font-size:12px;font-weight:800;">🟢 يوجد حالياً (${free.length}) مكان/وحدة متاحة للاستقبال الفوري.</div>`;
      } else {
        const nextDates = (beds || []).map(b => b.expected_discharge_date).filter(Boolean).sort();
        const soonest = nextDates[0] ? `أقرب موعد إتاحة متوقع: <strong>${esc(nextDates[0])}</strong>` : 'يرجى التواصل مع طوارئ المجمع للمتابعة';
        capBox.innerHTML = `<div style="background:#fee2e2;color:#991b1b;padding:6px 10px;border-radius:8px;font-size:12px;font-weight:800;">🔴 العدد مكتمل حالياً — ${soonest}.</div>`;
      }
    } else if (capBox) {
      capBox.innerHTML = '';
    }

    if (unit === 'clinic') {
      dynBox.innerHTML = `<label>اختر التخصص الطبي *</label><select id="med-bk-spec">${CLINIC_SPECIALTIES.map(s => `<option value="${s}">${s}</option>`).join('')}</select>`;
    } else if (unit === 'lab_rad') {
      const allTests = [...(window.MEDICAL_LAB_TESTS || []), ...(window.MEDICAL_RADIOLOGY_TESTS || [])];
      dynBox.innerHTML = `<label>اختر أو اكتب التحليل / الأشعة المطلوبة *</label><input list="dl-pub-labs" id="med-bk-spec" placeholder="اكتب أول حروف التحليل أو الأشعة..."><datalist id="dl-pub-labs">${allTests.map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
    } else if (unit === 'physio') {
      dynBox.innerHTML = `<label>نوع جلسة العلاج الطبيعي *</label><select id="med-bk-spec"><option>تأهيل عمود فقري وغضروف</option><option>تأهيل مفاصل وخشونة ركبة</option><option>تأهيل بعد الكسور والعمليات</option><option>تأهيل أطفال وشلل دماغي</option><option>تأهيل جلطات وأعصاب</option></select>`;
    } else if (unit === 'nicu') {
      dynBox.innerHTML = `
        <input type="hidden" id="med-bk-spec" value="حجز حضّانة أطفال مبتسرين">
        <div style="background:#fff7ed;border:1px solid #fdba74;padding:8px;border-radius:8px;margin-bottom:6px;">
          <label style="font-size:11.5px;">اسم الطفل المبتسر (أو مولود باسم الأم) *</label><input id="nicu-baby-name" placeholder="اسم الطفل">
          <div class="grid-2">
            <div><label style="font-size:11.5px;">مكان الولادة *</label><input id="nicu-birth-place" placeholder="مستشفى / عيادة / منزل"></div>
            <div><label style="font-size:11.5px;">اسم الطبيب/ة الذي أجرى الولادة *</label><input id="nicu-birth-doc" placeholder="د. ..."></div>
          </div>
          <label style="font-size:11.5px;">المستشفى المحوّل منه (إن وجد)</label><input id="nicu-ref-hosp" placeholder="اسم المستشفى المحوِّل أو لا يوجد">
        </div>`;
    } else if (unit === 'dialysis') {
      dynBox.innerHTML = `<label>نوع الخدمة بوحدة الغسيل الكلوي *</label><select id="med-bk-spec"><option>طلب انضمام مريض غسيل كلوي منتظم</option><option>حجز جلسة غسيل كلوي طارئة</option></select>`;
    } else if (unit === 'workshop') {
      dynBox.innerHTML = `<label>البرنامج التدريبي / الإنتاجي المطلوب *</label><select id="med-bk-spec"><option>دورة تدريب خياطة وتفصيل للمبتدئات</option><option>طلب مشروع ماكينة خياطة (قرض حسن)</option><option>تفصيل مفروشات وملابس</option></select>`;
    } else if (unit === 'hospitality') {
      dynBox.innerHTML = `<label>المرفق المطلوب حجزه للجهات والجمعيات *</label><select id="med-bk-spec"><option>قاعة الاجتماعات والندوات الرئيسية</option><option>غرفة إقامة وضيافة وفود</option></select>`;
    } else {
      dynBox.innerHTML = `<label>الخدمة المطلوبة *</label><input id="med-bk-spec" placeholder="اكتب تفاصيل الطلب">`;
    }
  };

  window.submitPublicMedicalBooking = async function() {
    if (!window.supabaseClient) return;
    const unit = document.getElementById('med-bk-unit')?.value || 'clinic';
    const spec = (document.getElementById('med-bk-spec')?.value || '').trim() || 'خدمة طبية';
    const name = (document.getElementById('med-bk-name')?.value || '').trim();
    const nid = (document.getElementById('med-bk-nid')?.value || '').trim();
    const phone = (document.getElementById('med-bk-phone')?.value || '').trim();
    const age = (document.getElementById('med-bk-age')?.value || '').trim();
    const visitDate = document.getElementById('med-bk-date')?.value || new Date().toISOString().slice(0, 10);
    if (!name || nid.length !== 14 || (typeof window.isValidEgyptPhone === 'function' && !window.isValidEgyptPhone(phone))) {
      return alert('⚠️ يرجى إدخال الاسم، الرقم القومي (14 رقماً)، ورقم هاتف صحيح.');
    }

    let nicuExtra = '';
    if (unit === 'nicu') {
      const bName = (document.getElementById('nicu-baby-name')?.value || '').trim();
      const bPlace = (document.getElementById('nicu-birth-place')?.value || '').trim();
      const bDoc = (document.getElementById('nicu-birth-doc')?.value || '').trim();
      const rHosp = (document.getElementById('nicu-ref-hosp')?.value || '').trim();
      nicuExtra = `الطفل: ${bName} | الولادة: ${bPlace} (د. ${bDoc}) | محول من: ${rHosp || 'مباشر'}`;
    }

    let famRelation = '';
    if (typeof window.lookupFamilyEligibilityByNationalId === 'function') {
      const info = await window.lookupFamilyEligibilityByNationalId(nid);
      if (info && info.found) famRelation = `${info.relation} — أسرة: ${info.headName} (${info.trackingCode})`;
    }

    const defaultFees = { clinic: 30, physio: 40, lab_rad: 50, surgery: 0, dialysis: 0, nicu: 0, workshop: 0, hospitality: 0 };
    const fee = defaultFees[unit] || 30;
    const code = 'MED-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    const specBase = spec.split('—')[0].trim();
    let pubQ = window.supabaseClient.from('medical_tickets').select('queue_number').eq('visit_date', visitDate).eq('unit_type', unit);
    if (specBase) pubQ = pubQ.ilike('specialty_or_service', `${specBase}%`);
    const { data: pubMaxRow } = await pubQ.order('queue_number', { ascending: false }).limit(1).maybeSingle();
    const queueNo = (Number(pubMaxRow?.queue_number) || 0) + 1;

    const { error } = await window.supabaseClient.from('medical_tickets').insert([{
      ticket_code: code, patient_name: name, national_id: nid, phone, age, unit_type: unit,
      specialty_or_service: nicuExtra ? `${spec} (${nicuExtra})` : spec, is_exempt_case: false, fee_amount: fee,
      payment_status: 'unpaid', visit_date: visitDate, queue_number: queueNo, status: 'waiting',
      vitals_json: { base_fee: fee, discount_pct: 0, family_relation: famRelation, nicu_details: nicuExtra }
    }]);
    if (error) return alert('❌ تعذر إتمام الحجز: ' + error.message);
    if (typeof window.triggerInstantWhatsApp === 'function') {
      window.triggerInstantWhatsApp(phone, `مؤسسة الحافظ - المجمع الطبي\nتم تأكيد حجزكم أ/ ${name}\nالتذكرة: ${code} | الدور: (${queueNo})\nالقسم: ${spec}`);
    }
    alert(`✅ تم الحجز بنجاح!\nالتذكرة: ${code}\nالدور: ${queueNo}`);
  };

  window.trackPublicMedicalRecord = async function() {
    const q = (document.getElementById('med-trk-query')?.value || '').trim().toUpperCase();
    const box = document.getElementById('med-trk-result');
    if (!q || !box || !window.supabaseClient) return;
    const { data } = await window.supabaseClient.from('medical_tickets').select('*').or(`ticket_code.eq.${q},national_id.eq.${q}`).order('created_at', { ascending: false }).limit(5);
    if (!data || data.length === 0) { box.innerHTML = '❌ لا توجد تذاكر مطابقة.'; return; }
    box.innerHTML = data.map(t => `<div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:10px; margin-bottom:6px; font-size:12px;">
      <strong>🎫 ${esc(t.ticket_code)} (دور: ${esc(t.queue_number)})</strong> — ${esc(t.specialty_or_service || '')}<br>
      ${t.diagnosis ? `<strong>🩺 التشخيص:</strong> ${esc(t.diagnosis)}<br>` : ''}
      ${t.lab_rad_results ? `<strong>🔬 النتائج:</strong> ${esc(t.lab_rad_results)}` : ''}
    </div>`).join('');
  };

  window.renderAdminMedicalComplexTab = async function() {
    const box = document.getElementById('admin-tab-medical');
    if (!box) return;
    const mc = await window.getMedicalComplexConfig();

    box.innerHTML = `
      <div class="card" style="border-top:4px solid #047857;">
        <h3 style="margin:0 0 10px; color:#064e3b;">🏥 إدارة المجمع الطبي ومقر المؤسسة (التحكم في العرض + الوحدات + القاعات والبروتوكولات)</h3>
        <div style="background:#f0fdf4; border:1px solid #86efac; padding:12px; border-radius:10px; margin-bottom:14px; color:#0f172a;">
          <h4 style="margin:0 0 8px; color:#065f46;">⚙️ إعدادات الظهور للجمهور والتحكم في تشغيل الوحدات</h4>
          <div class="grid-3">
            <div><label style="font-size:12px;font-weight:700;">حالة القسم في الموقع العام:</label>
              <select id="mc-vis-mode" style="margin:0;">
                <option value="hidden" ${mc.visibility_mode === 'hidden' ? 'selected' : ''}>🔒 مخفي عن الجمهور</option>
                <option value="coming_soon" ${mc.visibility_mode === 'coming_soon' ? 'selected' : ''}>🚧 ظاهر (تحت الإنشاء — قريباً)</option>
                <option value="active" ${mc.visibility_mode === 'active' ? 'selected' : ''}>✅ مُفعّل بالكامل</option>
              </select>
            </div>
            <div><label style="font-size:12px;">العنوان الترويجي:</label><input id="mc-banner-title" value="${esc(mc.banner_title)}" style="margin:0;"></div>
            <div><label style="font-size:12px;">الوصف المختصر:</label><input id="mc-banner-sub" value="${esc(mc.banner_subtitle)}" style="margin:0;"></div>
          </div>
          <div class="grid-3" style="margin-top:10px; gap:8px;">
            ${MEDICAL_UNITS_META.map(u => `
              <div style="background:#fff; padding:8px; border-radius:8px; border:1px solid #cbd5e1;">
                <label style="font-size:11.5px; font-weight:800;">${u.icon} ${u.label}</label>
                <select id="mc-unit-${u.key}" style="margin:4px 0 0; padding:4px; font-size:12px;">
                  <option value="hidden" ${mc.units[u.key] === 'hidden' ? 'selected' : ''}>🔒 مخفي</option>
                  <option value="coming_soon" ${mc.units[u.key] === 'coming_soon' ? 'selected' : ''}>🚧 قريباً</option>
                  <option value="active" ${mc.units[u.key] === 'active' ? 'selected' : ''}>✅ متاح / مفتوح</option>
                </select>
              </div>`).join('')}
          </div>
          <button type="button" onclick="saveMedicalComplexConfig()" class="action-btn" style="margin-top:10px;">💾 حفظ إعدادات الظهور والوحدات</button>
        </div>

        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
          <button type="button" onclick="switchMedicalSubView('tickets')" class="nav-btn btn-primary">🎫 الاستقبال والعيادات والمعمل والصيدلية</button>
          <button type="button" onclick="switchMedicalSubView('surgery')" class="nav-btn">🏥 جناح العمليات</button>
          <button type="button" onclick="switchMedicalSubView('wards')" class="nav-btn">🩸 الغسيل والحضّانات</button>
          <button type="button" onclick="switchMedicalSubView('inventory')" class="nav-btn">💊 الصيدلية والمخازن</button>
          <button type="button" onclick="switchMedicalSubView('hospitality')" class="nav-btn">🏛️ قاعة الاجتماعات والضيافة</button>
          <button type="button" onclick="switchMedicalSubView('protocols')" class="nav-btn">📜 البروتوكولات الرسمية</button>
          <button type="button" onclick="switchMedicalSubView('sterilization')" class="nav-btn">🧼 التعقيم والنفايات</button>
          <button type="button" onclick="renderAdvancedMedicalReports()" class="nav-btn" style="background:#0f766e; color:#fff;">📊 التقارير الإحصائية والمالية</button>
        </div>
        <div id="medical-sub-view-host"></div>
      </div>`;

    enforceMedicalComplexPermissions();
    const firstAllowedBtn = Array.from(box.querySelectorAll('button')).find(b =>
      b.style.display !== 'none' &&
      !b.onclick?.toString().includes('saveMedicalComplexConfig') &&
      (b.getAttribute('onclick')?.includes('switchMedicalSubView') ||
       b.getAttribute('onclick')?.includes('renderAdvancedMedicalReports') ||
       b.id === 'btn-med-archive-tab' ||
       b.id === 'btn-med-readonly-hist' ||
       b.id === 'btn-med-shared-screen')
    );
    if (firstAllowedBtn) {
      firstAllowedBtn.click();
    } else {
      const host = document.getElementById('medical-sub-view-host');
      if (host) host.innerHTML = '<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:16px;border-radius:10px;font-weight:800;text-align:center;">⛔ لا توجد صلاحيات مفعّلة لحسابك داخل المجمع الطبي حالياً.</div>';
    }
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
        waiting: '1️⃣ بانتظار التمريض', in_clinic: '2️⃣ في العيادة',
        lab_rad: '3️⃣ بالمعمل / الأشعة', return_to_clinic: '4️⃣ عودة للطبيب',
        pharmacy: '5️⃣ بالصيدلية', completed: '✅ مكتملة'
      };
      host.innerHTML = `
        <div style="background:#f8fafc; padding:12px; border-radius:10px; border:1px solid #cbd5e1; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
            <strong>🎫 شباك الاستقبال والخزينة — إصدار تذكرة وفحص الأسرة:</strong>
            <button type="button" onclick="printDailyShiftClosing()" class="nav-btn btn-gold" style="font-size:11.5px;">🧾 تقفيل الوردية اليومي للخزينة</button>
          </div>
          <div class="grid-4" style="margin-top:8px;">
            <div><label style="font-size:11px;">الرقم القومي (14 رقماً) *</label><input id="adm-tk-nid" maxlength="14" placeholder="يفحص رب الأسرة والزوجة والأبناء" oninput="checkReceptionNationalId(this.value)" style="margin:0;"></div>
            <div><label style="font-size:11px;">اسم المريض ثلاثياً *</label><input id="adm-tk-name" placeholder="الاسم الكامل *" style="margin:0;"></div>
            <div><label style="font-size:11px;">رقم الهاتف / واتساب *</label><input id="adm-tk-phone" maxlength="11" placeholder="010..." style="margin:0;"></div>
            <div><label style="font-size:11px;">القسم *</label><select id="adm-tk-unit" style="margin:0;">${MEDICAL_UNITS_META.filter(u => u.key !== 'pharmacy').map(u => `<option value="${u.key}">${u.label}</option>`).join('')}</select></div>
          </div>
          <div id="reception-family-banner" class="hidden" style="margin:8px 0; padding:8px 12px; border-radius:8px; font-size:12.5px; font-weight:700;"></div>
          <div class="grid-4" style="margin-top:8px;">
            <div><label style="font-size:11px;">التخصص / الفحص *</label><input id="adm-tk-spec" placeholder="باطنة / علاج طبيعي / تحاليل..." style="margin:0;"></div>
            <div><label style="font-size:11px;">الرسوم الأساسية (ج.م)</label><input id="adm-tk-base-fee" type="number" value="30" oninput="recalcReceptionNetFee()" style="margin:0;"></div>
            <div><label style="font-size:11px;">نسبة الإعفاء / الخصم</label><select id="adm-tk-discount" onchange="recalcReceptionNetFee()" style="margin:0;"><option value="0">0% (رسوم كاملة)</option><option value="25">25% خصم</option><option value="50">50% خصم</option><option value="75">75% خصم</option><option value="100">100% إعفاء كامل</option></select></div>
            <div><label style="font-size:11px;">الصافي المحصّل</label><div style="display:flex; gap:6px;"><input id="adm-tk-net-fee" type="number" value="30" readonly style="margin:0; font-weight:800; color:#047857; width:75px;"><button type="button" onclick="adminCreateMedicalTicket()" class="action-btn" style="margin:0; flex:1;">🎫 إصدار</button></div></div>
          </div>
        </div>
        <div style="overflow-x:auto;">
          <table><thead><tr><th>التذكرة / الدور</th><th>بيانات المريض والأسرة</th><th>المرحلة</th><th>الرسوم والخصم</th><th>الدورة الطبية والإقرارات</th></tr></thead>
            <tbody>${(tickets || []).map(t => {
              const v = t.vitals_json || {};
              const disc = Number(v.discount_pct || (t.is_exempt_case ? 100 : 0));
              const famTag = v.family_relation ? `<br><span style="color:#065f46;font-size:11px;font-weight:700;">👨‍👩‍👧‍👦 ${esc(v.family_relation)}</span>` : '';
              return `<tr>
                <td><strong>${esc(t.ticket_code)}</strong><br><small>دور: (${esc(t.queue_number)})</small></td>
                <td><strong>${esc(t.patient_name)}</strong><br><small>قومي: ${esc(t.national_id || '-')}</small>${famTag}</td>
                <td><strong style="color:#064e3b;">${esc(stageLabels[t.status] || t.status)}</strong><br><small>${esc(t.specialty_or_service || '')}</small></td>
                <td>${disc === 100 ? '<span style="color:#166534;font-weight:800;">✅ إعفاء 100%</span>' : `<strong>${esc(t.fee_amount)} ج.م</strong>${disc > 0 ? `<br><small>(خصم ${disc}%)</small>` : ''}`}</td>
                <td>
                  <div style="display:flex; gap:4px; flex-wrap:wrap;"></div>
                  <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:4px;">
                    <button type="button" onclick="printOfficialMedicalDoc('${esc(t.id)}', 'ticket')" class="nav-btn" style="font-size:10px;padding:2px 5px;">🖨️ تذكرة</button>
                    <button type="button" onclick="printOfficialMedicalDoc('${esc(t.id)}', 'rx')" class="nav-btn" style="font-size:10px;padding:2px 5px;">🖨️ روشتة</button>
                    <button type="button" onclick="printOfficialMedicalDoc('${esc(t.id)}', 'lab')" class="nav-btn" style="font-size:10px;padding:2px 5px;">🖨️ معمل</button>
                    <button type="button" onclick="printOfficialMedicalDoc('${esc(t.id)}', 'summary')" class="nav-btn" style="background:#1e3a8a;color:#fff;font-size:10px;padding:2px 5px;">📄 سجل الحالة</button>
                    <button type="button" onclick="openConsentFormsMenu('${esc(t.id)}')" class="nav-btn" style="background:#991b1b;color:#fff;font-size:10px;padding:2px 5px;">⚖️ الإقرارات</button>
                  </div>
                </td></tr>`;
            }).join('')}</tbody>
          </table>
        </div>`;
    } else if (view === 'hospitality') {
      const { data: bks } = await window.supabaseClient.from('hospitality_bookings').select('*').order('start_date', { ascending: false });
      host.innerHTML = `
        <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #cbd5e1; margin-bottom:10px;">
          <strong>🏛️ إدارة قاعة الاجتماعات وغرف الإقامة والضيافة:</strong>
          <div class="grid-4" style="margin-top:6px;">
            <select id="hosp-fac" style="margin:0;"><option value="meeting_hall">🏛️ قاعة الاجتماعات الرئيسية</option><option value="guest_room_1">🛏️ غرفة ضيافة وإقامة (1)</option><option value="guest_room_2">🛏️ غرفة ضيافة وإقامة (2)</option><option value="vip_suite">⭐ جناح كبار الزوار والوزارة</option></select>
            <select id="hosp-kind" style="margin:0;"><option value="official_visit">وفد رسمي (وزارة / محافظة)</option><option value="partner_request">اجتماع جمعيات شريكة</option><option value="maintenance">صيانة / غير متاح</option></select>
            <input id="hosp-guest" placeholder="اسم الزائر / الجهة *" style="margin:0;">
            <input id="hosp-purpose" placeholder="الغرض من الزيارة" style="margin:0;">
          </div>
          <div class="grid-3" style="margin-top:6px;">
            <input id="hosp-start" type="date" value="${new Date().toISOString().slice(0, 10)}" style="margin:0;">
            <input id="hosp-end" type="date" value="${new Date().toISOString().slice(0, 10)}" style="margin:0;">
            <button type="button" onclick="adminAddHospitalityBooking()" class="action-btn" style="margin:0;">✅ تسجيل الحجز</button>
          </div>
        </div>
        <table><thead><tr><th>المرفق</th><th>النوع</th><th>الجهة / الزائر</th><th>الغرض</th><th>من</th><th>إلى</th></tr></thead>
          <tbody>${(bks || []).map(b => `<tr><td><strong>${esc(b.facility_label)}</strong></td><td>${esc(b.booking_kind)}</td><td>${esc(b.guest_or_entity_name)}</td><td>${esc(b.purpose || '-')}</td><td>${esc(b.start_date)}</td><td>${esc(b.end_date)}</td></tr>`).join('')}</tbody>
        </table>`;
    } else if (view === 'protocols') {
      const { data: prots } = await window.supabaseClient.from('official_protocols').select('*').order('created_at', { ascending: false });
      const rows = (prots || []).map(p => `<tr><td>${esc(p.protocol_code || '-')}</td><td><strong>${esc(p.title)}</strong></td><td>${esc(p.partner_entity)}</td><td>${esc(p.expiry_date || 'مفتوح')}</td></tr>`).join('');
      host.innerHTML = `
        <div style="background:#f8fafc;padding:10px;border-radius:8px;border:1px solid #cbd5e1;margin-bottom:10px;">
          <div class="grid-4">
            <input id="prt-code" placeholder="رقم البروتوكول" style="margin:0;">
            <input id="prt-title" placeholder="موضوع البروتوكول *" style="margin:0;">
            <input id="prt-entity" placeholder="الجهة / المؤسسة الشريكة *" style="margin:0;">
            <input id="prt-exp" type="date" style="margin:0;">
          </div>
          <button type="button" onclick="adminAddOfficialProtocol()" class="action-btn" style="margin-top:6px;">💾 حفظ البروتوكول</button>
        </div>
        <table><thead><tr><th>الكود</th><th>الموضوع</th><th>الجهة</th><th>تاريخ الانتهاء</th></tr></thead><tbody>${rows}</tbody></table>`;
    } else if (view === 'surgery') {
      const { data: ops } = await window.supabaseClient.from('medical_operations').select('*').order('created_at', { ascending: false });
      const rows = (ops || []).map(o => `<tr><td>${esc(o.patient_name)}</td><td>${esc(o.operation_name)}</td><td>${esc(o.surgeon_name || '-')}</td><td>${esc(o.blood_group || '-')}</td><td>${esc(o.scheduled_date || '')}</td></tr>`).join('');
      host.innerHTML = `
        <div style="background:#f8fafc;padding:10px;border-radius:8px;border:1px solid #cbd5e1;margin-bottom:10px;">
          <div class="grid-4">
            <input id="op-patient" placeholder="اسم المريض *" style="margin:0;">
            <input id="op-name" placeholder="العملية الجراحية *" style="margin:0;">
            <input id="op-surgeon" placeholder="الجراح *" style="margin:0;">
            <input id="op-blood" placeholder="فصيلة الدم" style="margin:0;">
          </div>
          <div class="grid-3" style="margin-top:6px;">
            <input id="op-date" type="date" value="${new Date().toISOString().slice(0, 10)}" style="margin:0;">
            <label style="font-size:12px;"><input type="checkbox" id="op-consent" style="width:auto;"> إقرار موافقة</label>
            <button type="button" onclick="adminAddOperation()" class="action-btn" style="margin:0;">🏥 حجز</button>
          </div>
        </div>
        <table><thead><tr><th>المريض</th><th>العملية</th><th>الجراح</th><th>الفصيلة</th><th>الموعد</th></tr></thead><tbody>${rows}</tbody></table>`;
    } else if (view === 'wards') {
      const { data: beds } = await window.supabaseClient.from('medical_ward_beds').select('*').order('ward_type');
      host.innerHTML = `<div class="grid-3" style="gap:10px;">${(beds || []).map(b => `
        <div style="background:${b.is_occupied ? '#fef2f2' : '#ecfdf5'};border:1.5px solid ${b.is_occupied ? '#ef4444' : '#10b981'};border-radius:10px;padding:12px;">
          <strong>${b.ward_type === 'nicu' ? '🧸' : '🩸'} ${esc(b.unit_label)}</strong>
          <div style="margin:6px 0;font-size:12px;font-weight:800;">${b.is_occupied ? `🔴 مشغول: ${esc(b.patient_name || '')}<br><small>خروج متوقع: ${esc(b.expected_discharge_date || '-')}</small>` : '🟢 متاح وجاهز'}</div>
          <button type="button" onclick="adminToggleWardBed('${esc(b.id)}', ${!!b.is_occupied})" class="nav-btn" style="font-size:11px;">${b.is_occupied ? '✅ تسجيل خروج' : '➕ تسكين وتحديد المدة'}</button>
        </div>`).join('')}</div>`;
            } else if (view === 'inventory') {
      const u = window.currentUser || (() => { try { return JSON.parse(sessionStorage.getItem('hf_current_user') || 'null'); } catch (_) { return null; } })();
      const isAdm = u && (['admin', 'super_admin', 'مدير', 'أدمن'].includes(String(u.role || '').toLowerCase().trim()) || String(u.email || '').toLowerCase().trim() === 'alhafiz52025@gmail.com');

      const { data: inv } = await window.supabaseClient.from('medical_inventory').select('*').order('item_name');
      const filteredInv = isAdm ? (inv || []) : (inv || []).filter(i => i.store_type !== 'workshop_materials');
      const storeNames = { pharmacy: '💊 الصيدلية', medical_supplies: '🩺 مستلزمات طبية', workshop_materials: '🧵 المشغل' };
      const rows = filteredInv.map(i => `<tr><td>${esc(storeNames[i.store_type] || i.store_type)}</td><td><strong>${esc(i.item_name)}</strong></td><td>${esc(i.quantity)}</td></tr>`).join('');

      host.innerHTML = `
        <div style="background:#f8fafc;padding:10px;border-radius:8px;border:1px solid #cbd5e1;margin-bottom:10px;">
          <div class="grid-4">
            <select id="inv-store" style="margin:0;">
              <option value="pharmacy">💊 الصيدلية</option>
              <option value="medical_supplies">🩺 مستلزمات طبية</option>
              ${isAdm ? '<option value="workshop_materials">🧵 المشغل</option>' : ''}
            </select>
            <input id="inv-name" placeholder="اسم الصنف / الدواء *" style="margin:0;">
            <input id="inv-qty" type="number" placeholder="الكمية *" style="margin:0;">
            <button type="button" onclick="adminAddMedicalInventory()" class="action-btn" style="margin:0;">➕ إضافة</button>
          </div>
        </div>
        <table><thead><tr><th>المخزن</th><th>الصنف</th><th>الرصيد</th></tr></thead><tbody>${rows}</tbody></table>`;
    } else if (view === 'sterilization') {
      const { data: logs } = await window.supabaseClient
        .from('medical_sterilization_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      const rows = (logs || []).map(l => `
        <tr>
          <td>${esc((l.created_at || '').slice(0, 10))}</td>
          <td><strong>${l.log_type === 'sterilization' ? '🧼 تعقيم آلات وأدوات' : '☣️ تسليم نفايات طبية خطرة'}</strong></td>
          <td>${esc(l.unit_name || '-')}</td>
          <td>${esc(l.weight_or_details || '-')}</td>
        </tr>`).join('') || '<tr><td colspan="4" style="text-align:center;">لا توجد سجلات تعقيم أو نفايات مسجلة بعد.</td></tr>';

      host.innerHTML = `
        <div style="background:#f8fafc; padding:12px; border-radius:10px; border:1px solid #cbd5e1; margin-bottom:12px;">
          <h4 style="margin:0 0 8px; color:#064e3b;">🧼 سجل التعقيم ومكافحة العدوى والنفايات الطبية</h4>
          <div class="grid-4">
            <select id="stz-type" style="margin:0;">
              <option value="sterilization">🧼 دورة تعقيم (أوتوكلاف / آلات)</option>
              <option value="waste">☣️ تسليم نفايات طبية خطرة</option>
            </select>
            <input id="stz-unit" placeholder="القسم (العمليات / العيادات / المعمل)" style="margin:0;">
            <input id="stz-details" placeholder="رقم الدورة / الوزن بالكجم / التفاصيل *" style="margin:0;">
            <button type="button" onclick="adminAddSterilizationLog()" class="action-btn" style="margin:0;">💾 تسجيل الحركة</button>
          </div>
        </div>
        <table>
          <thead><tr><th>التاريخ</th><th>نوع السجل</th><th>القسم</th><th>التفاصيل / الوزن</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`;
    }
  };

  window.checkReceptionNationalId = async function(rawNid) {
    const banner = document.getElementById('reception-family-banner');
    const discSel = document.getElementById('adm-tk-discount');
    const clean = String(rawNid || '').replace(/\D/g, '');
    if (!banner) return;
    if (clean.length < 14) { banner.classList.add('hidden'); LAST_RECEPTION_FAMILY_INFO = null; return; }
    if (typeof window.lookupFamilyEligibilityByNationalId === 'function') {
      const info = await window.lookupFamilyEligibilityByNationalId(clean);
      LAST_RECEPTION_FAMILY_INFO = info;
      banner.classList.remove('hidden');
      if (info && info.found) {
        const stAr = info.isApproved ? 'معتمد بالمؤسسة ✅' : 'مسجل (قيد المراجعة) 🔍';
        banner.style.cssText = 'display:block; margin:8px 0; padding:8px 12px; border-radius:8px; background:#dcfce7; border:1px solid #16a34a; color:#14532d; font-size:12.5px; font-weight:700;';
        banner.innerHTML = `👨‍👩‍👧‍👦 مسجل بقاعدة البيانات: <u>${esc(info.relation)}</u> — أسرة: <strong>${esc(info.headName)}</strong> (ملف: ${esc(info.trackingCode)} | ${stAr}).`;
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
    const netInp = document.getElementById('adm-tk-net-fee');
    if (netInp) netInp.value = Math.max(0, Math.round((base - (base * pct / 100)) * 100) / 100);
  };

  window.adminCreateMedicalTicket = async function() {
    const name = (document.getElementById('adm-tk-name')?.value || '').trim();
    const nid = (document.getElementById('adm-tk-nid')?.value || '').trim();
    const phone = (document.getElementById('adm-tk-phone')?.value || '').trim();
    const unit = document.getElementById('adm-tk-unit')?.value || 'clinic';
    const spec = (document.getElementById('adm-tk-spec')?.value || '').trim();
if (!name || !phone || !spec) return alert('⚠️ أدخل اسم المريض، رقم الهاتف، والتخصص أو الفحص المطلوب.');
    const baseFee = Number(document.getElementById('adm-tk-base-fee')?.value || 0);
    const discPct = Number(document.getElementById('adm-tk-discount')?.value || 0);
    const netFee = Number(document.getElementById('adm-tk-net-fee')?.value || 0);
    if (!name || !phone) return alert('⚠️ أدخل اسم المريض ورقم الهاتف.');

    const code = 'MED-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    const today = new Date().toISOString().slice(0, 10);
    const clinicBase = spec.split('—')[0].trim();
    let qQuery = window.supabaseClient
      .from('medical_tickets')
      .select('queue_number')
      .eq('visit_date', today)
      .eq('unit_type', unit);
    if (clinicBase) {
      qQuery = qQuery.ilike('specialty_or_service', `${clinicBase}%`);
    }
    const { data: maxQRow } = await qQuery
      .order('queue_number', { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextQ = (Number(maxQRow?.queue_number) || 0) + 1;
    const famRelation = (LAST_RECEPTION_FAMILY_INFO && LAST_RECEPTION_FAMILY_INFO.found)
      ? `${LAST_RECEPTION_FAMILY_INFO.relation} — أسرة: ${LAST_RECEPTION_FAMILY_INFO.headName} (${LAST_RECEPTION_FAMILY_INFO.trackingCode})` : '';

    const { data: inserted, error } = await window.supabaseClient.from('medical_tickets').insert([{
      ticket_code: code, patient_name: name, national_id: nid, phone, unit_type: unit,
      specialty_or_service: spec, is_exempt_case: discPct === 100, fee_amount: netFee,
      payment_status: discPct === 100 ? 'exempt' : 'paid', visit_date: today, queue_number: nextQ,
      status: 'waiting', vitals_json: { base_fee: baseFee, discount_pct: discPct, family_relation: famRelation }
    }]).select().single();
    if (error) return alert('❌ تعذر الإصدار: ' + error.message);
    LAST_RECEPTION_FAMILY_INFO = null;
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
      body.innerHTML = `<h4 style="color:#064e3b;margin-top:0;">1️⃣ التمريض والفرز — ${esc(tk.patient_name)}</h4>
        <div class="grid-4"><div><label>الضغط:</label><input id="tr-bp" value="${esc(v.bp || '')}"></div><div><label>السكر:</label><input id="tr-sugar" value="${esc(v.sugar || '')}"></div><div><label>الحرارة:</label><input id="tr-temp" value="${esc(v.temp || '')}"></div><div><label>الوزن:</label><input id="tr-weight" value="${esc(v.weight || '')}"></div></div>
        <label style="color:#b91c1c;font-weight:800;">⚠️ تنبيه الحساسية والأمراض المزمنة:</label><input id="tr-allergy" value="${esc(v.allergy || '')}">
        <button type="button" onclick="saveMedicalTriage('${esc(tk.id)}')" class="action-btn" style="width:100%;margin-top:8px;">✅ حفظ وتحويل للعيادة</button>`;
    } else if (stage === 'clinic') {
      const { data: phItems } = await window.supabaseClient.from('medical_inventory').select('*').eq('store_type', 'pharmacy');
      window.CURRENT_PHARMACY_STOCK = phItems || [];
      window.CURRENT_RX_LIST = Array.isArray(tk.prescription_json) ? [...tk.prescription_json] : [];
      const drugsList = window.MEDICAL_DRUGS_CATALOG || [];
      const labsAndRad = [...(window.MEDICAL_LAB_TESTS || []), ...(window.MEDICAL_RADIOLOGY_TESTS || [])];
      body.innerHTML = `<h4 style="color:#064e3b;margin:0 0 6px;">2️⃣ عيادة الطبيب (${esc(staffName)})</h4>
        <div style="background:#f0fdf4;border:1px solid #86efac;padding:8px;border-radius:8px;font-size:12px;margin-bottom:8px;">
          <strong>🩺 الفرز:</strong> ضغط: <b>${esc(v.bp || '-')}</b> | سكر: <b>${esc(v.sugar || '-')}</b> | حرارة: <b>${esc(v.temp || '-')}</b> | وزن: <b>${esc(v.weight || '-')}</b>
          ${v.allergy ? `<div style="color:#b91c1c;font-weight:800;">🚨 تنبيه: ${esc(v.allergy)}</div>` : ''}
          ${tk.lab_rad_results ? `<div style="color:#0369a1;font-weight:700;">🔬 نتائج: ${esc(tk.lab_rad_results)}</div>` : ''}
        </div>
        <label>التشخيص الطبي *</label><input id="cl-diag" value="${esc(tk.diagnosis || '')}">
        <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:10px;border-radius:8px;margin:8px 0;">
          <strong>💊 الروشتة الإلكترونية:</strong>
          <input list="dl-drugs-catalog" id="rx-drug-input" placeholder="اكتب أول حروف الدواء..." oninput="checkDrugStockAndAlternatives(this.value)" style="margin:6px 0;">
          <datalist id="dl-drugs-catalog">${drugsList.map(d => `<option value="${esc(d.trade)} — ${esc(d.ar)} (${esc(d.active)})"></option>`).join('')}</datalist>
          <div id="rx-stock-indicator" style="font-size:12px;margin-bottom:6px;"></div>
          <div class="grid-3"><input id="rx-qty" value="1 علبة" style="margin:0;"><input list="dl-dosages" id="rx-dose" placeholder="الجرعة *" style="margin:0;"><input list="dl-durations" id="rx-dur" value="5 أيام" style="margin:0;"></div>
          <datalist id="dl-dosages">${(window.RX_QUICK_DOSAGES || []).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
          <datalist id="dl-durations">${(window.RX_QUICK_DURATIONS || []).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
          <button type="button" onclick="addDrugToCurrentRx()" class="nav-btn btn-primary" style="margin-top:6px;">➕ إضافة للروشتة</button>
          <div id="rx-items-preview" style="margin-top:8px;"></div>
        </div>
        <label>🔬 طلب تحاليل أو أشعة:</label><input list="dl-labs-rad" id="cl-lab-req" value="${esc(tk.referred_to_unit || '')}">
        <datalist id="dl-labs-rad">${labsAndRad.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button type="button" onclick="saveMedicalClinicDecision('${esc(tk.id)}', 'lab_rad')" class="action-btn" style="background:#0284c7;flex:1;">🔬 تحويل للمعمل/الأشعة</button>
          <button type="button" onclick="saveMedicalClinicDecision('${esc(tk.id)}', 'pharmacy')" class="action-btn" style="background:#047857;flex:1;">💊 اعتماد وتحويل للصيدلية</button>
        </div>`;
      window.renderCurrentRxPreview();
    } else if (stage === 'lab') {
      body.innerHTML = `<h4 style="color:#0369a1;margin-top:0;">3️⃣ المعمل والأشعة — ${esc(tk.patient_name)}</h4>
        <p style="font-size:12px;"><strong>المطلوب:</strong> ${esc(tk.referred_to_unit || tk.specialty_or_service || '')}</p>
        <textarea id="lab-res-text" rows="4">${esc(tk.lab_rad_results || '')}</textarea>
        <button type="button" onclick="saveMedicalLabResults('${esc(tk.id)}')" class="action-btn" style="width:100%;background:#0284c7;margin-top:8px;">✅ حفظ النتائج وإعادة للطبيب</button>`;
    } else if (stage === 'pharmacy') {
      const rx = Array.isArray(tk.prescription_json) ? tk.prescription_json : [];
      const rows = rx.length ? rx.map(r => `<tr><td>${esc(r.drug)}</td><td>${esc(r.qty)}</td><td>${esc(r.dose)}</td><td>${esc(r.dur)}</td></tr>`).join('') : '<tr><td colspan="4">لا يوجد</td></tr>';
      body.innerHTML = `<h4 style="color:#064e3b;margin-top:0;">4️⃣ الصيدلية الداخلية — ${esc(tk.ticket_code)}</h4>
        <table><thead><tr><th>الدواء</th><th>العدد</th><th>الجرعة</th><th>المدة</th></tr></thead><tbody>${rows}</tbody></table>
        <button type="button" onclick="dispenseMedicalPharmacy('${esc(tk.id)}')" class="action-btn" style="width:100%;margin-top:10px;">💊 صرف وخصم من المخزن</button>`;
    }
    modal.classList.remove('hidden');
  };

  window.selectAlternativeDrug = function(idx) {
    const alt = (window.CURRENT_ALT_DRUGS || [])[idx];
    const inp = document.getElementById('rx-drug-input');
    if (alt && inp) {
      inp.value = alt.item_name;
      window.checkDrugStockAndAlternatives(alt.item_name);
    }
  };

  window.checkDrugStockAndAlternatives = function(rawVal) {
    const ind = document.getElementById('rx-stock-indicator');
    if (!ind) return;
    const q = String(rawVal || '').trim().toLowerCase();
    if (q.length < 2) { ind.innerHTML = ''; return; }
    const stock = window.CURRENT_PHARMACY_STOCK || [];
    const catalog = window.MEDICAL_DRUGS_CATALOG || [];
    const tradeName = q.split('—')[0].trim();
    const matched = stock.find(s => String(s.item_name || '').toLowerCase().includes(tradeName) && Number(s.quantity) > 0);
    if (matched) {
      ind.innerHTML = `<span style="color:#166534;font-weight:800;">🟢 متوفر بالصيدلية (الرصيد: ${esc(matched.quantity)})</span>`;
      return;
    }
    const catItem = catalog.find(d => q.includes(d.trade.toLowerCase()) || q.includes(d.ar.toLowerCase()));
    let altHtml = '';
    if (catItem && catItem.active) {
      const same = catalog.filter(d => d.active === catItem.active && d.trade !== catItem.trade);
      const alts = stock.filter(s => Number(s.quantity) > 0 && same.some(a => String(s.item_name || '').toLowerCase().includes(a.trade.toLowerCase())));
      window.CURRENT_ALT_DRUGS = alts;
      if (alts.length > 0) {
        altHtml = `<div style="margin-top:4px;background:#ecfdf5;padding:6px;border-radius:6px;border:1px solid #6ee7b7;"><strong>💡 بدائل متوفرة (${esc(catItem.active)}):</strong> ${alts.map((a, idx) => `<button type="button" onclick="selectAlternativeDrug(${idx})" class="nav-btn" style="font-size:11px;background:#047857;color:#fff;">${esc(a.item_name)}</button>`).join(' ')}</div>`;
      }
    }
    ind.innerHTML = `<span style="color:#b91c1c;font-weight:800;">🔴 غير متوفر بالصيدلية (يمكن شراؤه من الخارج أو اختيار بديل):</span>${altHtml}`;
  };

  window.addDrugToCurrentRx = function() {
    const drug = (document.getElementById('rx-drug-input')?.value || '').trim();
    const qty = (document.getElementById('rx-qty')?.value || '').trim() || '1 علبة';
    const dose = (document.getElementById('rx-dose')?.value || '').trim() || 'قرص كل 12 ساعة';
    const dur = (document.getElementById('rx-dur')?.value || '').trim() || '5 أيام';
    if (!drug) return alert('⚠️ اختر الدواء أولاً.');
    window.CURRENT_RX_LIST = window.CURRENT_RX_LIST || [];
    window.CURRENT_RX_LIST.push({ drug, qty, dose, dur });
    document.getElementById('rx-drug-input').value = '';
    window.renderCurrentRxPreview();
  };

  window.renderCurrentRxPreview = function() {
    const box = document.getElementById('rx-items-preview');
    if (!box) return;
    const list = window.CURRENT_RX_LIST || [];
    if (!list.length) { box.innerHTML = '<small>لا توجد أدوية مضافة بعد.</small>'; return; }
    box.innerHTML = `<table><thead><tr><th>الدواء</th><th>الكمية</th><th>الجرعة</th><th>المدة</th><th>حذف</th></tr></thead><tbody>${list.map((r, i) => `<tr><td>${esc(r.drug)}</td><td>${esc(r.qty)}</td><td>${esc(r.dose)}</td><td>${esc(r.dur)}</td><td><button type="button" onclick="window.CURRENT_RX_LIST.splice(${i},1);renderCurrentRxPreview();">✕</button></td></tr>`).join('')}</tbody></table>`;
  };

  window.saveMedicalTriage = async function(id) {
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('vitals_json').eq('id', id).single();
    const nextV = { ...(tk?.vitals_json || {}), bp: document.getElementById('tr-bp')?.value || '', sugar: document.getElementById('tr-sugar')?.value || '', temp: document.getElementById('tr-temp')?.value || '', weight: document.getElementById('tr-weight')?.value || '', allergy: document.getElementById('tr-allergy')?.value || '' };
    await window.supabaseClient.from('medical_tickets').update({ vitals_json: nextV, status: 'in_clinic' }).eq('id', id);
    document.getElementById('policy-modal')?.classList.add('hidden');
    window.switchMedicalSubView('tickets');
  };

  window.saveMedicalClinicDecision = async function(id, nextStatus) {
    const docName = (window.currentUser && window.currentUser.name) ? window.currentUser.name : 'طبيب المجمع';
    await window.supabaseClient.from('medical_tickets').update({ diagnosis: document.getElementById('cl-diag')?.value || '', prescription_json: window.CURRENT_RX_LIST || [], referred_to_unit: document.getElementById('cl-lab-req')?.value || '', doctor_name: docName, status: nextStatus }).eq('id', id);
    document.getElementById('policy-modal')?.classList.add('hidden');
    window.switchMedicalSubView('tickets');
  };

  window.saveMedicalLabResults = async function(id) {
    const txt = (document.getElementById('lab-res-text')?.value || '').trim();
    if (!txt) return alert('⚠️ أدخل النتائج.');
    const tech = (window.currentUser && window.currentUser.name) ? window.currentUser.name : 'أخصائي المعمل والأشعة';
    await window.supabaseClient.from('medical_tickets').update({ lab_rad_results: txt, lab_rad_file_url: tech, status: 'return_to_clinic' }).eq('id', id);
    document.getElementById('policy-modal')?.classList.add('hidden');
    window.switchMedicalSubView('tickets');
  };

  window.dispenseMedicalPharmacy = async function(id) {
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', id).single();
    const rx = Array.isArray(tk?.prescription_json) ? tk.prescription_json : [];
    const { data: stock } = await window.supabaseClient.from('medical_inventory').select('*').eq('store_type', 'pharmacy');
    for (const r of rx) {
      const d = String(r.drug || '').split('—')[0].trim().toLowerCase();
      const hit = (stock || []).find(s => String(s.item_name || '').toLowerCase().includes(d) && Number(s.quantity) > 0);
      if (hit) await window.supabaseClient.from('medical_inventory').update({ quantity: Math.max(0, Number(hit.quantity) - 1) }).eq('id', hit.id);
    }
    await window.supabaseClient.from('medical_tickets').update({ pharmacy_dispensed: true, status: 'completed' }).eq('id', id);
    document.getElementById('policy-modal')?.classList.add('hidden');
    window.switchMedicalSubView('tickets');
  };

  window.openConsentFormsMenu = function(ticketId) {
    const modal = document.getElementById('policy-modal');
    const body = document.getElementById('policy-modal-body');
    if (!modal || !body) return;
    const safeId = esc(ticketId);
    body.innerHTML = `
      <h4 style="color:#991b1b;margin-top:0;">⚖️ اختر نموذج الإقرار الطبي والقانوني للطباعة والتوقيع:</h4>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button type="button" onclick="printLegalConsentForm('${safeId}','surgery')" class="action-btn">🏥 1. إقرار موافقة مستنيرة على عملية جراحية وتخدير</button>
        <button type="button" onclick="printLegalConsentForm('${safeId}','nicu')" class="action-btn" style="background:#0284c7;">🧸 2. إقرار دخول حضّانة الأطفال المبتسرين</button>
        <button type="button" onclick="printLegalConsentForm('${safeId}','dialysis')" class="action-btn" style="background:#0f766e;">🩸 3. إقرار الموافقة على جلسات الغسيل الكلوي</button>
        <button type="button" onclick="printLegalConsentForm('${safeId}','physio')" class="action-btn" style="background:#4338ca;">🦴 4. إقرار جلسات العلاج الطبيعي والتأهيل</button>
        <button type="button" onclick="printLegalConsentForm('${safeId}','ama')" class="action-btn" style="background:#991b1b;">⚠️ 5. إقرار خروج على مسؤولية المريض / عدم الالتزام بالتعليمات</button>
      </div>`;
    modal.classList.remove('hidden');
  };

  const LEGAL_DISCLAIMER_FOOTER = '<div style="margin-top:12px;padding:7px 10px;border:1px solid #991b1b;background:#fef2f2;color:#7f1d1d;font-size:11px;font-weight:700;border-radius:6px;">تنويه قانوني: يلتزم المجمع الطبي بتقديم الرعاية وفق الأصول الطبية المرخصة، ولا يقع على المجمع أو طاقمه الطبي أدنى مسؤولية في حالة عدم التزام المريض أو ذويه بالتعليمات الطبية أو مواعيد المتابعة أو إخفاء التاريخ المرضي أو الحساسية الدوائية.</div>';

  window.printLegalConsentForm = async function(ticketId, kind) {
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', ticketId).single();
    if (!tk) return;
    const cfg = typeof window.getFoundationSettings === 'function' ? await window.getFoundationSettings() : {};
    const titles = {
      surgery: 'إقرار موافقة مستنيرة على إجراء عملية جراحية وتخدير',
      nicu: 'إقرار دخول حضّانة الأطفال المبتسرين والرعاية المركزة',
      dialysis: 'إقرار الموافقة على جلسات الغسيل الكلوي المنتظمة',
      physio: 'إقرار جلسات العلاج الطبيعي والتأهيل الحركي',
      ama: 'إقرار خروج على مسؤولية المريض / عدم الالتزام بالتعليمات الطبية'
    };
    const bodyHtml = `<h3 style="text-align:center;text-decoration:underline;margin:10px 0;">⚖️ ${titles[kind] || titles.surgery}</h3>
      <table><tr><th>اسم المريض / الطفل</th><td><strong>${esc(tk.patient_name)}</strong></td><th>الرقم القومي</th><td>${esc(tk.national_id || '-')}</td></tr>
      <tr><th>رقم التذكرة</th><td>${esc(tk.ticket_code)}</td><th>التاريخ</th><td>${new Date().toLocaleDateString('ar-EG')}</td></tr></table>
      <div style="border:1px solid #334155;padding:12px;border-radius:8px;line-height:1.9;font-size:13px;margin:10px 0;">
        أقر أنا الموقع أدناه بصفتي (المريض نفسه / ولي الأمر الشرعي / المفوض قانوناً) بأنني اطّلعت على كافة التفاصيل الطبية وخطة العلاج والتدخل المطلوب، وأوافق بمحض إرادتي الحرة على تلقي الخدمة الطبية بالمجمع الطبي التابع لمؤسسة الحافظ للتنمية والخدمات، وأتعهد بالالتزام الكامل بجميع التعليمات الطبية ومواعيد المتابعة، كما أقر بأن المجمع الطبي وطاقمه الطبي لا يقع عليهم أدنى مسؤولية قانونية أو طبية في حال عدم الالتزام بالتعليمات أو مغادرة المجمع على مسؤوليتي الشخصية.
      </div>${LEGAL_DISCLAIMER_FOOTER}
      <div style="display:flex;justify-content:space-between;margin-top:26px;font-weight:700;font-size:12.5px;">
        <div>توقيع المريض / ولي الأمر: ........................<br>الرقم القومي للموقع: ..............................</div>
        <div>اعتماد الطبيب / مدير الوحدة: ........................</div>
      </div>`;
    const headerHtml = typeof window.getOfficialHeaderHtml === 'function' ? window.getOfficialHeaderHtml(cfg) : '';
    const footerHtml = typeof window.getOfficialFooterHtml === 'function' ? window.getOfficialFooterHtml(cfg) : '';
    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>${titles[kind]}</title><style>@page{size:A4;margin:14mm;}body{font-family:'Segoe UI',Tahoma,Arial;direction:rtl;margin:0;color:#0f172a;}.box{border:1px solid #cbd5e1;padding:18px 20px 46px;min-height:calc(100vh - 40px);box-sizing:border-box;position:relative;}.official-print-footer{position:fixed;bottom:14mm;left:14mm;right:14mm;}table{width:100%;border-collapse:collapse;margin:8px 0;font-size:12px;}th,td{border:1px solid #334155;padding:6px 8px;text-align:right;}th{background:#064e3b;color:#fff;}</style></head><body><div class="box">${headerHtml}${bodyHtml}${footerHtml}</div><script>window.onload=function(){window.print();};<\/script></body></html>`;
    const w = window.open('', '_blank', 'width=950,height=1000');
    if (w) { w.document.open(); w.document.write(html); w.document.close(); }
  };

  window.printOfficialMedicalDoc = async function(ticketId, docKind) {
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', ticketId).single();
    if (!tk) return;
    const cfg = typeof window.getFoundationSettings === 'function' ? await window.getFoundationSettings() : {};
    const v = tk.vitals_json || {};
    const rx = Array.isArray(tk.prescription_json) ? tk.prescription_json : [];
    const curStaff = (window.currentUser && window.currentUser.name) ? window.currentUser.name : '';
    const docName = tk.doctor_name || curStaff || 'الطبيب المعالج';
    const labName = tk.lab_rad_file_url || curStaff || 'أخصائي المعمل والأشعة';

    let bodyHtml = '';
    if (docKind === 'ticket') {
      const disc = Number(v.discount_pct || (tk.is_exempt_case ? 100 : 0));
      bodyHtml = `<h3 style="text-align:center;text-decoration:underline;margin:8px 0;">🎫 تذكرة كشف / خدمة طبية وإيصال سداد</h3>
        <table><tr><th>رقم التذكرة</th><td><strong>${esc(tk.ticket_code)}</strong></td><th>رقم الدور</th><td><strong>(${esc(tk.queue_number)})</strong></td></tr>
        <tr><th>اسم المريض</th><td>${esc(tk.patient_name)}</td><th>الرقم القومي</th><td>${esc(tk.national_id || '-')}</td></tr>
        <tr><th>القسم / التخصص</th><td>${esc(tk.specialty_or_service || '')}</td><th>التاريخ</th><td>${esc(tk.visit_date || '')}</td></tr>
        <tr><th>الرسوم الأساسية</th><td>${esc(v.base_fee ?? tk.fee_amount)} ج.م</td><th>نسبة الإعفاء / الخصم</th><td><strong>${esc(disc)}%</strong></td></tr>
        <tr><th>الصافي المسدد</th><td colspan="3"><strong>${esc(tk.fee_amount)} جنيه مصري</strong> ${v.family_relation ? `(${esc(v.family_relation)})` : ''}</td></tr></table>${LEGAL_DISCLAIMER_FOOTER}`;
    } else if (docKind === 'rx') {
      const rxRows = rx.length ? rx.map((r, i) => `<tr><td>${i + 1}</td><td><strong>${esc(r.drug)}</strong></td><td>${esc(r.qty)}</td><td>${esc(r.dose)}</td><td>${esc(r.dur)}</td></tr>`).join('') : '<tr><td colspan="5">لا يوجد</td></tr>';
      bodyHtml = `<div style="background:#f0fdf4;border:1px solid #047857;border-radius:8px;padding:8px 12px;margin:8px 0;display:flex;justify-content:space-between;">
        <div><strong style="font-size:15px;color:#064e3b;">🩺 د. ${esc(docName)}</strong><br><small>${esc(tk.specialty_or_service || 'عيادات المجمع الطبي')}</small></div>
        <div style="text-align:left;font-size:12px;">تذكرة: <strong>${esc(tk.ticket_code)}</strong><br>التاريخ: ${esc(tk.visit_date || '')}</div></div>
        <table><tr><th>اسم المريض</th><td>${esc(tk.patient_name)}</td><th>الرقم القومي</th><td>${esc(tk.national_id || '-')}</td></tr>
        <tr><th>العلامات الحيوية</th><td colspan="3">الضغط: ${esc(v.bp || '-')} | السكر: ${esc(v.sugar || '-')} | الحرارة: ${esc(v.temp || '-')} | الوزن: ${esc(v.weight || '-')} كجم</td></tr>
        <tr><th>التشخيص الطبي</th><td colspan="3"><strong>${esc(tk.diagnosis || '-')}</strong></td></tr></table>
        <h4>℞ العلاج الموصوف:</h4><table><thead><tr><th>م</th><th>الدواء</th><th>العدد</th><th>الجرعة</th><th>المدة</th></tr></thead><tbody>${rxRows}</tbody></table>
        ${LEGAL_DISCLAIMER_FOOTER}<p style="margin-top:16px;text-align:left;"><strong>توقيع وختم الطبيب المعالج: ..............................</strong></p>`;
    } else if (docKind === 'lab') {
      bodyHtml = `<div style="background:#eff6ff;border:1px solid #0284c7;border-radius:8px;padding:8px 12px;margin:8px 0;display:flex;justify-content:space-between;">
        <div><strong style="font-size:15px;color:#0369a1;">🔬 معمل التحاليل الطبية ومركز الأشعة</strong><br><small>المسؤول الفني: ${esc(labName)}</small></div>
        <div style="text-align:left;font-size:12px;">تذكرة: <strong>${esc(tk.ticket_code)}</strong><br>التاريخ: ${esc(tk.visit_date || '')}</div></div>
        <table><tr><th>اسم المريض</th><td>${esc(tk.patient_name)}</td><th>الرقم القومي</th><td>${esc(tk.national_id || '-')}</td></tr>
        <tr><th>الفحص المطلوب</th><td colspan="3">${esc(tk.referred_to_unit || tk.specialty_or_service || '')}</td></tr>
        <tr><th>النتيجة والتقرير الطبي</th><td colspan="3"><strong>${esc(tk.lab_rad_results || 'قيد الفحص')}</strong></td></tr></table>
        ${LEGAL_DISCLAIMER_FOOTER}<p style="margin-top:16px;text-align:left;"><strong>توقيع وختم أخصائي المعمل / الأشعة: ..............................</strong></p>`;
    } else {
      bodyHtml = `<h3 style="text-align:center;text-decoration:underline;margin:8px 0;">📄 بطاقة السجل الطبي الشامل للمريض</h3>
        <table><tr><th>اسم المريض</th><td><strong>${esc(tk.patient_name)}</strong></td><th>كود التذكرة</th><td>${esc(tk.ticket_code)}</td></tr>
        <tr><th>الرقم القومي</th><td>${esc(tk.national_id || '-')}</td><th>ربط الأسرة</th><td>${esc(v.family_relation || 'غير مربوط بأسرة')}</td></tr>
        <tr><th>العلامات الحيوية</th><td colspan="3">ضغط: ${esc(v.bp || '-')} | سكر: ${esc(v.sugar || '-')} | حرارة: ${esc(v.temp || '-')} | وزن: ${esc(v.weight || '-')} | حساسية: ${esc(v.allergy || 'لا يوجد')}</td></tr>
        <tr><th>التشخيص والطبيب</th><td colspan="3">${esc(tk.diagnosis || '-')} (د. ${esc(docName)})</td></tr>
        <tr><th>التحاليل والأشعة</th><td colspan="3">${esc(tk.lab_rad_results || 'لا يوجد')}</td></tr>
        <tr><th>الأدوية المنصرفة</th><td colspan="3">${rx.map(r => `${esc(r.drug)} (${esc(r.qty)} - ${esc(r.dose)})`).join(' | ') || 'لا يوجد'}</td></tr>
        <tr><th>التسوية المالية</th><td colspan="3">الرسوم: ${esc(v.base_fee ?? tk.fee_amount)} ج.م | الخصم: ${esc(v.discount_pct || 0)}% | الصافي المسدد: <strong>${esc(tk.fee_amount)} ج.م</strong></td></tr></table>${LEGAL_DISCLAIMER_FOOTER}`;
    }
    const headerHtml = typeof window.getOfficialHeaderHtml === 'function' ? window.getOfficialHeaderHtml(cfg) : '';
    const footerHtml = typeof window.getOfficialFooterHtml === 'function' ? window.getOfficialFooterHtml(cfg) : '';
    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>${esc(tk.ticket_code)}</title><style>@page{size:A4;margin:14mm;}body{font-family:'Segoe UI',Tahoma,Arial;direction:rtl;margin:0;color:#0f172a;}.box{border:1px solid #cbd5e1;padding:18px 20px 46px;min-height:calc(100vh - 40px);box-sizing:border-box;position:relative;}.official-print-footer{position:fixed;bottom:14mm;left:14mm;right:14mm;}table{width:100%;border-collapse:collapse;margin:8px 0;font-size:12px;}th,td{border:1px solid #334155;padding:6px 8px;text-align:right;}th{background:#064e3b;color:#fff;}</style></head><body><div class="box">${headerHtml}${bodyHtml}${footerHtml}</div><script>window.onload=function(){window.print();};<\/script></body></html>`;
    const w = window.open('', '_blank', 'width=950,height=1000');
    if (w) { w.document.open(); w.document.write(html); w.document.close(); }
  };

  window.printDailyShiftClosing = async function() {
    const today = new Date().toISOString().slice(0, 10);
    const { data: tks } = await window.supabaseClient.from('medical_tickets').select('*').eq('visit_date', today);
    const list = tks || [];
    const totalCollected = list.reduce((acc, t) => acc + Number(t.fee_amount || 0), 0);
    const exemptCount = list.filter(t => t.is_exempt_case).length;
    alert(`🧾 تقرير تقفيل الوردية اليومي (${today}):\n• إجمالي التذاكر الصادرة: ${list.length}\n• حالات الإعفاء الكامل (100%): ${exemptCount}\n• صافي النقدية المحصّلة بالخزينة: ${totalCollected} جنيه مصري`);
  };

  window.adminAddHospitalityBooking = async function() {
    const facSel = document.getElementById('hosp-fac');
    const guest = (document.getElementById('hosp-guest')?.value || '').trim();
    if (!guest) return alert('⚠️ أدخل اسم الزائر أو الجهة.');
    await window.supabaseClient.from('hospitality_bookings').insert([{ facility_type: facSel?.value || 'meeting_hall', facility_label: facSel?.options[facSel.selectedIndex]?.text || 'قاعة الاجتماعات', booking_kind: document.getElementById('hosp-kind')?.value || 'official_visit', guest_or_entity_name: guest, purpose: document.getElementById('hosp-purpose')?.value || '', start_date: document.getElementById('hosp-start')?.value, end_date: document.getElementById('hosp-end')?.value }]);
    window.switchMedicalSubView('hospitality');
  };

  window.adminAddOfficialProtocol = async function() {
    const title = (document.getElementById('prt-title')?.value || '').trim();
    const entity = (document.getElementById('prt-entity')?.value || '').trim();
    if (!title || !entity) return alert('⚠️ أدخل موضوع البروتوكول والجهة.');
    await window.supabaseClient.from('official_protocols').insert([{ protocol_code: document.getElementById('prt-code')?.value || '', title, partner_entity: entity, expiry_date: document.getElementById('prt-exp')?.value || null }]);
    window.switchMedicalSubView('protocols');
  };

  window.adminAddOperation = async function() {
    const patient = (document.getElementById('op-patient')?.value || '').trim();
    const opName = (document.getElementById('op-name')?.value || '').trim();
    if (!patient || !opName) return alert('⚠️ أدخل اسم المريض واسم العملية.');
    await window.supabaseClient.from('medical_operations').insert([{ patient_name: patient, operation_name: opName, surgeon_name: document.getElementById('op-surgeon')?.value || '', blood_group: document.getElementById('op-blood')?.value || '', scheduled_date: document.getElementById('op-date')?.value, consent_signed: !!document.getElementById('op-consent')?.checked }]);
    window.switchMedicalSubView('surgery');
  };

  window.adminToggleWardBed = async function(id, occ) {
    if (occ) {
      if (!confirm('تأكيد تسجيل خروج الحالة وإتاحة الوحدة؟')) return;
      await window.supabaseClient.from('medical_ward_beds').update({ is_occupied: false, patient_name: '', expected_discharge_date: null }).eq('id', id);
    } else {
      const pName = prompt('أدخل اسم المريض أو الطفل المبتسر:');
      if (!pName) return;
      const days = Number(prompt('عدد الأيام / الجلسات المتوقعة للإقامة (لحساب موعد الإتاحة للجمهور):', '5') || 5);
      const expDate = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
      await window.supabaseClient.from('medical_ward_beds').update({ is_occupied: true, patient_name: pName, admission_date: new Date().toISOString().slice(0, 10), expected_discharge_date: expDate, planned_days_or_sessions: days }).eq('id', id);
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
    await window.supabaseClient.from('medical_sterilization_logs').insert([{ log_type: document.getElementById('stz-type')?.value || 'sterilization', unit_name: document.getElementById('stz-unit')?.value || 'العمليات', weight_or_details: document.getElementById('stz-details')?.value || '' }]);
    window.switchMedicalSubView('sterilization');
  };

  window.renderAdminPayrollTab = async function() {
    const box = document.getElementById('admin-tab-payroll');
    if (!box || !window.supabaseClient) return;
    const { data: staff } = await window.supabaseClient.from('staff_payroll_profiles').select('*').order('created_at', { ascending: false });
    const curMonth = new Date().toISOString().slice(0, 7);
    const { data: sheets } = await window.supabaseClient.from('payroll_monthly_sheets').select('*').eq('month_year', curMonth);
    const labels = { monthly: 'أجر شهري', percentage: 'نسبة', volunteer: 'تطوع بدون أجر', mixed: 'أساسي + نسبة' };
    const staffList = staff || [];
    const rowsHtml = (sheets && sheets.length)
      ? sheets.map(s => `<tr><td><strong>${esc(s.staff_name)}</strong><br><small>${esc(s.job_title || '')}</small></td><td>${esc(labels[s.contract_type] || s.contract_type)}</td><td>${Number(s.base_salary) + Number(s.allowances)} ج.م</td><td>${esc(s.social_ins_worker)} ج.م</td><td>${esc(s.income_tax)} ج.م</td><td><strong style="color:#047857;">${esc(s.net_payable)} ج.م</strong></td><td><small>${esc(s.payout_method || '')}: ${esc(s.account_or_wallet_no || '-')}</small></td></tr>`).join('')
      : staffList.map(st => `<tr><td><strong>${esc(st.staff_name)}</strong><br><small>${esc(st.job_title)}</small></td><td>${esc(labels[st.contract_type] || st.contract_type)}</td><td>${Number(st.base_salary) + Number(st.allowances)} ج.م</td><td>${st.insured_salary > 0 ? Math.round(st.insured_salary * 0.11) + ' ج.م' : 'غير مؤمن'}</td><td>تُحسب عند التوليد</td><td>—</td><td><small>${esc(st.bank_name || '')} (${esc(st.account_or_wallet_no || '-')})</small></td></tr>`).join('');

    box.innerHTML = `<div class="card" style="border-top:4px solid #1e3a8a;">
      <h3 style="margin:0 0 10px;color:#1e3a8a;">💳 الموارد البشرية والرواتب والأجور والتأمينات (طبقاً للقانون المصري)</h3>
      <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:12px;margin-bottom:14px;">
        <div class="grid-4"><input id="pr-name" placeholder="الاسم الكامل *" style="margin:0;"><input id="pr-job" placeholder="المسمى الوظيفي *" style="margin:0;"><select id="pr-dept" style="margin:0;"><option>إدارة المؤسسة</option><option>العيادات</option><option>العلاج الطبيعي</option><option>الصيدلية</option><option>المعمل والأشعة</option><option>العمليات</option><option>الغسيل الكلوي</option><option>الحضّانات</option><option>المشغل</option></select><select id="pr-contract" style="margin:0;"><option value="monthly">أجر شهري ثابت</option><option value="percentage">نسبة</option><option value="volunteer">تطوع بدون أجر</option><option value="mixed">أساسي + نسبة</option></select></div>
        <div class="grid-4" style="margin-top:8px;"><input id="pr-base" type="number" placeholder="الأساسي" value="0" style="margin:0;"><input id="pr-allow" type="number" placeholder="البدلات" value="0" style="margin:0;"><input id="pr-pct" type="number" placeholder="النسبة %" value="0" style="margin:0;"><input id="pr-ins-sal" type="number" placeholder="الأجر التأميني" value="0" style="margin:0;"></div>
        <div class="grid-4" style="margin-top:8px;"><select id="pr-payout" style="margin:0;"><option value="wallet">📱 محفظة</option><option value="instapay">⚡ InstaPay</option><option value="bank">🏦 حساب بنكي</option><option value="cash">💵 نقدي</option></select><input id="pr-bank" placeholder="اسم البنك / المحفظة" style="margin:0;"><input id="pr-acc" placeholder="رقم الحساب / المحفظة *" style="margin:0;"><button type="button" onclick="adminSaveStaffPayrollProfile()" class="action-btn" style="margin:0;background:#1e3a8a;">💾 حفظ</button></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><h4 style="margin:0;color:#064e3b;">📋 مسير الرواتب (${curMonth})</h4><button type="button" onclick="adminGenerateMonthlyPayroll('${curMonth}')" class="action-btn">⚙️ احتساب وتوليد المسير (تأمينات 11% + ضرائب)</button></div>
      <div style="overflow-x:auto;"><table><thead><tr><th>الاسم والوظيفة</th><th>التعاقد</th><th>الأساسي والبدلات</th><th>تأمينات (11%)</th><th>ضريبة</th><th>الصافي</th><th>بيانات التحويل</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>
    </div>`;
  };

  window.adminSaveStaffPayrollProfile = async function() {
    const name = (document.getElementById('pr-name')?.value || '').trim();
    const job = (document.getElementById('pr-job')?.value || '').trim();
    if (!name || !job) return alert('⚠️ أدخل الاسم والوظيفة.');
    const insSal = Number(document.getElementById('pr-ins-sal')?.value || 0);
    await window.supabaseClient.from('staff_payroll_profiles').insert([{ staff_name: name, job_title: job, department: document.getElementById('pr-dept')?.value || 'إدارة المؤسسة', contract_type: document.getElementById('pr-contract')?.value || 'monthly', base_salary: Number(document.getElementById('pr-base')?.value || 0), allowances: Number(document.getElementById('pr-allow')?.value || 0), percentage_rate: Number(document.getElementById('pr-pct')?.value || 0), insured_salary: insSal, is_insured: insSal > 0, payout_method: document.getElementById('pr-payout')?.value || 'wallet', bank_name: document.getElementById('pr-bank')?.value || '', account_or_wallet_no: document.getElementById('pr-acc')?.value || '' }]);
    window.renderAdminPayrollTab();
  };

  window.adminGenerateMonthlyPayroll = async function(monthYear) {
    const { data: staff } = await window.supabaseClient.from('staff_payroll_profiles').select('*').eq('is_active', true);
    if (!staff || !staff.length) return alert('⚠️ لا يوجد عاملون مسجلون.');
    await window.supabaseClient.from('payroll_monthly_sheets').delete().eq('month_year', monthYear);
    const rows = staff.map(st => {
      if (st.contract_type === 'volunteer') return { month_year: monthYear, staff_profile_id: st.id, staff_name: st.staff_name, job_title: st.job_title, department: st.department, contract_type: 'volunteer', net_payable: 0, payout_method: 'تطوع', account_or_wallet_no: 'بدون أجر' };
      const gross = Number(st.base_salary || 0) + Number(st.allowances || 0);
      const ins = Number(st.insured_salary || 0);
      const wIns = ins > 0 ? Math.round(ins * 0.11 * 100) / 100 : 0;
      const eIns = ins > 0 ? Math.round(ins * 0.1875 * 100) / 100 : 0;
      const tax = Math.round(Math.max(0, gross - wIns - 5000) * 0.10 * 100) / 100;
      return { month_year: monthYear, staff_profile_id: st.id, staff_name: st.staff_name, job_title: st.job_title, department: st.department, contract_type: st.contract_type, base_salary: st.base_salary, allowances: st.allowances, social_ins_worker: wIns, social_ins_employer: eIns, income_tax: tax, net_payable: Math.max(0, Math.round((gross - wIns - tax) * 100) / 100), payout_method: st.payout_method, account_or_wallet_no: st.account_or_wallet_no };
    });
    await window.supabaseClient.from('payroll_monthly_sheets').insert(rows);
    alert(`✅ تم توليد مسير الرواتب لشهر (${monthYear}) بنجاح!`);
    window.renderAdminPayrollTab();
  };

  window.addEventListener('DOMContentLoaded', () => setTimeout(() => window.applyMedicalVisibilityInNav(), 500));

  // =========================================================================
  // نظام أرشفة ملفات المرضى على Google Drive + طلبات النسخ بالكود للمرضى
  // =========================================================================
  (function() {
    // 1. حقن زر (📁 أرشيف الملفات وطلبات المرضى) في تبويبات المجمع الطبي
    const archNavObs = new MutationObserver(() => {
      const repBtn = document.querySelector('button[onclick="renderAdvancedMedicalReports()"]');
      if (repBtn && repBtn.parentElement && !document.getElementById('btn-med-archive-tab')) {
        const btn = document.createElement('button');
        btn.id = 'btn-med-archive-tab';
        btn.type = 'button';
        btn.className = 'nav-btn';
        btn.style.cssText = 'background:#4338ca; color:#fff; font-weight:700;';
        btn.textContent = '📁 أرشيف الروشتات والتحاليل';
        btn.onclick = () => window.renderMedicalPatientArchiveView();
        repBtn.parentElement.appendChild(btn);
      }
    });
    if (document.body) {
      archNavObs.observe(document.body, { childList: true, subtree: true });
    }

    // 2. شاشة الأرشيف الطبي للطاقم والأدمن (ممنوعة تماماً عن الجمهور)
    window.renderMedicalPatientArchiveView = async function(searchNid = '') {
      const host = document.getElementById('medical-sub-view-host');
      const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
      if (!host || !u || !u.id || !window.supabaseClient) return;

      let q = window.supabaseClient.from('medical_patient_archive').select('*').order('created_at', { ascending: false }).limit(50);
      if (searchNid.trim()) q = q.or(`patient_nid.eq.${searchNid.trim()},ticket_or_case_code.ilike.%${searchNid.trim()}%`);
      const { data: docs } = await q;
      const list = Array.isArray(docs) ? docs : [];
      const pendingReqs = list.filter(d => d.request_status === 'requested');

      const reqRows = pendingReqs.map(r =>
        `<tr style="background:#fefce8;">
          <td style="padding:7px;border:1px solid #cbd5e1;"><strong>${esc(r.patient_name)}</strong><br><small>قومي: ${esc(r.patient_nid)}</small></td>
          <td style="padding:7px;border:1px solid #cbd5e1;">${esc(r.ticket_or_case_code)}</td>
          <td style="padding:7px;border:1px solid #cbd5e1;"><strong>${esc(r.doc_category)}</strong><br><small>${esc(r.doc_title || '')}</small></td>
          <td style="padding:7px;border:1px solid #cbd5e1;">${r.delivery_channel === 'email' ? '✉️ ' + esc(r.patient_email || '-') : '💬 ' + esc(r.patient_phone || '-')}</td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">
            <button type="button" onclick="approveAndSendArchivedDoc('${esc(r.id)}')" class="action-btn" style="margin:0;padding:4px 10px;font-size:11.5px;background:#15803d;">✅ موافقة وإرسال</button>
          </td>
        </tr>`
      ).join('');

      const docRows = list.map(d => {
        const safeUrl = /^https?:\/\//i.test(String(d.drive_file_url || '')) ? esc(d.drive_file_url) : '#';
        return `<tr>
          <td style="padding:7px;border:1px solid #cbd5e1;"><strong>${esc(d.patient_name)}</strong><br><small>قومي: ${esc(d.patient_nid)} | كود: ${esc(d.ticket_or_case_code)}</small></td>
          <td style="padding:7px;border:1px solid #cbd5e1;"><span style="background:#e0e7ff;color:#3730a3;padding:2px 8px;border-radius:6px;font-weight:700;">${esc(d.doc_category)}</span><br><small>${esc(d.doc_title || '')}</small></td>
          <td style="padding:7px;border:1px solid #cbd5e1;">${esc((d.created_at || '').slice(0, 10))}<br><small>بواسطة: ${esc(d.uploaded_by || '-')}</small></td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;"><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="nav-btn" style="background:#0284c7;color:#fff;text-decoration:none;font-size:11.5px;padding:4px 9px;">👁️ فتح من Drive</a></td>
        </tr>`;
      }).join('') || '<tr><td colspan="4" style="text-align:center;padding:12px;">لا توجد ملفات مؤرشفة مطابقة</td></tr>';

      host.innerHTML = `
        <div style="background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:14px;">
          <h4 style="margin:0 0 10px;color:#312e81;">📁 أرشيف ملفات المرضى على Google Drive (روشتات • تحاليل • أشعة • تقارير)</h4>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;background:#f8fafc;padding:10px;border-radius:10px;margin-bottom:12px;">
            <input id="arc-nid" maxlength="14" placeholder="الرقم القومي للمريض *" style="margin:0;">
            <input id="arc-name" placeholder="اسم المريض ثلاثياً *" style="margin:0;">
            <input id="arc-code" placeholder="كود التذكرة أو الحالة *" style="margin:0;">
            <input id="arc-phone" maxlength="11" placeholder="رقم الواتساب (اختياري)" style="margin:0;">
            <select id="arc-cat" style="margin:0;"><option value="روشتة">💊 روشتة طبية</option><option value="تحليل">🔬 نتيجة تحليل</option><option value="أشعة">🩻 تقرير أشعة</option><option value="تقرير طبي">📄 تقرير طبي شامل</option></select>
            <input id="arc-title" placeholder="وصف المستند (مثال: صورة دم)" style="margin:0;">
            <input type="file" id="arc-file" accept="image/*,application/pdf" style="margin:0;">
            <button type="button" id="btn-arc-upload" onclick="uploadMedicalDocToDrive()" class="action-btn" style="margin:0;background:#4338ca;">☁️ أرشفة على Drive</button>
          </div>
          ${pendingReqs.length ? `<h5 style="color:#b45309;margin:10px 0 6px;">🔔 طلبات مرضى بانتظار موافقة الإدارة للإرسال (${pendingReqs.length}):</h5><div style="overflow-x:auto;margin-bottom:14px;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;"><thead><tr style="background:#d97706;color:#fff;"><th>المريض</th><th>الكود</th><th>المطلوب</th><th>وسيلة الإرسال</th><th>اعتماد</th></tr></thead><tbody>${reqRows}</tbody></table></div>` : ''}
          <div style="display:flex;gap:8px;margin-bottom:10px;">
            <input id="arc-search-inp" value="${esc(searchNid)}" placeholder="ابحث بالرقم القومي أو كود المريض لعرض كل تاريخه المرضي..." style="margin:0;flex:1;">
            <button type="button" onclick="renderMedicalPatientArchiveView(document.getElementById('arc-search-inp').value)" class="nav-btn">🔍 عرض سجل المريض</button>
          </div>
          <div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;"><thead><tr style="background:#312e81;color:#fff;"><th>بيانات المريض</th><th>نوع المستند</th><th>تاريخ الأرشفة</th><th>الملف</th></tr></thead><tbody>${docRows}</tbody></table></div>
        </div>`;
    };

    // 3. رفع الملف إلى Google Drive داخل مجلد المريض وحفظ رابطه في الأرشيف
    window.uploadMedicalDocToDrive = async function() {
      const nid = (document.getElementById('arc-nid')?.value || '').trim();
      const name = (document.getElementById('arc-name')?.value || '').trim();
      const code = (document.getElementById('arc-code')?.value || '').trim().toUpperCase();
      const phone = (document.getElementById('arc-phone')?.value || '').trim();
      const cat = document.getElementById('arc-cat')?.value || 'روشتة';
      const title = (document.getElementById('arc-title')?.value || '').trim();
      const file = document.getElementById('arc-file')?.files?.[0];
      const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');

      if (nid.length < 14 || !name || !code || !file) {
        return alert('⚠️ يرجى إدخال الرقم القومي (14 رقماً)، اسم المريض، الكود، واختيار الملف.');
      }
      const btn = document.getElementById('btn-arc-upload');
      if (btn) btn.textContent = '⏳ جارٍ الرفع والأرشفة...';

      try {
        const driveUrl = typeof window.uploadFileToGoogleDrive === 'function'
          ? await window.uploadFileToGoogleDrive(file, `المجمع_الطبي_${nid}_${name}`, `${cat}_${title || code}`)
          : '';
        if (!driveUrl) throw new Error('تعذر الحصول على رابط Google Drive');

        await window.supabaseClient.from('medical_patient_archive').insert([{
          patient_nid: nid, patient_name: name, patient_phone: phone || null,
          ticket_or_case_code: code, doc_category: cat, doc_title: title || cat,
          drive_file_url: driveUrl, uploaded_by: u?.name || 'الطاقم الطبي'
        }]);
        alert('✅ تمت أرشفة الملف على Google Drive وربطه بسجل المريض بنجاح!');
        window.renderMedicalPatientArchiveView(nid);
      } catch (err) {
        alert('❌ خطأ أثناء الأرشفة: ' + err.message);
      } finally {
        if (btn) btn.textContent = '☁️ أرشفة على Drive';
      }
    };

    // 4. موافقة الأدمن على طلب المريض وإرسال رابط المستند عبر واتساب أو البريد الإلكتروني
    window.approveAndSendArchivedDoc = async function(docId) {
      const { data: d } = await window.supabaseClient.from('medical_patient_archive').select('*').eq('id', docId).single();
      if (!d) return;
      await window.supabaseClient.from('medical_patient_archive').update({ request_status: 'approved' }).eq('id', docId);
      const msg = `مرحباً أ/ ${d.patient_name}\nبناءً على طلبكم كود (${d.ticket_or_case_code})، تم اعتماد إرسال (${d.doc_category} - ${d.doc_title || ''}) من المجمع الطبي لمؤسسة الحافظ:\n${d.drive_file_url}`;

      if (d.delivery_channel === 'email' && d.patient_email) {
        await fetch(String(window.GOOGLE_DRIVE_WEB_APP_URL || '').trim(), {
          method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'send_email', to: d.patient_email, subject: `${d.doc_category} - المجمع الطبي لمؤسسة الحافظ`, text: msg })
        });
        alert('✅ تم الاعتماد وإرسال المستند لبريد المريض بنجاح.');
      } else if (d.patient_phone && typeof window.triggerInstantWhatsApp === 'function') {
        window.triggerInstantWhatsApp(d.patient_phone, msg);
      }
      window.renderMedicalPatientArchiveView();
    };

    // 5. بوابة الجمهور: طلب نسخة من روشتة / تحليل / تقرير بالكود (دون كشف الأرشيف)
    window.submitPublicDocRequest = async function() {
      const code = (document.getElementById('req-doc-code')?.value || '').trim();
      const nid = (document.getElementById('req-doc-nid')?.value || '').trim();
      const cat = document.getElementById('req-doc-cat')?.value || 'روشتة';
      const ch = document.getElementById('req-doc-ch')?.value || 'whatsapp';
      const contact = (document.getElementById('req-doc-contact')?.value || '').trim();
      if (!code || nid.length < 14 || !contact) return alert('⚠️ يرجى إدخال الكود، الرقم القومي (14 رقماً)، ورقم الواتساب أو البريد.');

      const { data, error } = await window.supabaseClient.rpc('public_request_medical_doc', {
        p_code: code, p_nid: nid, p_category: cat, p_channel: ch, p_contact: contact
      });
      if (error || !data?.ok) return alert('❌ ' + (data?.msg || error?.message || 'تعذر تسجيل الطلب.'));
      alert('✅ ' + data.msg);
      ['req-doc-code', 'req-doc-nid', 'req-doc-contact'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    };

    window.addEventListener('DOMContentLoaded', () => {
      const bookCard = document.getElementById('med-public-booking-box') || document.getElementById('public-medical-booking-card');
      if (!bookCard || document.getElementById('public-doc-request-box')) return;
      bookCard.insertAdjacentHTML('beforeend',
        '<div id="public-doc-request-box" style="grid-column:1/-1;margin-top:8px;padding-top:14px;border-top:2px dashed #cbd5e1;">' +
          '<h4 style="margin:0 0 8px;color:#312e81;">📄 طلب نسخة من (روشتة / تحليل / أشعة / تقرير) للحالات المسجلة</h4>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px;">' +
            '<input id="req-doc-code" placeholder="كود التذكرة أو الحالة *" style="margin:0;">' +
            '<input id="req-doc-nid" maxlength="14" placeholder="الرقم القومي (14 رقماً) *" style="margin:0;">' +
            '<select id="req-doc-cat" style="margin:0;"><option value="روشتة">💊 روشتة طبية</option><option value="تحليل">🔬 نتيجة تحليل</option><option value="أشعة">🩻 تقرير أشعة</option><option value="تقرير طبي">📄 تقرير طبي</option></select>' +
            '<select id="req-doc-ch" style="margin:0;"><option value="whatsapp">💬 استلام عبر واتساب</option><option value="email">✉️ استلام عبر البريد</option></select>' +
            '<input id="req-doc-contact" placeholder="رقم الواتساب أو البريد *" style="margin:0;">' +
            '<button type="button" onclick="submitPublicDocRequest()" class="action-btn" style="margin:0;background:#4338ca;">📩 إرسال طلب للإدارة</button>' +
          '</div>' +
        '</div>'
      );
    });
  })();

  window.autoArchiveIssuedMedicalDocument = async function(ticketObj, docCategory, docTitle, innerHtml) {
    if (!ticketObj || !window.supabaseClient) return;
    try {
      const cfg = typeof window.getFoundationSettings === 'function'
        ? await window.getFoundationSettings()
        : {};
      const headerHtml = typeof window.getOfficialHeaderHtml === 'function'
        ? window.getOfficialHeaderHtml(cfg)
        : '';
      const footerHtml = typeof window.getOfficialFooterHtml === 'function'
        ? window.getOfficialFooterHtml(cfg)
        : '';

      const fullHtml = [
        '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">',
        `<title>${esc(docTitle)}</title>`,
        '<style>body{font-family:Tahoma,Arial;direction:rtl;padding:20px;color:#0f172a;}',
        'table{width:100%;border-collapse:collapse;margin:10px 0;font-size:12px;}',
        'th,td{border:1px solid #334155;padding:6px 8px;text-align:right;}',
        'th{background:#064e3b;color:#fff;}</style></head><body>',
        headerHtml, innerHtml, footerHtml, '</body></html>'
      ].join('');

      const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
      const fileName = `${docCategory}_${ticketObj.ticket_code}.html`;
      const fileObj = new File([blob], fileName, { type: 'text/html' });
      const nid = String(ticketObj.national_id || '').trim();
      const pName = String(ticketObj.patient_name || 'مريض').trim();
      const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');

      let driveUrl = '';
      if (typeof window.uploadFileToDriveOrStorage === 'function') {
        const up = await window.uploadFileToDriveOrStorage(fileObj, {
          year: new Date().getFullYear().toString(),
          village: `المجمع_الطبي_${nid || 'بدون_قومي'}_${pName}`,
          submissionType: docCategory,
          trackingCode: ticketObj.ticket_code,
          prefix: docTitle
        });
        if (up && up.uploaded) {
          driveUrl = up.directUrl || up.url || '';
        }
      }

      await window.supabaseClient.from('medical_patient_archive').insert([{
        patient_nid: nid || '00000000000000',
        patient_name: pName,
        patient_phone: ticketObj.phone || null,
        ticket_or_case_code: ticketObj.ticket_code,
        doc_category: docCategory,
        doc_title: docTitle,
        drive_file_url: driveUrl || ('supabase://medical_tickets/' + ticketObj.id),
        uploaded_by: u?.name || 'الطاقم الطبي'
      }]);
    } catch (e) {
      console.warn('Auto archive warning:', e);
    }
  };

  // ربط الأرشفة التلقائية بالروشتة ونتائج المعمل والأشعة
  const _origSaveClinic = window.saveMedicalClinicDecision;
  window.saveMedicalClinicDecision = async function(id, nextStatus) {
    if (typeof _origSaveClinic === 'function') await _origSaveClinic(id, nextStatus);
    const { data: tk } = await window.supabaseClient
      .from('medical_tickets')
      .select('*')
      .eq('id', id)
      .single();

    if (tk) {
      const rx = Array.isArray(tk.prescription_json) ? tk.prescription_json : [];
      const rows = rx.map(r =>
        `<tr><td>${esc(r.drug)}</td><td>${esc(r.qty)}</td><td>${esc(r.dose)}</td><td>${esc(r.dur)}</td></tr>`
      ).join('');
      const rxHtml = [
        `<h3>💊 روشتة طبية إلكترونية — ${esc(tk.ticket_code)}</h3>`,
        `<p><strong>المريض:</strong> ${esc(tk.patient_name)} | <strong>الرقم القومي:</strong> ${esc(tk.national_id || '-')}</p>`,
        `<p><strong>الطبيب:</strong> د. ${esc(tk.doctor_name || '-')} | <strong>التشخيص:</strong> ${esc(tk.diagnosis || '-')}</p>`,
        '<table><thead><tr><th>الدواء</th><th>الكمية</th><th>الجرعة</th><th>المدة</th></tr></thead>',
        `<tbody>${rows}</tbody></table>`
      ].join('');

      await window.autoArchiveIssuedMedicalDocument(
        tk,
        'روشتة',
        `روشتة_${tk.specialty_or_service || 'عيادة'}`,
        rxHtml
      );
    }
  };

  const _origSaveLab = window.saveMedicalLabResults;
  window.saveMedicalLabResults = async function(id) {
    if (typeof _origSaveLab === 'function') await _origSaveLab(id);
    const { data: tk } = await window.supabaseClient
      .from('medical_tickets')
      .select('*')
      .eq('id', id)
      .single();

    if (tk) {
      const labHtml = [
        `<h3>🔬 نتيجة تحليل / أشعة — ${esc(tk.ticket_code)}</h3>`,
        `<p><strong>المريض:</strong> ${esc(tk.patient_name)} | <strong>الرقم القومي:</strong> ${esc(tk.national_id || '-')}</p>`,
        `<p><strong>الفحص المطلوب:</strong> ${esc(tk.referred_to_unit || tk.specialty_or_service || '-')}</p>`,
        `<div style="border:1px solid #334155;padding:10px;"><strong>النتيجة:</strong><br>${esc(tk.lab_rad_results || '')}</div>`
      ].join('');

      await window.autoArchiveIssuedMedicalDocument(
        tk,
        'تحليل',
        `نتيجة_${tk.referred_to_unit || 'فحص'}`,
        labHtml
      );
    }
  };

  window.canViewMedicalPatientHistory = function() {
    const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
    if (!u) return false;
    const role = String(u.role || '').toLowerCase();
    const perms = Array.isArray(u.permissions) ? u.permissions : [];
    return ['admin', 'super_admin', 'مدير', 'أدمن'].includes(role) || perms.includes('med_view_history');
  };

  window.renderReadOnlyPatientHistoryView = async function() {
    const host = document.getElementById('medical-sub-view-host');
    if (!host) return;
    if (!window.canViewMedicalPatientHistory()) {
      host.innerHTML = [
        '<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:16px;border-radius:10px;font-weight:800;text-align:center;">',
        '⛔ عذراً، صلاحية الاطلاع على السجل المرضي السابق غير مفعّلة لحسابك. يمكن للأدمن تفعيلها من تبويب (الأعضاء).',
        '</div>'
      ].join('');
      return;
    }

    const { data: allTks } = await window.supabaseClient
      .from('medical_tickets')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(120);
    window.__READONLY_MED_HISTORY = allTks || [];

    host.innerHTML = [
      '<div style="background:#f8fafc;padding:14px;border-radius:12px;border:1px solid #cbd5e1;">',
      '<h4 style="margin:0 0 4px;color:#0369a1;">📋 السجل المرضي السابق للمترددين (للقراءة فقط 🔒)</h4>',
      '<small style="color:#475569;display:block;margin-bottom:10px;">ممنوع تعديل أو حذف أي زيارة سابقة؛ يمكنك فقط إصدار روشتة أو توصية جديدة.</small>',
      '<input id="ro-med-search" oninput="filterReadOnlyMedicalHistory(this.value)" placeholder="ابحث بالرقم القومي أو اسم المريض أو كود التذكرة..." style="margin-bottom:10px;">',
      '<div id="ro-med-table-host" style="overflow-x:auto;"></div></div>'
    ].join('');
    window.filterReadOnlyMedicalHistory('');
  };

  window.filterReadOnlyMedicalHistory = function(qStr) {
    const box = document.getElementById('ro-med-table-host');
    if (!box) return;
    const q = String(qStr || '').trim().toLowerCase();
    const rows = (window.__READONLY_MED_HISTORY || []).filter(t => {
      if (!q) return true;
      const txt = `${t.patient_name || ''} ${t.national_id || ''} ${t.ticket_code || ''} ${t.diagnosis || ''}`;
      return txt.toLowerCase().includes(q);
    });

    if (!rows.length) {
      box.innerHTML = '<p style="text-align:center;padding:12px;color:#64748b;">لا توجد زيارات سابقة مطابقة.</p>';
      return;
    }

    const trs = rows.map(t => {
      const v = t.vitals_json || {};
      const rx = Array.isArray(t.prescription_json) ? t.prescription_json : [];
      const rxTxt = rx.map(r => `${esc(r.drug)} (${esc(r.dose)})`).join('، ') || '—';
      const tid = esc(t.id);
      return [
        '<tr>',
        `<td><strong>${esc(t.visit_date || '')}</strong><br><small>${esc(t.ticket_code)}</small></td>`,
        `<td><strong>${esc(t.patient_name)}</strong><br><small>${esc(t.national_id || '-')}</small></td>`,
        `<td>${esc(t.specialty_or_service || '')}<br><small>د. ${esc(t.doctor_name || '-')}</small></td>`,
        `<td><strong>${esc(t.diagnosis || '—')}</strong><br><small>ضغط:${esc(v.bp || '-')} | سكر:${esc(v.sugar || '-')}</small></td>`,
        `<td><small><strong>تحاليل:</strong> ${esc(t.lab_rad_results || '—')}<br><strong>علاج:</strong> ${rxTxt}</small></td>`,
        '<td style="display:flex;flex-direction:column;gap:4px;">',
        `<button type="button" onclick="createFollowUpTicketFromHistory('${tid}')" class="action-btn" style="margin:0;padding:4px 8px;font-size:11px;background:#047857;">➕ روشتة / توصية جديدة</button>`,
        `<button type="button" onclick="printOfficialMedicalDoc('${tid}','summary')" class="nav-btn" style="font-size:11px;padding:3px 7px;">📄 طباعة السجل</button>`,
        '</td></tr>'
      ].join('');
    }).join('');

    box.innerHTML = [
      '<table><thead><tr>',
      '<th>التاريخ والكود</th><th>المريض والرقم القومي</th><th>القسم والطبيب</th>',
      '<th>التشخيص والعلامات</th><th>النتائج والروشتة</th><th>إجراء جديد</th>',
      `</tr></thead><tbody>${trs}</tbody></table>`
    ].join('');
  };

  window.createFollowUpTicketFromHistory = async function(oldTicketId) {
    const { data: oldTk } = await window.supabaseClient
      .from('medical_tickets')
      .select('*')
      .eq('id', oldTicketId)
      .single();
    if (!oldTk) return;

    const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
    const code = 'MED-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    const today = new Date().toISOString().slice(0, 10);
    const unitMap = { med_lab: 'lab_rad', med_pharmacist: 'clinic' };
    const unit = unitMap[u?.role] || oldTk.unit_type || 'clinic';

    const { data: created, error } = await window.supabaseClient
      .from('medical_tickets')
      .insert([{
        ticket_code: code,
        patient_name: oldTk.patient_name,
        national_id: oldTk.national_id || '',
        phone: oldTk.phone || '',
        age: oldTk.age || '',
        unit_type: unit,
        specialty_or_service: oldTk.specialty_or_service || 'متابعة وتوصية طبية',
        doctor_name: u?.name || '',
        is_exempt_case: true,
        fee_amount: 0,
        payment_status: 'exempt',
        visit_date: today,
        queue_number: 0,
        status: u?.role === 'med_lab' ? 'lab_rad' : 'in_clinic',
        vitals_json: { ...(oldTk.vitals_json || {}), follow_up_of: oldTk.ticket_code }
      }])
      .select()
      .single();

    if (error || !created) {
      return alert('❌ تعذر إنشاء الزيارة الجديدة: ' + (error?.message || ''));
    }
    const stageToOpen = u?.role === 'med_lab' ? 'lab' : 'clinic';
    window.openMedicalStageModal(created.id, stageToOpen);
  };

  const _origSwitchSub = window.switchMedicalSubView;
  window.switchMedicalSubView = async function(view) {
    if (view === 'patient_history') {
      return window.renderReadOnlyPatientHistoryView();
    }
    if (typeof _origSwitchSub === 'function') await _origSwitchSub(view);

    const repBtn = document.querySelector('button[onclick="renderAdvancedMedicalReports()"]');
    if (repBtn && repBtn.parentElement && !document.getElementById('btn-med-readonly-hist')) {
      const hBtn = document.createElement('button');
      hBtn.id = 'btn-med-readonly-hist';
      hBtn.type = 'button';
      hBtn.className = 'nav-btn';
      hBtn.style.cssText = 'background:#0284c7;color:#fff;font-weight:700;';
      hBtn.textContent = '📋 السجل المرضي (قراءة فقط)';
      hBtn.onclick = () => window.renderReadOnlyPatientHistoryView();
      repBtn.parentElement.insertBefore(hBtn, repBtn);
    }

    if (view === 'tickets') {
      const host = document.getElementById('medical-sub-view-host');
      host?.querySelectorAll('tbody tr').forEach(tr => {
        const printBtn = tr.querySelector('button[onclick*="printOfficialMedicalDoc"]');
        const emptySlot = tr.querySelector('td:last-child > div:first-child');
        if (printBtn && emptySlot && !emptySlot.children.length) {
          const match = String(printBtn.getAttribute('onclick') || '').match(/'([^']+)'/);
          const tkId = match ? match[1] : '';
          if (tkId) {
                     if (tkId) {
            emptySlot.innerHTML = [
              `<button type="button" onclick="callPatientToDepartment('${tkId}', '')" class="nav-btn" style="background:#d97706;color:#fff;font-size:10px;padding:2px 6px;font-weight:800;">📢 نداء</button>`,
              `<button type="button" onclick="openMedicalStageModal('${tkId}','triage')" class="nav-btn" style="background:#0284c7;color:#fff;font-size:10px;padding:2px 6px;">🩺 1.الفرز</button>`,
              `<button type="button" onclick="openMedicalStageModal('${tkId}','clinic')" class="nav-btn" style="background:#047857;color:#fff;font-size:10px;padding:2px 6px;">👨‍⚕️ 2.العيادة</button>`,
              `<button type="button" onclick="openMedicalStageModal('${tkId}','lab')" class="nav-btn" style="background:#4338ca;color:#fff;font-size:10px;padding:2px 6px;">🔬 3.المعمل</button>`,
              `<button type="button" onclick="openMedicalStageModal('${tkId}','pharmacy')" class="nav-btn" style="background:#0f766e;color:#fff;font-size:10px;padding:2px 6px;">💊 4.الصيدلية</button>`
            ].join(' ');
          }
          }
        }
      });
    }

    // تمييز نواقص المخزون بالصيدلية باللون الأحمر
    if (view === 'inventory') {
      const host = document.getElementById('medical-sub-view-host');
      host?.querySelectorAll('tbody tr').forEach(tr => {
        const qtyCell = tr.querySelector('td:last-child');
        const qty = Number(qtyCell?.textContent || 0);
        if (qty < 10 && qtyCell) {
          tr.style.background = '#fef2f2';
          qtyCell.innerHTML = `<strong style="color:#b91c1c;">⚠️ ${qty} (حد الطلب)</strong>`;
        }
      });
    }
  };

  // ربط فحص الحساسية الدوائية أثناء كتابة الطبيب للروشتة
  const _origCheckDrug = window.checkDrugStockAndAlternatives;
  window.checkDrugStockAndAlternatives = function(rawVal) {
    if (typeof _origCheckDrug === 'function') _origCheckDrug(rawVal);
    const ind = document.getElementById('rx-stock-indicator');
    const modalText = document.getElementById('policy-modal-body')?.textContent || '';
    const allergyMatch = modalText.match(/تنبيه:\s*([^\n]+)/);
    const allergyInfo = allergyMatch ? allergyMatch[1] : '';
    if (ind && allergyInfo && typeof window.checkDrugAllergyConflict === 'function') {
      const warn = window.checkDrugAllergyConflict(rawVal, allergyInfo);
      if (warn) {
        ind.innerHTML += `<div style="margin-top:4px;padding:6px;background:#fef2f2;border:1.5px solid #dc2626;color:#991b1b;border-radius:6px;font-weight:800;">${warn}</div>`;
      }
    }
  };

  window.openEditMedicalTicketModal = async function(ticketId) {
    if (typeof window.hasStaffPermission === 'function' && !window.hasStaffPermission('med_edit_tickets')) {
      return alert('⛔ غير مصرح: صلاحية تعديل تذاكر المجمع الطبي غير مفعّلة لحسابك.');
    }
    const { data: tk } = await window.supabaseClient
      .from('medical_tickets')
      .select('*')
      .eq('id', ticketId)
      .single();
    if (!tk) return alert('⚠️ التذكرة غير موجودة.');

    let modal = document.getElementById('hf-edit-med-tk-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'hf-edit-med-tk-modal';
      modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');

    modal.innerHTML = [
      '<div style="background:#fff;color:#0f172a;max-width:500px;width:100%;border-radius:14px;padding:20px;">',
      `<h4 style="margin:0 0 10px;color:#064e3b;">✏️ تعديل تذكرة المجمع (${esc(tk.ticket_code)})</h4>`,
      '<div class="grid-2">',
      `<div><label style="font-size:12px;">اسم المريض:</label><input id="etk-name" value="${esc(tk.patient_name || '')}" style="margin:0;"></div>`,
      `<div><label style="font-size:12px;">تاريخ الزيارة:</label><input id="etk-date" type="date" value="${esc(tk.visit_date || '')}" style="margin:0;"></div>`,
      '</div>',
      '<div class="grid-2" style="margin-top:8px;">',
      `<div><label style="font-size:12px;">الطبيب المعالج:</label><input id="etk-doc" value="${esc(tk.doctor_name || '')}" style="margin:0;"></div>`,
      `<div><label style="font-size:12px;">قيمة الكشف (ج.م):</label><input id="etk-fee" type="number" value="${Number(tk.fee_amount || 0)}" style="margin:0;"></div>`,
      '</div>',
      '<div style="margin-top:8px;"><label style="font-size:12px;color:#b91c1c;">سبب التعديل *:</label><input id="etk-reason" placeholder="تصحيح تاريخ الزيارة..." style="margin:0;"></div>',
      '<div style="display:flex;gap:8px;margin-top:12px;">',
      `<button type="button" onclick="saveEditedMedicalTicket('${esc(tk.id)}')" class="action-btn">💾 حفظ التعديل</button>`,
      '<button type="button" onclick="document.getElementById(\'hf-edit-med-tk-modal\').classList.add(\'hidden\')" class="nav-btn">إغلاق</button>',
      '</div></div>'
    ].join('');
  };

  window.saveEditedMedicalTicket = async function(ticketId) {
    const reason = (document.getElementById('etk-reason')?.value || '').trim();
    if (!reason) return alert('⚠️ أدخل سبب التعديل لتسجيله في سجل الرقابة.');

    const patch = {
      patient_name: (document.getElementById('etk-name')?.value || '').trim(),
      visit_date: (document.getElementById('etk-date')?.value || '').trim(),
      doctor_name: (document.getElementById('etk-doc')?.value || '').trim(),
      fee_amount: Number(document.getElementById('etk-fee')?.value || 0)
    };
    const { error } = await window.supabaseClient
      .from('medical_tickets')
      .update(patch)
      .eq('id', ticketId);
    if (error) return alert('❌ تعذر التحديث: ' + error.message);

    if (typeof window.logAdminAudit === 'function') {
      await window.logAdminAudit('تعديل تذكرة طبية', `${patch.patient_name}: ${reason}`);
    }
    document.getElementById('hf-edit-med-tk-modal')?.classList.add('hidden');
    window.switchMedicalSubView('tickets');
    alert('✅ تم تعديل التذكرة وتوثيق الحركة.');
  };

  window.renderSharedCasesAndScreenControl = async function() {
    const host = document.getElementById('medical-sub-view-host');
    if (!host) return;
    const canShared = typeof window.hasStaffPermission === 'function' && window.hasStaffPermission('shared_cases');
    const canScreen = typeof window.hasStaffPermission === 'function' && window.hasStaffPermission('med_waiting_screen');
    const canDocReq = typeof window.hasStaffPermission === 'function' && window.hasStaffPermission('med_doc_requests');

    const [tksRes, archRes] = await Promise.all([
      window.supabaseClient.from('medical_tickets').select('*').eq('is_exempt_case', true).order('created_at', { ascending: false }).limit(80),
      window.supabaseClient.from('medical_patient_archive').select('*').eq('request_status', 'requested').order('requested_at', { ascending: false })
    ]);

    const sharedTickets = tksRes.data || [];
    const docRequests = archRes.data || [];

    const screenHtml = canScreen ? [
      '<div style="background:#ecfdf5;border:1px solid #10b981;padding:12px;border-radius:10px;margin-bottom:12px;">',
      '<h4 style="margin:0 0 8px;color:#064e3b;">📺 التحكم في شاشة صالة الانتظار والسيرفر الداخلي</h4>',
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">',
      '<a href="waiting-screen.html" target="_blank" class="action-btn" style="text-decoration:none;">📺 فتح شاشة الانتظار</a>',
      '<input id="ws-custom-ticker" placeholder="تحديث نص الشريط المتحرك..." style="margin:0;flex:1;min-width:200px;">',
      '<button type="button" onclick="updateWaitingScreenTicker()" class="nav-btn btn-gold">💾 تحديث الشريط</button>',
      '</div></div>'
    ].join('') : '';

    const docReqHtml = canDocReq ? [
      '<div style="background:#fffbeb;border:1px solid #f59e0b;padding:12px;border-radius:10px;margin-bottom:12px;">',
      `<h4 style="margin:0 0 8px;color:#92400e;">📩 طلبات المرضى لنسخ التحاليل والروشتات (${docRequests.length})</h4>`,
      docRequests.length === 0 ? '<p style="font-size:12px;margin:0;">لا توجد طلبات معلقة حالياً.</p>' :
      '<table><thead><tr><th>المريض والرقم القومي</th><th>المستند</th><th>الإرسال</th><th>إجراء</th></tr></thead><tbody>' +
      docRequests.map(r => `<tr>
        <td><strong>${esc(r.patient_name)}</strong><br><small>${esc(r.patient_nid)}</small></td>
        <td>${esc(r.doc_title)} (${esc(r.doc_category)})</td>
        <td>${esc(r.delivery_channel === 'email' ? r.patient_email : r.patient_phone)}</td>
        <td><button type="button" onclick="approveAndSendPatientDoc('${esc(r.id)}')" class="action-btn" style="padding:4px 8px;font-size:11px;">✅ اعتماد وإرسال</button></td>
      </tr>`).join('') + '</tbody></table>',
      '</div>'
    ].join('') : '';

    const sharedHtml = canShared ? [
      '<div style="background:#eff6ff;border:1px solid #93c5fd;padding:12px;border-radius:10px;">',
      `<h4 style="margin:0 0 8px;color:#1e3a8a;">🔗 الحالات المشتركة بين المؤسسة والمجمع (${sharedTickets.length} خدمة)</h4>`,
      '<table><thead><tr><th>التاريخ والكود</th><th>المستفيد والرقم القومي</th><th>الخدمة المجانية</th><th>الطبيب</th></tr></thead><tbody>',
      sharedTickets.map(t => `<tr>
        <td>${esc(t.visit_date || '')}<br><small>${esc(t.ticket_code)}</small></td>
        <td><strong>${esc(t.patient_name)}</strong><br><small>${esc(t.national_id || '-')}</small></td>
        <td>${esc(t.specialty_or_service || '')}</td>
        <td>د. ${esc(t.doctor_name || '-')}</td>
      </tr>`).join(''),
      '</tbody></table></div>'
    ].join('') : '<p style="color:#64748b;">ليس لديك صلاحية الاطلاع على الحالات المشتركة.</p>';

    host.innerHTML = screenHtml + docReqHtml + sharedHtml;
  };

  window.updateWaitingScreenTicker = async function() {
    const txt = (document.getElementById('ws-custom-ticker')?.value || '').trim();
    if (!txt) return alert('⚠️ اكتب نص الشريط أولاً.');
    await window.supabaseClient.from('site_settings').upsert([{ id: 1, waiting_ticker_text: txt }], { onConflict: 'id' });
    alert('✅ تم تحديث شريط شاشة الانتظار بنجاح.');
  };

  window.approveAndSendPatientDoc = async function(archId) {
    const { data: doc } = await window.supabaseClient.from('medical_patient_archive').select('*').eq('id', archId).single();
    if (!doc) return;
    await window.supabaseClient.from('medical_patient_archive').update({ request_status: 'sent' }).eq('id', archId);
    const msg = `مؤسسة الحافظ - المجمع الطبي\nمرحباً أ/ ${doc.patient_name}\nتم اعتماد طلبكم وإرسال نسخة (${doc.doc_title}):\n${doc.drive_file_url}`;
    if (doc.delivery_channel === 'email' && doc.patient_email && typeof window.triggerInstantEmail === 'function') {
      window.triggerInstantEmail(doc.patient_email, doc.doc_title, msg);
    } else if (doc.patient_phone && typeof window.triggerInstantWhatsApp === 'function') {
      window.triggerInstantWhatsApp(doc.patient_phone, msg);
    }
    window.renderSharedCasesAndScreenControl();
  };

  const _origSubRouter = window.switchMedicalSubView;
  window.switchMedicalSubView = async function(view) {
    if (view === 'shared_and_screen') return window.renderSharedCasesAndScreenControl();
    if (typeof _origSubRouter === 'function') await _origSubRouter(view);

    const bar = document.querySelector('button[onclick="renderAdvancedMedicalReports()"]')?.parentElement;
    if (bar && !document.getElementById('btn-med-shared-screen')) {
      const b = document.createElement('button');
      b.id = 'btn-med-shared-screen';
      b.type = 'button';
      b.className = 'nav-btn';
      b.style.cssText = 'background:#1e3a8a;color:#fff;font-weight:700;';
      b.textContent = '🔗 الحالات المشتركة وشاشة الانتظار';
      b.onclick = () => window.renderSharedCasesAndScreenControl();
      bar.appendChild(b);
    }

    if (view === 'tickets' && typeof window.hasStaffPermission === 'function' && window.hasStaffPermission('med_edit_tickets')) {
      document.querySelectorAll('#medical-sub-view-host tbody tr').forEach(tr => {
        const printBtn = tr.querySelector('button[onclick*="printOfficialMedicalDoc"]');
        if (printBtn && !tr.querySelector('.btn-edit-med-tk')) {
          const m = String(printBtn.getAttribute('onclick') || '').match(/'([^']+)'/);
          if (m && m[1]) {
            printBtn.insertAdjacentHTML('afterend', `<button type="button" onclick="openEditMedicalTicketModal('${m[1]}')" class="nav-btn btn-edit-med-tk" style="background:#4f46e5;color:#fff;font-size:10px;padding:2px 6px;">✏️</button>`);
          }
        }
      });
    }
  };

  // تطبيق الصلاحيات الصارم داخل شاشة المجمع الطبي تلقائياً عند كل تحديث
   // تطبيق الصلاحيات الصارم داخل شاشة المجمع الطبي ولوحة الموظف تلقائياً
  function enforceMedicalComplexPermissions() {
    const medTab = document.getElementById('admin-tab-medical');
    if (!medTab || medTab.classList.contains('hidden')) return;

    const u = window.currentUser || (() => {
      try { return JSON.parse(sessionStorage.getItem('hf_current_user') || 'null'); } catch (_) { return null; }
    })();
    if (!u) return;

    const isAdm = ['admin', 'super_admin', 'مدير', 'أدمن'].includes(String(u.role || '').toLowerCase().trim()) ||
                  String(u.email || '').toLowerCase().trim() === 'alhafiz52025@gmail.com';
    if (isAdm) return;

    const perms = Array.isArray(u.permissions) ? u.permissions : [];
    const hasP = (k) => perms.includes(k);

    // 0. إخفاء بطاقات إحصائيات الحالات الخيرية الأربعة عن غير المصرح لهم بالحالات
    if (!hasP('cases_view') && !hasP('cases_edit') && !hasP('cases_approve')) {
      const statsRow = document.getElementById('stat-card-total')?.closest('.grid-4');
      if (statsRow) statsRow.style.display = 'none';
    }

    // 0.1 تغيير عنوان المجمع الإداري إلى عنوان تشغيلي خاص بالموظف
    const medHeading = medTab.querySelector('h3');
    if (medHeading && (medHeading.textContent || '').includes('التحكم في العرض')) {
      medHeading.textContent = '🏥 بوابة العمل التشغيلي بالمجمع الطبي';
    }

    // 1. إخفاء بطاقة إعدادات الظهور للجمهور بالكامل عن غير الأدمن
    const pubSaveBtn = medTab.querySelector('button[onclick*="saveMedicalComplexConfig"]');
    if (pubSaveBtn) {
      const pubCard = pubSaveBtn.closest('div[style*="background"]');
      if (pubCard && pubCard !== medTab) pubCard.style.display = 'none';
    }

    // 2. ربط كل زر في المجمع الطبي بصلاحيته الحصرية فقط
    const btnRules = [
      { sel: 'button[onclick*="switchMedicalSubView(\'tickets\')"]', ok: () => hasP('med_reception') || hasP('med_triage') || hasP('med_clinic') || hasP('med_lab_rad') || hasP('med_pharmacy') },
      { sel: 'button[onclick*="switchMedicalSubView(\'surgery\')"]', ok: () => hasP('med_surgery_wards') },
      { sel: 'button[onclick*="switchMedicalSubView(\'wards\')"]', ok: () => hasP('med_surgery_wards') },
      { sel: 'button[onclick*="switchMedicalSubView(\'inventory\')"]', ok: () => hasP('med_pharmacy') },
      { sel: 'button[onclick*="switchMedicalSubView(\'hospitality\')"]', ok: () => hasP('med_reception') },
      { sel: 'button[onclick*="switchMedicalSubView(\'protocols\')"]', ok: () => hasP('med_protocols') },
      { sel: 'button[onclick*="switchMedicalSubView(\'sterilization\')"]', ok: () => hasP('med_sterilization') || hasP('med_surgery_wards') },
      { sel: '#btn-med-readonly-hist', ok: () => hasP('med_view_history') },
      { sel: 'button[onclick*="renderAdvancedMedicalReports"]', ok: () => hasP('med_reports') },
      { sel: '#btn-med-archive-tab', ok: () => hasP('med_doc_requests') },
      { sel: '#btn-med-shared-screen', ok: () => hasP('shared_cases') || hasP('med_waiting_screen') || hasP('med_doc_requests') }
    ];

    btnRules.forEach(rule => {
      const el = medTab.querySelector(rule.sel);
      if (el) el.style.display = rule.ok() ? '' : 'none';
    });

    // 3. إخفاء شباك إصدار التذاكر (الاستقبال) بالكامل إذا لم تُمنح صلاحية med_reception
    if (!hasP('med_reception')) {
      const createBtn = medTab.querySelector('button[onclick*="adminCreateMedicalTicket"]');
      if (createBtn) {
        const recBox = createBtn.closest('div[style*="background"]');
        if (recBox && recBox !== medTab && recBox.id !== 'medical-sub-view-host') {
          recBox.style.display = 'none';
        }
      }
    }

    // 4. إخفاء أزرار المراحل الطبية داخل جدول التذاكر حسب الصلاحية الممنوحة فقط
    const host = document.getElementById('medical-sub-view-host');
    if (host) {
      host.querySelectorAll('button[onclick*="openMedicalStageModal"]').forEach(btn => {
        const oc = btn.getAttribute('onclick') || '';
        let allowed = false;
        if (oc.includes("'triage'")) allowed = hasP('med_triage');
        else if (oc.includes("'clinic'")) allowed = hasP('med_clinic');
        else if (oc.includes("'lab'")) allowed = hasP('med_lab_rad');
        else if (oc.includes("'pharmacy'")) allowed = hasP('med_pharmacy');
        btn.style.display = allowed ? '' : 'none';
      });

      host.querySelectorAll('button[onclick*="callPatientToDepartment"]').forEach(btn => {
        btn.style.display = (hasP('med_waiting_screen') || hasP('med_clinic') || hasP('med_reception')) ? '' : 'none';
      });

      host.querySelectorAll('.btn-edit-med-tk').forEach(btn => {
        btn.style.display = hasP('med_edit_tickets') ? '' : 'none';
      });
    }
  }
  window.addEventListener('click', () => setTimeout(enforceMedicalComplexPermissions, 80));
  // تنظيم أزرار المجمع الطبي كقائمة فرعية تحت "المجمع الطبي والمراكز" في القائمة الجانبية
  function mountMedicalSubMenuInSidebar() {
    const medTab = document.getElementById('admin-tab-medical');
    const sidebar = document.getElementById('hf-admin-sidebar');
    if (!medTab || !sidebar) return;

    // 1. إخفاء شريط الأزرار الأفقي المزدحم داخل صفحة المجمع الطبي
    const innerBar = medTab.querySelector('button[onclick*="switchMedicalSubView(\'tickets\')"]')?.parentElement;
    if (innerBar) {
      innerBar.style.display = 'none';
    }

    // 2. العثور على زر "المجمع الطبي والمراكز" في القائمة الجانبية
    const mainMedSideBtn = Array.from(sidebar.querySelectorAll('.hf-side-link')).find(b =>
      b.textContent.includes('المجمع الطبي')
    );
    if (!mainMedSideBtn) return;

    // إنشاء حاوية القائمة الفرعية مرة واحدة
    let subWrap = document.getElementById('hf-med-sidebar-submenu');
    if (!subWrap) {
      subWrap = document.createElement('div');
      subWrap.id = 'hf-med-sidebar-submenu';
      subWrap.style.cssText = 'padding-right:12px; margin:4px 0 8px; border-right:2px solid #10b981; display:flex; flex-direction:column; gap:3px;';
      mainMedSideBtn.insertAdjacentElement('afterend', subWrap);
    }

    // إظهار القائمة الفرعية فقط عندما يكون تبويب المجمع الطبي مفتوحاً
    const isMedOpen = !medTab.classList.contains('hidden');
    subWrap.style.display = isMedOpen ? 'flex' : 'none';
    if (!isMedOpen) return;

    const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
    const isAdm = ['admin', 'super_admin', 'مدير', 'أدمن'].includes(String(u?.role || '').toLowerCase().trim()) ||
                  String(u?.email || '').toLowerCase().trim() === 'alhafiz52025@gmail.com';
    const perms = Array.isArray(u?.permissions) ? u.permissions : [];
    const hasP = (k) => isAdm || perms.includes(k);

    const subItems = [
      { id: 'sub-med-settings', label: '⚙️ إعدادات الظهور والوحدات', show: isAdm, action: () => {
        const cfgBox = medTab.querySelector('button[onclick*="saveMedicalComplexConfig"]')?.closest('div[style*="background"]');
        if (cfgBox) cfgBox.style.display = '';
        const host = document.getElementById('medical-sub-view-host');
        if (host) host.innerHTML = '';
      }},
      { id: 'sub-med-tickets', label: '🎫 الاستقبال والعيادات والمعمل', show: hasP('med_reception') || hasP('med_triage') || hasP('med_clinic') || hasP('med_lab_rad') || hasP('med_pharmacy'), action: () => window.switchMedicalSubView('tickets') },
      { id: 'sub-med-surgery', label: '🏥 جناح العمليات', show: hasP('med_surgery_wards'), action: () => window.switchMedicalSubView('surgery') },
      { id: 'sub-med-wards', label: '🩸 الغسيل والحضّانات', show: hasP('med_surgery_wards'), action: () => window.switchMedicalSubView('wards') },
      { id: 'sub-med-inventory', label: '💊 الصيدلية والمخازن', show: hasP('med_pharmacy'), action: () => window.switchMedicalSubView('inventory') },
      { id: 'sub-med-hospitality', label: '🏛️ قاعة الاجتماعات والضيافة', show: hasP('med_reception'), action: () => window.switchMedicalSubView('hospitality') },
      { id: 'sub-med-protocols', label: '📜 البروتوكولات الرسمية', show: isAdm || hasP('med_protocols'), action: () => window.switchMedicalSubView('protocols') },
      { id: 'sub-med-sterilization', label: '🧼 التعقيم والنفايات', show: isAdm || hasP('med_sterilization') || hasP('med_surgery_wards'), action: () => window.switchMedicalSubView('sterilization') },
      { id: 'sub-med-history', label: '📋 السجل المرضي (قراءة فقط)', show: hasP('med_view_history'), action: () => window.renderReadOnlyPatientHistoryView() },
      { id: 'sub-med-reports', label: '📊 التقارير الإحصائية والمالية', show: hasP('med_reports'), action: () => window.renderAdvancedMedicalReports() },
      { id: 'sub-med-archive', label: '📁 أرشيف الروشتات والتحاليل', show: hasP('med_doc_requests'), action: () => window.renderMedicalPatientArchiveView() },
      { id: 'sub-med-shared', label: '🔗 الحالات المشتركة والصالة', show: hasP('shared_cases') || hasP('med_waiting_screen') || hasP('med_doc_requests'), action: () => window.renderSharedCasesAndScreenControl() }
    ];

    subWrap.innerHTML = subItems.filter(it => it.show).map(it => `
      <button type="button" data-subid="${it.id}" class="hf-sub-med-btn" style="text-align:right; background:transparent; border:none; padding:6px 8px; border-radius:6px; font-size:12px; font-weight:700; color:var(--text-color); cursor:pointer;">
        ${it.label}
      </button>
    `).join('');

    const cfgBox = medTab.querySelector('button[onclick*="saveMedicalComplexConfig"]')?.closest('div[style*="background"]');

    subWrap.querySelectorAll('.hf-sub-med-btn').forEach(btn => {
      btn.onclick = () => {
        subWrap.querySelectorAll('.hf-sub-med-btn').forEach(b => {
          b.style.background = 'transparent';
          b.style.color = 'var(--text-color)';
        });
        btn.style.background = '#d1fae5';
        btn.style.color = '#065f46';

        const subId = btn.dataset.subid;
        // إظهار بطاقة الإعدادات فقط عند الضغط على "إعدادات الظهور والوحدات" وإخفائها في باقي الأقسام
        if (cfgBox) {
          cfgBox.style.display = (subId === 'sub-med-settings' && isAdm) ? '' : 'none';
        }
        const item = subItems.find(x => x.id === subId);
        if (item) item.action();
      };
    });

    // عند فتح المجمع الطبي للأدمن: افتح على "إعدادات الظهور والوحدات" فقط كما طلبت
    if (isAdm && !medTab.dataset.initializedSub) {
      medTab.dataset.initializedSub = '1';
      subWrap.querySelector('[data-subid="sub-med-settings"]')?.click();
    }
  }

  // ربط القائمة الفرعية تلقائياً عند فتح تبويب المجمع الطبي أو التنقل في لوحة التحكم
  const _origRenderMedTab = window.renderAdminMedicalComplexTab;
  window.renderAdminMedicalComplexTab = async function() {
    await _origRenderMedTab();
    const medTab = document.getElementById('admin-tab-medical');
    if (medTab) delete medTab.dataset.initializedSub;
    mountMedicalSubMenuInSidebar();
  };

  window.addEventListener('click', () => setTimeout(mountMedicalSubMenuInSidebar, 60));
  // =========================================================================
  // ترقية الرقابة الكاملة للمجمع الطبي: تتبع الإجراءات بالاسم + النداء العاجل + الحذف
  // =========================================================================
  function getStaffActorName() {
    const u = window.currentUser || (() => { try { return JSON.parse(sessionStorage.getItem('hf_current_user') || 'null'); } catch (_) { return null; } })();
    return (u && (u.name || u.full_name || u.email)) || 'موظف المجمع';
  }

  // 1. تسجيل اسم موظف الاستقبال عند إصدار التذكرة
  const _origCreateTk = window.adminCreateMedicalTicket;
  window.adminCreateMedicalTicket = async function() {
    const staff = getStaffActorName();
    await _origCreateTk();
    const { data: latest } = await window.supabaseClient
      .from('medical_tickets').select('id, vitals_json').order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (latest) {
      const v = latest.vitals_json || {};
      if (!v.booked_by) {
        await window.supabaseClient.from('medical_tickets').update({
          vitals_json: { ...v, booked_by: staff, booking_source: 'staff' }
        }).eq('id', latest.id);
      }
    }
  };

  // 2. تسجيل اسم التمريض والصيدلي في مسار التذكرة
  const _origTriage = window.saveMedicalTriage;
  window.saveMedicalTriage = async function(id) {
    const nurse = getStaffActorName();
    await _origTriage(id);
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('vitals_json').eq('id', id).maybeSingle();
    if (tk) {
      await window.supabaseClient.from('medical_tickets').update({
        vitals_json: { ...(tk.vitals_json || {}), triage_by: nurse }
      }).eq('id', id);
    }
  };

  const _origDispense = window.dispenseMedicalPharmacy;
  window.dispenseMedicalPharmacy = async function(id) {
    const pharm = getStaffActorName();
    await _origDispense(id);
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('vitals_json').eq('id', id).maybeSingle();
    if (tk) {
      await window.supabaseClient.from('medical_tickets').update({
        vitals_json: { ...(tk.vitals_json || {}), dispensed_by: pharm }
      }).eq('id', id);
    }
  };

  // دالة النداء الموحدة لصالة الانتظار (ترسل رقم الدور الفعلي + التذكرة + العيادة ونوع الزيارة)
  window.callPatientToDepartment = async function(ticketId, customDest = '') {
    if (!window.supabaseClient || !ticketId) return;
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', ticketId).maybeSingle();
    if (!tk) return;

    const unitNamesMap = {
      clinic: 'العيادة',
      physio: 'قسم العلاج الطبيعي',
      lab_rad: 'معمل التحاليل والأشعة',
      pharmacy: 'الصيدلية الداخلية',
      surgery: 'جناح العمليات',
      dialysis: 'وحدة الغسيل الكلوي',
      nicu: 'وحدة الحضّانات'
    };

    let dest = String(customDest || '').trim();
    if (!dest) {
      const rawSpec = String(tk.specialty_or_service || '').trim();
      if (tk.status === 'pharmacy') {
        dest = 'الصيدلية الداخلية — لصرف العلاج';
      } else if (tk.status === 'lab_rad') {
        const req = String(tk.referred_to_unit || rawSpec || 'التحاليل والأشعة').trim();
        dest = `معمل التحاليل والأشعة — ${req}`;
      } else if (rawSpec) {
        const parts = rawSpec.split('—').map(s => s.trim());
        const baseName = parts[0];
        const kindPart = parts[1] || (tk.unit_type === 'clinic' ? 'للكشف' : '');
        const prefixed = (tk.unit_type === 'clinic' && !baseName.startsWith('عيادة'))
          ? `عيادة ${baseName}`
          : baseName;
        dest = kindPart ? `${prefixed} — ${kindPart}` : prefixed;
      } else {
        dest = unitNamesMap[tk.unit_type] || 'العيادة';
      }
    }

    const qNum = String(tk.queue_number || 1);
    const callPayload = {
      ticket_code: tk.ticket_code,
      queue_number: qNum,
      patient_name: tk.patient_name,
      clinic_name: dest,
      doctor_name: tk.doctor_name || '',
      is_urgent: false,
      called_at: new Date().toISOString()
    };

    try {
      const bc = new BroadcastChannel('alhafiz_waiting_screen');
      bc.postMessage({ type: 'CALL_PATIENT', payload: callPayload });
      bc.close();
    } catch (_) {}

    if (typeof window.push_hall_call_secure === 'function') {
      await window.push_hall_call_secure(qNum, String(tk.ticket_code || ''), dest, false);
    } else {
      await window.supabaseClient.rpc('push_hall_call_secure', {
        p_queue_no: qNum,
        p_ticket_code: String(tk.ticket_code || ''),
        p_unit_name: dest,
        p_is_urgent: false
      });
    }
  };

  // 3. دالة النداء العاجل (Priority Call) + حذف تذكرة تجريبية
  window.triggerUrgentWaitingCall = async function(ticketId) {
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', ticketId).maybeSingle();
    if (!tk) return;
    const rawSpec = String(tk.specialty_or_service || '').trim();
    const parts = rawSpec.split('—').map(s => s.trim());
    const baseName = parts[0] || 'العيادة';
    const kindPart = parts[1] || (tk.unit_type === 'clinic' ? 'للكشف' : '');
    const prefixed = (tk.unit_type === 'clinic' && !baseName.startsWith('عيادة')) ? `عيادة ${baseName}` : baseName;
    const dest = kindPart ? `${prefixed} — ${kindPart}` : prefixed;
    const callPayload = {
      ticket_code: tk.ticket_code,
      queue_number: tk.queue_number,
      patient_name: tk.patient_name,
      clinic_name: dest,
      doctor_name: tk.doctor_name || '',
      is_urgent: true,
      called_at: new Date().toISOString()
    };
    try {
      const bc = new BroadcastChannel('alhafiz_waiting_screen');
      bc.postMessage({ type: 'CALL_PATIENT', payload: callPayload });
      bc.close();
    } catch (_) {}
        await window.supabaseClient.rpc('push_hall_call_secure', {
      p_queue_no: String(tk.queue_number || 1),
      p_ticket_code: String(tk.ticket_code || ''),
      p_unit_name: dest,
      p_is_urgent: true
    });
  };

  window.deleteMedicalTicketRecord = async function(ticketId, code) {
    if (!confirm(`⚠️ هل أنت متأكد من حذف التذكرة (${code}) نهائياً؟`)) return;
    await window.supabaseClient.from('medical_tickets').delete().eq('id', ticketId);
    if (typeof window.logAdminAudit === 'function') await window.logAdminAudit('حذف تذكرة طبية', code);
    window.switchMedicalSubView('tickets');
  };

  // 4. حقن بطاقة التتبع بالاسم وزر النداء العاجل والحذف في جدول التذاكر
  const _origSubViewAudit = window.switchMedicalSubView;
  window.switchMedicalSubView = async function(view) {
    await _origSubViewAudit(view);
    if (view !== 'tickets') return;

    const { data: recentTks } = await window.supabaseClient.from('medical_tickets').select('*').order('created_at', { ascending: false }).limit(80);
    const tkMap = new Map((recentTks || []).map(t => [String(t.id), t]));
    const host = document.getElementById('medical-sub-view-host');

    host?.querySelectorAll('tbody tr').forEach(tr => {
      const printBtn = tr.querySelector('button[onclick*="printOfficialMedicalDoc"]');
      if (!printBtn) return;
      const m = String(printBtn.getAttribute('onclick') || '').match(/'([^']+)'/);
      const tkId = m ? m[1] : '';
      const tk = tkMap.get(tkId);
      if (!tk) return;

      const v = tk.vitals_json || {};
      const sourceBadge = v.booked_by
        ? `<span style="background:#e0f2fe;color:#0369a1;padding:1px 6px;border-radius:4px;font-size:10.5px;font-weight:700;">👤 استقبال: ${esc(v.booked_by)}</span>`
        : `<span style="background:#fef3c7;color:#92400e;padding:1px 6px;border-radius:4px;font-size:10.5px;font-weight:700;">🌐 تسجيل خارجي (الموقع)</span>`;

      const trailParts = [sourceBadge];
      if (v.triage_by) trailParts.push(`🩺 فرز: ${esc(v.triage_by)}`);
      if (tk.doctor_name) trailParts.push(`👨‍⚕️ د. ${esc(tk.doctor_name)}`);
      if (tk.lab_rad_file_url) trailParts.push(`🔬 معمل: ${esc(tk.lab_rad_file_url)}`);
      if (v.dispensed_by) trailParts.push(`💊 صرف: ${esc(v.dispensed_by)}`);

      const stageCell = tr.children[2];
      if (stageCell && !stageCell.querySelector('.hf-audit-trail')) {
        stageCell.insertAdjacentHTML('beforeend', `<div class="hf-audit-trail" style="margin-top:4px;font-size:10.5px;line-height:1.5;color:#334155;">${trailParts.join(' ➔ ')}</div>`);
      }

      const actionsDiv = tr.querySelector('td:last-child > div:last-child');
      if (actionsDiv && !actionsDiv.querySelector('.btn-tk-del')) {
        actionsDiv.insertAdjacentHTML('beforeend', `
          <button type="button" onclick="triggerUrgentWaitingCall('${esc(tk.id)}')" class="nav-btn" style="background:#dc2626;color:#fff;font-size:10px;padding:2px 6px;font-weight:800;">🚨 عاجل</button>
          <button type="button" onclick="deleteMedicalTicketRecord('${esc(tk.id)}','${esc(tk.ticket_code)}')" class="nav-btn btn-tk-del" style="background:#7f1d1d;color:#fff;font-size:10px;padding:2px 6px;">🗑️</button>
        `);
      }
    });
  };
   
  // 1. إدارة جدول الأيام والمواعيد المتاحة للعيادات والأقسام (للأدمن + بوابة الجمهور)
  const WEEK_DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  window.getMedicalSchedulesList = async function() {
    const cfg = window.SITE_CONFIG_CACHE || (typeof window.getFoundationSettings === 'function' ? await window.getFoundationSettings() : {});
    return Array.isArray(cfg.medical_schedules) ? cfg.medical_schedules : [
      { service: 'باطنة عامة', days: ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'], hours: 'من 10:00 ص إلى 2:00 م' },
      { service: 'أطفال وحديثي الولادة', days: ['السبت', 'الاثنين', 'الأربعاء'], hours: 'من 11:00 ص إلى 3:00 م' },
      { service: 'عظام ومفاصل', days: ['الأحد', 'الأربعاء'], hours: 'من 12:00 ظ إلى 3:00 م' },
      { service: 'العلاج الطبيعي والتأهيل', days: ['السبت', 'الاثنين', 'الأربعاء'], hours: 'من 10:00 ص إلى 4:00 م' },
      { service: 'معمل التحاليل والأشعة', days: ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'], hours: 'من 9:00 ص إلى 5:00 م' },
      { service: 'وحدة الغسيل الكلوي', days: WEEK_DAYS_AR, hours: 'طوال أيام الأسبوع (24 ساعة)' },
      { service: 'حضّانة الأطفال المبتسرين', days: WEEK_DAYS_AR, hours: 'طوال أيام الأسبوع (24 ساعة)' }
    ];
  };

  window.openMedicalSchedulesManager = async function() {
    const host = document.getElementById('medical-sub-view-host');
    if (!host) return;
    const list = await window.getMedicalSchedulesList();

    host.innerHTML = [
      '<div style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:14px;">',
      '<h4 style="margin:0 0 10px;color:#064e3b;">📅 إدارة الأيام والمواعيد المتاحة للعيادات والأطباء والوحدات</h4>',
      '<div style="background:#f8fafc;padding:10px;border-radius:8px;border:1px solid #cbd5e1;margin-bottom:12px;">',
        '<div class="grid-2">',
          '<div><label style="font-size:12px;">اسم العيادة / القسم / الطبيب *:</label><input id="sch-service" placeholder="مثال: عظام ومفاصل - د. أحمد" style="margin:0;"></div>',
          '<div><label style="font-size:12px;">مواعيد العمل اليومية *:</label><input id="sch-hours" placeholder="مثال: من 11:00 ص إلى 3:00 م" style="margin:0;"></div>',
        '</div>',
        '<div style="margin-top:8px;"><label style="font-size:12px;">الأيام المتاحة أسبوعياً *:</label>',
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;">',
            WEEK_DAYS_AR.map(d => `<label style="display:flex;align-items:center;gap:4px;font-size:12px;margin:0;cursor:pointer;"><input type="checkbox" class="chk-sch-day" value="${d}" style="width:auto;margin:0;"> ${d}</label>`).join(''),
          '</div>',
        '</div>',
        '<button type="button" onclick="saveNewMedicalSchedule()" class="action-btn" style="margin-top:10px;">💾 إضافة / تحديث الموعد</button>',
      '</div>',
      '<table><thead><tr><th>العيادة / الوحدة</th><th>الأيام المتاحة</th><th>الساعات</th><th>حذف</th></tr></thead><tbody>',
      list.map((s, idx) => `<tr>
        <td><strong>${esc(s.service)}</strong></td>
        <td>${esc((s.days || []).join(' - '))}</td>
        <td>${esc(s.hours)}</td>
        <td><button type="button" onclick="deleteMedicalSchedule(${idx})" class="nav-btn" style="background:#dc2626;color:#fff;padding:3px 7px;font-size:11px;">🗑️</button></td>
      </tr>`).join(''),
      '</tbody></table></div>'
    ].join('');
  };

  window.saveNewMedicalSchedule = async function() {
    const service = (document.getElementById('sch-service')?.value || '').trim();
    const hours = (document.getElementById('sch-hours')?.value || '').trim();
    const days = Array.from(document.querySelectorAll('.chk-sch-day:checked')).map(el => el.value);
    if (!service || !hours || days.length === 0) return alert('⚠️ أدخل اسم العيادة، الساعات، واختر يوماً واحداً على الأقل.');

    const list = await window.getMedicalSchedulesList();
    const existingIdx = list.findIndex(x => x.service === service);
    if (existingIdx >= 0) list[existingIdx] = { service, days, hours };
    else list.unshift({ service, days, hours });

    await window.supabaseClient.from('site_settings').upsert([{ id: 1, medical_schedules: list }], { onConflict: 'id' });
    if (window.SITE_CONFIG_CACHE) window.SITE_CONFIG_CACHE.medical_schedules = list;
    window.openMedicalSchedulesManager();
    alert('✅ تم حفظ جدول المواعيد وإظهاره للجمهور بنجاح.');
  };

  window.deleteMedicalSchedule = async function(idx) {
    const list = await window.getMedicalSchedulesList();
    list.splice(idx, 1);
    await window.supabaseClient.from('site_settings').upsert([{ id: 1, medical_schedules: list }], { onConflict: 'id' });
    if (window.SITE_CONFIG_CACHE) window.SITE_CONFIG_CACHE.medical_schedules = list;
    window.openMedicalSchedulesManager();
  };
  // 2. فحص أيام التواجد تلقائياً في بوابة حجز الجمهور ومنع الحجز في يوم الإجازة
  async function updatePublicBookingScheduleHint() {
    const unit = document.getElementById('med-bk-unit')?.value || 'clinic';
    const spec = document.getElementById('med-bk-spec')?.value || '';
    const dateInp = document.getElementById('med-bk-date');
    const capBox = document.getElementById('med-unit-capacity-banner');
    if (!capBox) return;

    const unitMap = { lab_rad: 'معمل التحاليل', physio: 'العلاج الطبيعي', dialysis: 'الغسيل الكلوي', nicu: 'حضّانة' };
    const keyword = unit === 'clinic' ? spec : (unitMap[unit] || spec);
    const schedules = await window.getMedicalSchedulesList();
    const matched = schedules.find(s => keyword && (s.service.includes(keyword) || keyword.includes(s.service)));

    if (!matched) return;
    let warnHtml = '';
    if (dateInp && dateInp.value) {
      const dObj = new Date(dateInp.value + 'T00:00:00');
      const dayName = WEEK_DAYS_AR[dObj.getDay()];
      if (!matched.days.includes(dayName)) {
        warnHtml = `<div style="background:#fee2e2;color:#991b1b;padding:6px 10px;border-radius:6px;margin-top:6px;font-weight:800;">⚠️ تنبيه: يوم (${dayName}) غير متاح لهذه الخدمة! يرجى اختيار أحد الأيام المتاحة أعلاه.</div>`;
      }
    }

    capBox.innerHTML += `
      <div style="background:#eff6ff;border:1px solid #93c5fd;color:#1e3a8a;padding:8px 10px;border-radius:8px;font-size:12px;margin-top:6px;">
        📅 <strong>الأيام المتاحة (${esc(matched.service)}):</strong> ${esc(matched.days.join(' - '))} | ⏰ <strong>المواعيد:</strong> ${esc(matched.hours)}
        ${warnHtml}
      </div>`;
  }

  const _origUnitChange = window.onPublicMedicalUnitChange;
  window.onPublicMedicalUnitChange = async function() {
    if (typeof _origUnitChange === 'function') await _origUnitChange();
    await updatePublicBookingScheduleHint();
    document.getElementById('med-bk-spec')?.addEventListener('change', updatePublicBookingScheduleHint);
    document.getElementById('med-bk-date')?.addEventListener('change', updatePublicBookingScheduleHint);
  };

  const _origPubSubmit = window.submitPublicMedicalBooking;
  window.submitPublicMedicalBooking = async function() {
    const unit = document.getElementById('med-bk-unit')?.value || 'clinic';
    const spec = document.getElementById('med-bk-spec')?.value || '';
    const dateVal = document.getElementById('med-bk-date')?.value || '';
    const unitMap = { lab_rad: 'معمل التحاليل', physio: 'العلاج الطبيعي', dialysis: 'الغسيل الكلوي', nicu: 'حضّانة' };
    const keyword = unit === 'clinic' ? spec : (unitMap[unit] || spec);
    const schedules = await window.getMedicalSchedulesList();
    const matched = schedules.find(s => keyword && (s.service.includes(keyword) || keyword.includes(s.service)));

    if (matched && dateVal) {
      const dayName = WEEK_DAYS_AR[new Date(dateVal + 'T00:00:00').getDay()];
      if (!matched.days.includes(dayName)) {
        return alert(`⚠️ عذراً، (${matched.service}) غير متاح يوم (${dayName}).\nالأيام المتاحة هي: ${matched.days.join(' - ')}`);
      }
    }
    if (typeof _origPubSubmit === 'function') return _origPubSubmit();
  };

  // 3. شريط التوجيه الذكي لموظف الاستقبال عند استكمال حجز خارجي بالكود أو الرقم القومي
  window.lookupExternalBookingForReception = async function() {
    const q = (document.getElementById('rec-ext-lookup')?.value || '').trim().toUpperCase();
    const resBox = document.getElementById('rec-ext-result');
    if (!q || !resBox) return;

    const { data } = await window.supabaseClient
      .from('medical_tickets')
      .select('*')
      .or(`ticket_code.eq.${q},national_id.eq.${q}`)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!data) {
      resBox.innerHTML = '<span style="color:#b91c1c;font-weight:700;">❌ لا يوجد حجز خارجي مسجل بهذا الكود أو الرقم القومي.</span>';
      return;
    }

    const nextRouteMap = {
      clinic: '🩺 التوجه إلى التمريض للفرز الطبي ثم العيادة',
      lab_rad: '🔬 التوجه مباشرة إلى المعمل / الأشعة',
      physio: '🦴 التوجه مباشرة إلى قسم العلاج الطبيعي',
      nicu: '🧸 التوجه إلى وحدة الحضّانات',
      dialysis: '🩸 التوجه إلى وحدة الغسيل الكلوي'
    };
    const routeHint = nextRouteMap[data.unit_type] || '🩺 التوجه إلى القسم المختص';

    resBox.innerHTML = `
      <div style="background:#ecfdf5;border:1.5px solid #059669;padding:10px;border-radius:8px;margin-top:6px;font-size:12.5px;">
        <strong>✅ حجز خارجي مؤكد:</strong> ${esc(data.patient_name)} (${esc(data.ticket_code)})<br>
        <strong>الخدمة المطلوبة أثناء التسجيل:</strong> <span style="color:#065f46;font-weight:800;">${esc(data.specialty_or_service)}</span><br>
        <strong>التوجيه الفوري:</strong> <span style="color:#1d4ed8;font-weight:800;">${routeHint}</span><br>
        <button type="button" onclick="confirmExternalBookingArrival('${esc(data.id)}')" class="action-btn" style="margin-top:6px;padding:5px 12px;font-size:12px;">✅ تأكيد الحضور وإصدار رقم الدور وتوجيهه</button>
      </div>`;
  };

  window.confirmExternalBookingArrival = async function(ticketId) {
    const today = new Date().toISOString().slice(0, 10);
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', ticketId).single();
    if (!tk) return;

    const extSpecBase = String(tk.specialty_or_service || '').split('—')[0].trim();
    let extQ = window.supabaseClient.from('medical_tickets').select('queue_number').eq('visit_date', today).eq('unit_type', tk.unit_type);
    if (extSpecBase) extQ = extQ.ilike('specialty_or_service', `${extSpecBase}%`);
    const { data: extMaxRow } = await extQ.order('queue_number', { ascending: false }).limit(1).maybeSingle();
    const nextQ = (Number(extMaxRow?.queue_number) || 0) + 1;
    const autoStage = (tk.unit_type === 'lab_rad') ? 'lab_rad' : 'waiting';
    const staffName = getStaffActorName();

    await window.supabaseClient.from('medical_tickets').update({
      visit_date: today,
      queue_number: nextQ,
      status: autoStage,
      payment_status: tk.is_exempt_case ? 'exempt' : 'paid',
      vitals_json: { ...(tk.vitals_json || {}), confirmed_by: staffName }
    }).eq('id', ticketId);

    alert(`✅ تم تأكيد حضور المريض ومنحه دور رقم (${nextQ}) وتوجيهه بنجاح!`);
    window.switchMedicalSubView('tickets');
  };

  // حقن شريط البحث والتوجيه الخارجي في شباك الاستقبال + زر جدول المواعيد للأدمن
  const _origSubExt = window.switchMedicalSubView;
  window.switchMedicalSubView = async function(view) {
    await _origSubExt(view);
    if (view !== 'tickets') return;

    const shiftBtn = document.querySelector('button[onclick="printDailyShiftClosing()"]');
    if (shiftBtn && !document.getElementById('btn-open-schedules-mgr')) {
      shiftBtn.insertAdjacentHTML('beforebegin', `<button type="button" id="btn-open-schedules-mgr" onclick="openMedicalSchedulesManager()" class="nav-btn" style="background:#0369a1;color:#fff;font-size:11.5px;">📅 جدول مواعيد العيادات</button>`);
    }

    const recHeader = shiftBtn?.parentElement;
    if (recHeader && !document.getElementById('rec-ext-lookup-bar')) {
      recHeader.insertAdjacentHTML('afterend', `
        <div id="rec-ext-lookup-bar" style="background:#eff6ff;border:1px solid #93c5fd;padding:8px 10px;border-radius:8px;margin-top:8px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <strong style="font-size:12px;color:#1e3a8a;">🔍 استكمال حجز خارجي (بالموقع):</strong>
            <input id="rec-ext-lookup" placeholder="أدخل كود الحجز (MED / BOK) أو الرقم القومي..." style="margin:0;flex:1;min-width:200px;padding:5px 8px;font-size:12px;">
            <button type="button" onclick="lookupExternalBookingForReception()" class="action-btn" style="margin:0;padding:5px 12px;font-size:12px;background:#1d4ed8;">فحص وتوجيه</button>
          </div>
    <div id="rec-ext-result"></div>
    </div>
  `);
    }
  };
    
  // إضافة نوع الزيارة (كشف / إعادة كشف / جلسة) في الاستقبال وربطها بشاشة الانتظار
  const _origSubVisitKind = window.switchMedicalSubView;
  window.switchMedicalSubView = async function(view) {
    await _origSubVisitKind(view);
    if (view !== 'tickets') return;

    const specInput = document.getElementById('adm-tk-spec');
    if (specInput && !document.getElementById('adm-tk-visit-kind')) {
      specInput.insertAdjacentHTML('afterend', `
        <select id="adm-tk-visit-kind" style="margin:4px 0 0;padding:5px;font-size:12px;background:#ecfdf5;border-color:#10b981;font-weight:700;">
          <option value="للكشف">🩺 كشف جديد</option>
          <option value="لإعادة الكشف">🔄 إعادة كشف / متابعة</option>
          <option value="لجلسة علاج">🦴 جلسة علاج طبيعي</option>
          <option value="للتحاليل والأشعة">🔬 تحاليل / أشعة</option>
        </select>
      `);
    }

    const shiftBtn = document.querySelector('button[onclick="printDailyShiftClosing()"]');
    if (shiftBtn && !document.getElementById('btn-open-schedules-mgr')) {
      shiftBtn.insertAdjacentHTML('beforebegin', `<button type="button" id="btn-open-schedules-mgr" onclick="openMedicalSchedulesManager()" class="nav-btn" style="background:#0369a1;color:#fff;font-size:11.5px;">📅 جدول مواعيد العيادات</button>`);
    }

    const recHeader = shiftBtn?.parentElement;
    if (recHeader && !document.getElementById('rec-ext-lookup-bar')) {
      recHeader.insertAdjacentHTML('afterend', `
        <div id="rec-ext-lookup-bar" style="background:#eff6ff;border:1px solid #93c5fd;padding:8px 10px;border-radius:8px;margin-top:8px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <strong style="font-size:12px;color:#1e3a8a;">🔍 استكمال حجز خارجي (بالموقع):</strong>
            <input id="rec-ext-lookup" placeholder="أدخل كود الحجز (MED / BOK) أو الرقم القومي..." style="margin:0;flex:1;min-width:200px;padding:5px 8px;font-size:12px;">
            <button type="button" onclick="lookupExternalBookingForReception()" class="action-btn" style="margin:0;padding:5px 12px;font-size:12px;background:#1d4ed8;">فحص وتوجيه</button>
          </div>
          <div id="rec-ext-result"></div>
        </div>
      `);
    }
  };

  // دمج نوع الزيارة في نص التخصص عند إصدار التذكرة
  const _origCreateVisitTk = window.adminCreateMedicalTicket;
  window.adminCreateMedicalTicket = async function() {
    const specEl = document.getElementById('adm-tk-spec');
    const kindEl = document.getElementById('adm-tk-visit-kind');
    if (specEl && kindEl && specEl.value.trim() && !specEl.value.includes('—')) {
      specEl.value = `${specEl.value.trim()} — ${kindEl.value}`;
    }
    await _origCreateVisitTk();
  };
})();

