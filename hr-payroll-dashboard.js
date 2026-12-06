// hr-payroll-dashboard.js - ترقية شاشة الموارد البشرية والرواتب والتأمينات وطرق الصرف
(function() {
  function canManageHR() {
    const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
    if (!u) return false;
    const role = String(u.role || '').toLowerCase();
    const perms = Array.isArray(u.permissions) ? u.permissions : [];
    return ['admin', 'super_admin', 'مدير', 'أدمن'].includes(role) || perms.includes('hr_payroll');
  }

  // حقن خانة صلاحية (شؤون العاملين والرواتب) في نافذة صلاحيات الأعضاء لدى الأدمن
  const hrPermObserver = new MutationObserver(() => {
    const permGrid = document.querySelector('#admin-user-modal input[type="checkbox"][value="medical_complex"]')?.closest('div');
    if (permGrid && !document.getElementById('chk-perm-hr-payroll')) {
      const label = document.createElement('label');
      label.id = 'chk-perm-hr-payroll';
      label.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:#1d4ed8;cursor:pointer;';
      label.innerHTML = '<input type="checkbox" class="adm-perm-chk" value="hr_payroll"> 💳 إدارة الموارد البشرية والرواتب';
      permGrid.appendChild(label);
    }

    // ترقية شاشة الموارد البشرية الموجودة فور فتحها
    const hrHeader = Array.from(document.querySelectorAll('h2, h3, h4')).find(el => el.textContent.includes('الموارد البشرية والرواتب'));
    if (hrHeader && !document.getElementById('hf-hr-enhanced-panel')) {
      window.__hfEnhanceExistingHRScreen(hrHeader.parentElement);
    }
  });
  hrPermObserver.observe(document.body, { childList: true, subtree: true });

  window.__hfEnhanceExistingHRScreen = async function(container) {
    if (!container) return;
    const marker = document.createElement('div');
    marker.id = 'hf-hr-enhanced-panel';
    container.prepend(marker);

    if (!canManageHR()) {
      container.innerHTML = '<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:20px;border-radius:12px;font-weight:800;text-align:center;">⛔ عذراً، الاطلاع على بيانات العاملين والرواتب والتعديل عليها مقتصر على الأدمن والمخوّلين بصلاحية (الموارد البشرية والرواتب) فقط.</div>';
      return;
    }

    // توضيح الخانات الأربع الفارغة التي كانت بنقطة (.) في النموذج
    const dotInputs = Array.from(container.querySelectorAll('input[placeholder="."]'));
    const labels = ['الراتب الأساسي (ج.م)', 'البدلات الثابتة (ج.م)', 'نسبة الطبيب / الصيدلي (%)', 'الأجر التأميني (0 = غير مؤمّن)'];
    dotInputs.forEach((inp, idx) => {
      if (labels[idx]) {
        inp.placeholder = labels[idx];
        const lbl = document.createElement('div');
        lbl.style.cssText = 'font-size:11px;font-weight:700;color:#064e3b;margin-bottom:2px;';
        lbl.textContent = labels[idx];
        inp.parentElement.insertBefore(lbl, inp);
      }
    });

    // إضافة خيار إنستا باي (InstaPay) وحساب بنكي لقائمة وسائل الدفع
    const paySelect = Array.from(container.querySelectorAll('select')).find(s => s.innerHTML.includes('محفظة'));
    if (paySelect && !paySelect.innerHTML.includes('instapay')) {
      paySelect.innerHTML += '<option value="instapay">⚡ إنستا باي (InstaPay)</option><option value="bank">🏦 حساب بنكي (IBAN)</option><option value="cash">💵 نقدي بالخزينة</option>';
    }

    window.__hfRenderEnhancedStaffAndPayroll(container);
  };
  window.__hfRenderEnhancedStaffAndPayroll = async function(container) {
    const { data: staff } = await window.supabaseClient.from('staff_payroll_profiles').select('*').order('created_at', { ascending: false });
    const list = Array.isArray(staff) ? staff : [];
    const monthStr = new Date().toISOString().slice(0, 7);

    const rowsHtml = list.map(s => {
      const base = Number(s.base_salary || 0), allow = Number(s.allowances || 0);
      const ins = s.is_insured ? Math.round(Number(s.insured_salary || 0) * 0.11) : 0;
      const insTag = s.is_insured ? `<span style="color:#15803d;font-weight:700;">مؤمّن (${ins} ج)</span>` : '<span style="color:#b45309;">غير مؤمّن</span>';
      return `<tr id="hr-row-${s.id}">
        <td style="padding:7px;border:1px solid #cbd5e1;"><strong>${s.staff_name}</strong><br><small>${s.job_title || ''} (${s.department || ''})</small></td>
        <td style="padding:7px;border:1px solid #cbd5e1;">${base + allow} ج.م<br><small>${insTag}</small></td>
        <td style="padding:7px;border:1px solid #cbd5e1;font-size:11.5px;">${s.payout_method || '-'}: ${s.account_or_wallet_no || '-'}</td>
        <td style="padding:7px;border:1px solid #cbd5e1;"><input type="number" id="hr-abs-${s.id}" value="0" min="0" style="width:55px;margin:0;padding:4px;" oninput="recalcHRRowNet('${s.id}',${base + allow - ins})"></td>
        <td style="padding:7px;border:1px solid #cbd5e1;"><input type="number" id="hr-ded-${s.id}" value="0" min="0" style="width:70px;margin:0;padding:4px;" oninput="recalcHRRowNet('${s.id}',${base + allow - ins})"></td>
        <td style="padding:7px;border:1px solid #cbd5e1;"><input type="number" id="hr-bon-${s.id}" value="0" min="0" style="width:70px;margin:0;padding:4px;" oninput="recalcHRRowNet('${s.id}',${base + allow - ins})"></td>
        <td style="padding:7px;border:1px solid #cbd5e1;font-weight:900;color:#065f46;" id="hr-net-${s.id}">${base + allow - ins} ج.م</td>
        <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">
          <button type="button" onclick="editHRProfileModal('${s.id}')" class="nav-btn" style="font-size:11px;padding:3px 6px;">✏️</button>
          <button type="button" onclick="deleteHRProfile('${s.id}')" class="nav-btn" style="background:#dc2626;color:#fff;font-size:11px;padding:3px 6px;">🗑️</button>
        </td>
      </tr>`;
    }).join('') || '<tr><td colspan="8" style="text-align:center;padding:12px;">لا يوجد عاملون مسجلون</td></tr>';

    const box = document.createElement('div');
    box.style.cssText = 'margin-top:16px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:14px;';
    box.innerHTML = `
      <h4 style="margin:0 0 10px;color:#064e3b;">⚙️ إدارة الطاقم، الغياب، الخصومات، والمكافآت (${monthStr})</h4>
      <div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;background:#fff;">
        <thead><tr style="background:#0f766e;color:#fff;"><th style="padding:7px;">الموظف / الطبيب</th><th>الراتب والتأمين</th><th>وسيلة التحويل</th><th>أيام غياب</th><th>خصم / سلفة</th><th>مكافأة / نسبة</th><th>الصافي المستحق</th><th>تعديل / حذف</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table></div>`;
    container.appendChild(box);
  };

  window.recalcHRRowNet = function(id, baseAfterIns) {
    const absDays = Number(document.getElementById('hr-abs-' + id)?.value || 0);
    const ded = Number(document.getElementById('hr-ded-' + id)?.value || 0);
    const bon = Number(document.getElementById('hr-bon-' + id)?.value || 0);
    const dayRate = baseAfterIns > 0 ? (baseAfterIns / 30) : 0;
    const net = Math.max(0, Math.round(baseAfterIns - (absDays * dayRate) - ded + bon));
    const el = document.getElementById('hr-net-' + id);
    if (el) el.textContent = net + ' ج.م';
  };

  window.editHRProfileModal = async function(id) {
    const { data: s } = await window.supabaseClient.from('staff_payroll_profiles').select('*').eq('id', id).single();
    if (!s) return;
    const newBase = prompt(`تعديل الراتب الأساسي لـ (${s.staff_name}):`, s.base_salary || 0);
    if (newBase === null) return;
    const newAllow = prompt('تعديل البدلات الثابتة (ج.م):', s.allowances || 0);
    const isIns = confirm('هل الموظف مؤمّن عليه اجتماعياً؟\n(اضغط OK لـ نعم / Cancel لـ غير مؤمّن)');
    const insSal = isIns ? prompt('أدخل الأجر التأميني (ج.م):', s.insured_salary || 2000) : 0;
    const payMethod = prompt('وسيلة الصرف (اكتب: bank أو instapay أو wallet أو cash):', s.payout_method || 'instapay');
    const accNo = prompt('أدخل رقم الحساب البنكي / عنوان إنستا باي / رقم المحفظة:', s.account_or_wallet_no || '');

    await window.supabaseClient.from('staff_payroll_profiles').update({
      base_salary: Number(newBase || 0), allowances: Number(newAllow || 0),
      is_insured: isIns, insured_salary: Number(insSal || 0),
      payout_method: (payMethod || 'cash').trim(), account_or_wallet_no: (accNo || '').trim()
    }).eq('id', id);
    alert('✅ تم تحديث بيانات الموظف والتأمينات ووسيلة الصرف بنجاح.');
    document.getElementById('hf-hr-enhanced-panel')?.remove();
  };

  window.deleteHRProfile = async function(id) {
    if (!confirm('⚠️ هل أنت متأكد من حذف هذا الموظف نهائياً من سجل الرواتب؟')) return;
    await window.supabaseClient.from('staff_payroll_profiles').delete().eq('id', id);
    document.getElementById('hr-row-' + id)?.remove();
    alert('✅ تم حذف السجل بنجاح.');
  };
})();
