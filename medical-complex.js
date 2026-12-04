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
      root.innerHTML = `<div class="card" style="text-align:center; padding:30px;"><h3>🔒 هذا القسم قيد التجهيز الإداري حالياً</h3><button type="button" onclick="showSection('home')" class="action-btn">العودة للرئيسية</button></div>`;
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
            ${isLiveMode ? `<button type="button" onclick="document.getElementById('med-public-booking-box')?.scrollIntoView({behavior:'smooth'})" class="nav-btn" style="background:#fff; color:#064e3b; font-weight:800;">📅 احجز موعداً الآن</button>` : ''}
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
                <div><label>السن</label><input id="med-bk-age" placeholder="مثال: 35 سنة"></div>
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
        ` : `
          <div style="background:#fffbeb; border:1px solid #f59e0b; border-radius:12px; padding:16px; text-align:center;">
            <strong style="color:#92400e; font-size:15px;">🚧 بوابة الحجز الإلكتروني ستُفتح فور استكمال التجهيزات وإعلان موعد الافتتاح الرسمي.</strong>
          </div>
        `}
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

    let isExempt = false;
    const { data: fam } = await window.supabaseClient.from('families').select('id').eq('national_id', nid).eq('status', 'approved').maybeSingle();
    if (fam) isExempt = true;
    const defaultFees = { clinic: 30, lab_rad: 50, surgery: 0, dialysis: 0, nicu: 0, workshop: 0 };
    const fee = isExempt ? 0 : (defaultFees[unit] || 30);
    const code = 'MED-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    const { count } = await window.supabaseClient.from('medical_tickets').select('*', { count: 'exact', head: true }).eq('visit_date', visitDate).eq('unit_type', unit);
    const queueNo = (count || 0) + 1;

    const { error } = await window.supabaseClient.from('medical_tickets').insert([{
      ticket_code: code, patient_name: name, national_id: nid, phone, age, unit_type: unit,
      specialty_or_service: spec, is_exempt_case: isExempt, fee_amount: fee,
      payment_status: isExempt ? 'exempt' : 'unpaid', visit_date: visitDate, queue_number: queueNo, status: 'waiting'
    }]);
    if (error) return alert('❌ تعذر إتمام الحجز: ' + error.message);
    const feeNote = isExempt ? '✅ معفى من الرسوم تلقائياً (حالة معتمدة)' : `الرسوم الرمزية: ${fee} ج.م`;
    window.triggerInstantWhatsApp(phone, `مؤسسة الحافظ - المجمع الطبي\nتم تأكيد حجزكم أ/ ${name}\nالتذكرة: ${code} | الدور: (${queueNo})\nالقسم: ${spec} | ${feeNote}`);
    alert(`✅ تم الحجز بنجاح!\nالتذكرة: ${code}\nالدور: ${queueNo}\n${feeNote}`);
  };

  window.trackPublicMedicalRecord = async function() {
    const q = (document.getElementById('med-trk-query')?.value || '').trim().toUpperCase();
    const box = document.getElementById('med-trk-result');
    if (!q || !box) return;
    const { data } = await window.supabaseClient.from('medical_tickets').select('*').or(`ticket_code.eq.${q},national_id.eq.${q}`).order('created_at', { ascending: false }).limit(5);
    if (!data || data.length === 0) { box.innerHTML = '❌ لا توجد تذاكر مطابقة.'; return; }
    box.innerHTML = data.map(t => `<div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:10px; margin-bottom:6px; font-size:12px;">
      <strong>🎫 ${window.escapeHtml(t.ticket_code)} (دور: ${t.queue_number})</strong> — ${window.escapeHtml(t.specialty_or_service || '')}<br>
      ${t.diagnosis ? `<strong>🩺 التشخيص/الروشتة:</strong> ${window.escapeHtml(t.diagnosis)}<br>` : ''}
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
        <div style="background:#f0fdf4; border:1px solid #86efac; padding:12px; border-radius:10px; margin-bottom:14px;">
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
            <div><label style="font-size:12px;">العنوان الترويجي للقسم:</label><input id="mc-banner-title" value="${window.escapeHtml(mc.banner_title)}" style="margin:0;"></div>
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
          <button type="button" onclick="switchMedicalSubView('tickets')" class="nav-btn btn-primary">🎫 الاستقبال والعيادات والمعمل</button>
          <button type="button" onclick="switchMedicalSubView('surgery')" class="nav-btn">🏥 جناح العمليات والإفاقة</button>
          <button type="button" onclick="switchMedicalSubView('wards')" class="nav-btn">🩸 الغسيل الكلوي والحضّانات</button>
          <button type="button" onclick="switchMedicalSubView('inventory')" class="nav-btn">💊 الصيدلية والمخازن والمشغل</button>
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
  window.switchMedicalSubView = async function(view) {
    const host = document.getElementById('medical-sub-view-host');
    if (!host || !window.supabaseClient) return;

    if (view === 'tickets') {
      const { data: tickets } = await window.supabaseClient.from('medical_tickets').select('*').order('created_at', { ascending: false }).limit(60);
      host.innerHTML = `
        <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #cbd5e1; margin-bottom:10px;">
          <strong>+ إصدار تذكرة كشف / تحليل / خدمة من الاستقبال:</strong>
          <div class="grid-4" style="margin-top:6px;">
            <input id="adm-tk-name" placeholder="اسم المريض *" style="margin:0;">
            <input id="adm-tk-nid" maxlength="14" placeholder="الرقم القومي (يفحص الإعفاء)" style="margin:0;">
            <input id="adm-tk-phone" maxlength="11" placeholder="رقم الهاتف *" style="margin:0;">
            <select id="adm-tk-unit" style="margin:0;">${MEDICAL_UNITS_META.map(u => `<option value="${u.key}">${u.label}</option>`).join('')}</select>
          </div>
          <div class="grid-3" style="margin-top:6px;">
            <input id="adm-tk-spec" placeholder="التخصص / الفحص *" style="margin:0;">
            <input id="adm-tk-fee" type="number" placeholder="الرسوم الرمزية (ج.م)" value="30" style="margin:0;">
            <button type="button" onclick="adminCreateMedicalTicket()" class="action-btn" style="margin:0;">🎫 إصدار تذكرة وإيصال</button>
          </div>
        </div>
        <div style="overflow-x:auto;">
          <table>
            <thead><tr><th>التذكرة / الدور</th><th>المريض</th><th>القسم</th><th>الرسوم</th><th>الحالة الطبية</th><th>إجراءات</th></tr></thead>
            <tbody>
              ${(tickets || []).map(t => `
                <tr>
                  <td><strong>${window.escapeHtml(t.ticket_code)}</strong><br><small>دور: ${t.queue_number}</small></td>
                  <td>${window.escapeHtml(t.patient_name)}<br><small>${window.escapeHtml(t.phone || '')}</small></td>
                  <td>${window.escapeHtml(t.specialty_or_service || t.unit_type)}</td>
                  <td>${t.is_exempt_case ? '<span style="color:#166534;font-weight:700;">معفى (حالة معتمدة)</span>' : (t.fee_amount + ' ج.م')}</td>
                  <td>${window.escapeHtml(t.diagnosis || t.lab_rad_results || 'بانتظار الكشف')}</td>
                  <td><button type="button" onclick="adminUpdateTicketMedical('${t.id}')" class="nav-btn btn-gold" style="font-size:11px; padding:4px 8px;">🩺 كشف / روشتة / نتيجة</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (view === 'surgery') {
      const { data: ops } = await window.supabaseClient.from('medical_operations').select('*').order('created_at', { ascending: false });
      host.innerHTML = `
        <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #cbd5e1; margin-bottom:10px;">
          <strong>+ جدولة عملية جراحية جديدة (قائمة فحص السلامة وفصيلة الدم):</strong>
          <div class="grid-4" style="margin-top:6px;">
            <input id="op-patient" placeholder="اسم المريض *" style="margin:0;">
            <input id="op-name" placeholder="اسم العملية الجراحية *" style="margin:0;">
            <input id="op-surgeon" placeholder="اسم الجراح *" style="margin:0;">
            <input id="op-blood" placeholder="فصيلة الدم (مثال: O+)" style="margin:0;">
          </div>
          <div class="grid-3" style="margin-top:6px;">
            <input id="op-date" type="date" value="${new Date().toISOString().slice(0, 10)}" style="margin:0;">
            <label style="font-size:12px;"><input type="checkbox" id="op-consent" style="width:auto;"> تم توقيع إقرار الموافقة المستنيرة</label>
            <button type="button" onclick="adminAddOperation()" class="action-btn" style="margin:0;">🏥 حجز غرفة العمليات</button>
          </div>
        </div>
        <table>
          <thead><tr><th>المريض</th><th>العملية</th><th>الجراح</th><th>فصيلة الدم</th><th>الإقرار</th><th>الموعد</th></tr></thead>
          <tbody>
            ${(ops || []).map(o => `<tr><td><strong>${window.escapeHtml(o.patient_name)}</strong></td><td>${window.escapeHtml(o.operation_name)}</td><td>${window.escapeHtml(o.surgeon_name || '-')}</td><td>${window.escapeHtml(o.blood_group || '-')}</td><td>${o.consent_signed ? '✅ موقع' : '⚠️ غير موقع'}</td><td>${window.escapeHtml(o.scheduled_date || '')}</td></tr>`).join('')}
          </tbody>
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

  window.adminCreateMedicalTicket = async function() {
    const name = (document.getElementById('adm-tk-name')?.value || '').trim();
    const nid = (document.getElementById('adm-tk-nid')?.value || '').trim();
    const phone = (document.getElementById('adm-tk-phone')?.value || '').trim();
    const unit = document.getElementById('adm-tk-unit')?.value || 'clinic';
    const spec = (document.getElementById('adm-tk-spec')?.value || '').trim() || 'خدمة طبية';
    let fee = Number(document.getElementById('adm-tk-fee')?.value || 0);
    if (!name || !phone) return alert('⚠️ أدخل اسم المريض ورقم الهاتف.');
    let isExempt = false;
    if (nid.length === 14) {
      const { data: fam } = await window.supabaseClient.from('families').select('id').eq('national_id', nid).eq('status', 'approved').maybeSingle();
      if (fam) { isExempt = true; fee = 0; }
    }
    const code = 'MED-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    await window.supabaseClient.from('medical_tickets').insert([{ ticket_code: code, patient_name: name, national_id: nid, phone, unit_type: unit, specialty_or_service: spec, is_exempt_case: isExempt, fee_amount: fee, payment_status: isExempt ? 'exempt' : 'paid', status: 'waiting' }]);
    alert(`✅ تم إصدار التذكرة: ${code}\n${isExempt ? 'معفى تلقائياً (حالة معتمدة)' : 'الرسوم: ' + fee + ' ج.م'}`);
    window.switchMedicalSubView('tickets');
  };

  window.adminUpdateTicketMedical = async function(id) {
    const diag = prompt('اكتب التشخيص الطبي / الروشتة الإلكترونية / نتيجة التحليل أو الأشعة:');
    if (!diag) return;
    await window.supabaseClient.from('medical_tickets').update({ diagnosis: diag, lab_rad_results: diag, status: 'completed' }).eq('id', id);
    window.switchMedicalSubView('tickets');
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

    const contractLabels = { monthly: 'أجر شهري ثابت', percentage: 'نسبة من الكشوف / الجلسات', volunteer: 'تبرع / تطوع بدون أجر', mixed: 'أساسي + نسبة' };

    box.innerHTML = `
      <div class="card" style="border-top:4px solid #1e3a8a;">
        <h3 style="margin:0 0 10px; color:#1e3a8a;">💳 الموارد البشرية والرواتب والأجور والتأمينات (طبقاً للقانون المصري)</h3>
        <div style="background:#eff6ff; border:1px solid #93c5fd; border-radius:10px; padding:12px; margin-bottom:14px;">
          <h4 style="margin:0 0 8px; color:#1e3a8a;">➕ إضافة موظف / طبيب / مدرب لملف الرواتب والتعاقد</h4>
          <div class="grid-4">
            <input id="pr-name" placeholder="الاسم الكامل *" style="margin:0;">
            <input id="pr-job" placeholder="المسمى الوظيفي *" style="margin:0;">
            <select id="pr-dept" style="margin:0;"><option>إدارة المؤسسة</option><option>العيادات الخارجية</option><option>الصيدلية</option><option>المعمل والأشعة</option><option>جناح العمليات</option><option>الغسيل الكلوي</option><option>حضّانة المبتسرين</option><option>مشغل الإنتاج</option></select>
            <select id="pr-contract" style="margin:0;"><option value="monthly">أجر شهري ثابت</option><option value="percentage">نسبة من الكشوف / الجلسات</option><option value="volunteer">تبرع / تطوع بدون أجر</option><option value="mixed">أساسي + نسبة</option></select>
          </div>
          <div class="grid-4" style="margin-top:8px;">
            <input id="pr-base" type="number" placeholder="الراتب الأساسي (ج.م)" value="0" style="margin:0;">
            <input id="pr-allow" type="number" placeholder="البدلات الثابتة (ج.م)" value="0" style="margin:0;">
            <input id="pr-pct" type="number" placeholder="النسبة % (إن وجدت)" value="0" style="margin:0;">
            <input id="pr-ins-sal" type="number" placeholder="الأجر التأميني (0 لغير المؤمن)" value="0" style="margin:0;">
          </div>
          <div class="grid-4" style="margin-top:8px;">
            <select id="pr-payout" style="margin:0;"><option value="wallet">📱 محفظة إلكترونية</option><option value="instapay">⚡ InstaPay</option><option value="bank">🏦 تحويل بنكي / IBAN</option><option value="cash">💵 نقدي بإيصال</option></select>
            <input id="pr-bank" placeholder="اسم البنك / المحفظة" style="margin:0;">
            <input id="pr-acc" placeholder="رقم الحساب البنكي / المحفظة *" style="margin:0;">
            <button type="button" onclick="adminSaveStaffPayrollProfile()" class="action-btn" style="margin:0; background:#1e3a8a;">💾 حفظ</button>
          </div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <h4 style="margin:0; color:#064e3b;">📋 مسير الرواتب الإلكتروني لشهر (${curMonth})</h4>
          <button type="button" onclick="adminGenerateMonthlyPayroll('${curMonth}')" class="action-btn">⚙️ احتساب وتوليد مسير الرواتب (تأمينات 11% + ضرائب)</button>
        </div>
        <div style="overflow-x:auto;">
          <table>
            <thead><tr><th>الاسم والوظيفة</th><th>التعاقد</th><th>الأساسي والبدلات</th><th>تأمينات (11%)</th><th>ضريبة كسب عمل</th><th>الصافي المستحق</th><th>بيانات التحويل</th></tr></thead>
            <tbody>
              ${(sheets && sheets.length > 0) ? sheets.map(s => `
                <tr>
                  <td><strong>${window.escapeHtml(s.staff_name)}</strong><br><small>${window.escapeHtml(s.job_title || '')}</small></td>
                  <td>${contractLabels[s.contract_type] || s.contract_type}</td>
                  <td>${Number(s.base_salary) + Number(s.allowances)} ج.م</td>
                  <td>${s.social_ins_worker} ج.م</td>
                  <td>${s.income_tax} ج.م</td>
                  <td><strong style="color:#047857;">${s.net_payable} ج.م</strong></td>
                  <td><small>${window.escapeHtml(s.payout_method || '')}: ${window.escapeHtml(s.account_or_wallet_no || '-')}</small></td>
                </tr>`).join('') : (staff || []).map(st => `
                <tr>
                  <td><strong>${window.escapeHtml(st.staff_name)}</strong><br><small>${window.escapeHtml(st.job_title)}</small></td>
                  <td>${contractLabels[st.contract_type] || st.contract_type}</td>
                  <td>${Number(st.base_salary) + Number(st.allowances)} ج.م</td>
                  <td>${st.insured_salary > 0 ? Math.round(st.insured_salary * 0.11) + ' ج.م' : 'غير مؤمن'}</td>
                  <td>تُحسب عند التوليد</td>
                  <td><strong>—</strong></td>
                  <td><small>${window.escapeHtml(st.bank_name || '')} (${window.escapeHtml(st.account_or_wallet_no || '-')})</small></td>
                </tr>`).join('')}
            </tbody>
          </table>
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
