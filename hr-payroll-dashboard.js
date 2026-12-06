// hr-payroll-dashboard.js - نسخة محسّنة لإدارة الطاقم والرواتب والرمز المؤقت وسجل الحالات
(function() {
  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function canManageHR() {
    const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
    if (!u) return false;
    const role = String(u.role || '').toLowerCase();
    const perms = Array.isArray(u.permissions) ? u.permissions : [];
    return ['admin', 'super_admin', 'مدير', 'أدمن'].includes(role) || perms.includes('hr_payroll');
  }

  const mainObserver = new MutationObserver(() => {
    // 1. حقن صلاحيات المجمع الطبي والتقارير والرواتب في تبويب الأعضاء
    const permBox = Array.from(document.querySelectorAll('div')).find(
      d => d.textContent.includes('صلاحيات لوحة الإدارة (للإداريين فقط)') && d.querySelector('input[type="checkbox"]')
    );
    const grid = permBox ? (permBox.querySelector('div[style*="grid"]') || permBox) : null;
    if (grid && !document.getElementById('chk-perm-med-complex')) {
      [
        { val: 'medical_complex', label: '🏥 المجمع الطبي والمراكز' },
        { val: 'medical_reports', label: '📊 تقارير المجمع الطبي والمالية' },
        { val: 'hr_payroll', label: '💳 الموارد البشرية والرواتب' }
      ].forEach(item => {
        const lbl = document.createElement('label');
        lbl.id = 'chk-perm-' + item.val.replace(/_/g, '-');
        lbl.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:#064e3b;cursor:pointer;';
        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.className = 'adm-perm-chk';
        chk.value = item.val;
        lbl.append(chk, ' ' + item.label);
        grid.appendChild(lbl);
      });
    }

    // 2. حقن أزرار (🔑 رمز مؤقت) و (📋 حالاته) في جدول الأعضاء الموجود
    document.querySelectorAll('button[onclick*="toggleUserStatus"]').forEach(btn => {
      const tr = btn.closest('tr');
      if (!tr || tr.dataset.hrActionsAdded) return;
      const m = btn.getAttribute('onclick')?.match(/['"]([^'"]+)['"]/);
      if (!m || !m[1]) return;
      tr.dataset.hrActionsAdded = '1';
      const uid = escapeHtml(m[1]);
      btn.parentElement.insertAdjacentHTML(
        'beforeend',
        ` <button type="button" onclick="issueTempResetCode('${uid}')" class="nav-btn" style="background:#d97706;color:#fff;font-size:11px;padding:3px 6px;">🔑 رمز مؤقت</button>` +
        ` <button type="button" onclick="viewStaffActivityReport('${uid}')" class="nav-btn" style="background:#0f766e;color:#fff;font-size:11px;padding:3px 6px;">📋 حالاته</button>`
      );
    });

    // 3. ترقية شاشة الموارد البشرية والرواتب
    const hrHeader = Array.from(document.querySelectorAll('h2, h3, h4')).find(el => el.textContent.includes('الموارد البشرية والرواتب'));
    if (hrHeader && hrHeader.parentElement && !document.getElementById('hf-hr-enhanced-panel')) {
      window.__hfEnhanceExistingHRScreen(hrHeader.parentElement);
    }
  });

  if (document.body) {
    mainObserver.observe(document.body, { childList: true, subtree: true });
  }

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
      const emptyInputs = Array.from(formGrid.querySelectorAll('input')).filter(inp => !inp.placeholder || inp.placeholder.trim() === '.');
      const titles = ['الراتب الأساسي (ج.م)', 'البدلات الثابتة (ج.م)', 'نسبة الطبيب / الصيدلي (%)', 'الأجر التأميني (0 = غير مؤمّن)'];
      emptyInputs.forEach((inp, i) => {
        if (titles[i]) {
          inp.placeholder = titles[i];
          inp.title = titles[i];
        }
      });

      const paySelect = Array.from(formGrid.querySelectorAll('select')).find(s => s.innerHTML.includes('محفظة'));
      if (paySelect && !paySelect.querySelector('option[value="instapay"]')) {
        paySelect.insertAdjacentHTML(
          'beforeend',
          '<option value="instapay">⚡ إنستا باي (InstaPay)</option><option value="bank">🏦 حساب بنكي (IBAN)</option><option value="cash">💵 نقدي بالخزينة</option>'
        );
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
          if (extra && extra.trim()) {
            accInput.value = (accInput.value ? accInput.value + ' | ' : '') + extra.trim();
          }
        };
        accInput.parentElement?.appendChild(addAccBtn);
      }
    }

    await window.__hfRenderEnhancedStaffAndPayroll(container);
  };

  window.__hfRenderEnhancedStaffAndPayroll = async function(container) {
    const targetContainer = container || document.getElementById('hf-hr-enhanced-panel')?.parentElement;
    if (!targetContainer) return;

    const { data: staff, error } = await window.supabaseClient
      .from('staff_payroll_profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading staff_payroll_profiles:', error);
    }

    const list = Array.isArray(staff) ? staff : [];
    const monthStr = new Date().toISOString().slice(0, 7);

    const rowsHtml = list.map(s => {
      const base = Number(s.base_salary || 0);
      const allow = Number(s.allowances || 0);
      const ins = s.is_insured ? Math.round(Number(s.insured_salary || 0) * 0.11) : 0;
      const baseAfterIns = base + allow - ins;
      const insTag = s.is_insured
        ? `<span style="color:#15803d;font-weight:700;">مؤمّن (${ins} ج)</span>`
        : '<span style="color:#b45309;">غير مؤمّن</span>';

      const safeId = escapeHtml(s.id);
      const safeName = escapeHtml(s.staff_name || '');
      const safeJob = escapeHtml(s.job_title || '');
      const safeDept = escapeHtml(s.department || '');
      const safePay = escapeHtml(s.payout_method || '-');
      const safeAcc = escapeHtml(s.account_or_wallet_no || '-');

      return `<tr id="hr-row-${safeId}">
        <td style="padding:7px;border:1px solid #cbd5e1;"><strong>${safeName}</strong><br><small>${safeJob} (${safeDept})</small></td>
        <td style="padding:7px;border:1px solid #cbd5e1;">${base + allow} ج.م<br><small>${insTag}</small></td>
        <td style="padding:7px;border:1px solid #cbd5e1;font-size:11.5px;">${safePay}: ${safeAcc}</td>
        <td style="padding:7px;border:1px solid #cbd5e1;"><input type="number" id="hr-abs-${safeId}" value="0" min="0" style="width:55px;margin:0;padding:4px;" oninput="recalcHRRowNet('${safeId}',${baseAfterIns})"></td>
        <td style="padding:7px;border:1px solid #cbd5e1;"><input type="number" id="hr-ded-${safeId}" value="0" min="0" style="width:70px;margin:0;padding:4px;" oninput="recalcHRRowNet('${safeId}',${baseAfterIns})"></td>
        <td style="padding:7px;border:1px solid #cbd5e1;"><input type="number" id="hr-bon-${safeId}" value="0" min="0" style="width:70px;margin:0;padding:4px;" oninput="recalcHRRowNet('${safeId}',${baseAfterIns})"></td>
        <td style="padding:7px;border:1px solid #cbd5e1;font-weight:900;color:#065f46;" id="hr-net-${safeId}">${baseAfterIns} ج.م</td>
        <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;white-space:nowrap;">
          <button type="button" onclick="editHRProfileModal('${safeId}')" class="nav-btn" style="font-size:11px;padding:3px 6px;" title="تعديل كافة البيانات">✏️</button>
          <button type="button" onclick="printStaffPayslip('${safeId}','${safeName}','${safeJob}',${base + allow},${ins},'${safeAcc}')" class="nav-btn" style="background:#0369a1;color:#fff;font-size:11px;padding:3px 6px;" title="طباعة مفردات المرتب">🖨️</button>
          <button type="button" onclick="deleteHRProfile('${safeId}')" class="nav-btn" style="background:#dc2626;color:#fff;font-size:11px;padding:3px 6px;" title="حذف">🗑️</button>
        </td>
      </tr>`;
    }).join('') || '<tr><td colspan="8" style="text-align:center;padding:12px;">لا يوجد عاملون مسجلون</td></tr>';

    document.getElementById('hf-hr-table-box')?.remove();
    const box = document.createElement('div');
    box.id = 'hf-hr-table-box';
    box.style.cssText = 'margin-top:16px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:14px;';
    box.innerHTML = `
      <h4 style="margin:0 0 10px;color:#064e3b;">⚙️ إدارة الطاقم، الغياب، الخصومات، والمكافآت (${escapeHtml(monthStr)})</h4>
      <div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;background:#fff;">
        <thead><tr style="background:#0f766e;color:#fff;"><th style="padding:7px;">الموظف / الطبيب</th><th>الراتب والتأمين</th><th>وسيلة التحويل</th><th>أيام غياب</th><th>خصم / سلفة</th><th>مكافأة / نسبة</th><th>الصافي المستحق</th><th>إجراءات</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table></div>`;
    targetContainer.appendChild(box);
  };

  window.recalcHRRowNet = function(id, baseAfterIns) {
    const absDays = Math.max(0, Number(document.getElementById('hr-abs-' + id)?.value || 0));
    const ded = Math.max(0, Number(document.getElementById('hr-ded-' + id)?.value || 0));
    const bon = Math.max(0, Number(document.getElementById('hr-bon-' + id)?.value || 0));
    const dayRate = baseAfterIns > 0 ? (baseAfterIns / 30) : 0;
    const net = Math.max(0, Math.round(baseAfterIns - (absDays * dayRate) - ded + bon));
    const el = document.getElementById('hr-net-' + id);
    if (el) el.textContent = net + ' ج.م';
  };

  window.editHRProfileModal = async function(id) {
    const { data: s, error } = await window.supabaseClient.from('staff_payroll_profiles').select('*').eq('id', id).single();
    if (error || !s) return alert('❌ تعذر تحميل بيانات الموظف.');
    document.getElementById('hf-hr-edit-modal')?.remove();

    const modal = document.createElement('div');
    modal.id = 'hf-hr-edit-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.7);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div style="background:#fff;border-radius:16px;max-width:650px;width:100%;padding:20px;max-height:90vh;overflow-y:auto;">
        <h3 style="margin:0 0 12px;color:#064e3b;">✏️ تعديل كافة بيانات الموظف / الطبيب</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
          <div><label style="font-size:11px;font-weight:700;">الاسم الكامل *</label><input id="ed-hr-name" value="${escapeHtml(s.staff_name || '')}" style="margin:0;"></div>
          <div><label style="font-size:11px;font-weight:700;">الرقم القومي</label><input id="ed-hr-nid" maxlength="14" value="${escapeHtml(s.national_id || '')}" style="margin:0;"></div>
          <div><label style="font-size:11px;font-weight:700;">الهاتف</label><input id="ed-hr-phone" maxlength="11" value="${escapeHtml(s.phone || '')}" style="margin:0;"></div>
          <div><label style="font-size:11px;font-weight:700;">المسمى الوظيفي</label><input id="ed-hr-job" value="${escapeHtml(s.job_title || '')}" style="margin:0;"></div>
          <div><label style="font-size:11px;font-weight:700;">القسم</label><input id="ed-hr-dept" value="${escapeHtml(s.department || '')}" style="margin:0;"></div>
          <div><label style="font-size:11px;font-weight:700;">نظام التعاقد</label><select id="ed-hr-ctype" style="margin:0;"><option value="fixed" ${s.contract_type==='fixed'?'selected':''}>أجر شهري ثابت</option><option value="percentage" ${s.contract_type==='percentage'?'selected':''}>نسبة فقط</option><option value="mixed" ${s.contract_type==='mixed'?'selected':''}>أساسي + نسبة</option></select></div>
          <div><label style="font-size:11px;font-weight:700;">الراتب الأساسي (ج.م)</label><input id="ed-hr-base" type="number" value="${Number(s.base_salary || 0)}" style="margin:0;"></div>
          <div><label style="font-size:11px;font-weight:700;">البدلات الثابتة (ج.م)</label><input id="ed-hr-allow" type="number" value="${Number(s.allowances || 0)}" style="margin:0;"></div>
          <div><label style="font-size:11px;font-weight:700;">نسبة الطبيب / الصيدلي (%)</label><input id="ed-hr-rate" type="number" value="${Number(s.percentage_rate || 0)}" style="margin:0;"></div>
          <div><label style="font-size:11px;font-weight:700;">حالة التأمينات</label><select id="ed-hr-ins" style="margin:0;"><option value="false" ${!s.is_insured?'selected':''}>❌ غير مؤمّن عليه</option><option value="true" ${s.is_insured?'selected':''}>✅ مؤمّن عليه</option></select></div>
          <div><label style="font-size:11px;font-weight:700;">الأجر التأميني (ج.م)</label><input id="ed-hr-inssal" type="number" value="${Number(s.insured_salary || 0)}" style="margin:0;"></div>
          <div><label style="font-size:11px;font-weight:700;">وسيلة الصرف الرئيسية</label><select id="ed-hr-pay" style="margin:0;"><option value="instapay" ${s.payout_method==='instapay'?'selected':''}>⚡ إنستا باي</option><option value="bank" ${s.payout_method==='bank'?'selected':''}>🏦 حساب بنكي</option><option value="wallet" ${s.payout_method==='wallet'?'selected':''}>📱 محفظة</option><option value="cash" ${s.payout_method==='cash'?'selected':''}>💵 نقدي</option></select></div>
          <div><label style="font-size:11px;font-weight:700;">اسم البنك (إن وجد)</label><input id="ed-hr-bank" value="${escapeHtml(s.bank_name || '')}" style="margin:0;"></div>
          <div style="grid-column:1/-1;"><label style="font-size:11px;font-weight:700;">الحسابات المسجلة (بنك / إنستا باي / محفظة)</label>
            <div style="display:flex;gap:6px;"><input id="ed-hr-acc" value="${escapeHtml(s.account_or_wallet_no || '')}" style="margin:0;flex:1;">
            <button type="button" onclick="const v=prompt('أضف حساباً إضافياً:');if(v&&v.trim()){const el=document.getElementById('ed-hr-acc');el.value=(el.value?el.value+' | ':'')+v.trim();}" class="nav-btn" style="background:#e0f2fe;color:#0369a1;margin:0;font-size:11px;">➕ حساب آخر</button></div>
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px;">
          <button type="button" onclick="document.getElementById('hf-hr-edit-modal').remove()" class="nav-btn">إلغاء</button>
          <button type="button" onclick="saveFullHRProfileEdit('${escapeHtml(s.id)}')" class="action-btn" style="margin:0;">💾 حفظ كافة التعديلات</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
  };

  window.saveFullHRProfileEdit = async function(id) {
    const nameVal = document.getElementById('ed-hr-name')?.value.trim();
    if (!nameVal) return alert('⚠️ يرجى إدخال الاسم الكامل.');

    const payload = {
      staff_name: nameVal,
      national_id: document.getElementById('ed-hr-nid')?.value.trim() || '',
      phone: document.getElementById('ed-hr-phone')?.value.trim() || '',
      job_title: document.getElementById('ed-hr-job')?.value.trim() || '',
      department: document.getElementById('ed-hr-dept')?.value.trim() || '',
      contract_type: document.getElementById('ed-hr-ctype')?.value || 'fixed',
      base_salary: Number(document.getElementById('ed-hr-base')?.value || 0),
      allowances: Number(document.getElementById('ed-hr-allow')?.value || 0),
      percentage_rate: Number(document.getElementById('ed-hr-rate')?.value || 0),
      is_insured: document.getElementById('ed-hr-ins')?.value === 'true',
      insured_salary: Number(document.getElementById('ed-hr-inssal')?.value || 0),
      payout_method: document.getElementById('ed-hr-pay')?.value || 'cash',
      bank_name: document.getElementById('ed-hr-bank')?.value.trim() || '',
      account_or_wallet_no: document.getElementById('ed-hr-acc')?.value.trim() || ''
    };

    const { error } = await window.supabaseClient.from('staff_payroll_profiles').update(payload).eq('id', id);
    if (error) return alert('❌ تعذر حفظ التعديلات: ' + error.message);

    document.getElementById('hf-hr-edit-modal')?.remove();
    await window.__hfRenderEnhancedStaffAndPayroll();
    alert('✅ تم تحديث كافة بيانات الموظف بنجاح.');
  };

  window.deleteHRProfile = async function(id) {
    if (!confirm('⚠️ هل أنت متأكد من حذف هذا الموظف نهائياً من سجل الرواتب؟')) return;
    const { error } = await window.supabaseClient.from('staff_payroll_profiles').delete().eq('id', id);
    if (error) return alert('❌ تعذر حذف السجل: ' + error.message);
    document.getElementById('hr-row-' + id)?.remove();
    alert('✅ تم حذف السجل بنجاح.');
  };

  window.printStaffPayslip = function(id, staffName, jobTitle, baseTotal, insAmount, accInfo) {
    const abs = Number(document.getElementById('hr-abs-' + id)?.value || 0);
    const ded = Number(document.getElementById('hr-ded-' + id)?.value || 0);
    const bon = Number(document.getElementById('hr-bon-' + id)?.value || 0);
    const netText = document.getElementById('hr-net-' + id)?.textContent || (baseTotal - insAmount + ' ج.م');
    const monthStr = new Date().toISOString().slice(0, 7);

    const w = window.open('', '_blank', 'width=650,height=650');
    if (!w) return alert('⚠️ يرجى السماح بالنوافذ المنبثقة لطباعة مفردات المرتب.');

    w.document.write(
      '<html lang="ar" dir="rtl"><head><title>مفردات مرتب - ' + escapeHtml(staffName) + '</title></head>' +
      '<body style="font-family:Tahoma,Arial,sans-serif;padding:24px;border:2px solid #064e3b;margin:12px;">' +
      '<h3 style="text-align:center;color:#064e3b;margin:0;">🏛 مؤسسة الحافظ للتنمية والخدمات</h3>' +
      '<p style="text-align:center;font-size:12px;color:#475569;">إيصال استلام راتب / مستحقات شهر (' + escapeHtml(monthStr) + ')</p><hr>' +
      '<p><strong>الاسم:</strong> ' + escapeHtml(staffName) + ' &nbsp;|&nbsp; <strong>الوظيفة:</strong> ' + escapeHtml(jobTitle) + '</p>' +
      '<p><strong>وسيلة التحويل:</strong> ' + escapeHtml(accInfo) + '</p>' +
      '<table border="1" cellpadding="8" style="width:100%;border-collapse:collapse;text-align:center;margin:14px 0;font-size:13px;">' +
      '<tr style="background:#064e3b;color:#fff;"><th>الأساسي والبدلات</th><th>استقطاع التأمينات</th><th>أيام الغياب</th><th>الخصومات / السلف</th><th>المكافآت / النسبة</th><th>صافي المستحق</th></tr>' +
      '<tr><td>' + Number(baseTotal) + ' ج.م</td><td>' + Number(insAmount) + ' ج.م</td><td>' + abs + ' يوم</td><td>' + ded + ' ج.م</td><td>' + bon + ' ج.م</td><td><strong>' + escapeHtml(netText) + '</strong></td></tr></table>' +
      '<div style="display:flex;justify-content:space-between;margin-top:36px;font-weight:700;"><div>توقيع المستلم: .................</div><div>اعتماد أمين الصندوق: .................</div></div>' +
      '<script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script></body></html>'
    );
    w.document.close();
  };

  window.issueTempResetCode = async function(userId) {
    const { data: u, error: fetchErr } = await window.supabaseClient.from('users_profiles').select('*').eq('id', userId).single();
    if (fetchErr || !u) return alert('❌ تعذر العثور على بيانات العضو.');

    const tempCode = String(Math.floor(100000 + Math.random() * 900000));
    const { error: updErr } = await window.supabaseClient
      .from('users_profiles')
      .update({ temp_code: tempCode, must_change_password: true })
      .eq('id', userId);

    if (updErr) return alert('❌ تعذر إصدار الرمز المؤقت: ' + updErr.message);

    alert(`🔑 تم إصدار رمز الدخول المؤقت بنجاح!\n\nالعضو: ${u.full_name}\nالرمز المؤقت: ${tempCode}\n\n(سيُطلب منه تعيين كلمة مرور جديدة فور دخوله)`);
    if (u.phone && typeof window.triggerInstantWhatsApp === 'function') {
      window.triggerInstantWhatsApp(
        u.phone,
        `مرحباً أ/ ${u.full_name}\nرمز الدخول المؤقت الخاص بك في منصة مؤسسة الحافظ: ${tempCode}\nيرجى تسجيل الدخول به وتعيين كلمة مرور جديدة.`
      );
    }
  };

  window.viewStaffActivityReport = async function(userId) {
    const { data: u, error: uErr } = await window.supabaseClient.from('users_profiles').select('*').eq('id', userId).single();
    if (uErr || !u) return alert('❌ تعذر تحميل بيانات العضو.');

    const [{ data: fams }, { data: tks }] = await Promise.all([
      window.supabaseClient
        .from('families')
        .select('tracking_code, applicant_name, village_hamlet, status, created_at')
        .eq('assigned_researcher_id', userId)
        .order('created_at', { ascending: false }),
      window.supabaseClient
        .from('medical_tickets')
        .select('ticket_code, patient_name, specialty_or_service, visit_date, status')
        .ilike('doctor_name', `%${u.full_name}%`)
        .order('created_at', { ascending: false })
        .limit(60)
    ]);

    const famRows = (fams || []).map(f =>
      `<tr><td>${escapeHtml(f.tracking_code)}</td><td>${escapeHtml(f.applicant_name || '-')}</td><td>${escapeHtml(f.village_hamlet || '-')}</td><td>${escapeHtml(f.status)}</td><td>${escapeHtml((f.created_at || '').slice(0, 10))}</td></tr>`
    ).join('') || '<tr><td colspan="5">لا توجد حالات أسر مسجلة باسمه</td></tr>';

    const tkRows = (tks || []).map(t =>
      `<tr><td>${escapeHtml(t.ticket_code)}</td><td>${escapeHtml(t.patient_name)}</td><td>${escapeHtml(t.specialty_or_service || '-')}</td><td>${escapeHtml(t.visit_date || '-')}</td></tr>`
    ).join('') || '<tr><td colspan="4">لا توجد تذاكر طبية مسجلة باسمه</td></tr>';

    const w = window.open('', '_blank', 'width=850,height=750');
    if (!w) return alert('⚠️ يرجى السماح بالنوافذ المنبثقة لعرض كشف المراجعة.');

    w.document.write(
      '<html lang="ar" dir="rtl"><head><title>سجل مراجعة - ' + escapeHtml(u.full_name) + '</title>' +
      '<style>body{font-family:Tahoma,Arial,sans-serif;padding:20px;}table{width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13px;}th,td{border:1px solid #94a3b8;padding:7px;text-align:center;}th{background:#064e3b;color:#fff;}</style></head>' +
      '<body><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #064e3b;padding-bottom:10px;margin-bottom:14px;">' +
      '<div><strong style="font-size:18px;color:#064e3b;">🏛 مؤسسة الحافظ للتنمية والخدمات — كشف مراجعة الحالات والأعمال</strong><div>العضو: <b>' + escapeHtml(u.full_name) + '</b> (' + escapeHtml(u.job_title || u.role) + ')</div></div>' +
      '<button onclick="window.print()" style="background:#064e3b;color:#fff;border:none;padding:8px 16px;border-radius:8px;cursor:pointer;font-weight:700;">🖨️ طباعة الكشف</button></div>' +
      '<h4>1️⃣ الحالات الاجتماعية والأبحاث الميدانية (' + (fams || []).length + ' حالة)</h4>' +
      '<table><thead><tr><th>كود الحالة</th><th>اسم المستفيد</th><th>القرية</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' + famRows + '</tbody></table>' +
      '<h4>2️⃣ الحالات الطبية والكشوفات (' + (tks || []).length + ' تذكرة)</h4>' +
      '<table><thead><tr><th>كود التذكرة</th><th>اسم المريض</th><th>التخصص / الخدمة</th><th>تاريخ الزيارة</th></tr></thead><tbody>' + tkRows + '</tbody></table>' +
      '</body></html>'
    );
    w.document.close();
  };
})();
