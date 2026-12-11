// hr-payroll-dashboard.js - إدارة طاقم المجمع الطبي والمؤسسة والرواتب والتأمينات وسجل الأعمال
(function() {
  function canManageHR() {
    const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
    if (!u) return false;
    const role = String(u.role || '').toLowerCase();
    const perms = Array.isArray(u.permissions) ? u.permissions : [];
    return ['admin', 'super_admin', 'مدير', 'أدمن'].includes(role) || perms.includes('hr_payroll');
  }

  // مراقب خفيف وآمن لشاشة الموارد البشرية فقط (لا يلمس تبويب الأعضاء نهائياً)
  let hrTimer = null;
  const hrObserver = new MutationObserver(() => {
    if (hrTimer) return;
    hrTimer = setTimeout(() => {
      hrTimer = null;
      const hrHeader = Array.from(document.querySelectorAll('h2, h3, h4')).find(el => el.textContent && el.textContent.includes('الموارد البشرية والرواتب'));
      if (hrHeader && !document.getElementById('hf-hr-enhanced-panel')) {
        window.__hfEnhanceExistingHRScreen(hrHeader.parentElement);
      }
    }, 150);
  });
  hrObserver.observe(document.body, { childList: true, subtree: true });

  window.__hfEnhanceExistingHRScreen = async function(container) {
    if (!container || document.getElementById('hf-hr-enhanced-panel')) return;
    const marker = document.createElement('div');
    marker.id = 'hf-hr-enhanced-panel';
    container.prepend(marker);

    if (!canManageHR()) {
      container.innerHTML = '<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:20px;border-radius:12px;font-weight:800;text-align:center;">⛔ إدارة شؤون العاملين والرواتب مقتصرة على الأدمن والمخوّلين فقط.</div>';
      return;
    }

    const formGrid = container.querySelector('input[placeholder*="الاسم الكامل"]')?.closest('div')?.parentElement;
    if (formGrid) {
      const midInputs = Array.from(formGrid.querySelectorAll('input')).filter(inp => inp.type === 'number' || inp.value === '0' || !inp.placeholder);
      const titles = ['الراتب الأساسي (ج.م)', 'البدلات الثابتة (ج.م)', 'نسبة الطبيب / الصيدلي (%)', 'الأجر التأميني (0 = غير مؤمّن)'];
      midInputs.slice(0, 4).forEach((inp, i) => {
        if (!inp.dataset.titled) {
          inp.dataset.titled = '1';
          const lbl = document.createElement('span');
          lbl.style.cssText = 'display:block;font-size:10.5px;font-weight:800;color:#065f46;margin-bottom:2px;';
          lbl.textContent = titles[i];
          inp.parentElement.insertBefore(lbl, inp);
        }
      });

      const paySelect = Array.from(formGrid.querySelectorAll('select')).find(s => s.innerHTML.includes('محفظة'));
      if (paySelect && !paySelect.innerHTML.includes('instapay')) {
        paySelect.innerHTML += '<option value="instapay">⚡ إنستا باي (InstaPay)</option><option value="bank">🏦 حساب بنكي (IBAN)</option><option value="cash">💵 نقدي بالخزينة</option>';
      }
      const accInput = formGrid.querySelector('input[placeholder*="رقم الحساب"]');
      if (accInput && !document.getElementById('btn-add-extra-acc')) {
        const addAccBtn = document.createElement('button');
        addAccBtn.id = 'btn-add-extra-acc';
        addAccBtn.type = 'button';
        addAccBtn.style.cssText = 'margin-top:4px;background:#e0f2fe;color:#0369a1;border:1px solid #7dd3fc;border-radius:6px;padding:3px 8px;font-size:11px;font-weight:700;cursor:pointer;';
        addAccBtn.textContent = '➕ إضافة حساب آخر (محفظة / إنستا / بنك)';
        addAccBtn.onclick = () => {
          const extra = prompt('أدخل الحساب الإضافي (مثال: إنستا باي user@instapay أو محفظة 010... أو حساب بنكي):');
          if (extra && extra.trim()) accInput.value = (accInput.value ? accInput.value + ' | ' : '') + extra.trim();
        };
        accInput.parentElement.appendChild(addAccBtn);
      }
    }
    window.__hfRenderEnhancedStaffAndPayroll(container);
  };
  window.__hfRenderEnhancedStaffAndPayroll = async function(container) {
    const { data: staff } = await window.supabaseClient
      .from('staff_payroll_profiles')
      .select('*')
      .order('created_at', { ascending: false });
    const list = Array.isArray(staff) ? staff : [];
    const monthStr = new Date().toISOString().slice(0, 7);

    const rowsHtml = list.map(s => {
      const base = Number(s.base_salary || 0);
      const allow = Number(s.allowances || 0);
      const ins = s.is_insured ? Math.round(Number(s.insured_salary || 0) * 0.11) : 0;
      const insTag = s.is_insured
        ? `<span style="color:#15803d;font-weight:700;">مؤمّن (${ins} ج)</span>`
        : '<span style="color:#b45309;">غير مؤمّن</span>';
      const safeName = String(s.staff_name || '').replace(/'/g, '');
      const safeJob = String(s.job_title || '').replace(/'/g, '');
      const safeAcc = String(s.account_or_wallet_no || '-').replace(/'/g, '');
      const safeNid = String(s.national_id || '').replace(/'/g, '');

      return `<tr id="hr-row-${s.id}">
        <td style="padding:7px;border:1px solid #cbd5e1;"><strong>${s.staff_name}</strong><br><small>${s.job_title || ''} (${s.department || ''})</small></td>
        <td style="padding:7px;border:1px solid #cbd5e1;">${base + allow} ج.م<br><small>${insTag}</small></td>
        <td style="padding:7px;border:1px solid #cbd5e1;font-size:11.5px;">${s.payout_method || '-'}: ${s.account_or_wallet_no || '-'}</td>
        <td style="padding:7px;border:1px solid #cbd5e1;"><input type="number" id="hr-abs-${s.id}" value="0" min="0" style="width:55px;margin:0;padding:4px;" oninput="recalcHRRowNet('${s.id}',${base + allow - ins})"></td>
        <td style="padding:7px;border:1px solid #cbd5e1;"><input type="number" id="hr-ded-${s.id}" value="0" min="0" style="width:70px;margin:0;padding:4px;" oninput="recalcHRRowNet('${s.id}',${base + allow - ins})"></td>
        <td style="padding:7px;border:1px solid #cbd5e1;"><input type="number" id="hr-bon-${s.id}" value="0" min="0" style="width:70px;margin:0;padding:4px;" oninput="recalcHRRowNet('${s.id}',${base + allow - ins})"></td>
        <td style="padding:7px;border:1px solid #cbd5e1;font-weight:900;color:#065f46;" id="hr-net-${s.id}">${base + allow - ins} ج.م</td>
        <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;white-space:nowrap;">
          <button type="button" onclick="editHRProfileModal('${s.id}')" class="nav-btn" style="font-size:11px;padding:3px 6px;" title="تعديل">✏️</button>
          <button type="button" onclick="printStaffPayslip('${s.id}','${safeName}','${safeJob}',${base + allow},${ins},'${safeAcc}')" class="nav-btn" style="background:#0369a1;color:#fff;font-size:11px;padding:3px 6px;" title="مفردات مرتب">🖨️</button>
          <button type="button" onclick="openStaffCasesByName('${safeName}','${safeNid}')" class="nav-btn" style="background:#0f766e;color:#fff;font-size:11px;padding:3px 6px;" title="حالاته">📋</button>
          <button type="button" onclick="issueTempResetByName('${safeName}','${safeNid}')" class="nav-btn" style="background:#d97706;color:#fff;font-size:11px;padding:3px 6px;" title="رمز مؤقت">🔑</button>
          <button type="button" onclick="deleteHRProfile('${s.id}')" class="nav-btn" style="background:#dc2626;color:#fff;font-size:11px;padding:3px 6px;" title="حذف">🗑️</button>
        </td>
      </tr>`;
    }).join('') || '<tr><td colspan="8" style="text-align:center;padding:12px;">لا يوجد عاملون مسجلون</td></tr>';

    const box = document.createElement('div');
    box.style.cssText = 'margin-top:16px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:14px;';
    box.innerHTML = `<h4 style="margin:0 0 10px;color:#064e3b;">⚙️ إدارة الطاقم، الغياب، الخصم، والمكافآت (${monthStr})</h4>
      <div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;background:#fff;">
      <thead><tr style="background:#0f766e;color:#fff;"><th style="padding:7px;">الموظف / الطبيب</th><th>الراتب والتأمين</th><th>وسيلة التحويل</th><th>غياب</th><th>خصم</th><th>مكافأة</th><th>الصافي</th><th>إجراءات</th></tr></thead>
      <tbody>${rowsHtml}</tbody></table></div>`;
    container.appendChild(box);
  };

  window.recalcHRRowNet = function(id, baseAfterIns) {
    const abs = Number(document.getElementById('hr-abs-' + id)?.value || 0);
    const ded = Number(document.getElementById('hr-ded-' + id)?.value || 0);
    const bon = Number(document.getElementById('hr-bon-' + id)?.value || 0);
    const dayRate = baseAfterIns > 0 ? (baseAfterIns / 30) : 0;
    const el = document.getElementById('hr-net-' + id);
    if (el) el.textContent = Math.max(0, Math.round(baseAfterIns - (abs * dayRate) - ded + bon)) + ' ج.م';
  };
  window.editHRProfileModal = async function(id) {
    const { data: s } = await window.supabaseClient.from('staff_payroll_profiles').select('*').eq('id', id).single();
    if (!s) return;
    document.getElementById('hf-hr-edit-modal')?.remove();
    const m = document.createElement('div');
    m.id = 'hf-hr-edit-modal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.7);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';
    m.innerHTML =
      '<div style="background:#fff;border-radius:16px;max-width:620px;width:100%;padding:20px;max-height:90vh;overflow-y:auto;">' +
        '<h3 style="margin:0 0 12px;color:#064e3b;">✏️ تعديل كافة بيانات الموظف / الطبيب</h3>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;">' +
          '<div><label style="font-size:11px;font-weight:700;">الاسم الكامل</label><input id="ed-hr-name" value="' + (s.staff_name || '') + '" style="margin:0;"></div>' +
          '<div><label style="font-size:11px;font-weight:700;">الرقم القومي</label><input id="ed-hr-nid" maxlength="14" value="' + (s.national_id || '') + '" style="margin:0;"></div>' +
          '<div><label style="font-size:11px;font-weight:700;">الهاتف</label><input id="ed-hr-phone" maxlength="11" value="' + (s.phone || '') + '" style="margin:0;"></div>' +
          '<div><label style="font-size:11px;font-weight:700;">المسمى الوظيفي</label><input id="ed-hr-job" value="' + (s.job_title || '') + '" style="margin:0;"></div>' +
          '<div><label style="font-size:11px;font-weight:700;">القسم</label><input id="ed-hr-dept" value="' + (s.department || '') + '" style="margin:0;"></div>' +
          '<div><label style="font-size:11px;font-weight:700;">الراتب الأساسي</label><input id="ed-hr-base" type="number" value="' + (s.base_salary || 0) + '" style="margin:0;"></div>' +
          '<div><label style="font-size:11px;font-weight:700;">البدلات الثابتة</label><input id="ed-hr-allow" type="number" value="' + (s.allowances || 0) + '" style="margin:0;"></div>' +
          '<div><label style="font-size:11px;font-weight:700;">نسبة الطبيب (%)</label><input id="ed-hr-rate" type="number" value="' + (s.percentage_rate || 0) + '" style="margin:0;"></div>' +
          '<div><label style="font-size:11px;font-weight:700;">التأمينات</label><select id="ed-hr-ins" style="margin:0;"><option value="false"' + (!s.is_insured ? ' selected' : '') + '>❌ غير مؤمّن</option><option value="true"' + (s.is_insured ? ' selected' : '') + '>✅ مؤمّن عليه</option></select></div>' +
          '<div><label style="font-size:11px;font-weight:700;">الأجر التأميني</label><input id="ed-hr-inssal" type="number" value="' + (s.insured_salary || 0) + '" style="margin:0;"></div>' +
          '<div><label style="font-size:11px;font-weight:700;">وسيلة الصرف</label><select id="ed-hr-pay" style="margin:0;"><option value="instapay"' + (s.payout_method === 'instapay' ? ' selected' : '') + '>⚡ إنستا باي</option><option value="bank"' + (s.payout_method === 'bank' ? ' selected' : '') + '>🏦 حساب بنكي</option><option value="wallet"' + (s.payout_method === 'wallet' ? ' selected' : '') + '>📱 محفظة</option><option value="cash"' + (s.payout_method === 'cash' ? ' selected' : '') + '>💵 نقدي</option></select></div>' +
          '<div><label style="font-size:11px;font-weight:700;">اسم البنك</label><input id="ed-hr-bank" value="' + (s.bank_name || '') + '" style="margin:0;"></div>' +
          '<div style="grid-column:1/-1;"><label style="font-size:11px;font-weight:700;">الحسابات (بنك / إنستا / محفظة)</label>' +
            '<div style="display:flex;gap:6px;"><input id="ed-hr-acc" value="' + (s.account_or_wallet_no || '') + '" style="margin:0;flex:1;">' +
            '<button type="button" onclick="const v=prompt(\'أضف حساباً إضافياً:\');if(v){const e=document.getElementById(\'ed-hr-acc\');e.value=(e.value?e.value+\' | \':\'\')+v.trim();}" class="nav-btn" style="background:#e0f2fe;color:#0369a1;margin:0;font-size:11px;">➕ حساب آخر</button></div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px;">' +
          '<button type="button" onclick="document.getElementById(\'hf-hr-edit-modal\').remove()" class="nav-btn">إلغاء</button>' +
          '<button type="button" onclick="saveFullHRProfileEdit(\'' + s.id + '\')" class="action-btn" style="margin:0;">💾 حفظ التعديلات</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);
  };

  window.saveFullHRProfileEdit = async function(id) {
    await window.supabaseClient.from('staff_payroll_profiles').update({
      staff_name: document.getElementById('ed-hr-name').value.trim(),
      national_id: document.getElementById('ed-hr-nid').value.trim(),
      phone: document.getElementById('ed-hr-phone').value.trim(),
      job_title: document.getElementById('ed-hr-job').value.trim(),
      department: document.getElementById('ed-hr-dept').value.trim(),
      base_salary: Number(document.getElementById('ed-hr-base').value || 0),
      allowances: Number(document.getElementById('ed-hr-allow').value || 0),
      percentage_rate: Number(document.getElementById('ed-hr-rate').value || 0),
      is_insured: document.getElementById('ed-hr-ins').value === 'true',
      insured_salary: Number(document.getElementById('ed-hr-inssal').value || 0),
      payout_method: document.getElementById('ed-hr-pay').value,
      bank_name: document.getElementById('ed-hr-bank').value.trim(),
      account_or_wallet_no: document.getElementById('ed-hr-acc').value.trim()
    }).eq('id', id);
    document.getElementById('hf-hr-edit-modal')?.remove();
    document.getElementById('hf-hr-enhanced-panel')?.remove();
    alert('✅ تم تحديث كافة بيانات الموظف بنجاح.');
  };

  window.deleteHRProfile = async function(id) {
    if (!confirm('⚠️ هل أنت متأكد من حذف هذا الموظف نهائياً من سجل الرواتب؟')) return;
    await window.supabaseClient.from('staff_payroll_profiles').delete().eq('id', id);
    document.getElementById('hr-row-' + id)?.remove();
  };
  window.printStaffPayslip = function(id, staffName, jobTitle, baseTotal, insAmount, accInfo) {
    const abs = Number(document.getElementById('hr-abs-' + id)?.value || 0);
    const ded = Number(document.getElementById('hr-ded-' + id)?.value || 0);
    const bon = Number(document.getElementById('hr-bon-' + id)?.value || 0);
    const netText = document.getElementById('hr-net-' + id)?.textContent || (baseTotal + ' ج.م');
    const w = window.open('', '_blank', 'width=650,height=650');
    w.document.write(
      '<html lang="ar" dir="rtl"><head><title>مفردات مرتب - ' + staffName + '</title></head>' +
      '<body style="font-family:Tahoma,Arial,sans-serif;padding:24px;border:2px solid #064e3b;margin:12px;">' +
      '<h3 style="text-align:center;color:#064e3b;margin:0;">🏛 مؤسسة الحافظ للتنمية والخدمات</h3>' +
      '<p style="text-align:center;font-size:12px;color:#475569;">إيصال استلام راتب شهر (' + new Date().toISOString().slice(0, 7) + ')</p><hr>' +
      '<p><strong>الاسم:</strong> ' + staffName + ' | <strong>الوظيفة:</strong> ' + jobTitle + '</p>' +
      '<p><strong>وسيلة التحويل:</strong> ' + accInfo + '</p>' +
      '<table border="1" cellpadding="8" style="width:100%;border-collapse:collapse;text-align:center;margin:14px 0;font-size:13px;">' +
      '<tr style="background:#064e3b;color:#fff;"><th>الأساسي والبدلات</th><th>التأمينات</th><th>الغياب</th><th>الخصومات</th><th>المكافآت</th><th>الصافي</th></tr>' +
      '<tr><td>' + baseTotal + ' ج</td><td>' + insAmount + ' ج</td><td>' + abs + ' يوم</td><td>' + ded + ' ج</td><td>' + bon + ' ج</td><td><strong>' + netText + '</strong></td></tr></table>' +
      '<div style="display:flex;justify-content:space-between;margin-top:36px;font-weight:700;"><div>توقيع المستلم: .................</div><div>اعتماد أمين الصندوق: .................</div></div>' +
      '<script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script></body></html>'
    );
    w.document.close();
  };

  window.openStaffCasesByName = async function(staffName, nid) {
    let q = window.supabaseClient.from('users_profiles').select('*').limit(1);
    q = nid ? q.eq('national_id', nid) : q.ilike('full_name', '%' + staffName + '%');
    const { data } = await q;
    const u = data && data[0];
    if (!u) return alert('⚠️ هذا الموظف مسجل في الرواتب فقط وليس له حساب دخول في الأعضاء.');
    const [{ data: fams }, { data: tks }] = await Promise.all([
      window.supabaseClient.from('families').select('tracking_code, applicant_name, village_hamlet, status, created_at').eq('assigned_researcher_id', u.id).order('created_at', { ascending: false }),
      window.supabaseClient.from('medical_tickets').select('ticket_code, patient_name, specialty_or_service, visit_date').ilike('doctor_name', '%' + u.full_name + '%').order('created_at', { ascending: false }).limit(60)
    ]);
    const famRows = (fams || []).map(f => '<tr><td>' + f.tracking_code + '</td><td>' + (f.applicant_name || '-') + '</td><td>' + (f.village_hamlet || '-') + '</td><td>' + f.status + '</td><td>' + (f.created_at || '').slice(0, 10) + '</td></tr>').join('') || '<tr><td colspan="5">لا توجد حالات أسر مسجلة باسمه</td></tr>';
    const tkRows = (tks || []).map(t => '<tr><td>' + t.ticket_code + '</td><td>' + t.patient_name + '</td><td>' + (t.specialty_or_service || '-') + '</td><td>' + (t.visit_date || '-') + '</td></tr>').join('') || '<tr><td colspan="4">لا توجد تذاكر طبية مسجلة باسمه</td></tr>';
    const w = window.open('', '_blank', 'width=850,height=750');
    w.document.write(
      '<html lang="ar" dir="rtl"><head><title>سجل مراجعة - ' + u.full_name + '</title>' +
      '<style>body{font-family:Tahoma,Arial,sans-serif;padding:20px;}table{width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13px;}th,td{border:1px solid #94a3b8;padding:7px;text-align:center;}th{background:#064e3b;color:#fff;}</style></head>' +
      '<body><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #064e3b;padding-bottom:10px;margin-bottom:14px;">' +
      '<div><strong style="font-size:18px;color:#064e3b;">🏛 مؤسسة الحافظ — كشف مراجعة الحالات والأعمال</strong><div>العضو: <b>' + u.full_name + '</b></div></div>' +
      '<button onclick="window.print()" style="background:#064e3b;color:#fff;border:none;padding:8px 16px;border-radius:8px;cursor:pointer;font-weight:700;">🖨️ طباعة الكشف</button></div>' +
      '<h4>1️⃣ الحالات الاجتماعية (' + (fams || []).length + ')</h4>' +
      '<table><thead><tr><th>الكود</th><th>المستفيد</th><th>القرية</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' + famRows + '</tbody></table>' +
      '<h4>2️⃣ الحالات الطبية (' + (tks || []).length + ')</h4>' +
      '<table><thead><tr><th>التذكرة</th><th>المريض</th><th>التخصص</th><th>التاريخ</th></tr></thead><tbody>' + tkRows + '</tbody></table></body></html>'
    );
    w.document.close();
  };

  window.issueTempResetByName = async function(staffName, nid) {
    let q = window.supabaseClient.from('users_profiles').select('*').limit(1);
    q = nid ? q.eq('national_id', nid) : q.ilike('full_name', '%' + staffName + '%');
    const { data } = await q;
    const u = data && data[0];
    if (!u) return alert('⚠️ هذا الموظف ليس له حساب دخول في الأعضاء.');
    const tempCode = String(Math.floor(100000 + Math.random() * 900000));
    await window.supabaseClient.from('users_profiles').update({ temp_code: tempCode, must_change_password: true }).eq('id', u.id);
    alert('🔑 تم إصدار رمز الدخول المؤقت لـ (' + u.full_name + '): ' + tempCode);
    if (u.phone && typeof window.triggerInstantWhatsApp === 'function') {
      window.triggerInstantWhatsApp(u.phone, 'مرحباً أ/ ' + u.full_name + '\nرمز الدخول المؤقت الخاص بك في مؤسسة الحافظ: ' + tempCode);
    }
  };
    // تقرير الرقابة الشاملة لأداء جميع موظفي المؤسسة والمجمع الطبي والتسوية المالية بالاسم
  window.openStaffPerformanceAndCashReport = async function() {
    if (!canManageHR()) return alert('⛔ متاح للأدمن وفريق الموارد البشرية فقط.');
    const today = new Date().toISOString().slice(0, 10);
    const firstOfMonth = today.slice(0, 8) + '01';

    const [{ data: users }, { data: fams }, { data: tks }] = await Promise.all([
      window.supabaseClient.from('users_profiles').select('id, full_name, email, role, job_title').eq('account_status', 'active'),
      window.supabaseClient.from('families').select('created_by_email, assigned_to_email, status, created_at').gte('created_at', firstOfMonth),
      window.supabaseClient.from('medical_tickets').select('doctor_name, lab_rad_file_url, fee_amount, visit_date, vitals_json').gte('visit_date', firstOfMonth)
    ]);

    const staffList = users || [];
    const families = fams || [];
    const tickets = tks || [];

    const rowsHtml = staffList.map(u => {
      const name = (u.full_name || '').trim();
      const email = (u.email || '').trim().toLowerCase();

      const casesCreated = families.filter(f => String(f.created_by_email || '').toLowerCase() === email).length;
      const casesAssigned = families.filter(f => String(f.assigned_to_email || '').toLowerCase() === email).length;

      let recCount = 0, recCash = 0, triageCount = 0, docCount = 0, labCount = 0, pharmCount = 0;
      tickets.forEach(t => {
        const v = t.vitals_json || {};
        if (name && String(v.booked_by || '').includes(name)) {
          recCount++;
          recCash += Number(t.fee_amount || 0);
        }
        if (name && String(v.triage_by || '').includes(name)) triageCount++;
        if (name && String(t.doctor_name || '').includes(name)) docCount++;
        if (name && String(t.lab_rad_file_url || '').includes(name)) labCount++;
        if (name && String(v.dispensed_by || '').includes(name)) pharmCount++;
      });

      const totalActions = casesCreated + recCount + triageCount + docCount + labCount + pharmCount;
      return `
        <tr>
          <td style="padding:7px;border:1px solid #cbd5e1;"><strong>${name}</strong><br><small>${u.job_title || u.role}</small></td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${casesCreated} تسجيل / ${casesAssigned} إسناد</td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${recCount} تذكرة<br><strong style="color:#047857;">(${recCash} ج.م)</strong></td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${triageCount} فرز</td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${docCount} كشف</td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${labCount} فحص</td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${pharmCount} صرف</td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;font-weight:900;background:#ecfdf5;">${totalActions}</td>
        </tr>`;
    }).join('');

    const w = window.open('', '_blank', 'width=1050,height=780');
    w.document.write(`
      <html lang="ar" dir="rtl"><head><title>تقرير رقابة الأداء والعهدة المالية</title>
      <style>body{font-family:Tahoma,Arial,sans-serif;padding:20px;color:#0f172a;}table{width:100%;border-collapse:collapse;font-size:12.5px;}th,td{border:1px solid #94a3b8;padding:7px;}th{background:#064e3b;color:#fff;}</style></head>
      <body>
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #064e3b;padding-bottom:10px;margin-bottom:14px;">
          <div><strong style="font-size:18px;color:#064e3b;">🏛 مؤسسة الحافظ — تقرير رقابة أداء الفريق والتسوية المالية (${firstOfMonth} إلى ${today})</strong></div>
          <button onclick="window.print()" style="background:#064e3b;color:#fff;border:none;padding:8px 16px;border-radius:8px;cursor:pointer;font-weight:700;">🖨️ طباعة التقرير</button>
        </div>
        <table>
          <thead><tr><th>الموظف / الطبيب / الباحث</th><th>الحالات الخيرية</th><th>الاستقبال والتحصيل</th><th>التمريض</th><th>العيادات</th><th>المعمل والأشعة</th><th>الصيدلية</th><th>إجمالي الحركات</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body></html>`);
    w.document.close();
  };

  // حقن زر تقرير الرقابة تلقائياً داخل شاشة HR
  const _origEnhanceHR = window.__hfEnhanceExistingHRScreen;
  window.__hfEnhanceExistingHRScreen = async function(container) {
    await _origEnhanceHR(container);
    if (container && !document.getElementById('btn-hr-perf-audit')) {
      const btn = document.createElement('button');
      btn.id = 'btn-hr-perf-audit';
      btn.type = 'button';
      btn.className = 'action-btn';
      btn.style.cssText = 'background:#1e3a8a;margin:8px 0;font-size:12.5px;';
      btn.textContent = '📊 تقرير رقابة أداء جميع العاملين والتسوية المالية بالاسم';
      btn.onclick = window.openStaffPerformanceAndCashReport;
      container.insertBefore(btn, container.children[1] || null);
    }
  };
})();
