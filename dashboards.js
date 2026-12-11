// dashboards.js - لوحة الإدارة الشاملة ولوحات الأعضاء والكشوف والإقرارات والمستندات
(function() {
  const LOCAL_DOCS_KEY = 'hf_official_documents_v1';
  const LOCAL_DONOR_ASSIGNMENTS_KEY = 'hf_donor_case_assignments_v1';

  window.ALL_ADMIN_CASES = window.ALL_ADMIN_CASES || [];
  window.ALL_ADMIN_USERS = window.ALL_ADMIN_USERS || [];
  window.ALL_ADMIN_ORGANIZATIONS = window.ALL_ADMIN_ORGANIZATIONS || [];
  window.ALL_ADMIN_GRIEVANCES = window.ALL_ADMIN_GRIEVANCES || [];
  window.ALL_OFFICIAL_DOCS = window.ALL_OFFICIAL_DOCS || [];
  window.SELECTED_CASE_IDS = window.SELECTED_CASE_IDS || new Set();
  window.MEMBER_PORTAL_CASES = window.MEMBER_PORTAL_CASES || [];
  window.MEMBER_SELECTED_CASE_IDS = window.MEMBER_SELECTED_CASE_IDS || new Set();

  function escapeAttr(val) {
    return window.escapeHtml(String(val ?? '')).replace(/"/g, '&quot;');
  }

  function getCurrentSessionUser(userObj) {
    return userObj || window.currentUser || (() => {
      try { return JSON.parse(sessionStorage.getItem('hf_current_user') || 'null'); } catch (_) { return null; }
    })();
  }

    function isSuperAdmin(userObj) {
    const u = getCurrentSessionUser(userObj);
    if (!u) return false;
    const role = String(u.role || '').trim().toLowerCase();
    const email = String(u.email || '').trim().toLowerCase();
    return ['admin', 'super_admin', 'مدير', 'أدمن'].includes(role) || email === 'alhafiz52025@gmail.com';
  }

  function isCurrentUserAdmin(userObj) {
    const u = getCurrentSessionUser(userObj);
    if (!u) return false;
    if (isSuperAdmin(u)) return true;
    const role = String(u.role || '').trim().toLowerCase();
    const perms = Array.isArray(u.permissions) ? u.permissions : [];
    const staffRoles = [
      'board_staff', 'med_reception', 'med_nurse', 'med_doctor', 'med_lab',
      'med_pharmacist', 'med_accountant', 'srv_security', 'srv_cleaner',
      'srv_buffet', 'srv_driver', 'srv_maintenance'
    ];
    return staffRoles.includes(role) || perms.length > 0;
  }

 window.hasStaffPermission = function(permKey, userObj) {
  const u = getCurrentSessionUser(userObj);
  if (!u) return false;
  if (isSuperAdmin(u)) return true;

  // توحيد قراءة الصلاحيات سواء كانت مخزنة في permissions أو perm_keys
  const p1 = Array.isArray(u.permissions) ? u.permissions : [];
  const p2 = Array.isArray(u.perm_keys) ? u.perm_keys : [];
  const allPerms = new Set([...p1, ...p2]);

  if (allPerms.has('*')) return true;

  // ربط المرادفات لمنع تضارب التسميات بين التبويبات
  const aliases = {
    'cases.view': ['cases.view', 'cases_view', 'cases_edit', 'cases_approve'],
    'complaints.view': ['complaints.view', 'cases_view'],
    'members.view': ['members.view'],
    'content.view': ['content.view', 'site_content'],
    'official.view': ['official.view', 'minutes_archive'],
    'donations.view': ['donations.view', 'donations_manage'],
    'finance.view': ['finance.view', 'finance_manage'],
    'payroll.view': ['payroll.view', 'payroll_manage'],
    'system.archive': ['system.archive', 'minutes_archive']
  };

  const keysToCheck = aliases[permKey] || [permKey];
  return keysToCheck.some(k => allPerms.has(k));
};

window.userHasPerm = window.hasStaffPermission;
;

  window.logAdminAudit = async function(actionTitle, details = '') {
    try {
      const u = getCurrentSessionUser();
      if (!u || !window.supabaseClient) return;
      await window.supabaseClient.from('audit_logs').insert([{
        actor_name: u.name || u.full_name || u.email || 'مسؤول',
        actor_role: u.job_title || u.role || 'admin',
        action_title: actionTitle,
        details: String(details || '').slice(0, 400)
      }]);
    } catch (_) {}
  };

  window.triggerInstantWhatsApp = function(rawPhone, messageText) {
    const cleanPhone = String(rawPhone || '').replace(/\D/g, '');
    if (!cleanPhone) return;
    const intlPhone = cleanPhone.startsWith('20') ? cleanPhone : ('20' + cleanPhone.replace(/^0/, ''));
    const url = `https://wa.me/${intlPhone}?text=${encodeURIComponent(messageText || '')}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  window.triggerInstantEmail = function(toEmail, subject, bodyText) {
    const cleanEmail = String(toEmail || '').trim();
    if (!cleanEmail) return;
    const mailtoUrl = `mailto:${encodeURIComponent(cleanEmail)}?subject=${encodeURIComponent(subject || 'إشعار من مؤسسة الحافظ للتنمية والخدمات')}&body=${encodeURIComponent(bodyText || '')}`;
    window.open(mailtoUrl, '_blank', 'noopener,noreferrer');
  };

  // إرسال مزدوج: واتساب + بريد إلكتروني معاً في حالة توفر البريد الإلكتروني
  async function sendDualChannelNotice({ phone, email, subject, message }) {
    const hasPhone = Boolean(String(phone || '').replace(/\D/g, ''));
    const cleanEmail = String(email || '').trim();
    const hasEmail = Boolean(cleanEmail);

    if (hasEmail && typeof window.sendSystemEmail === 'function') {
      try {
        await window.sendSystemEmail({
          to: cleanEmail,
          subject: subject || 'مؤسسة الحافظ للتنمية والخدمات',
          text: message
        });
      } catch (e) {
        console.warn('sendSystemEmail fallback:', e);
      }
    }

    if (hasPhone) {
      window.triggerInstantWhatsApp(phone, message);
    }

    if (hasEmail && typeof window.sendSystemEmail !== 'function') {
      setTimeout(() => {
        window.triggerInstantEmail(cleanEmail, subject || 'مؤسسة الحافظ للتنمية والخدمات', message);
      }, hasPhone ? 350 : 0);
    }
  }

  function getHusbandFullName(caseObj) {
    const h = (caseObj && caseObj.husband_data && typeof caseObj.husband_data === 'object') ? caseObj.husband_data : {};
    return [h.name1, h.name2, h.name3].filter(Boolean).join(' ').trim();
  }

  function getWifeFullName(caseObj) {
    const w = (caseObj && caseObj.wife_data && typeof caseObj.wife_data === 'object') ? caseObj.wife_data : {};
    return [w.name1, w.name2, w.name3].filter(Boolean).join(' ').trim();
  }

    function isHusbandLivingWithFamily(caseObj) {
    const h = (caseObj && caseObj.husband_data && typeof caseObj.husband_data === 'object') ? caseObj.husband_data : {};
    const statusText = String(h.status || h.socialStatus || h.livingStatus || '').trim();
    if (!statusText) return Boolean(getHusbandFullName(caseObj));
    return (
      statusText.includes('مقيم مع الأسرة') ||
      statusText.includes('مقيم مع الاسرة') ||
      statusText === 'مقيم' ||
      statusText.includes('عازب') ||
      statusText.includes('عزباء') ||
      statusText.includes('أعزب')
    );
  }

  function getCasePrimaryDisplayName(caseObj) {
    if (!caseObj) return 'غير محدد';
    const hName = getHusbandFullName(caseObj);
    const wName = getWifeFullName(caseObj);
    if (isHusbandLivingWithFamily(caseObj)) {
      return hName || wName || caseObj.applicant_name || 'غير محدد';
    }
    return wName || hName || caseObj.applicant_name || 'غير محدد';
  }

  function getCaseApplicantPhone(caseObj) {
    if (!caseObj) return '';
    const h = caseObj.husband_data || {};
    const w = caseObj.wife_data || {};
    return String(caseObj.phone || h.whatsapp || h.phone || w.phone || '').trim();
  }

  function getCaseApplicantEmail(caseObj) {
    if (!caseObj) return '';
    const h = caseObj.husband_data || {};
    const w = caseObj.wife_data || {};
    return String(caseObj.email || caseObj.applicant_email || h.email || w.email || '').trim();
  }

  function getCaseApplicantName(caseObj) {
    return getCasePrimaryDisplayName(caseObj) || 'صاحب الطلب';
  }

  function formatCaseStatusArabic(status) {
    if (status === 'approved' || status === 'مستحق') return 'مقبول للصرف / مستحق';
    if (status === 'not_eligible' || status === 'غير مستحق') return 'غير مستحق';
    if (status === 'rejected' || status === 'مرفوض') return 'مرفوض';
    return 'قيد المراجعة';
  }

  function formatEvaluationDecisionArabic(decision) {
    if (decision === 'eligible' || decision === 'مستحق' || decision === 'approved') return 'مستحق';
    if (decision === 'not_eligible' || decision === 'غير مستحق') return 'غير مستحق';
    if (decision === 'rejected' || decision === 'مرفوض') return 'مرفوض';
    return 'قيد التقييم';
  }

  function formatPersonHealthDetailed(person, fallbackRoleLabel = '') {
    const p = person || {};
    const health = String(p.health || 'سليم').trim();
    if (health === 'سليم') {
      return fallbackRoleLabel ? `${fallbackRoleLabel}: سليم` : 'سليم';
    }
    const parts = [health];
    if (p.disabilityType) parts.push(`نوع الإعاقة/الحالة: ${p.disabilityType}`);
    if (p.illnessType && p.illnessType !== p.disabilityType) parts.push(`التصنيف: ${p.illnessType}`);
    if (p.illnessName) parts.push(`التشخيص: ${p.illnessName}`);
    if (p.medicalNeed) parts.push(`الإجراء: ${p.medicalNeed}`);
    if (p.hasServiceCard) parts.push(`كارت الخدمات المتكاملة: ${p.hasServiceCard}`);
    if (p.monthlyCost) parts.push(`تكلفة شهرية: ${p.monthlyCost} جنيه`);
    if (p.insuranceCoverage && p.insuranceCoverage !== 'غير محدد') parts.push(`تغطية: ${p.insuranceCoverage}`);
    const summary = parts.join(' | ');
    return fallbackRoleLabel ? `${fallbackRoleLabel}: ${summary}` : summary;
  }

  function caseHasDisabilityOrServiceCard(caseObj) {
    const h = caseObj?.husband_data || {};
    const w = caseObj?.wife_data || {};
    const kids = Array.isArray(caseObj?.children_data) ? caseObj.children_data : [];
    const checkPerson = (p) => {
      if (!p) return false;
      if (p.health === 'من ذوي الإعاقة') return true;
      if (['إعاقة ذهنية', 'إعاقة حركية', 'إعاقة سمعية', 'إعاقة بصرية'].includes(p.disabilityType || p.illnessType)) return true;
      if (p.hasServiceCard && p.hasServiceCard !== 'لا') return true;
      return false;
    };
    return checkPerson(h) || checkPerson(w) || kids.some(checkPerson);
  }

  function isCaseAssignedToMember(caseObj, memberUser) {
    if (!caseObj || !memberUser) return false;
    const email = String(memberUser.email || '').trim().toLowerCase();
    const fullName = String(memberUser.name || memberUser.full_name || '').trim();
    const assignedEmail = String(caseObj.assigned_to_email || '').trim().toLowerCase();
    const assignedName = String(caseObj.assigned_to_name || '').trim();
    if (email && assignedEmail === email) return true;
    if (fullName && assignedName && assignedName.includes(fullName)) return true;
    return false;
  }

  async function buildStatusChangeNotificationMessage({ recipientName, code, entityLabel, statusLabel, replyNote = '', dayText = '', timeText = '', placeText = '' }) {
    const cfg = typeof window.getFoundationSettings === 'function' ? await window.getFoundationSettings() : {};
    const orgName = cfg.org_name || 'مؤسسة الحافظ للتنمية والخدمات';
    const waPhone = cfg.phone_whatsapp || '01000880156';
    const admPhone = cfg.phone_admin || '01155540066';

    const lines = [
      `${orgName}`,
      `مرحباً أ/ ${recipientName || 'صاحب الطلب'}`,
      `نفيدكم بأنه تم تحديث حالة (${entityLabel}) رقم (${code || '-'}) إلى: ${statusLabel}.`
    ];
    if (replyNote) {
      lines.push(`الرد / الإفادة: ${replyNote}`);
    }
    if (dayText || timeText || placeText) {
      lines.push(`--- تفاصيل الموعد والمكان ---`);
      if (dayText) lines.push(`اليوم: ${dayText}`);
      if (timeText) lines.push(`الميعاد: ${timeText}`);
      if (placeText) lines.push(`المكان: ${placeText}`);
    }
    lines.push(`للتواصل والاستفسار: واتساب ${waPhone} | إدارة ${admPhone}`);
    return lines.join('\n');
  }

  async function buildDisbursementPickupMessage(caseObj, scheduleInfo) {
    const cfg = typeof window.getFoundationSettings === 'function' ? await window.getFoundationSettings() : {};
    const orgName = cfg.org_name || 'مؤسسة الحافظ للتنمية والخدمات';
    const waPhone = cfg.phone_whatsapp || '01000880156';
    const admPhone = cfg.phone_admin || '01155540066';

    const name = getCaseApplicantName(caseObj);
    const code = caseObj.tracking_code || '-';
    const aid = caseObj.intervention_type || 'المساعدة المقررة';
    const mode = scheduleInfo.mode || 'hq';
    const dayText = scheduleInfo.dayText || 'حسب الموعد المحدد';
    const timeText = scheduleInfo.timeText || 'من 10:00 ص إلى 2:00 م';
    const placeText = mode === 'call_for_location'
      ? (scheduleInfo.placeText || 'يرجى التواصل معنا لمعرفة مكان الاستلام المحدد')
      : (scheduleInfo.placeText || 'مقر مؤسسة الحافظ - عبد الصمد، مركز إهناسيا');

    const lines = [
      `${orgName}`,
      `مرحباً أ/ ${name}`,
      `تم اعتماد صرف (${aid}) لطلبكم رقم (${code}).`,
      `اليوم: ${dayText}`,
      `الميعاد: ${timeText}`,
      `المكان: ${placeText}`
    ];
    if (scheduleInfo.extraNote) {
      lines.push(`ملاحظات: ${scheduleInfo.extraNote}`);
    }
    lines.push(`نرجو الالتزام بالموعد المحدد لعدم الازدحام. للاستفسار: ${waPhone} / ${admPhone}`);
    return lines.join('\n');
  }

  function showQuickMessageSendModal({ title, phone, email = '', subject = '', defaultMessage }) {
    let modal = document.getElementById('hf-quick-msg-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'hf-quick-msg-modal';
      modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.6); z-index:9999; display:flex; align-items:center; justify-content:center; padding:14px;';
      document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');
    const cleanPhone = String(phone || '').trim();
    const cleanEmail = String(email || '').trim();

    modal.innerHTML = `
      <div style="background:#fff; color:#0f172a; max-width:560px; width:100%; border-radius:14px; padding:20px;">
        <h4 style="margin:0 0 10px; color:#064e3b;">${window.escapeHtml(title || 'إرسال رسالة إشعار')}</h4>
        <div class="grid-2">
          <div>
            <label style="font-size:12px; font-weight:700;">رقم الهاتف (واتساب):</label>
            <input id="qmsg-phone" value="${escapeAttr(cleanPhone)}" placeholder="01xxxxxxxxx" style="margin:0;">
          </div>
          <div>
            <label style="font-size:12px; font-weight:700;">البريد الإلكتروني:</label>
            <input id="qmsg-email" value="${escapeAttr(cleanEmail)}" placeholder="example@domain.com" style="margin:0;">
          </div>
        </div>
        <label style="font-size:12px; font-weight:700; display:block; margin-top:8px;">نص الرسالة:</label>
        <textarea id="qmsg-body" rows="7" style="margin:0;">${window.escapeHtml(defaultMessage || '')}</textarea>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
          <button type="button" id="qmsg-both-btn" class="action-btn">📲 إرسال (واتساب + بريد إلكتروني معاً)</button>
          <button type="button" id="qmsg-wa-btn" class="nav-btn" style="background:#16a34a; color:#fff;">💬 واتساب فقط</button>
          <button type="button" id="qmsg-email-btn" class="nav-btn" style="background:#1d4ed8; color:#fff;">✉️ بريد فقط</button>
          <button type="button" id="qmsg-copy-btn" class="nav-btn btn-gold">📋 نسخ النص</button>
          <button type="button" onclick="document.getElementById('hf-quick-msg-modal').classList.add('hidden')" class="nav-btn">إغلاق</button>
        </div>
      </div>`;

    document.getElementById('qmsg-both-btn').onclick = async function() {
      const targetPhone = (document.getElementById('qmsg-phone')?.value || '').trim();
      const targetEmail = (document.getElementById('qmsg-email')?.value || '').trim();
      const body = (document.getElementById('qmsg-body')?.value || '').trim();
      if (!targetPhone && !targetEmail) return alert('⚠️ لا يوجد رقم هاتف أو بريد إلكتروني مسجل.');
      await sendDualChannelNotice({
        phone: targetPhone,
        email: targetEmail,
        subject: subject || title || 'إشعار من مؤسسة الحافظ للتنمية والخدمات',
        message: body
      });
    };

    document.getElementById('qmsg-wa-btn').onclick = function() {
      const targetPhone = (document.getElementById('qmsg-phone')?.value || '').trim();
      const body = (document.getElementById('qmsg-body')?.value || '').trim();
      if (!targetPhone) return alert('⚠️ لا يوجد رقم هاتف مسجل لهذا السجل.');
      window.triggerInstantWhatsApp(targetPhone, body);
    };

    document.getElementById('qmsg-email-btn').onclick = async function() {
      const targetEmail = (document.getElementById('qmsg-email')?.value || '').trim();
      const body = (document.getElementById('qmsg-body')?.value || '').trim();
      if (!targetEmail) return alert('⚠️ لا يوجد بريد إلكتروني مسجل لهذا السجل.');
      await sendDualChannelNotice({
        phone: '',
        email: targetEmail,
        subject: subject || title || 'إشعار من مؤسسة الحافظ للتنمية والخدمات',
        message: body
      });
    };

    document.getElementById('qmsg-copy-btn').onclick = async function() {
      const body = document.getElementById('qmsg-body')?.value || '';
      try {
        await navigator.clipboard.writeText(body);
        alert('✅ تم نسخ نص الرسالة.');
      } catch (_) {
        const ta = document.getElementById('qmsg-body');
        ta?.select();
        document.execCommand('copy');
        alert('✅ تم نسخ نص الرسالة.');
      }
    };
  }

    function buildPrintableSheetHtml(cfg, bodyContent, docTitle, includeChrome = true) {
    const headerPart = includeChrome ? window.getOfficialHeaderHtml(cfg) : '';
    const footerPart = includeChrome ? window.getOfficialFooterHtml(cfg) : '';
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
      <title>${window.escapeHtml(docTitle || 'مستند رسمي - مؤسسة الحافظ')}</title>
      <style>
        @page { size: A4; margin: 14mm; }
        html, body { height: 100%; margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; direction: rtl; color: #0f172a; }
        .box { border: 1px solid #cbd5e1; padding: 20px 22px 46px; min-height: calc(100vh - 42px); box-sizing: border-box; position: relative; display: flex; flex-direction: column; justify-content: space-between; }
        .official-print-footer { position: fixed; bottom: 14mm; left: 14mm; right: 14mm; width: auto !important; padding: 6px 14px 0 !important; box-sizing: border-box; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 12px; }
        th, td { border: 1px solid #334155; padding: 6px 8px; text-align: right; vertical-align: top; }
        th { background: #064e3b; color: #fff; }
      </style></head><body>
      <div class="box">
        <div>
          ${headerPart}
          ${bodyContent}
        </div>
        ${footerPart}
      </div>
      <script>window.onload=function(){window.print();};<\/script>
      </body></html>`;
  }

    function openPrintWindowWithHtml(htmlContent) {
    const w = window.open('', '_blank', 'width=980,height=1000');
    if (!w) return alert('⚠️ يرجى السماح بالنوافذ المنبثقة (Pop-ups) في المتصفح لإتمام الطباعة.');
    w.document.open();
    w.document.write(htmlContent);
    w.document.close();
  }

  window.printActiveAdminTabOnly = async function() {
    const activeTabEl = Array.from(document.querySelectorAll('[id^="admin-tab-"]')).find(el => !el.classList.contains('hidden'));
    if (!activeTabEl) return window.print();

    // إذا كان التبويب المفتوح هو المحاضر والمستندات وكان هناك محضر مفتوح، اطبع المحضر فقط
    if (activeTabEl.id === 'admin-tab-official' && document.getElementById('printable-official-sheet')) {
      const selType = document.getElementById('official-doc-type-select')?.value || 'board';
      const idMap = {
        board: ['brd-doc-num', 'brd-doc-date', 'brd-chairman'],
        delegation: ['dlg-doc-num', 'dlg-doc-date', 'dlg-person'],
        letter: ['ltr-doc-num', 'ltr-doc-date', 'ltr-to'],
        cash_receipt: ['csh-doc-num', 'csh-doc-date', 'csh-donor'],
        field_inspection: ['insp-doc-num', 'insp-doc-date', 'insp-case-name'],
        custody_handover: ['cst-doc-num', 'cst-doc-date', 'cst-receiver'],
        stocktake: ['stk-doc-num', 'stk-doc-date', 'stk-loc'],
        payment_voucher: ['pay-doc-num', 'pay-doc-date', 'pay-to'],
        exec_committee: ['misc-doc-num', 'misc-doc-date', 'misc-title'],
        disposal: ['misc-doc-num', 'misc-doc-date', 'misc-title'],
        tender: ['misc-doc-num', 'misc-doc-date', 'misc-title']
      };
      const args = idMap[selType] || ['', '', ''];
      return window.printOfficialDocSheetOnly(selType, args[0], args[1], args[2]);
    }

    const cfg = await window.getFoundationSettings();
    const clone = activeTabEl.cloneNode(true);
    clone.querySelectorAll('.no-print, button, input[type="file"], input[type="checkbox"]').forEach(el => el.remove());
    clone.querySelectorAll('select').forEach(sel => {
      const span = document.createElement('span');
      span.textContent = sel.options[sel.selectedIndex]?.text || sel.value || '';
      sel.replaceWith(span);
    });
    clone.querySelectorAll('input, textarea').forEach(inp => {
      const span = document.createElement('span');
      span.textContent = inp.value || '';
      inp.replaceWith(span);
    });

    const tabTitles = {
      'admin-tab-cases': 'كشف الحالات المسجلة بالمنظومة',
      'admin-tab-members': 'سجل الأعضاء وفريق العمل',
      'admin-tab-donations': 'سجل التبرعات المالية والعينية',
      'admin-tab-finance': 'كشف الحسابات المالية',
      'admin-tab-archive': 'سجل الأوراق التأسيسية للمؤسسة',
      'admin-tab-grievances': 'سجل التظلمات وبلاغات الخير',
      'admin-tab-partners-vol': 'سجل الجمعيات الشريكة والمتطوعين'
    };
    const title = tabTitles[activeTabEl.id] || 'تقرير رسمي - مؤسسة الحافظ';
    const bodyHtml = `<h3 style="text-align:center; text-decoration:underline; margin:8px 0 12px;">${title}</h3>` + clone.innerHTML;
    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, bodyHtml, title));
  };

 window.getOfficialHeaderHtml = function(cfg) {
    const c = cfg || {};
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #064e3b; padding-bottom:10px; margin-bottom:14px; font-size:12px;">
        <div style="line-height:1.7;">
          <strong>مديرية التضامن الاجتماعي ببني سويف</strong><br>
          إدارة إهناسيا الاجتماعية<br>
          <strong>${c.org_name || 'مؤسسة الحافظ للتنمية والخدمات'}</strong><br>
          ${c.reg_no || 'مشهرة برقم 2202 لسنة 2025'}
        </div>
        <div style="text-align:left;">
          <img src="logo.jpg?v=10" alt="شعار المؤسسة" style="width:auto; min-width:96px; max-width:165px; height:52px; border-radius:8px; border:1.5px solid #059669; object-fit:contain; background:#fff; padding:3px 8px;" onerror="this.style.display='none'">
        </div>
      </div>`;
  };

    window.getOfficialFooterHtml = function(cfg) {
    const c = cfg || {};
    return `
      <div class="official-print-footer" style="border-top:1.5px solid #064e3b; padding-top:8px; display:flex; justify-content:space-between; align-items:center; font-size:11px; color:#334155; width:100%; background:#fff;">
        <span style="text-align:right;">واتساب رسمي: ${c.phone_whatsapp || '01000880156'} | إدارة: ${c.phone_admin || '01155540066'}</span>
        <span style="text-align:center; font-weight:700; color:#064e3b; direction:ltr;">https://alhafiz-eg.pages.dev/</span>
        <span style="text-align:left; direction:ltr;">${c.admin_email || 'alhafiz52025@gmail.com'}</span>
      </div>`;
  };

  function readLocalDonorAssignments() {
    try {
      const raw = localStorage.getItem(LOCAL_DONOR_ASSIGNMENTS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeLocalDonorAssignments(mapObj) {
    try {
      localStorage.setItem(LOCAL_DONOR_ASSIGNMENTS_KEY, JSON.stringify(mapObj || {}));
    } catch (_) {}
  }

  function normalizeDonorArray(val) {
    if (Array.isArray(val)) return val.map(s => String(s || '').trim()).filter(Boolean);
    if (typeof val === 'string' && val.trim()) {
      return val.split(/[،,]/).map(s => s.trim()).filter(Boolean);
    }
    return [];
  }

  function hydrateCasesWithDonorAssignments(cases) {
    const mapObj = readLocalDonorAssignments();
    return (cases || []).map(c => {
      const key = String(c.id || c.tracking_code || '');
      const savedLocal = normalizeDonorArray(mapObj[key]);
      const dbDonors = normalizeDonorArray(c.assigned_donors);
      const legacyDonor = normalizeDonorArray(c.assigned_donor_name);
      const merged = Array.from(new Set([...dbDonors, ...legacyDonor, ...savedLocal]));
      return {
        ...c,
        assigned_donors: merged,
        assigned_donor_name: merged.join('، ')
      };
    });
  }

  function getCaseAssignedMemberDisplay(c) {
    if (!c) return '';
    if (c.assigned_to_name && c.assigned_to_name !== 'غير مسند') return c.assigned_to_name;
    if (c.assigned_to_email) {
      const u = (window.ALL_ADMIN_USERS || []).find(x => (x.email || '').toLowerCase() === String(c.assigned_to_email).toLowerCase());
      return u ? (u.full_name || u.email) : c.assigned_to_email;
    }
    return '';
  }

  function getCaseAssignedDonorsList(c) {
    if (!c) return [];
    return normalizeDonorArray(c.assigned_donors || c.assigned_donor_name);
  }

    function getCaseAttachmentsAudit(caseObj) {
    let docsObj = caseObj && caseObj.documents_data;
    if (typeof docsObj === 'string') {
      try {
        docsObj = JSON.parse(docsObj);
      } catch (_) {
        docsObj = {};
      }
    }
    if (!docsObj || typeof docsObj !== 'object') {
      docsObj = {};
    }

    const h = (caseObj && caseObj.husband_data && typeof caseObj.husband_data === 'object') ? caseObj.husband_data : {};
    const w = (caseObj && caseObj.wife_data && typeof caseObj.wife_data === 'object') ? caseObj.wife_data : {};

    const hasValidAttachment = (val) => {
      if (!val) return false;
      if (typeof val === 'string') {
        const s = val.trim();
        return s.length > 0 && s !== 'null' && s !== 'undefined';
      }
      if (Array.isArray(val)) {
        return val.some(v => hasValidAttachment(v));
      }
      if (typeof val === 'object') {
        if (val.uploadError) return false;
        const candidate =
          val.path ||
          val.url ||
          val.publicUrl ||
          val.dataUrl ||
          val.base64 ||
          val.fileName ||
          val.name;
        return Boolean(candidate && String(candidate).trim().length > 0);
      }
      return Boolean(val);
    };

    const pickFirstValid = (...candidates) => {
      for (const c of candidates) {
        if (hasValidAttachment(c)) return c;
      }
      return null;
    };

    const statusText = String(h.status || '').trim();
    const isSingleCase = statusText.includes('عازب') || statusText.includes('عزباء') || statusText.includes('أعزب');
    const isAbsentHusband = statusText.includes('متوف') || statusText.includes('مطلق') || statusText.includes('مسجون') || statusText.includes('هجر');

    const rawItems = [];
    if (!isAbsentHusband) {
      rawItems.push(
        {
          label: 'صورة بطاقة الزوج / مقدم الطلب (وجه)',
          value: pickFirstValid(docsObj.husband_id_front, docsObj.hIdFront, docsObj['h-id-front'], h.id_front, h.idFront)
        },
        {
          label: 'صورة بطاقة الزوج / مقدم الطلب (ظهر)',
          value: pickFirstValid(docsObj.husband_id_back, docsObj.hIdBack, docsObj['h-id-back'], h.id_back, h.idBack)
        }
      );
    } else {
      rawItems.push({
        label: `مستند إثبات الحالة الاجتماعية (${statusText})`,
        value: pickFirstValid(docsObj.deathCertDoc, docsObj.divorceCertDoc, docsObj.prisonVerdictDoc, docsObj.abandonmentDoc, docsObj.socialProofDoc)
      });
    }

    if (!isSingleCase) {
      rawItems.push(
        {
          label: 'صورة بطاقة الزوجة (وجه)',
          value: pickFirstValid(docsObj.wife_id_front, docsObj.wIdFront, docsObj['w-id-front'], w.id_front, w.idFront)
        },
        {
          label: 'صورة بطاقة الزوجة (ظهر)',
          value: pickFirstValid(docsObj.wife_id_back, docsObj.wIdBack, docsObj['w-id-back'], w.id_back, w.idBack)
        }
      );
    }

    rawItems.push(
      {
        label: 'البحث الاجتماعي المعتمد',
        value: pickFirstValid(docsObj.social_research, docsObj.socialResearch, docsObj['doc-social-research'], docsObj.hSocialDoc, docsObj.wSocialDoc, caseObj && caseObj.social_research_doc)
      },
      {
        label: 'عقد الإيجار / إثبات السكن',
        value: pickFirstValid(docsObj.lease_contract, docsObj.housing_lease, docsObj.lease, docsObj['doc-lease'], caseObj && caseObj.lease_doc)
      },
      {
        label: 'التقارير الطبية / مستندات إضافية',
        value: pickFirstValid(docsObj.medical_report, docsObj.hMedicalDoc, docsObj.wMedicalDoc, docsObj.mHealthDoc, docsObj.mCertDoc, docsObj.insuranceH, docsObj.insuranceW, docsObj.schoolEnroll, docsObj['h-medical-doc'], docsObj['w-medical-doc'], caseObj && caseObj.medical_doc)
      }
    );

    const items = rawItems.map((it, idx) => {
      const attached = hasValidAttachment(it.value);
      return {
        index: idx + 1,
        label: it.label,
        value: it.value,
        attached,
        statusText: attached ? '✅ مرفق' : '❌ غير مرفق (لم يتم رفعه)'
      };
    });

    const attachedCount = items.filter(x => x.attached).length;
    const missingCount = items.length - attachedCount;

    return {
      items,
      totalCount: items.length,
      attachedCount,
      missingCount,
      isComplete: missingCount === 0
    };
  }

  function getAttachmentDisplayInfo(val) {
    if (!val) return { fileName: '', href: '', isImage: false };

    const supabaseUrl =
      (window.supabaseClient && window.supabaseClient.supabaseUrl) ||
      window.SUPABASE_URL ||
      'https://fwyacpvbhwdlivzeiper.supabase.co';

    const buildStoragePublicUrl = (rawPath) => {
      const cleanPath = String(rawPath || '').trim().replace(/^\/+/, '');
      if (!cleanPath) return '';
      if (/^(https?:\/\/|data:|blob:)/i.test(cleanPath)) return cleanPath;
      const normalizedKey = cleanPath.startsWith('foundation-docs/')
        ? cleanPath
        : `foundation-docs/${cleanPath}`;
      return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${normalizedKey}`;
    };

    let fileName = '';
    let href = '';

    if (typeof val === 'string') {
      const s = val.trim();
      if (!s || s === 'null' || s === 'undefined') return { fileName: '', href: '', isImage: false };
      const isUrlOrPath = /^(https?:\/\/|data:|blob:|[\w.\-]+\/)/i.test(s);
      href = isUrlOrPath ? buildStoragePublicUrl(s) : '';
      const parts = s.split('/').filter(Boolean);
      fileName = parts.length ? parts[parts.length - 1] : s;
    } else if (typeof val === 'object') {
      const directUrl = val.url || val.publicUrl || val.dataUrl || val.base64 || '';
      const storagePath = val.path || '';
      fileName = String(
        val.fileName ||
        val.name ||
        (storagePath ? storagePath.split('/').pop() : '') ||
        (directUrl && !directUrl.startsWith('data:') ? directUrl.split('/').pop() : '') ||
        'مستند مرفق'
      ).trim();

      href = directUrl
        ? buildStoragePublicUrl(directUrl)
        : (storagePath ? buildStoragePublicUrl(storagePath) : '');
    }

    const isImage = Boolean(
      (href && /^data:image\//i.test(href)) ||
      /\.(jpe?g|png|gif|webp|bmp|svg)(\?|#|$)/i.test(fileName || href)
    );

    return { fileName, href, isImage };
  }

  window.downloadCaseAttachment = async function(caseId, itemIndex) {
    if (!isCurrentUserAdmin()) {
      return alert('⛔ تنزيل المرفقات متاح للأدمن فقط.');
    }
    const allCases = [...(window.ALL_ADMIN_CASES || []), ...(window.MEMBER_PORTAL_CASES || [])];
    const targetCase = allCases.find(c => String(c.id) === String(caseId) || String(c.tracking_code) === String(caseId));
    if (!targetCase) return alert('⚠️ لم يتم العثور على الحالة.');
    const audit = getCaseAttachmentsAudit(targetCase);
    const item = audit.items.find(x => Number(x.index) === Number(itemIndex));
    if (!item || !item.attached) return alert('⚠️ هذا المستند غير مرفق.');

    const info = getAttachmentDisplayInfo(item.value);
    if (!info.href) return alert('⚠️ لا يوجد رابط مباشر متاح لتنزيل هذا الملف.');

    try {
      if (info.href.startsWith('data:')) {
        const a = document.createElement('a');
        a.href = info.href;
        a.download = info.fileName || `attachment_${itemIndex}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
      const resp = await fetch(info.href);
      if (!resp.ok) throw new Error('تعذر جلب الملف');
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = info.fileName || `attachment_${itemIndex}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
    } catch (_) {
      window.open(info.href, '_blank', 'noopener,noreferrer');
    }
  };

 window.openFullCaseDetailsModal = function(caseIdOrCode) {
    const allCases = [...(window.ALL_ADMIN_CASES || []), ...(window.MEMBER_PORTAL_CASES || [])];
    const f = allCases.find(c => String(c.id) === String(caseIdOrCode) || String(c.tracking_code) === String(caseIdOrCode));
    if (!f) return alert('⚠️ لم يتم العثور على بيانات الحالة.');

    const canDownload = isCurrentUserAdmin();
    const h = f.husband_data || {};
    const w = f.wife_data || {};
    const housing = f.housing_data || {};
    const sp = housing.social_profile || {};
    const expenses = f.expenses_data || {};
    const incomes = f.incomes_data || {};
    const children = Array.isArray(f.children_data) ? f.children_data : [];
    const audit = getCaseAttachmentsAudit(f);

    const primaryName = getCasePrimaryDisplayName(f);
    const husbandName = getHusbandFullName(f) || '-';
    const wifeName = getWifeFullName(f) || '-';
    const familyCount = Number(f.family_members_count) || (1 + (wifeName !== '-' ? 1 : 0) + children.length) || 1;
    const createdDateStr = f.created_at ? new Date(f.created_at).toLocaleDateString('ar-EG') : (sp.visitDate || '-');
    const phoneStr = getCaseApplicantPhone(f) || '-';
    const addressStr = [f.center_city, f.village_hamlet, f.street_details].filter(Boolean).join(' - ') || '-';
    const housingDesc = [housing.case || housing.housing_status, housing.type || housing.housing_type].filter(Boolean).join(' / ') || 'غير محدد';
    const jobStr = h.job || h.occupation || sp.actualProvider || 'غير محدد';
    const reasonStr = f.intervention_type || sp.aidReason || 'دعم أسرة';
    const sourceStr = f.source_entity || f.referral_source || 'مؤسسة الحافظ';
    const locationStr = [f.governorate || 'بني سويف', f.center_city || 'إهناسيا'].filter(Boolean).join(' - ');
    const nationalityStr = h.nationality || 'أسرة مصرية';

    const allPersons = [h, w, ...children].filter(Boolean);
    const sickPersons = allPersons.filter(p => {
      const hs = String(p.health || '').trim();
      return hs && hs !== 'سليم' && hs !== 'غير مريض' && hs !== 'غير مريضة';
    });
    const acceptedSickCount = (f.status === 'approved' || f.evaluation_decision === 'مستحق') ? sickPersons.length : 0;
    const rejectedSickCount = (f.status === 'rejected' || f.evaluation_decision === 'غير مستحق' || f.evaluation_decision === 'مرفوض') ? sickPersons.length : 0;
    const pendingSickCount = Math.max(0, sickPersons.length - acceptedSickCount - rejectedSickCount);

    const rentExp = Number(expenses.rent ?? sp.rent ?? 0);
    const waterExp = Number(expenses.water ?? sp.water ?? 0);
    const clothingExp = Number(expenses.clothing ?? sp.clothing ?? 0);
    const gasExp = Number(expenses.gas ?? sp.gas ?? 0);
    const otherExp = Number(expenses.other ?? sp.otherExpenses ?? 0);
    const elecExp = Number(expenses.electricity ?? sp.electricity ?? 0);

    const calcTotalIncome = Number(f.total_income) || (
      Number(incomes.salary || 0) +
      Number(incomes.pension || 0) +
      Number(incomes.takaful || 0) +
      Number(incomes.other || 0)
    );
    const calcTotalExpenses = Number(f.total_expenses) || (
      rentExp + waterExp + clothingExp + gasExp + otherExp + elecExp
    );
    const deficitAmount = Math.max(0, calcTotalExpenses - calcTotalIncome);
    const incomePct = calcTotalExpenses > 0 ? Math.min(100, Math.round((calcTotalIncome / calcTotalExpenses) * 100)) : 100;

    const findAttachmentForRole = (keywords) => {
      for (const it of audit.items) {
        if (!it.attached) continue;
        const lbl = it.label.toLowerCase();
        if (keywords.some(k => lbl.includes(k))) return it;
      }
      return null;
    };

    const renderPersonIdCardBox = (person, fallbackNid, labelTitle, barColor) => {
      const nidVal = (person && (person.nid || person.national_id)) || fallbackNid || 'غير مسجل';
      const att = labelTitle.includes('الأب')
        ? findAttachmentForRole(['الزوج', 'بطاقة'])
        : (labelTitle.includes('الأم')
            ? findAttachmentForRole(['الزوجة', 'بطاقة'])
            : findAttachmentForRole(['ميلاد', 'بطاقة', 'مستندات']));
      const info = att ? getAttachmentDisplayInfo(att.value) : { fileName: '', href: '', isImage: false };

      const mediaHtml = (att && info.isImage && info.href)
        ? `<img src="${escapeAttr(info.href)}" alt="${escapeAttr(labelTitle)}" ${!canDownload ? 'draggable="false" oncontextmenu="return false;"' : ''} style="width:100%; max-height:135px; object-fit:contain; border-radius:6px; background:#f8fafc;">`
        : `<div style="height:110px; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#f1f5f9; border-radius:6px; color:#475569; font-size:12px; padding:8px; text-align:center;">
            <span>${att ? '📄 مستند مرفق' : 'لا توجد صورة مرفقة'}</span>
            ${att && info.href ? `<a href="${escapeAttr(info.href)}" target="_blank" rel="noopener noreferrer" style="margin-top:6px; color:#0284c7; font-weight:700; font-size:11px;">فتح المستند</a>` : ''}
          </div>`;

      const dlBtn = (att && canDownload && info.href)
        ? `<button type="button" onclick="downloadCaseAttachment('${escapeAttr(f.id)}', ${att.index})" class="no-print" style="margin-top:6px; width:100%; background:#065f46; color:#fff; border:none; border-radius:5px; padding:4px; font-size:11px; cursor:pointer; font-weight:700;">⬇️ تنزيل المرفق</button>`
        : '';

      return `
        <div style="border:1px solid #cbd5e1; border-radius:8px; overflow:hidden; background:#fff;">
          <div style="background:#f8fafc; padding:7px 10px; border-bottom:1px solid #e2e8f0; font-weight:800; font-size:12px; color:#1e293b;">${window.escapeHtml(labelTitle)}</div>
          <div style="padding:8px;">
            ${mediaHtml}
            ${dlBtn}
          </div>
          <div style="background:${barColor}; color:#fff; padding:6px 10px; font-size:12px; font-weight:800; text-align:center;">
            الرقم القومي : ${window.escapeHtml(nidVal)}
          </div>
        </div>`;
    };

    const renderPersonProfileBlock = ({ roleHeading, person, fullNameText, phoneText, birthDateText, eduText, healthText, genderText, serviceText, nidVal, idCardLabel, barColor, badgeBg }) => {
      return `
        <div style="display:grid; grid-template-columns:280px 1fr; gap:14px; align-items:start; margin-top:12px;" class="hf-person-grid">
          ${renderPersonIdCardBox(person, nidVal, idCardLabel, barColor)}
          <div style="border:1px solid #cbd5e1; border-radius:8px; overflow:hidden; background:#fff;">
            <div style="background:${badgeBg}; color:#fff; padding:8px 12px; font-weight:800; font-size:13px;">
              ${window.escapeHtml(roleHeading)}
            </div>
            <table style="margin:0; border:none; width:100%;">
              <tbody>
                <tr><th style="width:170px; background:#f8fafc; color:#0f172a;">الاسم بالكامل</th><td>${window.escapeHtml(fullNameText || '-')}</td></tr>
                <tr><th style="background:#f8fafc; color:#0f172a;">رقم الهاتف</th><td>${window.escapeHtml(phoneText || '-')}</td></tr>
                <tr><th style="background:#f8fafc; color:#0f172a;">تاريخ الميلاد</th><td>${window.escapeHtml(birthDateText || '-')}</td></tr>
                <tr><th style="background:#f8fafc; color:#0f172a;">المستوى التعليمي</th><td>${window.escapeHtml(eduText || '-')}</td></tr>
                <tr><th style="background:#f8fafc; color:#0f172a;">الحالة الصحية</th><td>${window.escapeHtml(healthText || '-')}</td></tr>
                ${genderText ? `<tr><th style="background:#f8fafc; color:#0f172a;">النوع</th><td>${window.escapeHtml(genderText)}</td></tr>` : ''}
                ${serviceText ? `<tr><th style="background:#f8fafc; color:#0f172a;">الخدمة المطلوبة</th><td>${window.escapeHtml(serviceText)}</td></tr>` : ''}
                <tr><th style="background:#f8fafc; color:#0f172a;">ملاحظات</th><td>${window.escapeHtml((person && (person.notes || person.illnessName)) || '-')}</td></tr>
              </tbody>
            </table>
          </div>
        </div>`;
    };

    const fatherBlockHtml = renderPersonProfileBlock({
      roleHeading: `بيانات الأب : ${husbandName}`,
      person: h,
      fullNameText: husbandName,
      phoneText: h.phone || h.whatsapp || phoneStr,
      birthDateText: h.birthDate || h.birth_date || '-',
      eduText: h.education || '-',
      healthText: h.health || 'غير محدد',
      genderText: '',
      serviceText: '',
      nidVal: h.nid || '-',
      idCardLabel: 'صورة بطاقة الرقم القومي',
      barColor: '#84cc16',
      badgeBg: '#0f766e'
    });

    const motherBlockHtml = renderPersonProfileBlock({
      roleHeading: `بيانات الأم : ${wifeName}`,
      person: w,
      fullNameText: wifeName,
      phoneText: w.phone || phoneStr,
      birthDateText: w.birthDate || w.birth_date || '-',
      eduText: w.education || '-',
      healthText: w.health || 'غير محدد',
      genderText: '',
      serviceText: '',
      nidVal: w.nid || '-',
      idCardLabel: 'صورة بطاقة الرقم القومي',
      barColor: '#ec4899',
      badgeBg: '#9d174d'
    });

    const childrenBlocksHtml = children.length === 0
      ? '<p style="font-size:12px; color:#64748b; margin:8px 0; text-align:center;">لا يوجد أبناء مسجلون في هذا الملف.</p>'
      : children.map((c, idx) => renderPersonProfileBlock({
          roleHeading: `بيانات الابن/الابنة (${idx + 1}) : ${c.name || '-'}`,
          person: c,
          fullNameText: c.name || '-',
          phoneText: c.phone || phoneStr,
          birthDateText: c.birthDate || c.birth_date || '-',
          eduText: c.education || '-',
          healthText: c.health || 'سليم',
          genderText: c.gender || '-',
          serviceText: c.medicalNeed || c.serviceNeed || '',
          nidVal: c.nid || c.national_id || c.birthCertNo || '-',
          idCardLabel: 'صورة البطاقة / شهادة الميلاد',
          barColor: '#78350f',
          badgeBg: '#1e3a8a'
        })).join('');

    const sickListHtml = sickPersons.length === 0
      ? '<div style="background:#f1f5f9; color:#475569; padding:10px 14px; border-radius:8px; font-size:13px; font-weight:700;">لا توجد حالات مرضية مسجلة ضمن أفراد الأسرة.</div>'
      : sickPersons.map(p => {
          const pName = p.name || [p.name1, p.name2, p.name3].filter(Boolean).join(' ') || 'فرد من الأسرة';
          const pDetail = formatPersonHealthDetailed(p);
          return `<div style="background:#15803d; color:#fff; padding:9px 14px; border-radius:8px; font-size:13px; font-weight:700; margin-bottom:6px;">
            👤 اسم الحالة : ${window.escapeHtml(pName)} — ${window.escapeHtml(pDetail)} / تاريخ الإنشاء: ${window.escapeHtml(createdDateStr)}
          </div>`;
        }).join('');

    let modal = document.getElementById('hf-case-detail-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'hf-case-detail-modal';
      modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.72); z-index:9999; display:flex; align-items:center; justify-content:center; padding:14px;';
      document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');

    modal.innerHTML = `
      <style>
        @media (max-width: 720px) {
          .hf-person-grid { grid-template-columns: 1fr !important; }
        }
      </style>
      <div style="background:#f1f5f9; color:#0f172a; max-width:1040px; width:100%; border-radius:14px; padding:20px; max-height:92vh; overflow-y:auto;">
        <!-- رأس الملف والأزرار -->
        <div class="no-print" style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:#fff; padding:14px 18px; border-radius:12px; border:1px solid #cbd5e1; margin-bottom:14px;">
          <div>
            <h3 style="margin:0; color:#0f172a; font-size:20px; font-weight:800;">عائلة ${window.escapeHtml(primaryName)}</h3>
            <small style="color:#475569;">كود المتابعة: <strong>${window.escapeHtml(f.tracking_code || '-')}</strong> | الحالة: <strong>${window.escapeHtml(formatCaseStatusArabic(f.status))}</strong></small>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" onclick="printFullCaseFiles(['${escapeAttr(f.id)}'])" class="action-btn" style="background:#0284c7; padding:7px 14px; font-size:12px;">🖨️ طباعة ملف الأسرة (بيانات وجداول)</button>
            <button type="button" onclick="document.getElementById('hf-case-detail-modal').classList.add('hidden')" class="nav-btn" style="background:#dc2626; color:#fff; padding:7px 14px; font-size:12px;">✕ إغلاق</button>
          </div>
        </div>

        <!-- 8 بطاقات إحصائية ملونة في 4 أعمدة -->
        <div class="grid-4" style="margin-bottom:14px;">
          <div style="background:#06b6d4; color:#fff; padding:12px 14px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
            <div><div style="font-size:11px; opacity:0.95;">كود الأسرة</div><div style="font-size:20px; font-weight:800;">${window.escapeHtml(f.tracking_code || f.id || '-')}</div></div>
            <span style="font-size:22px;">🪪</span>
          </div>
          <div style="background:#84cc16; color:#fff; padding:12px 14px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
            <div><div style="font-size:11px; opacity:0.95;">عدد الأفراد</div><div style="font-size:20px; font-weight:800;">${familyCount} فرد</div></div>
            <span style="font-size:22px;">👨‍👩‍👧‍👦</span>
          </div>
          <div style="background:#f59e0b; color:#fff; padding:12px 14px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
            <div><div style="font-size:11px; opacity:0.95;">المحافظة</div><div style="font-size:18px; font-weight:800;">${window.escapeHtml(f.governorate || 'بني سويف')}</div></div>
            <span style="font-size:22px;">🌍</span>
          </div>
          <div style="background:#0d9488; color:#fff; padding:12px 14px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
            <div><div style="font-size:11px; opacity:0.95;">تاريخ إنشاء الأسرة</div><div style="font-size:17px; font-weight:800;">${window.escapeHtml(createdDateStr)}</div></div>
            <span style="font-size:22px;">📅</span>
          </div>

          <div style="background:#0f766e; color:#fff; padding:12px 14px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
            <div><div style="font-size:11px; opacity:0.95;">عدد المرضى</div><div style="font-size:20px; font-weight:800;">${sickPersons.length} مريض</div></div>
            <span style="font-size:22px;">🩺</span>
          </div>
          <div style="background:#64748b; color:#fff; padding:12px 14px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
            <div><div style="font-size:11px; opacity:0.95;">المرضى المقبولين</div><div style="font-size:20px; font-weight:800;">${acceptedSickCount} مريض</div></div>
            <span style="font-size:22px;">✔️</span>
          </div>
          <div style="background:#7e22ce; color:#fff; padding:12px 14px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
            <div><div style="font-size:11px; opacity:0.95;">المرضى غير المقبولين</div><div style="font-size:20px; font-weight:800;">${rejectedSickCount} مريض</div></div>
            <span style="font-size:22px;">🚫</span>
          </div>
          <div style="background:#78350f; color:#fff; padding:12px 14px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
            <div><div style="font-size:11px; opacity:0.95;">مرضى في الانتظار</div><div style="font-size:20px; font-weight:800;">${pendingSickCount} مريض</div></div>
            <span style="font-size:22px;">⏳</span>
          </div>
        </div>

        <!-- 8 أشرطة بيانات ملونة في عمودين -->
        <div class="grid-2" style="gap:10px; margin-bottom:16px;">
          <div style="background:#0284c7; color:#fff; padding:10px 14px; border-radius:5px; font-weight:700; font-size:13px;">📍 عنوان الأسرة : ${window.escapeHtml(addressStr)}</div>
          <div style="background:#16a34a; color:#fff; padding:10px 14px; border-radius:5px; font-weight:700; font-size:13px;">📞 رقم الهاتف : ${window.escapeHtml(phoneStr)}</div>

          <div style="background:#dc2626; color:#fff; padding:10px 14px; border-radius:5px; font-weight:700; font-size:13px;">🗂️ جهة الورود : ${window.escapeHtml(sourceStr)}</div>
          <div style="background:#eab308; color:#0f172a; padding:10px 14px; border-radius:5px; font-weight:800; font-size:13px;">🤝 سبب طلب الإعانة : ${window.escapeHtml(reasonStr)}</div>

          <div style="background:#1e293b; color:#fff; padding:10px 14px; border-radius:5px; font-weight:700; font-size:13px;">🏠 حالة السكن : ${window.escapeHtml(housingDesc)}</div>
          <div style="background:#7e22ce; color:#fff; padding:10px 14px; border-radius:5px; font-weight:700; font-size:13px;">🛠️ حرفة الأسرة : ${window.escapeHtml(jobStr)}</div>

          <div style="background:#facc15; color:#0f172a; padding:10px 14px; border-radius:5px; font-weight:800; font-size:13px;">🏳️ جنسية الأسرة : ${window.escapeHtml(nationalityStr)}</div>
          <div style="background:#475569; color:#fff; padding:10px 14px; border-radius:5px; font-weight:700; font-size:13px;">🌐 موقع الأسرة : ${window.escapeHtml(locationStr)}</div>
        </div>

        <!-- بيانات الأب والأم -->
        ${fatherBlockHtml}
        ${motherBlockHtml}

        <!-- بيانات الأبناء -->
        <h4 style="text-align:center; color:#1d4ed8; font-size:18px; font-weight:800; margin:18px 0 6px;">بيانات الأبناء</h4>
        ${childrenBlocksHtml}

        <!-- المصروفات الشهرية والعجز المالي -->
        <div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:14px; margin-top:18px;">
          <h4 style="margin:0 0 12px; color:#334155; font-size:15px; font-weight:800;">المصروفات الشهرية</h4>
          <div style="display:grid; grid-template-columns:240px 1fr; gap:14px; align-items:center;" class="hf-person-grid">
            <div style="text-align:center; padding:10px;">
              <div style="font-size:32px; margin-bottom:6px;">🪙</div>
              <div style="color:#dc2626; font-weight:800; font-size:13px;">
                ${calcTotalExpenses > calcTotalIncome
                  ? `تعاني الأسرة من عجز قدرة ${deficitAmount} جنيها مصريا`
                  : 'لا يوجد عجز مالي شهري مسجل'}
              </div>
              <div style="background:#e2e8f0; height:8px; border-radius:6px; overflow:hidden; margin-top:8px;">
                <div style="background:#0284c7; height:100%; width:${incomePct}%;"></div>
              </div>
              <div style="font-size:11px; color:#475569; margin-top:4px; font-weight:700;">نسبة الدخل من المصروفات هي ${incomePct}%</div>
            </div>

            <div class="grid-2" style="gap:8px;">
              <div style="background:#a3e635; color:#0f172a; padding:10px 12px; border-radius:4px; font-weight:800; font-size:13px;">🏠 مصروفات الإيجار : ${rentExp} ج.م</div>
              <div style="background:#06b6d4; color:#fff; padding:10px 12px; border-radius:4px; font-weight:800; font-size:13px;">💧 مصروفات المياه : ${waterExp} ج.م</div>
              <div style="background:#f59e0b; color:#fff; padding:10px 12px; border-radius:4px; font-weight:800; font-size:13px;">🔥 مصروفات الغاز : ${gasExp} ج.م</div>
              <div style="background:#78350f; color:#fff; padding:10px 12px; border-radius:4px; font-weight:800; font-size:13px;">👕 مصروفات الكساء : ${clothingExp} ج.م</div>
              <div style="background:#facc15; color:#0f172a; padding:10px 12px; border-radius:4px; font-weight:800; font-size:13px;">⚡ مصروفات الكهرباء : ${elecExp} ج.م</div>
              <div style="background:#2563eb; color:#fff; padding:10px 12px; border-radius:4px; font-weight:800; font-size:13px;">📦 مصاريف أخرى : ${otherExp} ج.م</div>
              <div style="background:#475569; color:#fff; padding:10px 12px; border-radius:4px; font-weight:800; font-size:13px;">🧾 إجمالي المصروفات : ${calcTotalExpenses} ج.م</div>
              <div style="background:#9333ea; color:#fff; padding:10px 12px; border-radius:4px; font-weight:800; font-size:13px;">💵 دخل الأسرة : ${calcTotalIncome} ج.م</div>
            </div>
          </div>
        </div>

        <!-- الحالات المرضية -->
        <div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:14px; margin-top:14px;">
          <h4 style="margin:0 0 10px; color:#334155; font-size:15px; font-weight:800;">الحالات المرضية</h4>
          ${sickListHtml}
        </div>
      </div>`;
  };

  window.routeLoggedInUser = async function(user) {
    document.getElementById('login-box')?.classList.add('hidden');
    document.getElementById('partner-register-box')?.classList.add('hidden');
    const area = document.getElementById('dashboard-area');
    if (!area) return;
    area.classList.remove('hidden');

    const keys = Array.isArray(user?.perm_keys) ? user.perm_keys : [];
    const hasWorkspacePerms = keys.some(k => k !== 'cases.view');

    if (isCurrentUserAdmin(user) || hasWorkspacePerms) {
      await window.renderAdminFullDashboard(user);
    } else {
      await window.renderMemberPortal(user);
    }
  };

  window.renderMemberPortal = async function(user) {
    const area = document.getElementById('dashboard-area');
    const roleNames = { researcher: 'باحث ميداني', volunteer: 'متطوع', partner: 'جهة شريكة', donor: 'جهة مانحة' };
    const displayName = user.name || user.full_name || 'عضو';
    let myCases = [];

    if (window.supabaseClient) {
      let query = window.supabaseClient.from('families').select('*').order('created_at', { ascending: false });
      if (!user.can_view_all_cases) {
        query = query.or(`created_by_email.eq.${user.email},assigned_to_email.eq.${user.email}`);
      }
      const { data } = await query;
      myCases = hydrateCasesWithDonorAssignments(data || []);
    }

    const donorMap = readLocalDonorAssignments();
    if (user.role === 'donor' || user.role === 'partner') {
      let allFam = myCases;
      if (window.supabaseClient && myCases.length === 0) {
        const { data: allData } = await window.supabaseClient.from('families').select('*').order('created_at', { ascending: false });
        allFam = hydrateCasesWithDonorAssignments(allData || []);
      }
      const matched = allFam.filter(f => {
        const donors = getCaseAssignedDonorsList(f);
        const key = String(f.id || f.tracking_code || '');
        const localList = normalizeDonorArray(donorMap[key]);
        const combined = [...donors, ...localList];
        return combined.some(item => item.includes(displayName) || item.includes(user.email));
      });
      const existingIds = new Set(myCases.map(x => String(x.id)));
      matched.forEach(m => {
        if (!existingIds.has(String(m.id))) myCases.push(m);
      });
    }

    window.MEMBER_PORTAL_CASES = myCases;
    const aidTypes = Array.from(new Set(myCases.map(c => c.intervention_type).filter(Boolean)));
    const villages = Array.from(new Set(myCases.map(c => c.village_hamlet).filter(Boolean)));

    area.innerHTML = `
      <div class="card" style="border-top:4px solid var(--primary);">
        <div class="no-print" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid var(--border); padding-bottom:12px;">
          <div>
            <h3 style="margin:0; color:var(--primary-dark);">👤 بوابة العضو: ${window.escapeHtml(displayName)}</h3>
            <small>الصفة: <strong>${roleNames[user.role] || user.role}</strong> | البريد: ${window.escapeHtml(user.email)} | المرفقات: <strong>معاينة واطلاع فقط</strong></small>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" onclick="showSection('apply')" class="action-btn">+ تسجيل حالة جديدة</button>
            <button type="button" onclick="logoutUser()" class="nav-btn" style="background:#dc2626; color:#fff;">تسجيل الخروج</button>
          </div>
        </div>

        ${user.must_change_password ? `
          <div class="no-print" style="background:#fef2f2; border:1px solid #fecaca; padding:14px; border-radius:10px; margin-top:14px; color:#991b1b;">
            <strong>⚠️ تنبيه أمني:</strong> لقد قمت بالدخول باستخدام الرمز المؤقت. يرجى تعيين كلمة مرور جديدة خاصة بك الآن.
          </div>` : ''}

                <div class="no-print" style="background:var(--bg-color); padding:14px; border-radius:10px; border:1px solid var(--border); margin-top:14px;">
          <h4 style="margin:0 0 8px; color:var(--primary-dark);">🔑 تغيير كلمة المرور الخاصة بك</h4>
          <form onsubmit="event.preventDefault(); changeMemberOwnPassword();" class="grid-3">
            <input type="text" autocomplete="username" value="${escapeAttr(user.email || '')}" class="hidden">
            <input id="mem-temp-or-old" type="password" autocomplete="current-password" placeholder="الرمز المؤقت أو كلمة السر الحالية" style="margin:0;">
            <input id="mem-new-pass" type="password" autocomplete="new-password" placeholder="كلمة السر الجديدة (6 أحرف فأكثر)" style="margin:0;">
            <button type="submit" class="action-btn" style="margin:0;">حفظ كلمة السر الجديدة</button>
          </form>
        </div>

        <div class="no-print" style="background:#f8fafc; padding:12px; border-radius:10px; border:1px solid #cbd5e1; margin-top:16px;">
          <h4 style="margin:0 0 10px; color:#064e3b;">🔎 فلترة وطباعة الحالات المسندة إليك (${myCases.length})</h4>
          <div class="grid-4">
            <select id="mem-flt-aid" onchange="filterAndRenderMemberCasesTable()" style="margin:0;">
              <option value="">-- كل أنواع المساعدات --</option>
              ${aidTypes.map(a => `<option value="${escapeAttr(a)}">${window.escapeHtml(a)}</option>`).join('')}
            </select>
            <select id="mem-flt-village" onchange="filterAndRenderMemberCasesTable()" style="margin:0;">
              <option value="">-- كل القرى / المناطق --</option>
              ${villages.map(v => `<option value="${escapeAttr(v)}">${window.escapeHtml(v)}</option>`).join('')}
            </select>
            <select id="mem-flt-decision" onchange="filterAndRenderMemberCasesTable()" style="margin:0;">
              <option value="">-- كل القرارات --</option>
              <option value="pending">قيد التقييم</option>
              <option value="مستحق">مستحق</option>
              <option value="غير مستحق">غير مستحق</option>
              <option value="مرفوض">مرفوض</option>
            </select>
            <select id="mem-flt-docs" onchange="filterAndRenderMemberCasesTable()" style="margin:0;">
              <option value="">-- كل حالات المستندات --</option>
              <option value="complete">مكتملة</option>
              <option value="incomplete">ناقصة</option>
            </select>
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-top:10px;">
            <input id="mem-flt-search" oninput="filterAndRenderMemberCasesTable()" placeholder="بحث بالاسم أو الرقم القومي أو الكود..." style="margin:0; flex:1; min-width:200px;">
            <select id="mem-print-scope" style="margin:0; width:auto;">
              <option value="filtered">طباعة كل الحالات المفلترة</option>
              <option value="selected">طباعة الحالات المحددة فقط</option>
            </select>
            <select id="mem-print-format" style="margin:0; width:auto;">
              <option value="basic">بيانات أساسية</option>
              <option value="full">بيانات كاملة</option>
              <option value="disbursement">كشف صرف</option>
            </select>
            <button type="button" onclick="printMemberAssignedCases()" class="action-btn" style="margin:0; background:#0f766e;">🖨️ طباعة الحالات</button>
          </div>
          <div id="mem-cases-metrics" style="margin-top:8px; font-size:12px; font-weight:700; color:#334155;"></div>
        </div>

        <div id="member-cases-table-wrap" style="overflow-x:auto; margin-top:12px;"></div>
      </div>`;

    window.filterAndRenderMemberCasesTable();
  };

  window.getFilteredMemberCases = function() {
    const aid = document.getElementById('mem-flt-aid')?.value || '';
    const vil = document.getElementById('mem-flt-village')?.value || '';
    const dec = document.getElementById('mem-flt-decision')?.value || '';
    const docsMode = document.getElementById('mem-flt-docs')?.value || '';
    const q = (document.getElementById('mem-flt-search')?.value || '').trim().toLowerCase();

    return (window.MEMBER_PORTAL_CASES || []).filter(f => {
      if (aid && f.intervention_type !== aid) return false;
      if (vil && f.village_hamlet !== vil) return false;
      const currentDec = formatEvaluationDecisionArabic(f.evaluation_decision || f.eligibility_verdict || '');
      if (dec) {
        if (dec === 'pending' && currentDec !== 'قيد التقييم') return false;
        if (dec !== 'pending' && currentDec !== dec) return false;
      }
      if (docsMode) {
        const audit = getCaseAttachmentsAudit(f);
        if (docsMode === 'complete' && !audit.isComplete) return false;
        if (docsMode === 'incomplete' && audit.isComplete) return false;
      }
      if (q) {
        const h = f.husband_data || {};
        const w = f.wife_data || {};
        const primary = getCasePrimaryDisplayName(f);
        const txt = `${primary} ${h.name1 || ''} ${h.name2 || ''} ${h.name3 || ''} ${w.name1 || ''} ${w.name2 || ''} ${w.name3 || ''} ${h.nid || ''} ${f.tracking_code || ''} ${f.village_hamlet || ''}`.toLowerCase();
        if (!txt.includes(q)) return false;
      }
      return true;
    });
  };

  window.toggleMemberCaseSelection = function(caseId, checked) {
    const key = String(caseId);
    if (checked) window.MEMBER_SELECTED_CASE_IDS.add(key);
    else window.MEMBER_SELECTED_CASE_IDS.delete(key);
    const mEl = document.getElementById('mem-cases-metrics');
    if (mEl) {
      const list = window.getFilteredMemberCases();
      mEl.textContent = `المعروض: ${list.length} | المحدد للطباعة: ${window.MEMBER_SELECTED_CASE_IDS.size}`;
    }
  };

  window.toggleSelectAllMemberCases = function(checked) {
    const list = window.getFilteredMemberCases();
    if (checked) list.forEach(c => window.MEMBER_SELECTED_CASE_IDS.add(String(c.id)));
    else list.forEach(c => window.MEMBER_SELECTED_CASE_IDS.delete(String(c.id)));
    document.querySelectorAll('.chk-mem-case-row').forEach(el => { el.checked = Boolean(checked); });
    const mEl = document.getElementById('mem-cases-metrics');
    if (mEl) mEl.textContent = `المعروض: ${list.length} | المحدد للطباعة: ${window.MEMBER_SELECTED_CASE_IDS.size}`;
  };

  window.filterAndRenderMemberCasesTable = function() {
    const wrap = document.getElementById('member-cases-table-wrap');
    if (!wrap) return;
    const list = window.getFilteredMemberCases();
    const mEl = document.getElementById('mem-cases-metrics');
    if (mEl) mEl.textContent = `المعروض: ${list.length} | المحدد للطباعة: ${window.MEMBER_SELECTED_CASE_IDS.size}`;

    if (list.length === 0) {
      wrap.innerHTML = '<p style="text-align:center; padding:12px; color:#64748b;">لا توجد حالات مطابقة للفلترة الحالية.</p>';
      return;
    }

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th class="no-print" style="width:36px;">
              <input type="checkbox" onchange="toggleSelectAllMemberCases(this.checked)" style="width:auto; margin:0;">
            </th>
            <th>كود الطلب</th>
            <th>اسم الحالة (حسب وضع الأب)</th>
            <th>نوع المساعدة / المنطقة</th>
            <th>المستندات</th>
            <th>تقييم الحالة (المسندة لك)</th>
            <th class="no-print">إجراءات</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(f => {
            const displayName = getCasePrimaryDisplayName(f);
            const audit = getCaseAttachmentsAudit(f);
            const docsText = audit.isComplete
              ? `<span style="color:#166534; font-weight:700; font-size:11px;">✅ مكتمل (${audit.attachedCount}/${audit.totalCount})</span>`
              : `<span style="color:#991b1b; font-weight:700; font-size:11px;">⚠️ ناقص (${audit.attachedCount}/${audit.totalCount})</span>`;

            const assignedToMe = isCaseAssignedToMember(f, window.currentUser);
            const currentDec = formatEvaluationDecisionArabic(f.evaluation_decision || f.eligibility_verdict || '');
            const isChecked = window.MEMBER_SELECTED_CASE_IDS.has(String(f.id));

            const evalControlHtml = assignedToMe
              ? `
                <select id="mem-eval-sel-${escapeAttr(f.id)}" style="margin:0; padding:3px 6px; font-size:11px;">
                  <option value="" ${currentDec === 'قيد التقييم' ? 'selected' : ''}>-- اختر القرار --</option>
                  <option value="مستحق" ${currentDec === 'مستحق' ? 'selected' : ''}>مستحق</option>
                  <option value="غير مستحق" ${currentDec === 'غير مستحق' ? 'selected' : ''}>غير مستحق</option>
                  <option value="مرفوض" ${currentDec === 'مرفوض' ? 'selected' : ''}>مرفوض</option>
                </select>
                <button type="button" onclick="memberEvaluateAssignedCase('${escapeAttr(f.id)}')" class="nav-btn" style="background:#1d4ed8; color:#fff; padding:3px 7px; font-size:11px; margin-top:4px;">حفظ التقييم</button>
              `
              : `<span style="font-size:11px; color:#64748b;">${window.escapeHtml(currentDec)} (اطلاع فقط)</span>`;

            return `
              <tr>
                <td class="no-print" style="text-align:center;">
                  <input type="checkbox" class="chk-mem-case-row" ${isChecked ? 'checked' : ''} onchange="toggleMemberCaseSelection('${escapeAttr(f.id)}', this.checked)" style="width:auto; margin:0;">
                </td>
                <td><strong>${window.escapeHtml(f.tracking_code || '-')}</strong></td>
                <td>
                  <strong>${window.escapeHtml(displayName)}</strong>
                  <div style="font-size:11px; color:#475569;">${isHusbandLivingWithFamily(f) ? 'رب الأسرة (مقيم مع الأسرة)' : 'الزوجة / العائل الفعلي'}</div>
                </td>
                <td>${window.escapeHtml(f.intervention_type || '-')}<br><small>${window.escapeHtml((f.center_city || '') + ' - ' + (f.village_hamlet || ''))}</small></td>
                <td>${docsText}</td>
                <td>${evalControlHtml}</td>
                <td class="no-print" style="display:flex; gap:4px; flex-wrap:wrap;">
                  <button type="button" onclick="openFullCaseDetailsModal('${escapeAttr(f.id)}')" class="nav-btn" style="background:#065f46; color:#fff; padding:4px 8px; font-size:11px;">👁️ عرض الملف</button>
                  <button type="button" onclick="printSingleMemberCase('${escapeAttr(f.id)}')" class="nav-btn btn-gold" style="padding:4px 8px; font-size:11px;">🖨️ طباعة</button>
                </td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  };

  window.memberEvaluateAssignedCase = async function(caseId) {
    const user = window.currentUser;
    if (!user) return alert('⚠️ يرجى تسجيل الدخول أولاً.');
    const item = (window.MEMBER_PORTAL_CASES || []).find(c => String(c.id) === String(caseId));
    if (!item) return alert('⚠️ الحالة غير موجودة.');
    if (!isCaseAssignedToMember(item, user)) {
      return alert('⛔ غير مسموح: يمكنك تقييم الحالات المسندة إليك فقط.');
    }

    const sel = document.getElementById(`mem-eval-sel-${caseId}`);
    const decision = (sel?.value || '').trim();
    if (!['مستحق', 'غير مستحق', 'مرفوض'].includes(decision)) {
      return alert('⚠️ اختر أحد القرارات الثلاثة: (مستحق / غير مستحق / مرفوض).');
    }

    const notes = prompt('ملاحظات الباحث أو العضو حول التقييم (اختياري):', item.evaluation_notes || item.researcher_notes || '') ?? '';
    const evaluatorName = user.name || user.full_name || user.email;

    const patch = {
      evaluation_decision: decision,
      eligibility_verdict: decision,
      evaluation_notes: notes.trim(),
      researcher_notes: notes.trim() || item.researcher_notes || '',
      evaluated_by: evaluatorName,
      evaluated_at: new Date().toISOString()
    };

    if (window.supabaseClient) {
      const { error } = await window.supabaseClient.from('families').update(patch).eq('id', caseId);
      if (error) {
        const fallback = await window.supabaseClient.from('families').update({ eligibility_verdict: decision }).eq('id', caseId);
        if (fallback.error) return alert('❌ تعذر حفظ التقييم: ' + fallback.error.message);
      }
    }

    Object.assign(item, patch);
    window.filterAndRenderMemberCasesTable();
    alert(`✅ تم حفظ قرار التقييم (${decision}) للحالة (${item.tracking_code || caseId}).`);
  };

  window.printSingleMemberCase = async function(caseId) {
    const item = (window.MEMBER_PORTAL_CASES || []).find(c => String(c.id) === String(caseId));
    if (!item) return alert('⚠️ الحالة غير موجودة.');
    const format = document.getElementById('mem-print-format')?.value || 'full';
    await renderMemberCasesPrintSheet([item], format);
  };

  window.printMemberAssignedCases = async function() {
    const scope = document.getElementById('mem-print-scope')?.value || 'filtered';
    const format = document.getElementById('mem-print-format')?.value || 'basic';
    let targets = window.getFilteredMemberCases();
    if (scope === 'selected') {
      const ids = window.MEMBER_SELECTED_CASE_IDS;
      targets = targets.filter(c => ids.has(String(c.id)));
      if (targets.length === 0) {
        targets = (window.MEMBER_PORTAL_CASES || []).filter(c => ids.has(String(c.id)));
      }
    }
    if (targets.length === 0) return alert('⚠️ لا توجد حالات متاحة للطباعة حسب التحديد الحالي.');
    await renderMemberCasesPrintSheet(targets, format);
  };

  async function renderMemberCasesPrintSheet(casesList, format) {
    const cfg = await window.getFoundationSettings();
    const user = window.currentUser || {};
    const actorName = user.name || user.full_name || user.email || 'عضو/باحث';
    const formatNames = { basic: 'بيانات أساسية', full: 'بيانات كاملة', disbursement: 'كشف صرف' };

    let bodyHtml = '';
    if (format === 'disbursement') {
      const rowsHtml = casesList.map((f, idx) => {
        const h = f.husband_data || {};
        const name = getCasePrimaryDisplayName(f);
        const dec = formatEvaluationDecisionArabic(f.evaluation_decision || f.eligibility_verdict || f.status);
        return `<tr>
          <td>${idx + 1}</td>
          <td>${window.escapeHtml(f.tracking_code || '-')}</td>
          <td>${window.escapeHtml(name)}</td>
          <td>${window.escapeHtml(h.nid || '-')}</td>
          <td>${window.escapeHtml(f.village_hamlet || '-')}</td>
          <td>${window.escapeHtml(f.intervention_type || '-')}</td>
          <td>${window.escapeHtml(dec)}</td>
          <td style="min-width:95px;"></td>
          <td style="min-width:110px;"></td>
        </tr>`;
      }).join('');

      bodyHtml = `
        <h3 style="text-align:center; text-decoration:underline; margin:8px 0;">كشف صرف — حالات مسندة (${window.escapeHtml(actorName)})</h3>
        <p style="font-size:12px;"><strong>عدد الحالات:</strong> ${casesList.length} | <strong>التاريخ:</strong> ${new Date().toLocaleDateString('ar-EG')}</p>
        <table>
          <thead>
            <tr><th>م</th><th>الكود</th><th>الاسم</th><th>الرقم القومي</th><th>القرية</th><th>نوع المساعدة</th><th>القرار</th><th>قيمة الصرف</th><th>توقيع المستلم</th></tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>`;
    } else if (format === 'basic') {
      const rowsHtml = casesList.map((f, idx) => {
        const h = f.husband_data || {};
        const name = getCasePrimaryDisplayName(f);
        const dec = formatEvaluationDecisionArabic(f.evaluation_decision || f.eligibility_verdict || f.status);
        const audit = getCaseAttachmentsAudit(f);
        return `<tr>
          <td>${idx + 1}</td>
          <td>${window.escapeHtml(f.tracking_code || '-')}</td>
          <td>${window.escapeHtml(name)}</td>
          <td>${window.escapeHtml(h.nid || '-')}</td>
          <td>${window.escapeHtml(h.phone || '-')}</td>
          <td>${window.escapeHtml((f.center_city || '') + ' - ' + (f.village_hamlet || ''))}</td>
          <td>${window.escapeHtml(f.intervention_type || '-')}</td>
          <td>${window.escapeHtml(dec)}</td>
          <td>${audit.attachedCount}/${audit.totalCount}</td>
        </tr>`;
      }).join('');

      bodyHtml = `
        <h3 style="text-align:center; text-decoration:underline; margin:8px 0;">تقرير بيانات أساسية — حالات مسندة (${window.escapeHtml(actorName)})</h3>
        <p style="font-size:12px;"><strong>عدد الحالات:</strong> ${casesList.length} | <strong>النمط:</strong> ${formatNames[format]}</p>
        <table>
          <thead>
            <tr><th>م</th><th>الكود</th><th>الاسم</th><th>الرقم القومي</th><th>الهاتف</th><th>الموقع</th><th>نوع المساعدة</th><th>القرار</th><th>المستندات</th></tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>`;
    } else {
      bodyHtml = casesList.map((f, idx) => {
        const h = f.husband_data || {};
        const w = f.wife_data || {};
        const housing = f.housing_data || {};
        const audit = getCaseAttachmentsAudit(f);
        const primaryName = getCasePrimaryDisplayName(f);
        const dec = formatEvaluationDecisionArabic(f.evaluation_decision || f.eligibility_verdict || f.status);
        return `
          <div style="page-break-after:always; margin-bottom:18px;">
            <h3 style="text-align:center; text-decoration:underline; margin:6px 0 10px;">ملف حالة (${idx + 1} من ${casesList.length}) — بيانات كاملة</h3>
            <table>
              <tbody>
                <tr><th>كود المتابعة</th><td>${window.escapeHtml(f.tracking_code || '-')}</td><th>القرار / التقييم</th><td>${window.escapeHtml(dec)}</td></tr>
                <tr><th>اسم الحالة المعتمد</th><td>${window.escapeHtml(primaryName)}</td><th>الرقم القومي للزوج</th><td>${window.escapeHtml(h.nid || '-')}</td></tr>
                <tr><th>الهاتف / واتساب</th><td>${window.escapeHtml(h.whatsapp || h.phone || w.phone || '-')}</td><th>نوع المساعدة</th><td>${window.escapeHtml(f.intervention_type || '-')}</td></tr>
                <tr><th>المركز / القرية</th><td>${window.escapeHtml((f.center_city || '-') + ' - ' + (f.village_hamlet || '-'))}</td><th>الدخل / المصروفات</th><td>${window.escapeHtml(String(f.total_income ?? 0))} / ${window.escapeHtml(String(f.total_expenses ?? 0))}</td></tr>
                <tr><th>الحالة الصحية والإعاقة</th><td colspan="3">${window.escapeHtml(formatPersonHealthDetailed(h, 'الزوج') + ' || ' + formatPersonHealthDetailed(w, 'الزوجة'))}</td></tr>
                <tr><th>بيانات السكن</th><td colspan="3">${window.escapeHtml((housing.case || housing.housing_status || '-') + ' / ' + (housing.type || housing.housing_type || '-'))}</td></tr>
                <tr><th>ملاحظات الباحث</th><td colspan="3">${window.escapeHtml(f.evaluation_notes || f.researcher_notes || '-')}</td></tr>
              </tbody>
            </table>
            <h4 style="margin:10px 0 6px;">بيان حالة الصور والمستندات المرفقة (مرفق: ${audit.attachedCount} / غير مرفق: ${audit.missingCount}):</h4>
            <table>
              <thead><tr><th>م</th><th>اسم المستند / الصورة</th><th>حالة الإرفاق</th></tr></thead>
              <tbody>${buildCaseAttachmentsAuditRows(f)}</tbody>
            </table>
          </div>`;
      }).join('');
    }

    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, bodyHtml, `طباعة حالات العضو - ${actorName}`));
  };

  window.changeMemberOwnPassword = async function() {
  const oldOrTemp = (document.getElementById('mem-temp-or-old')?.value || '').trim();
  const newPass = (document.getElementById('mem-new-pass')?.value || '').trim();
  if (!oldOrTemp || newPass.length < 6) {
    return alert('⚠️ أدخل الرمز المؤقت/الحالي وكلمة سر جديدة لا تقل عن 6 أحرف.');
  }
  if (!window.supabaseClient || !window.currentUser) return;

  const { data, error } = await window.supabaseClient.rpc('change_staff_password_secure', {
    p_email: window.currentUser.email,
    p_old_or_temp: oldOrTemp,
    p_new_pass: newPass
  });

  if (error || !data?.ok) {
    return alert('❌ ' + (data?.msg || error?.message || 'تعذر تحديث كلمة المرور.'));
  }

  window.currentUser.must_change_password = false;
  sessionStorage.setItem('hf_current_user', JSON.stringify(window.currentUser));
  alert('✅ تم تحديث كلمة المرور بنجاح.');
  window.renderMemberPortal(window.currentUser);
};

window.adminChangeOwnPassword = async function() {
  if (!isCurrentUserAdmin()) return alert('⛔ غير مصرح.');
  const curPass = (document.getElementById('adm-cur-pass')?.value || '').trim();
  const newPass = (document.getElementById('adm-new-pass')?.value || '').trim();
  const confPass = (document.getElementById('adm-conf-pass')?.value || '').trim();

  if (!curPass) return alert('⚠️ أدخل كلمة السر الحالية أو الرمز المؤقت.');
  if (!newPass || newPass.length < 6) return alert('⚠️ كلمة السر الجديدة يجب أن تكون 6 أحرف أو أكثر.');
  if (newPass !== confPass) return alert('⚠️ تأكيد كلمة السر الجديدة غير متطابق.');

  const u = getCurrentSessionUser();
  if (!u || !window.supabaseClient) return alert('⚠️ تعذر التعرف على الجلسة الحالية.');

  const { data, error } = await window.supabaseClient.rpc('change_staff_password_secure', {
    p_email: u.email,
    p_old_or_temp: curPass,
    p_new_pass: newPass
  });

  if (error || !data?.ok) {
    return alert('❌ ' + (data?.msg || error?.message || 'تعذر تحديث كلمة السر.'));
  }

  u.must_change_password = false;
  window.currentUser = u;
  sessionStorage.setItem('hf_current_user', JSON.stringify(u));

  document.getElementById('adm-cur-pass').value = '';
  document.getElementById('adm-new-pass').value = '';
  document.getElementById('adm-conf-pass').value = '';
  alert('✅ تم تغيير كلمة المرور وحفظها بنجاح. يمكنك الدخول بها الآن.');
};


  window.adminIssueMemberTempCode = async function(userId, email, fullName, phone) {
    if (!isCurrentUserAdmin()) return alert('⛔ إرسال الرمز المؤقت للأعضاء متاح للأدمن فقط.');
    const tempCode = 'HF-' + Math.floor(100000 + Math.random() * 900000);

    if (window.supabaseClient) {
      const { error } = await window.supabaseClient
        .from('users_profiles')
        .update({ temp_code: tempCode, must_change_password: true })
        .eq('id', userId);
      if (error) return alert('❌ تعذر حفظ الرمز المؤقت: ' + error.message);
    }

    const msg =
      `مؤسسة الحافظ للتنمية والخدمات\n` +
      `مرحباً أ/ ${fullName || 'عضو المؤسسة'}\n` +
      `تم إصدار رمز دخول مؤقت لحسابك بواسطة الإدارة:\n` +
      `الرمز المؤقت: ${tempCode}\n` +
      `يرجى الدخول وتعيين كلمة مرور جديدة مباشرة.`;

    showQuickMessageSendModal({
      title: `إرسال الرمز المؤقت للعضو (${fullName || email})`,
      phone: phone || '',
      email: email || '',
      subject: 'الرمز المؤقت لاستعادة كلمة المرور - مؤسسة الحافظ',
      defaultMessage: msg
    });
  };

  window.refreshAdminSummaryCards = function() {
    const families = window.ALL_ADMIN_CASES || [];
    const users = window.ALL_ADMIN_USERS || [];
    const grievances = window.ALL_ADMIN_GRIEVANCES || [];

    const totalEl = document.getElementById('stat-card-total');
    const appEl = document.getElementById('stat-card-approved');
    const penEl = document.getElementById('stat-card-pending');
    const memGrievEl = document.getElementById('stat-card-mem-griev');

    if (totalEl) totalEl.textContent = families.length;
    if (appEl) appEl.textContent = families.filter(f => f.status === 'approved').length;
    if (penEl) penEl.textContent = families.filter(f => f.status === 'pending').length;
    if (memGrievEl) memGrievEl.textContent = `${users.length} عضو / ${grievances.length} تظلم`;
  };

  window.renderAdminFullDashboard = async function(user) {
    const area = document.getElementById('dashboard-area');
    const displayName = user.name || user.full_name || 'رئيس مجلس الأمناء';
    let families = [], users = [], organizations = [], grievances = [];
    let dbWarning = '';

    if (window.supabaseClient) {
      const [fRes, uRes, gRes, oRes] = await Promise.all([
        window.supabaseClient.from('families').select('*').order('created_at', { ascending: false }),
        window.supabaseClient.from('users_profiles').select('*').order('created_at', { ascending: false }),
        window.supabaseClient.from('grievances').select('*').order('created_at', { ascending: false }),
        window.supabaseClient.from('organizations').select('*').order('created_at', { ascending: false })
      ]);
      if (fRes.error) dbWarning = `⚠️ تعذر قراءة جدول الحالات (families): ${fRes.error.message}`;
      families = hydrateCasesWithDonorAssignments(fRes.data || []);
      users = uRes.data || [];
      grievances = gRes.data || [];
      organizations = (!oRes.error && Array.isArray(oRes.data)) ? oRes.data : [];
    }

    window.ALL_ADMIN_CASES = families;
    window.ALL_ADMIN_USERS = users;
    window.ALL_ADMIN_ORGANIZATIONS = organizations;
    window.ALL_ADMIN_GRIEVANCES = grievances;

    const approved = families.filter(f => f.status === 'approved').length;
    const pending = families.filter(f => f.status === 'pending').length;

    area.innerHTML = `
      <div class="card" style="border-top:4px solid var(--primary);">
        <div class="no-print" style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; border-bottom:1px solid var(--border); padding-bottom:10px;">
          <div>
            <h3 style="margin:0; color:var(--primary-dark);">🛡️ لوحة التحكم الإدارية</h3>
            <small>المسؤول: <strong>${window.escapeHtml(displayName)}</strong></small>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
             <button type="button" onclick="toggleAdminPasswordBox()" class="nav-btn btn-gold">${isSuperAdmin(user) ? '🔑 تغيير الرقم السري للأدمن' : '🔑 تغيير كلمة مروري'}</button>
             <button type="button" onclick="printActiveAdminTabOnly()" class="nav-btn">🖨️ طباعة المستند / التبويب</button>
            <button type="button" onclick="logoutUser()" class="nav-btn" style="background:#dc2626; color:#fff;">خروج</button>
          </div>
        </div>

                <div id="admin-password-change-box" class="no-print hidden" style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px; margin-top:10px;">
            <h4 style="margin:0 0 8px; color:#064e3b;">${isSuperAdmin(user) ? '🔑 تغيير الرقم السري لحساب الأدمن' : '🔑 تغيير كلمة المرور الخاصة بي'}</h4>
          <form onsubmit="event.preventDefault(); adminChangeOwnPassword();">
            <input type="text" autocomplete="username" value="${escapeAttr(user.email || '')}" class="hidden">
            <div class="grid-3">
              <input id="adm-cur-pass" type="password" autocomplete="current-password" placeholder="الرقم السري الحالي" style="margin:0;">
              <input id="adm-new-pass" type="password" autocomplete="new-password" placeholder="الرقم السري الجديد (6 أحرف+)" style="margin:0;">
              <input id="adm-conf-pass" type="password" autocomplete="new-password" placeholder="تأكيد الرقم السري الجديد" style="margin:0;">
            </div>
            <div style="margin-top:8px;">
              <button type="submit" class="action-btn" style="padding:6px 14px; font-size:12px;">حفظ الرقم السري الجديد</button>
            </div>
          </form>
        </div>

        ${dbWarning ? `<div style="background:#fef2f2; border:1px solid #fecaca; color:#991b1b; padding:10px; border-radius:8px; margin-top:10px; font-size:12px;">${window.escapeHtml(dbWarning)}</div>` : ''}

        <div class="grid-4" style="margin-top:12px; text-align:center;">
          <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:8px; border-radius:8px; color:#0f172a;">
            <strong>الإجمالي</strong><div id="stat-card-total" style="font-size:18px; font-weight:800;">${families.length}</div>
          </div>
          <div style="background:#ecfdf5; border:1px solid #a7f3d0; padding:8px; border-radius:8px; color:#065f46;">
            <strong>مقبولة</strong><div id="stat-card-approved" style="font-size:18px; font-weight:800;">${approved}</div>
          </div>
          <div style="background:#fffbeb; border:1px solid #fde68a; padding:8px; border-radius:8px; color:#92400e;">
            <strong>قيد المراجعة</strong><div id="stat-card-pending" style="font-size:18px; font-weight:800;">${pending}</div>
          </div>
          <div style="background:#eff6ff; border:1px solid #bfdbfe; padding:8px; border-radius:8px; color:#1e3a8a;">
            <strong>الأعضاء والتظلمات</strong><div id="stat-card-mem-griev" style="font-size:14px; font-weight:800; margin-top:3px;">${users.length} عضو / ${grievances.length} تظلم</div>
          </div>
        </div>

        <div class="hf-admin-shell" style="margin-top:14px;">
          <aside id="hf-admin-sidebar" class="no-print hf-sidebar"></aside>
          <div id="hf-admin-workspace" class="hf-main">
            <div id="admin-tabs-bar" class="no-print hf-hidden-tabs">
              <button type="button" onclick="switchAdminTab('cases')" class="nav-btn btn-primary" id="tab-btn-cases" data-group="العمل الاجتماعي" data-perm="cases.view">📁 الحالات</button>
              <button type="button" onclick="switchAdminTab('grievances')" class="nav-btn" id="tab-btn-grievances" data-group="العمل الاجتماعي" data-perm="complaints.view">⚖️ التظلمات</button>
              <button type="button" onclick="switchAdminTab('members')" class="nav-btn" id="tab-btn-members" data-group="الناس والمحتوى" data-perm="members.view">👥 الأعضاء</button>
              <button type="button" onclick="switchAdminTab('announcements')" class="nav-btn" id="tab-btn-announcements" data-group="الناس والمحتوى" data-perm="content.view">📢 المنح</button>
              <button type="button" onclick="switchAdminTab('achievements')" class="nav-btn" id="tab-btn-achievements" data-group="الناس والمحتوى" data-perm="content.view">🏆 الإنجازات</button>
              <button type="button" onclick="switchAdminTab('official')" class="nav-btn btn-gold" id="tab-btn-official" data-group="المال والحوكمة" data-perm="official.view">📜 المحاضر والمستندات</button>
            </div>
            <div id="admin-tab-cases"></div>
            <div id="admin-tab-members" class="hidden"></div>
            <div id="admin-tab-announcements" class="hidden"></div>
            <div id="admin-tab-achievements" class="hidden"></div>
            <div id="admin-tab-grievances" class="hidden"></div>
            <div id="admin-tab-official" class="hidden"></div>
          </div>
        </div>
      </div>`;

    window.syncAdminSidebarFromTabs(user);
    if (window.userHasPerm('cases.view', user)) {
      window.renderAdminCasesSection();
    } else {
      document.getElementById('admin-tab-cases')?.classList.add('hidden');
      document.querySelector('#hf-admin-sidebar .hf-side-link')?.click();
    }

    if (window.__hfPermPoll) clearInterval(window.__hfPermPoll);
    window.__hfPermPoll = setInterval(async () => {
      const cur = window.currentUser;
      if (!window.supabaseClient || !cur?.email || isCurrentUserAdmin(cur)) return;
      const { data } = await window.supabaseClient
        .from('users_profiles')
        .select('perm_keys, allowed_unit_codes, account_status')
        .eq('email', cur.email)
        .maybeSingle();
      if (!data) return;
      if (data.account_status && data.account_status !== 'active') return window.logoutUser?.();

      cur.perm_keys = Array.isArray(data.perm_keys) ? data.perm_keys : [];
      cur.allowed_unit_codes = Array.isArray(data.allowed_unit_codes) ? data.allowed_unit_codes : [];
      sessionStorage.setItem('hf_current_user', JSON.stringify(cur));
      window.syncAdminSidebarFromTabs(cur);

      const firstVisible = document.querySelector('#hf-admin-sidebar .hf-side-link');
      const activeHidden = Array.from(document.querySelectorAll('#dashboard-area [id^="tab-btn-"]'))
        .some(b => b.classList.contains('btn-primary') && b.style.display === 'none');
      if (activeHidden && firstVisible) firstVisible.click();
    }, 20000);
  };

   function inferTabMeta(btn) {
    const txt = (btn.textContent || '').trim();
    if (btn.dataset.group && btn.dataset.perm) {
      return { group: btn.dataset.group, perm: btn.dataset.perm };
    }
    if (/مجمع|عياد|استقبال/.test(txt)) return { group: 'المجمع الطبي', perm: 'clinic.queue' };
    if (/صيدل/.test(txt)) return { group: 'المجمع الطبي', perm: 'pharmacy.view' };
    if (/معمل|أشعة/.test(txt)) return { group: 'المجمع الطبي', perm: 'lab.view' };
    if (/تبرع/.test(txt)) return { group: 'المال والحوكمة', perm: 'donations.view' };
    if (/مالي|حسابات|خزين/.test(txt)) return { group: 'المال والحوكمة', perm: 'finance.view' };
    if (/رواتب|أجور/.test(txt)) return { group: 'المال والحوكمة', perm: 'payroll.view' };
    if (/شركاء|متطوع|حملة/.test(txt)) return { group: 'الناس والمحتوى', perm: 'content.view' };
    if (/أرشيف|نسخ/.test(txt)) return { group: 'إدارة النظام', perm: 'system.archive' };
    return { group: 'أقسام أخرى', perm: 'cases.view' };
  }

  window.syncAdminSidebarFromTabs = function(userObj) {
    const side = document.getElementById('hf-admin-sidebar');
    const area = document.getElementById('dashboard-area');
    if (!side || !area) return;

    const rawTabs = Array.from(area.querySelectorAll('[id^="tab-btn-"]'));
    const groups = new Map();

    rawTabs.forEach((btn) => {
      const meta = inferTabMeta(btn);
      const allowed = window.userHasPerm(meta.perm, userObj);
      btn.style.display = allowed ? '' : 'none';
      if (!allowed) return;
      if (!groups.has(meta.group)) groups.set(meta.group, []);
      groups.get(meta.group).push(btn);
    });

    side.innerHTML = '';
    groups.forEach((btns, groupName) => {
      const box = document.createElement('div');
      box.className = 'hf-side-group';
      box.innerHTML = `<div class="hf-side-title">${window.escapeHtml(groupName)}</div>`;
            btns.forEach((origBtn) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'hf-side-link' + (origBtn.classList.contains('btn-primary') ? ' is-active' : '');
        item.textContent = (origBtn.textContent || '').trim();
        item.onclick = () => {
          rawTabs.forEach((b) => b.classList.remove('btn-primary'));
          origBtn.classList.add('btn-primary');
          origBtn.click();
          window.syncAdminSidebarFromTabs(userObj);
        };
        box.appendChild(item);
      });

      side.appendChild(box);
    });
  };

  window.HF_PERM_DEFS = [
    { key: 'cases.view', label: 'الحالات' },
    { key: 'complaints.view', label: 'التظلمات' },
    { key: 'reception.view', label: 'الاستقبال والتذاكر' },
    { key: 'clinic.queue', label: 'طابور عيادتي' },
    { key: 'patient.chart', label: 'بحث ملف مريض' },
    { key: 'pharmacy.view', label: 'الصيدلية' },
    { key: 'lab.view', label: 'المعمل والأشعة' },
    { key: 'hall.call', label: 'نداء الصالة' },
    { key: 'hall.notice', label: 'تنبيه نصي للصالة' },
    { key: 'hall.emergency', label: 'تنبيه طارئ للصالة' },
    { key: 'donations.view', label: 'التبرعات' },
    { key: 'finance.view', label: 'الحسابات المالية' },
    { key: 'payroll.view', label: 'الرواتب' },
    { key: 'members.view', label: 'الأعضاء والصلاحيات' },
    { key: 'content.view', label: 'المنح والإنجازات' },
    { key: 'official.view', label: 'المحاضر والمستندات' },
    { key: 'system.archive', label: 'الأرشيف والنسخ' }
  ];

  window.HF_UNIT_DEFS = [
    { code: 'clinic_internal', label: 'الباطنة' },
    { code: 'clinic_cardio', label: 'القلب' },
    { code: 'clinic_pediatrics', label: 'الأطفال' },
    { code: 'lab_radiology', label: 'المعمل والأشعة' },
    { code: 'pharmacy', label: 'الصيدلية' }
  ];

  window.openMemberPermsModal = function(userId) {
    if (!isCurrentUserAdmin()) return alert('⛔ تعديل الصلاحيات متاح للأدمن فقط.');
    const u = (window.ALL_ADMIN_USERS || []).find(x => String(x.id) === String(userId));
    if (!u) return alert('⚠️ العضو غير موجود.');

    const curPerms = new Set(Array.isArray(u.perm_keys) ? u.perm_keys : []);
    const curUnits = new Set(Array.isArray(u.allowed_unit_codes) ? u.allowed_unit_codes : []);

    let modal = document.getElementById('hf-member-perms-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'hf-member-perms-modal';
      modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.65); z-index:9999; display:flex; align-items:center; justify-content:center; padding:14px;';
      document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');

    modal.innerHTML = `
      <div style="background:#fff; color:#0f172a; max-width:620px; width:100%; border-radius:14px; padding:18px; max-height:90vh; overflow-y:auto;">
        <h4 style="margin:0 0 10px; color:#064e3b;">🔐 صلاحيات: ${window.escapeHtml(u.full_name || u.email)}</h4>
        <strong style="font-size:12px;">المفاتيح المسموحة:</strong>
        <div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(165px,1fr)); gap:6px; margin:8px 0 14px;">
          ${window.HF_PERM_DEFS.map(p => `
            <label style="display:flex; align-items:center; gap:6px; font-size:12px; margin:0;">
              <input type="checkbox" class="chk-u-perm" value="${escapeAttr(p.key)}" ${curPerms.has(p.key) ? 'checked' : ''} style="width:auto; margin:0;">
              ${window.escapeHtml(p.label)}
            </label>`).join('')}
        </div>
        <strong style="font-size:12px;">نطاق العيادات / النقاط (طابور اليوم فقط):</strong>
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin:8px 0 14px;">
          ${window.HF_UNIT_DEFS.map(un => `
            <label style="display:flex; align-items:center; gap:6px; font-size:12px; margin:0;">
              <input type="checkbox" class="chk-u-unit" value="${escapeAttr(un.code)}" ${curUnits.has(un.code) ? 'checked' : ''} style="width:auto; margin:0;">
              ${window.escapeHtml(un.label)}
            </label>`).join('')}
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" onclick="saveMemberPerms('${escapeAttr(u.id)}')" class="action-btn">💾 حفظ الصلاحيات</button>
          <button type="button" onclick="document.getElementById('hf-member-perms-modal').classList.add('hidden')" class="nav-btn">إغلاق</button>
        </div>
      </div>`;
  };

  window.saveMemberPerms = async function(userId) {
    if (!isCurrentUserAdmin() || !window.supabaseClient) return;
    const perm_keys = Array.from(document.querySelectorAll('#hf-member-perms-modal .chk-u-perm:checked')).map(el => el.value);
    const allowed_unit_codes = Array.from(document.querySelectorAll('#hf-member-perms-modal .chk-u-unit:checked')).map(el => el.value);

    const { error } = await window.supabaseClient
      .from('users_profiles')
      .update({ perm_keys, allowed_unit_codes })
      .eq('id', userId);
    if (error) return alert('❌ تعذر حفظ الصلاحيات: ' + error.message);

    const u = (window.ALL_ADMIN_USERS || []).find(x => String(x.id) === String(userId));
    if (u) {
      u.perm_keys = perm_keys;
      u.allowed_unit_codes = allowed_unit_codes;
    }

    const actor = window.currentUser || {};
    await window.supabaseClient.from('audit_trail').insert({
      actor_id: String(actor.id || actor.email || 'admin'),
      actor_name: String(actor.name || actor.full_name || 'أدمن'),
      action: 'user.perms.update',
      target_ref: String(u?.email || userId),
      meta: { perm_keys, allowed_unit_codes }
    });

    document.getElementById('hf-member-perms-modal')?.classList.add('hidden');
    await window.renderAdminMembersSection();
    alert('✅ تم تحديث الصلاحيات.');
  };

  window.toggleAdminPasswordBox = function() {
    document.getElementById('admin-password-change-box')?.classList.toggle('hidden');
  };

  window.switchAdminTab = function(tab) {
    const tabs = ['cases', 'members', 'announcements', 'achievements', 'grievances', 'official'];
    tabs.forEach(t => {
      document.getElementById('admin-tab-' + t)?.classList.toggle('hidden', t !== tab);
      document.getElementById('tab-btn-' + t)?.classList.toggle('btn-primary', t === tab);
    });
    if (tab === 'cases') window.renderAdminCasesSection();
    else if (tab === 'members') window.renderAdminMembersSection();
    else if (tab === 'announcements') window.renderAdminAnnouncementsSection();
    else if (tab === 'achievements') window.renderAdminAchievementsSection();
    else if (tab === 'grievances') window.renderAdminGrievancesSection();
    else if (tab === 'official') window.renderAdminOfficialSection();
    window.syncAdminSidebarFromTabs(window.currentUser);
  };

  function buildDonorPartnerOptionsHtml() {
    const orgs = (window.ALL_ADMIN_ORGANIZATIONS || []).filter(o => !o.status || o.status === 'active');
    const orgLabels = orgs.map(o => `${o.name} (${o.org_type || 'جهة مانحة/شريكة'})`);

    const userDonors = (window.ALL_ADMIN_USERS || [])
      .filter(u => ['donor', 'partner'].includes(u.role))
      .map(d => `${d.full_name || d.email} (${d.role === 'donor' ? 'جهة مانحة' : 'جهة شريكة'})`);

    const combined = Array.from(new Set([...orgLabels, ...userDonors]));
    return `<option value="">-- جهة مانحة أو جمعية شريكة --</option>` +
      combined.map(label => `<option value="${escapeAttr(label)}">${window.escapeHtml(label)}</option>`).join('');
  }

  window.renderAdminCasesSection = function() {
    const box = document.getElementById('admin-tab-cases');
    if (!box) return;
    const aidOpts = (window.AID_TYPES || [])
      .map(a => `<option value="${escapeAttr(a)}">${window.escapeHtml(a)}</option>`).join('');

    const researchersAndMembers = (window.ALL_ADMIN_USERS || []).filter(u =>
      u.account_status === 'active' && !['donor', 'partner'].includes(u.role)
    );

    const memberSelectOpts = `<option value="">-- إسناد لعضو / باحث / متطوع --</option>` +
      researchersAndMembers.map(m => {
        const label = `${m.full_name || m.email} (${m.role || 'عضو'})`;
        return `<option value="${escapeAttr(m.email)}">${window.escapeHtml(label)}</option>`;
      }).join('');

    const donorSelectOpts = buildDonorPartnerOptionsHtml();

    box.innerHTML = `
      <div class="no-print" style="background:var(--bg-color); padding:10px; border-radius:8px; border:1px solid var(--border); margin-bottom:10px;">
        <div class="grid-4">
          <select id="flt-aid" onchange="filterAndRenderCasesTable()" style="margin:0;">
            <option value="">-- كل الأنواع --</option>${aidOpts}
          </select>
          <select id="flt-status" onchange="filterAndRenderCasesTable()" style="margin:0;">
            <option value="">-- كل الحالات --</option>
            <option value="pending">قيد المراجعة</option>
            <option value="approved">مقبول للصرف</option>
            <option value="rejected">مرفوض</option>
          </select>
          <input id="flt-village" oninput="filterAndRenderCasesTable()" placeholder="القرية أو الاسم..." style="margin:0;">
          <input id="flt-limit" type="number" min="1" oninput="filterAndRenderCasesTable()" placeholder="العدد (50)" style="margin:0;">
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
          <select id="flt-special-need" onchange="filterAndRenderCasesTable()" style="margin:0; padding:4px 8px; font-size:12px;">
            <option value="">-- كل الفئات الصحية والمالية --</option>
            <option value="disability_card">ذوي الإعاقة / كارت الخدمات المتكاملة</option>
            <option value="financial_deficit">حالات ذات عجز مالي شهري</option>
          </select>
        </div>
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:8px; align-items:center;">
          <label style="display:flex; align-items:center; gap:6px; font-size:12px; font-weight:700; margin:0;">
            <input type="checkbox" id="chk-include-signature" checked style="width:auto; margin:0;"> خانة توقيع المستلم
          </label>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <select id="disbursement-print-mode" style="margin:0; padding:4px 8px; font-size:12px; font-weight:700;">
              <option value="print_only">الطباعة فقط</option>
              <option value="print_and_notify">طباعة وإرسال رسائل للاستلام</option>
            </select>
            <button type="button" onclick="printOfficialDisbursementSheet()" class="action-btn" style="background:#b45309; padding:5px 10px; font-size:12px;">🖨️ كشف صرف</button>
            <button type="button" onclick="exportFilteredCasesCsv()" class="nav-btn btn-gold" style="padding:5px 10px; font-size:12px;">📥 CSV</button>
          </div>
        </div>
      </div>

      <div id="cases-bulk-actions-bar" class="no-print" style="display:none; background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #cbd5e1; margin-bottom:10px;">
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <label style="display:inline-flex; align-items:center; gap:5px; font-size:12px; font-weight:700; margin:0;">
            <input type="checkbox" id="chk-select-all-cases" onchange="toggleSelectAllCases(this.checked)" style="width:auto; margin:0;"> تحديد الكل
          </label>
          <select id="flt-assignment-view" onchange="filterAndRenderCasesTable()" style="margin:0; padding:4px 8px; font-size:12px;">
            <option value="">-- عرض كل الإسنادات --</option>
            <option value="has_member">المسندة لأعضاء / باحثين</option>
            <option value="no_member">غير المسندة لأعضاء / باحثين</option>
            <option value="has_donor">المسندة لجهات مانحة / شريكة</option>
          </select>

          <select id="bulk-member-select" style="margin:0; padding:4px 8px; font-size:12px;">${memberSelectOpts}</select>
          <button type="button" onclick="assignSelectedCasesToMember()" class="nav-btn" style="background:#1d4ed8; color:#fff; padding:5px 10px; font-size:12px;">إسناد لعضو/باحث</button>

          <select id="bulk-donor-select" style="margin:0; padding:4px 8px; font-size:12px;">${donorSelectOpts}</select>
          <button type="button" onclick="assignSelectedCasesToDonor()" class="nav-btn" style="background:#0f766e; color:#fff; padding:5px 10px; font-size:12px;">إسناد لجهة مانحة/شريكة</button>
          <button type="button" onclick="unassignDonorFromSelectedCases()" class="nav-btn" style="background:#64748b; color:#fff; padding:5px 10px; font-size:12px;">إزالة إسناد الجهة</button>
          <button type="button" onclick="printDonorAssignedCasesSheet()" class="nav-btn" style="background:#334155; color:#fff; padding:5px 10px; font-size:12px;">🖨️ طباعة حالات الجهة</button>
          <button type="button" onclick="printFullCaseFiles(Array.from(window.SELECTED_CASE_IDS))" class="nav-btn btn-gold" style="padding:5px 10px; font-size:12px;">📄 طباعة ملف الحالات المحددة</button>
        </div>
        <div id="cases-selection-metrics" style="margin-top:8px; font-size:11px; color:#334155; font-weight:700;"></div>
        <div id="case-selected-member-alert" style="display:none; margin-top:8px;"></div>
      </div>

      <div id="admin-cases-table-wrap" style="overflow-x:auto;"></div>`;

    window.filterAndRenderCasesTable();
  };

  function refreshCasesSelectionMetrics(filteredList) {
    const el = document.getElementById('cases-selection-metrics');
    const allCases = window.ALL_ADMIN_CASES || [];
    const selectedCount = (window.SELECTED_CASE_IDS || new Set()).size;
    if (el) {
      const withMemberCount = allCases.filter(c => Boolean(getCaseAssignedMemberDisplay(c))).length;
      const withDonorCount = allCases.filter(c => getCaseAssignedDonorsList(c).length > 0).length;
      el.innerHTML = `المعروض: ${filteredList.length} | المحدد حالياً: ${selectedCount} | مسند لأعضاء/باحثين: ${withMemberCount} | مسند لجهات مانحة/شريكة: ${withDonorCount}`;
    }
    const bulkBar = document.getElementById('cases-bulk-actions-bar');
    if (bulkBar) bulkBar.style.display = selectedCount > 0 ? '' : 'none';
  }

  window.getFilteredAdminCases = function() {
    const aid = document.getElementById('flt-aid')?.value || '';
    const st = document.getElementById('flt-status')?.value || '';
    const q = (document.getElementById('flt-village')?.value || '').trim().toLowerCase();
    const specialNeed = document.getElementById('flt-special-need')?.value || '';
    const assignFilter = document.getElementById('flt-assignment-view')?.value || '';
    const limit = parseInt(document.getElementById('flt-limit')?.value || '0', 10);

    let list = (window.ALL_ADMIN_CASES || []).filter(f => {
      if (aid && f.intervention_type !== aid) return false;
      if (st && f.status !== st) return false;
      if (specialNeed === 'disability_card' && !caseHasDisabilityOrServiceCard(f)) return false;
      if (specialNeed === 'financial_deficit') {
        const inc = Number(f.total_income ?? 0);
        const exp = Number(f.total_expenses ?? 0);
        if ((inc - exp) >= 0) return false;
      }
      const memberAssigned = Boolean(getCaseAssignedMemberDisplay(f));
      const donorsAssigned = getCaseAssignedDonorsList(f).length > 0;
      if (assignFilter === 'has_member' && !memberAssigned) return false;
      if (assignFilter === 'no_member' && memberAssigned) return false;
      if (assignFilter === 'has_donor' && !donorsAssigned) return false;
      if (q) {
        const h = f.husband_data || {};
        const w = f.wife_data || {};
        const primary = getCasePrimaryDisplayName(f);
        const txt = `${primary} ${h.name1 || ''} ${h.name2 || ''} ${h.name3 || ''} ${w.name1 || ''} ${w.name2 || ''} ${w.name3 || ''} ${f.village_hamlet || ''} ${f.tracking_code || ''}`.toLowerCase();
        if (!txt.includes(q)) return false;
      }
      return true;
    });
    return limit > 0 ? list.slice(0, limit) : list;
  };

  window.getDisbursementCases = function() {
    const st = document.getElementById('flt-status')?.value || '';
    const list = window.getFilteredAdminCases();
    return st ? list : list.filter(f => f.status === 'approved');
  };

  function updateSelectedMemberAlertBanner() {
    const banner = document.getElementById('case-selected-member-alert');
    if (!banner) return;
    const selectedIds = Array.from(window.SELECTED_CASE_IDS || []);
    if (selectedIds.length === 0) {
      banner.style.display = 'none';
      banner.innerHTML = '';
      return;
    }

    const warnings = [];
    selectedIds.forEach(id => {
      const c = (window.ALL_ADMIN_CASES || []).find(x => String(x.id) === String(id));
      if (!c) return;
      const memberName = getCaseAssignedMemberDisplay(c);
      if (memberName) {
        warnings.push(`<li>الحالة <strong>${window.escapeHtml(c.tracking_code || c.id)}</strong> مسندة إلى العضو/الباحث: <strong>${window.escapeHtml(memberName)}</strong></li>`);
      }
    });

    if (warnings.length === 0) {
      banner.style.display = 'none';
      banner.innerHTML = '';
      return;
    }

    banner.style.display = 'block';
    banner.innerHTML = `
      <div style="background:#fef3c7; border:1px solid #f59e0b; color:#78350f; padding:8px 12px; border-radius:6px; font-size:12px;">
        <strong>⚠️ تنبيه إسناد للأعضاء/الباحثين:</strong>
        <ul style="margin:4px 0 0; padding-right:18px;">${warnings.join('')}</ul>
      </div>`;
  }

  window.toggleCaseSelection = function(caseId, checked) {
    const key = String(caseId);
    if (checked) {
      window.SELECTED_CASE_IDS.add(key);
      const c = (window.ALL_ADMIN_CASES || []).find(x => String(x.id) === key);
      const memberName = getCaseAssignedMemberDisplay(c);
      if (memberName) {
        alert(`⚠️ تنبيه: الحالة (${c.tracking_code || key}) مسندة إلى: ${memberName}`);
      }
    } else {
      window.SELECTED_CASE_IDS.delete(key);
    }
    updateSelectedMemberAlertBanner();
    refreshCasesSelectionMetrics(window.getFilteredAdminCases());
  };

  window.toggleSelectAllCases = function(checked) {
    const list = window.getFilteredAdminCases();
    if (checked) {
      list.forEach(c => window.SELECTED_CASE_IDS.add(String(c.id)));
    } else {
      list.forEach(c => window.SELECTED_CASE_IDS.delete(String(c.id)));
    }
    document.querySelectorAll('.chk-case-row').forEach(el => {
      el.checked = Boolean(checked);
    });
    updateSelectedMemberAlertBanner();
    refreshCasesSelectionMetrics(list);
  };

  window.filterAndRenderCasesTable = function() {
    const wrap = document.getElementById('admin-cases-table-wrap');
    if (!wrap) return;
    const list = window.getFilteredAdminCases();
    refreshCasesSelectionMetrics(list);

    const members = (window.ALL_ADMIN_USERS || []).filter(u =>
      u.account_status === 'active' && !['donor', 'partner'].includes(u.role)
    );

    if (list.length === 0) {
      wrap.innerHTML = '<p style="text-align:center; padding:12px; color:#64748b;">لا توجد حالات مطابقة.</p>';
      return;
    }

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th class="no-print" style="width:34px;">تحديد</th>
            <th>الكود</th>
            <th>صاحب الملف</th>
            <th>العنوان والنوع</th>
            <th>مسند إلى</th>
            <th>المستندات</th>
            <th>إسناد باحث/عضو</th>
            <th>القرار</th>
            <th class="no-print">إجراءات</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(f => {
            const h = f.husband_data || {};
            const name = getCasePrimaryDisplayName(f);
            const opts = `<option value="">-- غير مسند --</option>` + members.map(m =>
              `<option value="${escapeAttr(m.email)}" ${f.assigned_to_email===m.email?'selected':''}>${window.escapeHtml(m.full_name)}</option>`
            ).join('');

            const assignedMember = getCaseAssignedMemberDisplay(f);
            const assignedDonors = getCaseAssignedDonorsList(f);
            const assignedSummaryHtml = `
              <div style="font-size:11px; line-height:1.5;">
                <div><strong>عضو/باحث:</strong> ${assignedMember ? `<span style="color:#1e3a8a; font-weight:700;">${window.escapeHtml(assignedMember)}</span>` : '<span style="color:#64748b;">غير مسند</span>'}</div>
                <div><strong>جهة مانحة/شريكة:</strong> ${assignedDonors.length > 0 ? `<span style="color:#0f766e; font-weight:700;">${window.escapeHtml(assignedDonors.join('، '))}</span>` : '<span style="color:#64748b;">غير مسند</span>'}</div>
              </div>`;

            const audit = getCaseAttachmentsAudit(f);
            const docsBadgeHtml = audit.isComplete
              ? `<span style="font-size:11px; font-weight:700; color:#166534;">✅ مكتمل (${audit.attachedCount}/${audit.totalCount})</span>`
              : `<span style="font-size:11px; font-weight:700; color:#991b1b;">⚠️ ناقص (${audit.attachedCount}/${audit.totalCount})</span>`;

            const evalBadge = (f.evaluation_decision || f.eligibility_verdict)
              ? `<div style="font-size:10px; color:#0f766e; font-weight:700; margin-top:2px;">تقييم: ${window.escapeHtml(formatEvaluationDecisionArabic(f.evaluation_decision || f.eligibility_verdict))}</div>`
              : '';

            const isChecked = window.SELECTED_CASE_IDS.has(String(f.id));

            return `<tr>
              <td class="no-print" style="text-align:center;">
                <input type="checkbox" class="chk-case-row" value="${escapeAttr(f.id)}" ${isChecked ? 'checked' : ''} onchange="toggleCaseSelection('${escapeAttr(f.id)}', this.checked)" style="width:auto; margin:0;">
              </td>
              <td><strong>${window.escapeHtml(f.tracking_code)}</strong></td>
              <td>
  ${window.escapeHtml(name)}<br><small>${window.escapeHtml(h.phone || '')}</small>${evalBadge}
  <div style="margin-top:3px;">
    ${f.created_by_email
      ? `<span style="background:#e0f2fe;color:#0369a1;padding:1px 6px;border-radius:4px;font-size:10.5px;font-weight:700;">👤 سجّلها: ${window.escapeHtml(f.created_by_name || f.created_by_email)}</span>`
      : `<span style="background:#fef3c7;color:#92400e;padding:1px 6px;border-radius:4px;font-size:10.5px;font-weight:700;">🌐 تسجيل خارجي (مواطن)</span>`}
  </div>
</td>
              <td>${window.escapeHtml(f.village_hamlet)}<br><small>${window.escapeHtml(f.intervention_type)}</small></td>
              <td>${assignedSummaryHtml}</td>
              <td>${docsBadgeHtml}</td>
              <td><select onchange="adminAssignCase('${escapeAttr(f.id)}', this)" style="margin:0; padding:3px; font-size:11px;">${opts}</select></td>
              <td>
                <select onchange="adminUpdateCaseStatus('${escapeAttr(f.id)}', this.value)" style="margin:0; padding:3px; font-size:11px;">
                  <option value="pending" ${f.status==='pending'?'selected':''}>🔍 مراجعة</option>
                  <option value="approved" ${f.status==='approved'?'selected':''}>✅ مقبول</option>
                  <option value="rejected" ${f.status==='rejected'?'selected':''}>❌ مرفوض</option>
                </select>
              </td>
              <td class="no-print" style="display:flex; gap:4px; flex-wrap:wrap;">
                <button type="button" onclick="openFullCaseDetailsModal('${escapeAttr(f.id)}')" class="nav-btn" style="background:#064e3b; color:#fff; padding:3px 6px; font-size:11px;">👁️ عرض</button>
                <button type="button" onclick="printFullCaseFiles(['${escapeAttr(f.id)}'])" class="nav-btn" style="background:#0f766e; color:#fff; padding:3px 6px; font-size:11px;">🖨️ تقرير</button>
                <button type="button" onclick="openReceiptDeclarationModal('${escapeAttr(f.id)}')" class="nav-btn btn-gold" style="padding:3px 6px; font-size:11px;">📄 إقرار</button>
                <button type="button" onclick="adminDeleteCase('${escapeAttr(f.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; padding:3px 6px; font-size:11px;">🗑️</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
    updateSelectedMemberAlertBanner();
  };

  window.adminAssignCase = async function(id, selEl) {
    const email = selEl.value;
    const name = selEl.options[selEl.selectedIndex]?.text || 'غير مسند';
    if (!window.supabaseClient) return;

    const item = (window.ALL_ADMIN_CASES || []).find(x => String(x.id) === String(id));
    if (item && getCaseAssignedMemberDisplay(item) && getCaseAssignedMemberDisplay(item) !== name) {
      const ok = confirm(`⚠️ تنبيه: هذه الحالة مسندة إلى (${getCaseAssignedMemberDisplay(item)}). هل تريد تغيير الإسناد إلى (${name})؟`);
      if (!ok) {
        window.filterAndRenderCasesTable();
        return;
      }
    }

    const { error } = await window.supabaseClient.from('families')
      .update({ assigned_to_email: email || null, assigned_to_name: email ? name : 'غير مسند' })
      .eq('id', id);
    if (error) return alert('❌ تعذر إسناد الحالة: ' + error.message);

    if (item) {
      item.assigned_to_email = email || null;
      item.assigned_to_name = email ? name : 'غير مسند';
    }
    window.filterAndRenderCasesTable();
    alert('✅ تم إسناد الحالة بنجاح.');
  };

  window.assignSelectedCasesToMember = async function() {
    const selEl = document.getElementById('bulk-member-select');
    const email = (selEl?.value || '').trim();
    const name = selEl?.options[selEl.selectedIndex]?.text || '';
    const ids = Array.from(window.SELECTED_CASE_IDS || []);
    if (!email) return alert('⚠️ اختر عضواً أو باحثاً أو متطوعاً أولاً.');
    if (ids.length === 0) return alert('⚠️ حدد حالة واحدة أو أكثر أولاً.');

    const alreadyAssigned = ids
      .map(id => (window.ALL_ADMIN_CASES || []).find(x => String(x.id) === String(id)))
      .filter(c => c && getCaseAssignedMemberDisplay(c));

    if (alreadyAssigned.length > 0) {
      const msg = alreadyAssigned
        .map(c => `- ${c.tracking_code || c.id}: مسندة إلى (${getCaseAssignedMemberDisplay(c)})`)
        .join('\n');
      const ok = confirm(`⚠️ تنبيه: الحالات التالية مسندة مسبقاً:\n${msg}\n\nهل تريد إسنادها إلى (${name})؟`);
      if (!ok) return;
    }

    if (window.supabaseClient) {
      for (const id of ids) {
        const { error } = await window.supabaseClient
          .from('families')
          .update({ assigned_to_email: email, assigned_to_name: name })
          .eq('id', id);
        if (error) return alert('❌ تعذر إسناد بعض الحالات: ' + error.message);
      }
    }

    ids.forEach(id => {
      const item = (window.ALL_ADMIN_CASES || []).find(x => String(x.id) === String(id));
      if (item) {
        item.assigned_to_email = email;
        item.assigned_to_name = name;
      }
    });

    window.filterAndRenderCasesTable();
    alert('✅ تم إسناد الحالات المحددة للعضو/الباحث بنجاح.');
  };

  async function persistCaseDonorsInDb(caseId, donorsArray) {
    if (!window.supabaseClient) return;
    const { error } = await window.supabaseClient
      .from('families')
      .update({ assigned_donors: donorsArray })
      .eq('id', caseId);
    if (error && !String(error.message || '').includes('assigned_donors')) {
      console.warn('assigned_donors sync note:', error.message);
    }
  }

  window.assignSelectedCasesToDonor = async function() {
    const selEl = document.getElementById('bulk-donor-select');
    const donorLabel = (selEl?.value || '').trim();
    const ids = Array.from(window.SELECTED_CASE_IDS || []);
    if (!donorLabel) return alert('⚠️ اختر جهة مانحة أو جمعية شريكة أولاً.');
    if (ids.length === 0) return alert('⚠️ حدد حالة واحدة أو أكثر أولاً.');

    const donorMap = readLocalDonorAssignments();
    for (const id of ids) {
      const key = String(id);
      const currentList = normalizeDonorArray(donorMap[key]);
      if (!currentList.includes(donorLabel)) currentList.push(donorLabel);
      donorMap[key] = currentList;

      const item = (window.ALL_ADMIN_CASES || []).find(x => String(x.id) === key);
      if (item) {
        const merged = Array.from(new Set([...getCaseAssignedDonorsList(item), ...currentList]));
        item.assigned_donors = merged;
        item.assigned_donor_name = merged.join('، ');
        await persistCaseDonorsInDb(item.id, merged);
      }
    }

    writeLocalDonorAssignments(donorMap);
    window.filterAndRenderCasesTable();
    alert(`✅ تم إسناد الحالات المحددة إلى (${donorLabel}) دون أي تعارض مع إسناد الأعضاء/الباحثين.`);
  };

  window.unassignDonorFromSelectedCases = async function() {
    const selEl = document.getElementById('bulk-donor-select');
    const donorLabel = (selEl?.value || '').trim();
    const ids = Array.from(window.SELECTED_CASE_IDS || []);
    if (ids.length === 0) return alert('⚠️ حدد حالة واحدة أو أكثر أولاً.');

    const donorMap = readLocalDonorAssignments();
    for (const id of ids) {
      const key = String(id);
      const item = (window.ALL_ADMIN_CASES || []).find(x => String(x.id) === key);
      const existing = item ? getCaseAssignedDonorsList(item) : normalizeDonorArray(donorMap[key]);
      const nextList = donorLabel ? existing.filter(d => d !== donorLabel) : [];
      donorMap[key] = nextList;

      if (item) {
        item.assigned_donors = nextList;
        item.assigned_donor_name = nextList.join('، ');
        await persistCaseDonorsInDb(item.id, nextList);
      }
    }

    writeLocalDonorAssignments(donorMap);
    window.filterAndRenderCasesTable();
    alert('✅ تم تحديث إسناد الجهات للحالات المحددة.');
  };

  window.printDonorAssignedCasesSheet = async function() {
    const chosenDonor = (document.getElementById('bulk-donor-select')?.value || '').trim();
    const allCases = window.ALL_ADMIN_CASES || [];
    const matched = chosenDonor
      ? allCases.filter(c => getCaseAssignedDonorsList(c).includes(chosenDonor))
      : allCases.filter(c => getCaseAssignedDonorsList(c).length > 0);

    if (matched.length === 0) {
      return alert('⚠️ لا توجد حالات مسندة للجهة المحددة لطباعتها.');
    }

    const cfg = await window.getFoundationSettings();
    const rowsHtml = matched.map((f, idx) => {
      const h = f.husband_data || {};
      const name = getCasePrimaryDisplayName(f);
      return `<tr>
        <td>${idx + 1}</td>
        <td>${window.escapeHtml(f.tracking_code || '')}</td>
        <td>${window.escapeHtml(name)}</td>
        <td>${window.escapeHtml(h.nid || '-')}</td>
        <td>${window.escapeHtml(f.village_hamlet || '')}</td>
        <td>${window.escapeHtml(f.intervention_type || '')}</td>
        <td>${window.escapeHtml(getCaseAssignedDonorsList(f).join('، '))}</td>
      </tr>`;
    }).join('');

    const bodyHtml = `
      <h3 style="text-align:center; text-decoration:underline; margin:8px 0 10px;">كشف الحالات المسندة للجهة المانحة / الشريكة</h3>
      <p style="font-size:13px; margin:4px 0 12px;">
        <strong>الجهة:</strong> ${window.escapeHtml(chosenDonor || 'جميع الجهات المسند إليها')} |
        <strong>عدد الحالات:</strong> ${matched.length}
      </p>
      <table>
        <thead>
          <tr>
            <th>م</th><th>الكود</th><th>الاسم</th><th>الرقم القومي</th>
            <th>القرية</th><th>نوع المساعدة</th><th>الجهة المسند إليها</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="display:flex; justify-content:space-between; margin-top:26px; font-weight:700; font-size:13px;">
        <span>إدارة المتابعة والمشروعات</span><span>اعتماد رئيس مجلس الأمناء</span>
      </div>`;

    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, bodyHtml, 'كشف الحالات المسندة - مؤسسة الحافظ'));
  };

  function buildCaseAttachmentsAuditRows(caseObj) {
    const audit = getCaseAttachmentsAudit(caseObj);
    return audit.items.map(it => {
      const info = it.attached ? getAttachmentDisplayInfo(it.value) : { fileName: '', href: '' };
      const fileDetails = it.attached
        ? `<div style="font-size:11px; color:#334155; margin-top:2px;">الملف: ${window.escapeHtml(info.fileName || 'مرفق')}${info.href ? ` — <a href="${escapeAttr(info.href)}" target="_blank" rel="noopener noreferrer">معاينة</a>` : ''}</div>`
        : '';
      return `
        <tr>
          <td>${it.index}</td>
          <td>${window.escapeHtml(it.label)}</td>
          <td style="font-weight:700; color:${it.attached ? '#166534' : '#991b1b'};">
            ${window.escapeHtml(it.statusText)}
            ${fileDetails}
          </td>
        </tr>`;
    }).join('');
  }

  window.printFullCaseFiles = async function(caseIdsArray) {
    const ids = Array.isArray(caseIdsArray) ? caseIdsArray.map(String) : [];
    if (ids.length === 0) {
      return alert('⚠️ حدد حالة واحدة أو أكثر لطباعة ملف البيانات الكامل.');
    }

    const pool = [...(window.ALL_ADMIN_CASES || []), ...(window.MEMBER_PORTAL_CASES || [])];
    const seen = new Set();
    const targets = pool.filter(c => {
      const k = String(c.id);
      if (!ids.includes(k) || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    if (targets.length === 0) return alert('⚠️ لم يتم العثور على الحالات المحددة.');

    const cfg = await window.getFoundationSettings();
    const pagesHtml = targets.map((f, idx) => {
      const h = f.husband_data || {};
      const w = f.wife_data || {};
      const housing = f.housing_data || {};
      const sp = housing.social_profile || {};
      const children = Array.isArray(f.children_data) ? f.children_data : [];
      const fullName = getCasePrimaryDisplayName(f);
      const wifeName = getWifeFullName(f) || '-';
      const memberAssigned = getCaseAssignedMemberDisplay(f) || 'غير مسند';
      const donorsAssigned = getCaseAssignedDonorsList(f).join('، ') || 'غير مسند';
      const statusLabel = formatCaseStatusArabic(f.status);
      const audit = getCaseAttachmentsAudit(f);
      const kidsHealthText = children.length
        ? children.map((c, i) => `${i + 1}) ${c.name || '-'}: ${formatPersonHealthDetailed(c)}`).join(' — ')
        : 'لا يوجد أبناء';

      return `
        <div style="page-break-after:always; margin-bottom:20px;">
          <h3 style="text-align:center; text-decoration:underline; margin:6px 0 12px;">
            تقرير بيانات الحالة (${idx + 1} من ${targets.length})
          </h3>
          <table>
            <tbody>
              <tr><th>كود المتابعة</th><td>${window.escapeHtml(f.tracking_code || '-')}</td><th>حالة الطلب</th><td>${window.escapeHtml(statusLabel)}</td></tr>
              <tr><th>اسم صاحب الملف</th><td>${window.escapeHtml(fullName)}</td><th>الرقم القومي</th><td>${window.escapeHtml(h.nid || '-')}</td></tr>
              <tr><th>رقم الهاتف / واتساب</th><td>${window.escapeHtml(h.whatsapp || h.phone || w.phone || '-')}</td><th>نوع المساعدة</th><td>${window.escapeHtml(f.intervention_type || '-')}</td></tr>
              <tr><th>المركز / القرية</th><td>${window.escapeHtml((f.center_city || '-') + ' - ' + (f.village_hamlet || '-'))}</td><th>اسم الزوجة</th><td>${window.escapeHtml(wifeName)}</td></tr>
              <tr><th>إجمالي الدخل</th><td>${window.escapeHtml(String(f.total_income ?? 0))}</td><th>إجمالي المصروفات</th><td>${window.escapeHtml(String(f.total_expenses ?? 0))}</td></tr>
              <tr><th>المسند إليه (باحث/عضو)</th><td>${window.escapeHtml(memberAssigned)}</td><th>المسند إليه (جهة مانحة/شريكة)</th><td>${window.escapeHtml(donorsAssigned)}</td></tr>
              <tr><th>الحالة الصحية والإعاقة</th><td colspan="3">${window.escapeHtml(formatPersonHealthDetailed(h, 'الزوج') + ' || ' + formatPersonHealthDetailed(w, 'الزوجة') + ' || الأبناء: ' + kidsHealthText)}</td></tr>
              <tr><th>البيانات الاجتماعية والسكن</th><td colspan="3">${window.escapeHtml('الإنفاق الفعلي: ' + (sp.actualProvider || '-') + ' | جهة أخرى: ' + (sp.receivesOtherAid || 'لا') + ' | السكن: ' + (housing.case || '-') + '/' + (housing.type || '-') + ' | كهرباء: ' + (housing.electricityMeter || '-') + ' | مياه: ' + (housing.waterSource || '-') + ' | صرف: ' + (housing.sanitationType || '-'))}</td></tr>
              <tr><th>ملاحظات الباحث</th><td colspan="3">${window.escapeHtml(f.evaluation_notes || f.researcher_notes || housing.opinion || '-')}</td></tr>
            </tbody>
          </table>

          <h4 style="margin:12px 0 6px;">
            بيان حالة الصور والمستندات المرفقة (مرفق: ${audit.attachedCount} / غير مرفق: ${audit.missingCount}):
          </h4>
          <table>
            <thead>
              <tr><th>م</th><th>اسم المستند / الصورة</th><th>حالة الإرفاق</th></tr>
            </thead>
            <tbody>${buildCaseAttachmentsAuditRows(f)}</tbody>
          </table>
        </div>`;
    }).join('');

    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, pagesHtml, 'تقرير بيانات الحالات - مؤسسة الحافظ'));
  };

  window.adminUpdateCaseStatus = async function(id, status) {
    if (!window.supabaseClient) return;
    const { error } = await window.supabaseClient.from('families').update({ status }).eq('id', id);
    if (error) return alert('❌ تعذر تحديث قرار الحالة: ' + error.message);

    const item = (window.ALL_ADMIN_CASES || []).find(x => String(x.id) === String(id));
    if (item) item.status = status;
    window.refreshAdminSummaryCards();

    const phone = getCaseApplicantPhone(item);
    const email = getCaseApplicantEmail(item);
    const name = getCaseApplicantName(item);
    const code = item?.tracking_code || '';
    const statusAr = formatCaseStatusArabic(status);
    const msg = await buildStatusChangeNotificationMessage({
      recipientName: name,
      code,
      entityLabel: 'الطلب',
      statusLabel: statusAr
    });

    showQuickMessageSendModal({
      title: `تم تحديث حالة الطلب (${code}) إلى: ${statusAr}`,
      phone,
      email,
      subject: `تحديث حالة الطلب رقم (${code}) - مؤسسة الحافظ`,
      defaultMessage: msg
    });
  };

  window.adminDeleteCase = async function(id) {
    if (!confirm('هل أنت متأكد من حذف هذه الحالة نهائياً؟')) return;
    if (!window.supabaseClient) return;
    const { error } = await window.supabaseClient.from('families').delete().eq('id', id);
    if (error) return alert('❌ تعذر حذف الحالة: ' + error.message);
    window.ALL_ADMIN_CASES = (window.ALL_ADMIN_CASES || []).filter(x => x.id !== id);
    window.SELECTED_CASE_IDS.delete(String(id));
    window.refreshAdminSummaryCards();
    window.filterAndRenderCasesTable();
  };

  async function executePrintDisbursementSheet(list, withSig) {
    const cfg = await window.getFoundationSettings();
    const rowsHtml = list.map((f, idx) => {
      const h = f.husband_data || {};
      const name = getCasePrimaryDisplayName(f);
      return `<tr>
        <td>${idx + 1}</td>
        <td>${window.escapeHtml(f.tracking_code)}</td>
        <td>${window.escapeHtml(name)}</td>
        <td>${window.escapeHtml(h.nid || '-')}</td>
        <td>${window.escapeHtml(f.village_hamlet)}</td>
        <td>${window.escapeHtml(f.intervention_type)}</td>
        ${withSig ? '<td style="min-width:110px;"></td>' : ''}
      </tr>`;
    }).join('');

    const bodyHtml = `
      <h3 style="text-align:center; text-decoration:underline; margin:8px 0;">كشف صرف وتسليم مساعدات</h3>
      <table>
        <thead>
          <tr>
            <th>م</th><th>الكود</th><th>الاسم</th><th>الرقم القومي</th>
            <th>القرية</th><th>نوع المساعدة</th>
            ${withSig ? '<th>توقيع / بصمة المستلم</th>' : ''}
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="display:flex; justify-content:space-between; margin-top:28px; font-weight:700; font-size:13px;">
        <span>لجنة الصرف والتوزيع</span><span>اعتماد رئيس مجلس الأمناء</span>
      </div>`;

    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, bodyHtml, 'كشف صرف رسمي - مؤسسة الحافظ'));
  }

  function openDisbursementScheduleAndNotifyModal(list, withSig) {
    let modal = document.getElementById('hf-disbursement-notify-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'hf-disbursement-notify-modal';
      modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.6); z-index:9999; display:flex; align-items:center; justify-content:center; padding:14px;';
      document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');

    modal.innerHTML = `
      <div style="background:#fff; color:#0f172a; max-width:620px; width:100%; border-radius:14px; padding:20px; max-height:90vh; overflow-y:auto;">
        <h4 style="margin:0 0 10px; color:#064e3b;">🖨️ طباعة الكشف وإرسال رسائل الاستلام (${list.length} حالة)</h4>
        <div class="grid-2">
          <div>
            <label style="font-size:12px; font-weight:700;">اليوم:</label>
            <input id="dsb-day" placeholder="مثال: الاثنين 23/11/2026" style="margin:0;">
          </div>
          <div>
            <label style="font-size:12px; font-weight:700;">الميعاد:</label>
            <input id="dsb-time" placeholder="مثال: من 10:00 ص إلى 2:00 م" style="margin:0;">
          </div>
        </div>
        <div style="margin-top:8px;">
          <label style="font-size:12px; font-weight:700;">آلية تحديد مكان الاستلام:</label>
          <select id="dsb-place-mode" onchange="toggleDisbursementPlaceInput()" style="margin:0;">
            <option value="hq">الاستلام من مقر المؤسسة (عبد الصمد - مركز إهناسيا)</option>
            <option value="call_for_location">الاتصال بنا لمعرفة مكان الاستلام المحدد</option>
            <option value="custom">تحديد مكان مخصص</option>
          </select>
        </div>
        <div style="margin-top:8px;">
          <label style="font-size:12px; font-weight:700;">تفاصيل المكان / التنسيق:</label>
          <input id="dsb-place-custom" value="مقر مؤسسة الحافظ - عبد الصمد، مركز إهناسيا" style="margin:0;">
        </div>
        <div style="margin-top:8px;">
          <label style="font-size:12px; font-weight:700;">ملاحظة إضافية (اختياري):</label>
          <input id="dsb-extra-note" placeholder="مثال: إحضار بطاقة الرقم القومي" style="margin:0;">
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:14px;">
          <button type="button" id="dsb-confirm-print-notify" class="action-btn">🖨️ طباعة الكشف وتجهيز الإرسال</button>
          <button type="button" onclick="document.getElementById('hf-disbursement-notify-modal').classList.add('hidden')" class="nav-btn">إغلاق</button>
        </div>
        <div id="dsb-recipients-list" style="margin-top:12px; max-height:220px; overflow-y:auto;"></div>
      </div>`;

    document.getElementById('dsb-confirm-print-notify').onclick = async function() {
      const dayText = (document.getElementById('dsb-day')?.value || '').trim();
      const timeText = (document.getElementById('dsb-time')?.value || '').trim();
      const mode = document.getElementById('dsb-place-mode')?.value || 'hq';
      const placeText = (document.getElementById('dsb-place-custom')?.value || '').trim();
      const extraNote = (document.getElementById('dsb-extra-note')?.value || '').trim();

      await executePrintDisbursementSheet(list, withSig);

      const recBox = document.getElementById('dsb-recipients-list');
      if (recBox) {
        const cards = [];
        for (const c of list) {
          const msg = await buildDisbursementPickupMessage(c, { mode, dayText, timeText, placeText, extraNote });
          const ph = getCaseApplicantPhone(c);
          const em = getCaseApplicantEmail(c);
          const nm = getCaseApplicantName(c);
          cards.push(`
            <div style="border:1px solid #cbd5e1; border-radius:8px; padding:8px; margin-bottom:6px; background:#f8fafc; font-size:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                <strong>${window.escapeHtml(nm)} (${window.escapeHtml(c.tracking_code || '')}) — ${window.escapeHtml(ph || 'لا يوجد هاتف')}${em ? ' | ' + window.escapeHtml(em) : ''}</strong>
                <div style="display:flex; gap:5px; flex-wrap:wrap;">
                  ${em ? `<button type="button" onclick="window.triggerInstantWhatsApp('${escapeAttr(ph)}', decodeURIComponent('${encodeURIComponent(msg)}')); setTimeout(()=>window.triggerInstantEmail('${escapeAttr(em)}', 'موعد استلام المساعدة - مؤسسة الحافظ', decodeURIComponent('${encodeURIComponent(msg)}')), 350);" class="nav-btn" style="background:#0f766e; color:#fff; padding:3px 8px; font-size:11px;">📲 واتساب + بريد</button>` : ''}
                  <button type="button" onclick="window.triggerInstantWhatsApp('${escapeAttr(ph)}', decodeURIComponent('${encodeURIComponent(msg)}'))" class="nav-btn" style="background:#16a34a; color:#fff; padding:3px 8px; font-size:11px;">💬 واتساب</button>
                  ${em ? `<button type="button" onclick="window.triggerInstantEmail('${escapeAttr(em)}', 'موعد استلام المساعدة - مؤسسة الحافظ', decodeURIComponent('${encodeURIComponent(msg)}'))" class="nav-btn" style="background:#1d4ed8; color:#fff; padding:3px 8px; font-size:11px;">✉️ بريد</button>` : ''}
                </div>
              </div>
            </div>`);
        }
        recBox.innerHTML = cards.join('');
      }
    };
  }

  window.toggleDisbursementPlaceInput = function() {
    const mode = document.getElementById('dsb-place-mode')?.value;
    const inp = document.getElementById('dsb-place-custom');
    if (!inp) return;
    if (mode === 'hq') inp.value = 'مقر مؤسسة الحافظ - عبد الصمد، مركز إهناسيا';
    else if (mode === 'call_for_location') inp.value = 'يرجى التواصل معنا لتحديد مكان الاستلام';
  };

  window.printOfficialDisbursementSheet = function() {
    const list = window.getDisbursementCases();
    if (list.length === 0) return alert('⚠️ لا توجد حالات معتمدة للصرف مطابقة للفلترة.');
    const withSig = Boolean(document.getElementById('chk-include-signature')?.checked);
    const mode = document.getElementById('disbursement-print-mode')?.value || 'print_only';
    if (mode === 'print_and_notify') {
      openDisbursementScheduleAndNotifyModal(list, withSig);
    } else {
      executePrintDisbursementSheet(list, withSig);
    }
  };

  window.exportFilteredCasesCsv = function() {
    const list = window.getFilteredAdminCases();
    if (list.length === 0) return alert('⚠️ لا توجد بيانات لتصديرها.');
    const headers = ['الكود', 'الاسم', 'الرقم القومي', 'الهاتف', 'القرية', 'نوع المساعدة', 'الحالة'];
    const rows = list.map(f => {
      const h = f.husband_data || {};
      const name = getCasePrimaryDisplayName(f);
      return [
        f.tracking_code || '',
        name,
        h.nid || '',
        h.phone || '',
        f.village_hamlet || '',
        f.intervention_type || '',
        formatCaseStatusArabic(f.status)
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alhafez_cases_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  window.openReceiptDeclarationModal = function(caseId) {
    const item = (window.ALL_ADMIN_CASES || []).find(c => String(c.id) === String(caseId));
    if (!item) return alert('⚠️ الحالة غير موجودة.');
    const h = item.husband_data || {};
    const name = getCasePrimaryDisplayName(item);

    let modal = document.getElementById('hf-receipt-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'hf-receipt-modal';
      modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.6); z-index:9999; display:flex; align-items:center; justify-content:center; padding:14px;';
      document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');

    modal.innerHTML = `
      <div style="background:#fff; color:#0f172a; max-width:540px; width:100%; border-radius:14px; padding:20px;">
        <h4 style="margin:0 0 10px; color:#064e3b;">📄 تحرير إقرار استلام مساعدة</h4>
        <p style="font-size:13px; margin:4px 0;"><strong>الاسم:</strong> ${window.escapeHtml(name)} | <strong>الكود:</strong> ${window.escapeHtml(item.tracking_code || '')}</p>
        <label style="font-size:12px; font-weight:700;">بيان المساعدة / المبلغ المستلم:</label>
        <input id="rcp-aid-desc" value="${escapeAttr(item.intervention_type || '')}" style="margin:0;">
        <label style="font-size:12px; font-weight:700; display:block; margin-top:8px;">ملاحظات إضافية:</label>
        <input id="rcp-notes" placeholder="رقم إيصال أو ملاحظات..." style="margin:0;">
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:14px;">
          <button type="button" onclick="printReceiptDeclaration('${escapeAttr(item.id)}')" class="action-btn">🖨️ طباعة الإقرار</button>
          <button type="button" onclick="document.getElementById('hf-receipt-modal').classList.add('hidden')" class="nav-btn">إغلاق</button>
        </div>
      </div>`;
  };

  window.printReceiptDeclaration = async function(caseId) {
    const item = (window.ALL_ADMIN_CASES || []).find(c => String(c.id) === String(caseId));
    if (!item) return;
    const cfg = await window.getFoundationSettings();
    const h = item.husband_data || {};
    const name = getCasePrimaryDisplayName(item);
    const aidDesc = (document.getElementById('rcp-aid-desc')?.value || item.intervention_type || '').trim();
    const notes = (document.getElementById('rcp-notes')?.value || '').trim();

    const bodyHtml = `
      <h3 style="text-align:center; text-decoration:underline; margin:14px 0;">إقرار استلام مساعدة</h3>
      <p style="font-size:14px; line-height:2;">
        أقر أنا الموقع أدناه: <strong>${window.escapeHtml(name)}</strong>،
        والحامل لبطاقة رقم قومي: <strong>${window.escapeHtml(h.nid || '....................')}</strong>،
        والمقيم في: <strong>${window.escapeHtml((item.village_hamlet || '') + ' - ' + (item.center_city || ''))}</strong>،
        بأنني قد استلمت من <strong>${window.escapeHtml(cfg.org_name || 'مؤسسة الحافظ للتنمية والخدمات')}</strong>
        المساعدة المقررة وهي: <strong>${window.escapeHtml(aidDesc)}</strong>
        وذلك عن الطلب رقم: <strong>${window.escapeHtml(item.tracking_code || '')}</strong>.
      </p>
      ${notes ? `<p style="font-size:13px;"><strong>ملاحظات:</strong> ${window.escapeHtml(notes)}</p>` : ''}
      <div style="display:flex; justify-content:space-between; margin-top:36px; font-weight:700; font-size:13px;">
        <span>توقيع المستلم: ........................</span>
        <span>مسؤول الصرف: ........................</span>
        <span>اعتماد الإدارة: ........................</span>
      </div>`;

    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, bodyHtml, 'إقرار استلام مساعدة - مؤسسة الحافظ'));
  };

  const FOUNDATION_PERMISSIONS_CATALOG = [
    { key: 'cases_view', label: '📁 الاطلاع على طلبات الأسر' },
    { key: 'cases_edit', label: '✏️ تعديل حالات المؤسسة (تاريخ/بيانات)' },
    { key: 'cases_approve', label: '✅ اعتماد الحالات وتحديد الاستحقاق' },
    { key: 'shared_cases', label: '🔗 الحالات المشتركة (المؤسسة ↔ المجمع)' },
    { key: 'donations_manage', label: '💚 إدارة التبرعات البنكية والعينية' },
    { key: 'finance_manage', label: '💰 الخزينة والميزانية والمصروفات' },
    { key: 'payroll_manage', label: '💳 الموارد البشرية والرواتب والأجور' },
    { key: 'minutes_archive', label: '📜 محاضر مجلس الأمناء والأرشيف' },
    { key: 'site_content', label: '🌐 إدارة الموقع والحملات والشركاء' }
  ];

  const MEDICAL_PERMISSIONS_CATALOG = [
    { key: 'med_reception', label: '🎫 الاستقبال وحجز التذاكر والخزينة' },
    { key: 'med_triage', label: '🩺 التمريض والفرز والعلامات الحيوية' },
    { key: 'med_clinic', label: '👨‍⚕️ العيادات وكتابة الروشتات' },
    { key: 'med_lab_rad', label: '🔬 المعمل والأشعة ورفع النتائج' },
    { key: 'med_pharmacy', label: '💊 الصيدلية وصرف الأدوية والمخازن' },
    { key: 'med_surgery_wards', label: '🏥 العمليات والغسيل والحضّانات' },
    { key: 'med_view_history', label: '📋 السجل المرضي السابق (قراءة فقط)' },
    { key: 'med_edit_tickets', label: '✏️ تعديل تذاكر المجمع (تاريخ/خصم)' },
    { key: 'med_waiting_screen', label: '📺 تشغيل شاشة صالة الانتظار والنداء' },
    { key: 'med_local_server', label: '⚙️ ضبط السيرفر الداخلي للمجمع' },
    { key: 'med_doc_requests', label: '📩 اعتماد طلبات ملفات المرضى' },
    { key: 'med_reports', label: '📊 التقارير المالية والإحصائية للمجمع' }
  ];

  window.applyQuickPermissionPreset = function(preset) {
    const fKeys = FOUNDATION_PERMISSIONS_CATALOG.map(p => p.key);
    const mKeys = MEDICAL_PERMISSIONS_CATALOG.map(p => p.key);
    let target = [];
    if (preset === 'deputy_all') target = [...fKeys, ...mKeys];
    else if (preset === 'med_director') target = [...mKeys, 'shared_cases'];
    else if (preset === 'charity_director') target = [...fKeys];

    document.querySelectorAll('.chk-u-perm').forEach(chk => {
      chk.checked = target.includes(chk.value);
    });
  };
 window.renderAdminMembersSection = async function() {
    const box = document.getElementById('admin-tab-members');
    if (!box) return;
    const { data } = await window.supabaseClient
      .from('users_profiles')
      .select('*')
      .order('created_at', { ascending: false });
    const users = data || [];
    window.ALL_ADMIN_USERS = users;
    window.refreshAdminSummaryCards();

    const roleNames = {
      admin: 'أدمن كامل (صلاحيات مطلقة)',
      board_staff: 'عضو مجلس / إداري',
      researcher: 'باحث ميداني',
      volunteer: 'متطوع',
      partner: 'جهة شريكة',
      donor: 'جهة مانحة',
      med_reception: 'استقبال وخزينة المجمع',
      med_nurse: 'تمريض وفرز طبي',
      med_doctor: 'طبيب معالج',
      med_lab: 'معمل تحاليل وأشعة',
      med_pharmacist: 'صيدلي',
      med_accountant: 'محاسب طبي ورواتب',
      srv_security: 'أمن وحراسة',
      srv_cleaner: 'عامل نظافة وتعقيم',
      srv_buffet: 'عامل بوفيه وضيافة',
      srv_driver: 'سائق / مندوب تحصيل',
      srv_maintenance: 'فني صيانة وتشغيل'
    };

    const renderPermChecks = (list) => list.map(p => [
      '<label style="display:flex;align-items:center;gap:4px;font-size:11px;margin:0;cursor:pointer;">',
      `<input type="checkbox" class="chk-u-perm" value="${p.key}" style="width:auto;margin:0;">`,
      `${p.label}</label>`
    ].join('')).join('');

    const rowsHtml = users.map(u => {
      const photo = u.photo_url
        ? (window.normalizeDriveImageUrl ? window.normalizeDriveImageUrl(u.photo_url) : u.photo_url)
        : '';
      const nextSt = u.account_status === 'active' ? 'suspended' : 'active';
      const stLabel = u.account_status === 'active' ? 'إيقاف' : 'تفعيل';
      const uid = escapeAttr(u.id);
      const uEmail = escapeAttr(u.email || '');
      const uName = escapeAttr(u.full_name || '');
      const uPhone = escapeAttr(u.phone || '');

      return [
        '<tr>',
        `<td>${photo ? `<img src="${escapeAttr(photo)}" style="width:36px;height:36px;object-fit:cover;border-radius:50%;">` : '👤'}</td>`,
        `<td><strong>${window.escapeHtml(u.full_name || '')}</strong> `,
        u.member_code ? `<span style="background:#e0f2fe;color:#0369a1;padding:1px 5px;border-radius:4px;font-size:11px;">${window.escapeHtml(u.member_code)}</span>` : '',
        '</td>',
        `<td>${window.escapeHtml(u.email || '')}<br><small>${window.escapeHtml(u.phone || '')}</small></td>`,
        `<td>${window.escapeHtml(roleNames[u.role] || u.role)}<br><small>${window.escapeHtml(u.job_title || '')}</small></td>`,
        `<td>${u.account_status === 'active' ? '✅ نشط' : '⛔ موقوف'}</td>`,
        '<td style="display:flex;gap:4px;flex-wrap:wrap;">',
        `<button type="button" onclick="printStaffIdCard('${uid}')" class="nav-btn" style="background:#0f766e;color:#fff;padding:3px 6px;font-size:11px;">🪪</button>`,
        `<button type="button" onclick="adminEditUserAccount('${uid}')" class="nav-btn" style="background:#4f46e5;color:#fff;padding:3px 6px;font-size:11px;">✏️</button>`,
        `<button type="button" onclick="adminToggleUserStatus('${uid}','${nextSt}')" class="nav-btn" style="background:#64748b;color:#fff;padding:3px 6px;font-size:11px;">${stLabel}</button>`,
        `<button type="button" onclick="openMemberPermsModal('${uid}')" class="nav-btn" style="background:#065f46; color:#fff; padding:3px 7px; font-size:11px;">🔐 صلاحيات</button>`,
        `<button type="button" onclick="adminIssueMemberTempCode('${uid}','${uEmail}','${uName}','${uPhone}')" class="nav-btn btn-gold" style="padding:3px 6px;font-size:11px;">🔑</button>`,
        `<button type="button" onclick="adminDeleteUserAccount('${uid}','${uName}')" class="nav-btn" style="background:#dc2626;color:#fff;padding:3px 6px;font-size:11px;">🗑️</button>`,
        '</td></tr>'
      ].join('');
    }).join('');

    box.innerHTML = [
      '<div style="background:var(--bg-color);padding:12px;border-radius:10px;border:1px solid var(--border);margin-bottom:12px;">',
      '<h4 id="member-form-title" style="margin:0 0 8px;color:var(--primary-dark);">➕ إضافة / تعديل عضو أو عامل بالمؤسسة أو المجمع الطبي</h4>',
      '<input type="hidden" id="edit-u-id" value="">',
      '<div class="grid-4">',
      '<input id="new-u-name" placeholder="الاسم الكامل *" style="margin:0;">',
      '<input id="new-u-email" placeholder="البريد الإلكتروني *" style="margin:0;">',
      '<input id="new-u-phone" placeholder="الهاتف / واتساب *" style="margin:0;">',
      '<select id="new-u-role" style="margin:0;">',
      '<optgroup label="🏛️ إدارة المؤسسة والعمل الخيري">',
      '<option value="board_staff">عضو مجلس / إداري</option>',
      '<option value="researcher">باحث ميداني</option>',
      '<option value="volunteer">متطوع</option>',
      '<option value="partner">جهة شريكة</option>',
      '<option value="donor">جهة مانحة</option>',
      '<option value="admin">أدمن كامل (صلاحيات مطلقة)</option>',
      '</optgroup>',
      '<optgroup label="🏥 الطاقم الطبي والفني">',
      '<option value="med_doctor">طبيب معالج</option>',
      '<option value="med_nurse">تمريض وفرز طبي</option>',
      '<option value="med_reception">موظف استقبال وخزينة</option>',
      '<option value="med_lab">أخصائي معمل وأشعة</option>',
      '<option value="med_pharmacist">صيدلي</option>',
      '<option value="med_accountant">محاسب طبي ورواتب</option>',
      '</optgroup></select></div>',
      '<div class="grid-3" style="margin-top:8px;">',
      '<input id="new-u-job" placeholder="المسمى الوظيفي / القسم" style="margin:0;">',
      '<input id="new-u-pass" placeholder="كلمة السر (افتراضي 123456)" style="margin:0;">',
      '<div style="display:flex;align-items:center;gap:6px;">',
      '<input type="file" id="new-u-photo" accept="image/*" onchange="previewAndCompressImage(this,\'prev-u-photo\')" style="margin:0;flex:1;">',
      '<img id="prev-u-photo" class="hidden" style="width:38px;height:38px;object-fit:cover;border-radius:50%;">',
      '</div></div>',
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">',
      '<button type="button" onclick="applyQuickPermissionPreset(\'deputy_all\')" class="nav-btn btn-gold" style="font-size:11px;padding:4px 8px;">⚡ تفويض نائب أدمن (كافة الصلاحيات)</button>',
      '<button type="button" onclick="applyQuickPermissionPreset(\'med_director\')" class="nav-btn" style="background:#047857;color:#fff;font-size:11px;padding:4px 8px;">🏥 صلاحيات مدير المجمع الطبي</button>',
      '<button type="button" onclick="applyQuickPermissionPreset(\'charity_director\')" class="nav-btn" style="background:#1e3a8a;color:#fff;font-size:11px;padding:4px 8px;">🏛️ صلاحيات مدير العمل الخيري</button>',
      '<button type="button" onclick="applyQuickPermissionPreset(\'none\')" class="nav-btn" style="font-size:11px;padding:4px 8px;">🧹 مسح التحديد</button>',
      '</div>',
      '<div class="grid-2" style="gap:8px;margin-top:8px;">',
      '<div style="background:#fff;border:1.5px solid #93c5fd;border-radius:8px;padding:8px;">',
      '<strong style="font-size:12px;color:#1e3a8a;display:block;margin-bottom:6px;">🏛️ صلاحيات المؤسسة الخيرية والبحث:</strong>',
      `<div style="display:grid;grid-template-columns:1fr;gap:4px;">${renderPermChecks(FOUNDATION_PERMISSIONS_CATALOG)}</div></div>`,
      '<div style="background:#fff;border:1.5px solid #6ee7b7;border-radius:8px;padding:8px;">',
      '<strong style="font-size:12px;color:#065f46;display:block;margin-bottom:6px;">🏥 صلاحيات المجمع الطبي وشاشة الانتظار:</strong>',
      `<div style="display:grid;grid-template-columns:1fr;gap:4px;">${renderPermChecks(MEDICAL_PERMISSIONS_CATALOG)}</div></div>`,
      '</div>',
      '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">',
      '<label style="font-size:12px;margin:0;"><input type="checkbox" id="new-u-notify" checked style="width:auto;margin:0;"> إشعار بالكود</label>',
      '<button type="button" id="btn-save-user" onclick="adminSaveOrCreateUserAccount()" class="action-btn" style="margin:0;">💾 حفظ وترحيل تلقائي للرواتب</button>',
      '<button type="button" onclick="resetAdminUserForm()" class="nav-btn" style="margin:0;">➕ جديد</button>',
      '</div></div>',
      '<div style="overflow-x:auto;"><table>',
      '<thead><tr><th>الصورة</th><th>الاسم والكود</th><th>البريد والهاتف</th><th>الصفة</th><th>الحالة</th><th>إجراءات</th></tr></thead>',
      `<tbody>${rowsHtml}</tbody></table></div>`
    ].join('');
  };

     window.resetAdminUserForm = function() {
    document.getElementById('edit-u-id').value = '';
    document.getElementById('new-u-name').value = '';
    document.getElementById('new-u-email').value = '';
    document.getElementById('new-u-phone').value = '';
    document.getElementById('new-u-job').value = '';
    document.getElementById('new-u-pass').value = '';
    document.querySelectorAll('.chk-u-perm').forEach(el => { el.checked = false; });
    const prev = document.getElementById('prev-u-photo');
    if (prev) { prev.src = ''; prev.classList.add('hidden'); }
  };

  window.adminEditUserAccount = function(userId) {
    const u = (window.ALL_ADMIN_USERS || []).find(x => String(x.id) === String(userId));
    if (!u) return;
    document.getElementById('edit-u-id').value = u.id;
    document.getElementById('new-u-name').value = u.full_name || '';
    document.getElementById('new-u-email').value = u.email || '';
    document.getElementById('new-u-phone').value = u.phone || '';
    document.getElementById('new-u-role').value = u.role || 'researcher';
    document.getElementById('new-u-job').value = u.job_title || '';
    document.getElementById('new-u-pass').value = '';
    const perms = Array.isArray(u.permissions) ? u.permissions : [];
    document.querySelectorAll('.chk-u-perm').forEach(el => { el.checked = perms.includes(el.value); });
    const prev = document.getElementById('prev-u-photo');
    if (prev && u.photo_url) { prev.src = window.normalizeDriveImageUrl(u.photo_url); prev.classList.remove('hidden'); }
    document.getElementById('new-u-name').focus();
  };

  window.adminSaveOrCreateUserAccount = async function() {
    const editId = (document.getElementById('edit-u-id')?.value || '').trim();
    const full_name = (document.getElementById('new-u-name')?.value || '').trim();
    const email = (document.getElementById('new-u-email')?.value || '').trim().toLowerCase();
    const phone = (document.getElementById('new-u-phone')?.value || '').trim();
    const role = document.getElementById('new-u-role')?.value || 'researcher';
    const job_title = (document.getElementById('new-u-job')?.value || '').trim();
    const rawPass = (document.getElementById('new-u-pass')?.value || '').trim();
    const permissions = Array.from(document.querySelectorAll('.chk-u-perm:checked')).map(el => el.value);
    const photoFile = document.getElementById('new-u-photo')?.files?.item(0);
    const notify = Boolean(document.getElementById('new-u-notify')?.checked);

      const isServiceStaff = role.startsWith('srv_');
if (!full_name) {
  return alert('⚠️ أدخل الاسم الكامل.');
}
if (!isServiceStaff && !email) {
  return alert('⚠️ أدخل البريد الإلكتروني للطاقم الإداري والطبي.');
}

// إذا كان عامل خدمات معاونة (أمن/نظافة/بوفيه/سائق/صيانة): يُرحّل لكشف الرواتب مباشرة دون إنشاء حساب دخول
if (isServiceStaff) {
  const deptMap = {
    srv_security: 'الأمن والحراسة',
    srv_cleaner: 'النظافة والتعقيم',
    srv_buffet: 'البوفيه والضيافة',
    srv_driver: 'الحركة والنقل',
    srv_maintenance: 'الصيانة والتشغيل'
  };
  const { error: hrErr } = await window.supabaseClient.from('staff_payroll_profiles').insert([{
    staff_name: full_name,
    phone: phone || '',
    job_title: job_title || deptMap[role] || 'خدمات معاونة',
    department: deptMap[role] || 'الخدمات المعاونة',
    contract_type: 'monthly',
    base_salary: 0,
    allowances: 0,
    percentage_rate: 0,
    insured_salary: 0,
    is_insured: false,
    payout_method: 'cash',
    account_or_wallet_no: phone || '',
    is_active: true
  }]);
  if (hrErr) return alert('❌ خطأ أثناء الإضافة للرواتب: ' + hrErr.message);
  await window.logAdminAudit('إضافة عامل خدمات للرواتب', `${full_name} (${deptMap[role]})`);
  window.resetAdminUserForm();
  return alert(`✅ تم إضافة (${full_name}) مباشرة إلى كشف الرواتب والأجور دون حساب دخول.`);
}

    const duplicate = (window.ALL_ADMIN_USERS || []).find(u =>
      String(u.email || '').trim().toLowerCase() === email && String(u.id) !== String(editId)
    );
    if (duplicate) return alert(`⛔ البريد (${email}) مسجل بالفعل باسم (${duplicate.full_name}).`);

    const btn = document.getElementById('btn-save-user');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ جارٍ الحفظ...';
    }

    try {
      let photo_url = '';
      if (photoFile && typeof window.uploadPublicDisplayImage === 'function') {
        photo_url = await window.uploadPublicDisplayImage(photoFile, 'staff_photos');
      }
      const prefixMap = {
        admin: 'ADM', board_staff: 'STF', volunteer: 'VOL', partner: 'PRT',
        donor: 'DNR', researcher: 'RES', med_doctor: 'DOC', med_nurse: 'NRS',
        med_reception: 'REC', med_lab: 'LAB', med_pharmacist: 'PHM', med_accountant: 'ACC',
        srv_security: 'SEC', srv_cleaner: 'CLN', srv_buffet: 'BUF',
        srv_driver: 'DRV', srv_maintenance: 'MNT'
      };
      const generatedCode = (prefixMap[role] || 'RES') + '-' + Math.floor(100 + Math.random() * 899);

      const payload = { full_name, email, phone, role, job_title, permissions };
      if (photo_url) payload.photo_url = photo_url;
      if (!editId) {
        payload.member_code = generatedCode;
        payload.password_hash = rawPass || '123456';
        payload.account_status = 'active';
      } else if (rawPass) {
        payload.password_hash = rawPass;
      }

      const { error } = editId
        ? await window.supabaseClient.from('users_profiles').update(payload).eq('id', editId)
        : await window.supabaseClient.from('users_profiles').insert([payload]);
      if (error) throw error;

      // ترحيل أوتوماتيكي فوري لكشف الرواتب والأجور
      if (!editId && !['donor', 'partner'].includes(role)) {
        const deptMap = {
          med_doctor: 'العيادات',
          med_nurse: 'التمريض',
          med_reception: 'الاستقبال والخزينة',
          med_lab: 'المعمل والأشعة',
          med_pharmacist: 'الصيدلية',
          med_accountant: 'المالية والرواتب',
          srv_security: 'الأمن والحراسة',
          srv_cleaner: 'النظافة والتعقيم',
          srv_buffet: 'البوفيه والضيافة',
          srv_driver: 'الحركة والنقل',
          srv_maintenance: 'الصيانة والتشغيل'
        };
        const autoContract = role === 'volunteer'
          ? 'volunteer'
          : (role === 'med_doctor' ? 'percentage' : 'monthly');

        await window.supabaseClient.from('staff_payroll_profiles').insert([{
          staff_name: full_name,
          phone: phone || '',
          job_title: job_title || role,
          department: deptMap[role] || 'إدارة المؤسسة',
          contract_type: autoContract,
          base_salary: 0,
          allowances: 0,
          percentage_rate: 0,
          insured_salary: 0,
          is_insured: false,
          payout_method: 'wallet',
          account_or_wallet_no: phone || '',
          is_active: true
        }]);
      }

      await window.logAdminAudit(
        editId ? 'تعديل عضو' : 'إضافة وترحيل للرواتب',
        `${full_name} (${role})`
      );
      await window.renderAdminMembersSection();
      alert(
        editId
          ? '✅ تم التحديث.'
          : `✅ تم الإنشاء بالكود (${generatedCode}) والترحيل التلقائي للرواتب.`
      );

      if (!editId && notify) {
        const msg = [
          'مؤسسة الحافظ للتنمية والخدمات',
          `مرحباً أ/ ${full_name}`,
          `الكود الوظيفي: ${generatedCode}`,
          `البريد: ${email}`,
          `كلمة المرور: ${payload.password_hash}`
        ].join('\n');

        showQuickMessageSendModal({
          title: `بيانات الدخول (${full_name})`,
          phone,
          email,
          subject: 'بيانات الدخول - مؤسسة الحافظ',
          defaultMessage: msg
        });
      }
    } catch (err) {
      alert('❌ خطأ: ' + (err.message || err));
      if (btn) {
        btn.disabled = false;
        btn.textContent = '💾 حفظ وترحيل للرواتب';
      }
    }
  };
  window.printStaffIdCard = async function(userId) {
    const u = (window.ALL_ADMIN_USERS || []).find(x => String(x.id) === String(userId));
    if (!u) return;
    const cfg = await window.getFoundationSettings();
    const photo = u.photo_url ? (window.normalizeDriveImageUrl ? window.normalizeDriveImageUrl(u.photo_url) : u.photo_url) : 'logo.jpg';
    const titleLabel = u.job_title || (u.role === 'admin' ? 'رئيس مجلس الأمناء' : 'باحث / عضو معتمد');

    const cardHtml = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>كارنيه - ${window.escapeHtml(u.full_name)}</title>
      <style>
        body { font-family: Tahoma, Arial, sans-serif; background: #f1f5f9; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; }
        .id-card { width: 330px; background: #fff; border: 2px solid #064e3b; border-radius: 16px; overflow: hidden; text-align: center; }
        .id-hdr { background: #064e3b; color: #fff; padding: 14px 10px 50px; }
        .id-photo { width: 100px; height: 100px; border-radius: 50%; object-fit: cover; border: 4px solid #d97706; margin-top: -45px; background: #fff; }
      </style></head><body>
      <div class="id-card">
        <div class="id-hdr">
          <div style="font-size:15px; font-weight:800;">${window.escapeHtml(cfg.org_name || 'مؤسسة الحافظ للتنمية والخدمات')}</div>
          <div style="font-size:11px;">إشهار 2202 لسنة 2025 — إهناسيا، بني سويف</div>
        </div>
        <img class="id-photo" src="${escapeAttr(photo)}" onerror="this.src='logo.jpg'">
        <div style="padding:10px 14px 14px;">
          <div style="font-size:18px; font-weight:800;">${window.escapeHtml(u.full_name || '')}</div>
          <div style="font-size:13px; font-weight:700; color:#047857; margin:4px 0;">${window.escapeHtml(titleLabel)}</div>
          <div style="background:#e0f2fe; color:#0369a1; padding:3px 10px; border-radius:16px; font-size:12px; font-weight:800; display:inline-block;">الكود: ${window.escapeHtml(u.member_code || 'HF-STAFF')}</div>
          <div style="font-size:11px; color:#475569; margin-top:6px;">هاتف: ${window.escapeHtml(u.phone || '')}</div>
        </div>
        <div style="background:#fef3c7; color:#78350f; padding:7px; font-size:11px; font-weight:800;">بطاقة تعريف رسمية للعمل الميداني</div>
      </div><script>window.onload=function(){window.print();};<\/script></body></html>`;
    openPrintWindowWithHtml(cardHtml);
  };

  
  window.adminToggleUserStatus = async function(userId, nextStatus) {
    if (!window.supabaseClient) return;
    const { error } = await window.supabaseClient.from('users_profiles').update({ account_status: nextStatus }).eq('id', userId);
    if (error) return alert('❌ تعذر تحديث حالة العضو: ' + error.message);
    await window.renderAdminMembersSection();
  };

     window.adminDeleteUserAccount = async function(userId, fullName) {
    if (!confirm(`⚠️ هل أنت متأكد من حذف حساب (${fullName}) نهائياً؟`)) return;
    const { error } = await window.supabaseClient.from('users_profiles').delete().eq('id', userId);
    if (error) return alert('❌ تعذر حذف الحساب: ' + error.message);
    alert('✅ تم حذف الحساب بنجاح.');
    window.renderAdminMembersSection();
  };

    window.adminViewMemberAssignedCases = function(memberEmail, memberName) {
    const cases = (window.ALL_ADMIN_CASES || []).filter(c =>
      String(c.assigned_to_email || '').toLowerCase() === String(memberEmail || '').toLowerCase()
    );
    const modal = document.getElementById('policy-modal');
    const body = document.getElementById('policy-modal-body');
    if (!modal || !body) return;

    if (cases.length === 0) {
      body.innerHTML = `<h4 style="color:#064e3b;">📁 الحالات المسندة إلى (${window.escapeHtml(memberName)})</h4><p>لا توجد حالات مسندة لهذا العضو حالياً. يمكنك إسناد الحالات له من تبويب (📋 الحالات).</p>`;
    } else {
      body.innerHTML = `
        <h4 style="color:#064e3b; margin-bottom:10px;">📁 الحالات المسندة إلى (${window.escapeHtml(memberName)}) — العدد: ${cases.length}</h4>
        <div style="overflow-x:auto;">
          <table>
            <thead><tr><th>الكود</th><th>اسم الحالة</th><th>القرية</th><th>نوع التدخل</th><th>الحالة</th></tr></thead>
            <tbody>
              ${cases.map(c => `<tr><td><strong>${window.escapeHtml(c.tracking_code)}</strong></td><td>${window.escapeHtml(c.applicant_name || '')}</td><td>${window.escapeHtml(c.village_hamlet || '')}</td><td>${window.escapeHtml(c.intervention_type || '')}</td><td>${window.escapeHtml(c.status || '')}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    }
    modal.classList.remove('hidden');
  };

  window.adminNotifyMemberJoin = function(userId) {
    const u = (window.ALL_ADMIN_USERS || []).find(x => String(x.id) === String(userId));
    if (!u) return;
    const msg =
      `مؤسسة الحافظ للتنمية والخدمات\n` +
      `مرحباً أ/ ${u.full_name || 'عضو المؤسسة'}\n` +
      `نرحب بانضمامكم إلى فريق العمل بمؤسسة الحافظ للتنمية والخدمات.\n` +
      `البريد الإلكتروني المسجل: ${u.email || '-'}\n` +
      `حالة الحساب: ${u.account_status === 'active' ? 'نشط' : 'قيد المراجعة'}`;

    showQuickMessageSendModal({
      title: `إشعار انضمام — ${u.full_name || u.email}`,
      phone: u.phone || '',
      email: u.email || '',
      subject: 'إشعار انضمام - مؤسسة الحافظ للتنمية والخدمات',
      defaultMessage: msg
    });
  };

      window.renderAdminAnnouncementsSection = async function() {
    const box = document.getElementById('admin-tab-announcements');
    if (!box) return;
    const { data } = await window.supabaseClient.from('announcements').select('*').order('created_at', { ascending: false });
    window.ALL_ADMIN_ANNOUNCEMENTS = data || [];

    box.innerHTML = `
      <div style="background:var(--bg-color); padding:12px; border-radius:8px; border:1px solid var(--border); margin-bottom:12px;">
        <h4 style="margin:0 0 8px; color:var(--primary-dark);">📢 إضافة أو تعديل منحة / إعلان</h4>
        <input type="hidden" id="edit-ann-id" value="">
        <input id="ann-title" placeholder="عنوان المنحة أو الإعلان *">
        <textarea id="ann-body" rows="2" placeholder="تفاصيل المنحة وشروط التقديم *"></textarea>
        <div class="grid-2" style="margin-bottom:8px;">
          <div>
            <label style="font-size:12px; font-weight:700;">📷 اختر صورة للإعلان (تظهر مصغرة للتأكيد):</label>
            <div style="display:flex; align-items:center; gap:8px; margin-top:4px;">
              <input type="file" id="ann-img-file" accept="image/*" onchange="previewAndCompressImage(this, 'prev-ann-img')" style="margin:0; flex:1;">
              <img id="prev-ann-img" class="hidden" style="width:48px; height:48px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;">
            </div>
          </div>
          <div>
            <label style="font-size:12px; font-weight:700;">أو رابط صورة مباشر (اختياري):</label>
            <input id="ann-img" placeholder="https://..." style="margin:4px 0 0;">
          </div>
        </div>
        <div style="display:flex; gap:8px;">
          <button type="button" id="btn-publish-ann" onclick="adminSaveOrAddAnnouncement()" class="action-btn">🚀 نشر / حفظ الإعلان</button>
          <button type="button" onclick="document.getElementById('edit-ann-id').value=''; document.getElementById('ann-title').value=''; document.getElementById('ann-body').value='';" class="nav-btn">➕ جديد</button>
        </div>
      </div>
      <div class="grid-2">
        ${window.ALL_ADMIN_ANNOUNCEMENTS.map(item => {
          const imgUrl = window.normalizeDriveImageUrl ? window.normalizeDriveImageUrl(item.image_url) : item.image_url;
          return `
            <div style="background:#fff; color:#0f172a; border:1px solid #cbd5e1; padding:12px; border-radius:8px;">
              ${imgUrl && imgUrl !== 'logo.jpg' ? `<img src="${escapeAttr(imgUrl)}" style="width:100%; height:150px; object-fit:cover; border-radius:6px; margin-bottom:8px;" onerror="this.style.display='none'">` : ''}
              <strong>${window.escapeHtml(item.title || '')}</strong>
              <p style="font-size:12px; margin:6px 0;">${window.escapeHtml(item.description || item.body || '')}</p>
              <div style="display:flex; gap:6px;">
                <button type="button" onclick="adminEditAnnouncement('${escapeAttr(item.id)}')" class="nav-btn btn-gold" style="font-size:11px; padding:4px 8px;">✏️ تعديل</button>
                <button type="button" onclick="adminDeleteAnnouncement('${escapeAttr(item.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; font-size:11px; padding:4px 8px;">🗑️ حذف</button>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  };

  window.adminEditAnnouncement = function(id) {
    const it = (window.ALL_ADMIN_ANNOUNCEMENTS || []).find(x => String(x.id) === String(id));
    if (!it) return;
    document.getElementById('edit-ann-id').value = it.id;
    document.getElementById('ann-title').value = it.title || '';
    document.getElementById('ann-body').value = it.description || it.body || '';
    document.getElementById('ann-img').value = it.image_url || '';
    const prev = document.getElementById('prev-ann-img');
    if (prev && it.image_url) { prev.src = window.normalizeDriveImageUrl(it.image_url); prev.classList.remove('hidden'); }
    document.getElementById('ann-title').focus();
  };

  window.adminSaveOrAddAnnouncement = async function() {
    const editId = (document.getElementById('edit-ann-id')?.value || '').trim();
    const title = (document.getElementById('ann-title')?.value || '').trim();
    const description = (document.getElementById('ann-body')?.value || '').trim();
    const rawFile = document.getElementById('ann-img-file')?.files?.item(0);
    let image_url = (document.getElementById('ann-img')?.value || '').trim();

    if (!title) return alert('⚠️ اكتب عنوان المنحة أو الإعلان.');
    const btn = document.getElementById('btn-publish-ann');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ ضغط الصورة والحفظ...'; }

    try {
      if (rawFile && typeof window.uploadPublicDisplayImage === 'function') {
        image_url = await window.uploadPublicDisplayImage(rawFile, 'announcements');
      }
      const payload = { title, description, is_active: true };
      if (image_url) payload.image_url = image_url;

      const { error } = editId
        ? await window.supabaseClient.from('announcements').update(payload).eq('id', editId)
        : await window.supabaseClient.from('announcements').insert([payload]);
      if (error) throw error;

      alert(editId ? '✅ تم تعديل الإعلان بنجاح.' : '✅ تم نشر الإعلان بنجاح.');
      window.renderAdminAnnouncementsSection();
    } catch (err) {
      alert('❌ تعذر الحفظ: ' + (err.message || err));
      if (btn) { btn.disabled = false; btn.textContent = '🚀 نشر / حفظ الإعلان'; }
    }
  };
    window.adminDeleteAnnouncement = async function(id) {
    if (!confirm('هل أنت متأكد من حذف هذا الإعلان نهائياً؟')) return;
    const { error } = await window.supabaseClient.from('announcements').delete().eq('id', id);
    if (error) return alert('❌ تعذر حذف الإعلان: ' + error.message);
    window.renderAdminAnnouncementsSection();
  };

        window.renderAdminAchievementsSection = async function() {
    const box = document.getElementById('admin-tab-achievements');
    if (!box) return;
    const cfg = typeof window.getFoundationSettings === 'function' ? await window.getFoundationSettings() : {};
    const { data } = await window.supabaseClient.from('achievements').select('*').order('created_at', { ascending: false });
    window.ALL_ADMIN_ACHIEVEMENTS = data || [];
              const impactCats = (window.IMPACT_CATEGORIES_LIST && window.IMPACT_CATEGORIES_LIST.length > 0) ? window.IMPACT_CATEGORIES_LIST : [
      { key: 'food', label: 'حقائب وكراتين غذائية', aidMatch: 'غذائ', icon: '🧺', defPrev: '+450' },
      { key: 'orphans', label: 'كفالة أيتام وأرامل', aidMatch: 'كفال', icon: '🤝', defPrev: '+85' },
      { key: 'loans', label: 'مشروعات وقرض حسن', aidMatch: 'مشروع', icon: '💼', defPrev: '+32' },
      { key: 'medical', label: 'قوافل وعلاج وعمليات', aidMatch: 'علاج', icon: '🏥', defPrev: '+120' },
      { key: 'water_roof', label: 'وصلات مياه وتسقيف منازل', aidMatch: 'مياه', icon: '🏠', defPrev: '+28' },
      { key: 'brides', label: 'تجهيز عرائس', aidMatch: 'عرائس', icon: '💍', defPrev: '+19' },
      { key: 'education', label: 'دعم تعليم وطلاب', aidMatch: 'تعليم', icon: '📚', defPrev: '+140' },
      { key: 'blankets_cash', label: 'دعم نقدي وبطاطين شتاء', aidMatch: 'نقد', icon: '💚', defPrev: '+212' }
    ];
    window.IMPACT_CATEGORIES_LIST = impactCats;
          
        box.innerHTML = `
      <div style="background:#ecfdf5; padding:12px; border-radius:8px; border:1px solid #a7f3d0; margin-bottom:14px; color:#0f172a;">
        <h4 style="margin:0 0 8px; color:#064e3b;">📊 إدارة أرقام الأثر الميداني (عام 2025/2026 + العام الحالي المباشر)</h4>
        <p style="font-size:12px; margin:0 0 8px;">عدّل أرقام العام السابق، وأضف أي رصيد إضافي للعام الحالي ليُجمع تلقائياً مع الحالات المعتمدة في الموقع:</p>
        <div style="overflow-x:auto;">
          <table>
            <thead><tr><th>نوع المساعدة</th><th>أرشيف عام 2025/2026</th><th>رصيد إضافي للعام الحالي (يُجمع مع الموقع)</th></tr></thead>
            <tbody>
              ${(window.IMPACT_CATEGORIES_LIST || []).map(c => {
                const savedImpact = (cfg.impact_stats_json && typeof cfg.impact_stats_json === 'object') ? cfg.impact_stats_json : {};
                const prevVal = (savedImpact.prev_2025_2026 && savedImpact.prev_2025_2026[c.key] !== undefined) ? savedImpact.prev_2025_2026[c.key] : c.defPrev;
                const currVal = (savedImpact.curr_base && savedImpact.curr_base[c.key] !== undefined) ? savedImpact.curr_base[c.key] : 0;
                return `
                <tr>
                  <td><strong>${c.icon} ${c.label}</strong></td>
                  <td><input id="imp-prev-${c.key}" value="${escapeAttr(prevVal)}" style="margin:0; padding:4px 8px;"></td>
                  <td><input id="imp-curr-${c.key}" type="number" min="0" value="${escapeAttr(currVal)}" style="margin:0; padding:4px 8px;"></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        <button type="button" onclick="adminSaveSiteStats()" class="action-btn" style="margin-top:8px;">💾 حفظ أرقام العامين</button>
      </div>

      <div style="background:var(--bg-color); padding:12px; border-radius:8px; border:1px solid var(--border); margin-bottom:12px;">
        <h4 style="margin:0 0 8px; color:var(--primary-dark);">🏆 إضافة أو تعديل إنجاز في المعرض</h4>
        <input type="hidden" id="edit-ach-id" value="">
        <input id="ach-title" placeholder="عنوان الإنجاز أو القافلة *">
        <textarea id="ach-desc" rows="2" placeholder="التفاصيل والقرى المستفيدة *"></textarea>
        <div class="grid-2" style="margin-bottom:8px;">
          <div>
            <label style="font-size:12px; font-weight:700;">📷 اختر صورة من جهازك (تظهر مصغرة للتأكيد):</label>
            <div style="display:flex; align-items:center; gap:8px; margin-top:4px;">
              <input type="file" id="ach-img-file" accept="image/*" onchange="previewAndCompressImage(this, 'prev-ach-img')" style="margin:0; flex:1;">
              <img id="prev-ach-img" class="hidden" style="width:48px; height:48px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;">
            </div>
          </div>
          <div>
            <label style="font-size:12px; font-weight:700;">أو ضع رابط صورة مباشر (اختياري):</label>
            <input id="ach-img" placeholder="https://..." style="margin:4px 0 0;">
          </div>
        </div>
        <div style="display:flex; gap:8px;">
          <button type="button" id="btn-publish-ach" onclick="adminSaveOrAddAchievement()" class="action-btn">🚀 نشر / حفظ الإنجاز</button>
          <button type="button" onclick="document.getElementById('edit-ach-id').value=''; document.getElementById('ach-title').value=''; document.getElementById('ach-desc').value='';" class="nav-btn">➕ جديد</button>
        </div>
      </div>
      <div class="grid-2">
        ${window.ALL_ADMIN_ACHIEVEMENTS.map(item => {
          const imgUrl = window.normalizeDriveImageUrl ? window.normalizeDriveImageUrl(item.image_url) : item.image_url;
          return `
            <div style="background:#fff; color:#0f172a; border:1px solid #cbd5e1; padding:12px; border-radius:8px;">
              ${imgUrl && imgUrl !== 'logo.jpg' ? `<img src="${escapeAttr(imgUrl)}" style="width:100%; height:150px; object-fit:cover; border-radius:6px; margin-bottom:8px;" onerror="this.style.display='none'">` : ''}
              <strong>${window.escapeHtml(item.title)}</strong>
              <p style="font-size:12px; margin:6px 0;">${window.escapeHtml(item.description || '')}</p>
              <div style="display:flex; gap:6px;">
                <button type="button" onclick="adminEditAchievement('${escapeAttr(item.id)}')" class="nav-btn btn-gold" style="font-size:11px; padding:4px 8px;">✏️ تعديل</button>
                <button type="button" onclick="adminDeleteAchievement('${escapeAttr(item.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; font-size:11px; padding:4px 8px;">🗑️ حذف</button>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  };

  window.adminEditAchievement = function(id) {
    const it = (window.ALL_ADMIN_ACHIEVEMENTS || []).find(x => String(x.id) === String(id));
    if (!it) return;
    document.getElementById('edit-ach-id').value = it.id;
    document.getElementById('ach-title').value = it.title || '';
    document.getElementById('ach-desc').value = it.description || '';
    document.getElementById('ach-img').value = it.image_url || '';
    const prev = document.getElementById('prev-ach-img');
    if (prev && it.image_url) { prev.src = window.normalizeDriveImageUrl(it.image_url); prev.classList.remove('hidden'); }
    document.getElementById('ach-title').focus();
  };

  window.adminSaveOrAddAchievement = async function() {
    const editId = (document.getElementById('edit-ach-id')?.value || '').trim();
    const title = (document.getElementById('ach-title')?.value || '').trim();
    const description = (document.getElementById('ach-desc')?.value || '').trim();
    const rawFile = document.getElementById('ach-img-file')?.files?.item(0);
    let image_url = (document.getElementById('ach-img')?.value || '').trim();

    if (!title) return alert('⚠️ اكتب عنوان الإنجاز.');
    const btn = document.getElementById('btn-publish-ach');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ ضغط الصورة والحفظ...'; }

    try {
      if (rawFile && typeof window.uploadPublicDisplayImage === 'function') {
        image_url = await window.uploadPublicDisplayImage(rawFile, 'achievements');
      }
      if (!image_url) image_url = 'logo.jpg';

      const { error } = editId
        ? await window.supabaseClient.from('achievements').update({ title, description, image_url }).eq('id', editId)
        : await window.supabaseClient.from('achievements').insert([{ title, description, image_url }]);
      if (error) throw error;

      alert(editId ? '✅ تم تعديل الإنجاز بنجاح.' : '✅ تم نشر الإنجاز وصورته بنجاح.');
      window.renderAdminAchievementsSection();
    } catch (err) {
      alert('❌ تعذر الحفظ: ' + (err.message || err));
      if (btn) { btn.disabled = false; btn.textContent = '🚀 نشر / حفظ الإنجاز'; }
    }
  };
  window.adminDeleteAchievement = async function(id) {
    if (!confirm('حذف هذا الإنجاز؟')) return;
    const { error } = await window.supabaseClient.from('achievements').delete().eq('id', id);
    if (error) return alert('❌ تعذر حذف الإنجاز: ' + error.message);
    window.renderAdminAchievementsSection();
  };
     window.adminSaveSiteStats = async function() {
    const prev_2025_2026 = {};
    const curr_base = {};
    (window.IMPACT_CATEGORIES_LIST || []).forEach(c => {
      prev_2025_2026[c.key] = (document.getElementById('imp-prev-' + c.key)?.value || c.defPrev).trim();
      curr_base[c.key] = Number(document.getElementById('imp-curr-' + c.key)?.value || 0);
    });
    const patch = { id: 1, impact_stats_json: { prev_2025_2026, curr_base } };
    const { error } = await window.supabaseClient.from('site_settings').upsert([patch], { onConflict: 'id' });
    if (error) return alert('❌ تعذر حفظ الأرقام: ' + error.message);
    if (window.SITE_CONFIG_CACHE) window.SITE_CONFIG_CACHE.impact_stats_json = patch.impact_stats_json;
    if (typeof window.renderHomeImpactBoards === 'function') window.renderHomeImpactBoards(window.SITE_CONFIG_CACHE);
    if (typeof window.logAdminAudit === 'function') await window.logAdminAudit('تعديل أرقام الأثر الميداني', 'تحديث أرقام 2025/2026 والعام الحالي');
    alert('✅ تم حفظ أرقام الأثر الميداني لعام 2025/2026 والعام الحالي بنجاح!');
  };

  window.renderAdminGrievancesSection = async function() {
    const box = document.getElementById('admin-tab-grievances');
    if (!box) return;
    const { data } = await window.supabaseClient
      .from('grievances')
      .select('*')
      .order('created_at', { ascending: false });
    const list = data || [];
    window.ALL_ADMIN_GRIEVANCES = list;
    window.refreshAdminSummaryCards();

    const assignees = (window.ALL_ADMIN_USERS || []).filter(u =>
      u.account_status === 'active' && !['donor', 'partner'].includes(u.role)
    );
    const assigneeOpts = `<option value="">-- اختر باحثاً أو عضواً --</option>` +
      assignees.map(u => {
        const label = `${u.full_name || u.email} (${u.role || 'عضو'})`;
        return `<option value="${escapeAttr(u.email)}">${window.escapeHtml(label)}</option>`;
      }).join('');

    box.innerHTML = list.length === 0 ? '<p>لا توجد تظلمات مسجلة.</p>' : `
      <table>
        <thead>
          <tr>
            <th>الكود</th>
            <th>الاسم والهاتف</th>
            <th>النوع والتفاصيل</th>
            <th>الحالة والإجراءات</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(g => {
            const st = g.status || 'جديد';
            const assignedLabel = g.assigned_to_name || g.assigned_to_email || '';
            const replyHtml = g.reply_note
              ? `<div style="margin-top:4px; font-size:11px; color:#0f766e;"><strong>الرد:</strong> ${window.escapeHtml(g.reply_note)}</div>`
              : '';
            return `<tr>
              <td><strong>${window.escapeHtml(g.tracking_code)}</strong></td>
              <td>${window.escapeHtml(g.full_name)}<br><small>${window.escapeHtml(g.phone)}</small></td>
              <td>
                <strong>${window.escapeHtml(g.grievance_type)}</strong><br>
                ${window.escapeHtml(g.message_body)}
                ${replyHtml}
              </td>
              <td>
                <div style="margin-bottom:6px; font-size:12px; font-weight:700;">
                  الحالة: <span style="color:#0f766e;">${window.escapeHtml(st)}</span>
                  ${assignedLabel ? `<div style="font-size:11px; color:#1e3a8a;">مسند إلى: ${window.escapeHtml(assignedLabel)}</div>` : ''}
                </div>
                <div style="display:flex; gap:5px; flex-wrap:wrap;">
                  <button type="button" onclick="adminSetGrievanceStatus('${escapeAttr(g.id)}', 'جار المراجعة')" class="nav-btn" style="background:#d97706; color:#fff; padding:4px 7px; font-size:11px;">جار المراجعة</button>
                  <button type="button" onclick="adminSetGrievanceStatus('${escapeAttr(g.id)}', 'تم الرد')" class="nav-btn" style="background:#15803d; color:#fff; padding:4px 7px; font-size:11px;">تم الرد</button>
                  <button type="button" onclick="toggleGrievanceAssignPanel('${escapeAttr(g.id)}')" class="nav-btn" style="background:#1d4ed8; color:#fff; padding:4px 7px; font-size:11px;">إسناد لباحث أو عضو</button>
                  <button type="button" onclick="adminDeleteGrievance('${escapeAttr(g.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; padding:4px 7px; font-size:11px;">حذف</button>
                </div>
                <div id="grv-assign-panel-${escapeAttr(g.id)}" style="display:none; margin-top:6px; gap:5px; align-items:center; flex-wrap:wrap;">
                  <select id="grv-assignee-sel-${escapeAttr(g.id)}" style="margin:0; padding:3px 6px; font-size:11px;">${assigneeOpts}</select>
                  <button type="button" onclick="adminAssignGrievance('${escapeAttr(g.id)}')" class="nav-btn" style="background:#0f766e; color:#fff; padding:4px 8px; font-size:11px;">تأكيد الإسناد</button>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  };

  window.toggleGrievanceAssignPanel = function(id) {
    const el = document.getElementById(`grv-assign-panel-${id}`);
    if (!el) return;
    el.style.display = el.style.display === 'none' || !el.style.display ? 'flex' : 'none';
  };

  window.adminSetGrievanceStatus = async function(id, newStatus) {
    const gItem = (window.ALL_ADMIN_GRIEVANCES || []).find(x => String(x.id) === String(id));
    let replyNote = '';
    if (newStatus === 'تم الرد') {
      const entered = prompt('اكتب نص الرد على التظلم (اختياري):', '');
      if (entered === null) return;
      replyNote = entered.trim();
    }

    const patch = { status: newStatus };
    if (replyNote) patch.reply_note = replyNote;

    const { error } = await window.supabaseClient.from('grievances').update(patch).eq('id', id);
    if (error) {
      const fallback = await window.supabaseClient.from('grievances').update({ status: newStatus }).eq('id', id);
      if (fallback.error) return alert('❌ تعذر تحديث حالة التظلم: ' + fallback.error.message);
    }

    await window.renderAdminGrievancesSection();

    const msg = await buildStatusChangeNotificationMessage({
      recipientName: gItem?.full_name || 'صاحب التظلم',
      code: gItem?.tracking_code || '',
      entityLabel: 'التظلم',
      statusLabel: newStatus,
      replyNote
    });

    showQuickMessageSendModal({
      title: `تم تحديث حالة التظلم (${gItem?.tracking_code || ''}) إلى: ${newStatus}`,
      phone: gItem?.phone || '',
      email: gItem?.email || '',
      subject: `تحديث حالة التظلم رقم (${gItem?.tracking_code || ''}) - مؤسسة الحافظ`,
      defaultMessage: msg
    });
  };

  window.adminAssignGrievance = async function(id) {
    const gItem = (window.ALL_ADMIN_GRIEVANCES || []).find(x => String(x.id) === String(id));
    const sel = document.getElementById(`grv-assignee-sel-${id}`);
    const email = (sel?.value || '').trim();
    const name = sel?.options[sel.selectedIndex]?.text || '';
    if (!email) return alert('⚠️ اختر باحثاً أو عضواً من القائمة أولاً.');

    const patch = { status: 'جار المراجعة', assigned_to_email: email, assigned_to_name: name };
    const { error } = await window.supabaseClient.from('grievances').update(patch).eq('id', id);
    if (error) {
      const fallback = await window.supabaseClient.from('grievances').update({ status: 'جار المراجعة' }).eq('id', id);
      if (fallback.error) return alert('❌ تعذر إسناد التظلم: ' + fallback.error.message);
    }

    await window.renderAdminGrievancesSection();

    const msg = await buildStatusChangeNotificationMessage({
      recipientName: gItem?.full_name || 'صاحب التظلم',
      code: gItem?.tracking_code || '',
      entityLabel: 'التظلم',
      statusLabel: `جار المراجعة (مسند إلى: ${name})`
    });

    showQuickMessageSendModal({
      title: `تم إسناد التظلم (${gItem?.tracking_code || ''}) وتحديث حالته`,
      phone: gItem?.phone || '',
      email: gItem?.email || '',
      subject: `متابعة التظلم رقم (${gItem?.tracking_code || ''}) - مؤسسة الحافظ`,
      defaultMessage: msg
    });
  };

  window.adminDeleteGrievance = async function(id) {
    if (!confirm('هل أنت متأكد من حذف هذا التظلم؟')) return;
    const { error } = await window.supabaseClient.from('grievances').delete().eq('id', id);
    if (error) return alert('❌ تعذر حذف التظلم: ' + error.message);
    window.renderAdminGrievancesSection();
  };

  function readLocalOfficialDocs() {
    try {
      const raw = localStorage.getItem(LOCAL_DOCS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeLocalOfficialDocs(list) {
    try {
      localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(list || []));
    } catch (_) {}
  }

  window.loadOfficialDocumentsList = async function() {
    let dbDocs = [];
    if (window.supabaseClient) {
      const { data, error } = await window.supabaseClient
        .from('official_documents')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        dbDocs = data;
      }
    }
    const localDocs = readLocalOfficialDocs();
    const map = new Map();
    [...dbDocs, ...localDocs].forEach(d => {
      if (d && d.doc_number) map.set(d.doc_number, d);
    });
    const merged = Array.from(map.values()).sort((a, b) =>
      String(b.created_at || b.doc_number || '').localeCompare(String(a.created_at || a.doc_number || ''))
    );
    window.ALL_OFFICIAL_DOCS = merged;
    return merged;
  };

  window.generateNextOfficialDocNumber = function(docType) {
    const prefixMap = {
      outgoing: 'OUT',
      incoming: 'IN',
      warehouse_issue: 'ISS',
      warehouse_deposit: 'DEP',
      board: 'BRD',
      delegation: 'DLG',
      letter: 'LTR',
      cash_receipt: 'CSH',
      field_inspection: 'INSP',
      custody_handover: 'CST',
      stocktake: 'STK',
       stocktake: 'STK',
      purchase: 'PUR',
      valuation: 'VAL',
      exec_committee: 'EXC',
      disposal: 'DSP',
      payment_voucher: 'PAY',
      tender: 'TND'

    };
    const prefix = prefixMap[docType] || 'DOC';
    const year = new Date().getFullYear();
    const fullPrefix = `${prefix}-${year}-`;

    let maxSeq = 0;
    (window.ALL_OFFICIAL_DOCS || []).forEach(d => {
      const num = String(d.doc_number || '');
      if (num.startsWith(fullPrefix)) {
        const tail = parseInt(num.slice(fullPrefix.length), 10);
        if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
      }
    });

    const nextSeq = String(maxSeq + 1).padStart(4, '0');
    return `${fullPrefix}${nextSeq}`;
  };

  window.saveOfficialDocumentRecord = async function(docType, docNumber, docDate, titleOrParty, payload) {
    const cleanNumber = String(docNumber || '').trim() || window.generateNextOfficialDocNumber(docType);
    const cleanDate = String(docDate || '').trim() || new Date().toISOString().slice(0, 10);
    const cleanTitle = String(titleOrParty || '').trim();
    const cleanPayload = (payload && typeof payload === 'object') ? { ...payload } : {};

    const record = {
      doc_type: docType,
      doc_code: cleanNumber,
      doc_number: cleanNumber,
      doc_title: cleanTitle,
      title_or_party: cleanTitle,
      doc_date: cleanDate,
      payload: cleanPayload,
      created_by: (window.currentUser && (window.currentUser.name || window.currentUser.full_name || window.currentUser.email)) || 'admin',
      created_at: new Date().toISOString()
    };

    const localList = readLocalOfficialDocs();
    const idx = localList.findIndex(x => (x.doc_number === cleanNumber || x.doc_code === cleanNumber));
    const savedLocal = { ...record, id: idx >= 0 ? localList[idx].id : undefined };
    if (idx >= 0) localList[idx] = savedLocal;
    else localList.unshift(savedLocal);
    writeLocalOfficialDocs(localList);

    if (window.supabaseClient) {
      const { error } = await window.supabaseClient
        .from('official_documents')
        .upsert([record], { onConflict: 'doc_number' });
      if (error && !String(error.message || '').includes('does not exist')) {
        console.warn('official_documents upsert warning:', error.message);
      }
    }

    await window.loadOfficialDocumentsList();
    window.renderOfficialDocsArchiveTable();
    return savedLocal;
  };

  window.deleteOfficialDocumentRecord = async function(docNumber) {
    if (!confirm(`هل أنت متأكد من حذف المستند رقم (${docNumber}) من السجل؟`)) return;
    const filteredLocal = readLocalOfficialDocs().filter(x => x.doc_number !== docNumber);
    writeLocalOfficialDocs(filteredLocal);

    if (window.supabaseClient) {
      await window.supabaseClient.from('official_documents').delete().eq('doc_number', docNumber);
    }
    await window.loadOfficialDocumentsList();
    window.renderOfficialDocsArchiveTable();
  };

  function getDocTypeLabel(type) {
    const labels = {
      outgoing: '📤 صادر',
      incoming: '📥 وارد',
      warehouse_issue: '📦 إيصال صرف مخزني',
      warehouse_deposit: '📥 إيصال إيداع مخزني',
      board: '📋 محضر مجلس الأمناء',
      delegation: '📄 تفويض رسمي',
      letter: '✉️ خطاب رسمي',
      cash_receipt: '🧾 إيصال استلام نقدي / تبرع مالي',
      field_inspection: '📝 محضر معاينة / بحث اجتماعي ميداني',
      custody_handover: '📑 محضر تسليم واستلام عهدة / مساعدات',
      stocktake: '📊 محضر جرد مخزني / تسوية عهدة',
      stocktake: '📊 محضر جرد مخزني / تسوية عهدة',
      purchase: '🛒 محضر شراء رسمي (لجنة المشتريات)',
      valuation: '⚖️ محضر تثمين وتقييم عيني',
      exec_committee: '🏛️ محضر اجتماع اللجنة التنفيذية',
      disposal: '🗑️ محضر إعدام / تكهين أصناف تالفة',
      payment_voucher: '💸 إذن / سند صرف نقدي',
      tender: '📑 محضر فتح مظاريف وترسية'

    };
    return labels[type] || type;
  }

  window.renderOfficialDocsArchiveTable = function() {
    const wrap = document.getElementById('official-docs-archive-wrap');
    if (!wrap) return;
    const filterType = document.getElementById('doc-archive-filter')?.value || '';
    const q = (document.getElementById('doc-archive-search')?.value || '').trim().toLowerCase();

    const list = (window.ALL_OFFICIAL_DOCS || []).filter(d => {
      if (filterType && d.doc_type !== filterType) return false;
      if (q) {
        const hay = `${d.doc_number || ''} ${d.title_or_party || ''} ${d.doc_date || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (list.length === 0) {
      wrap.innerHTML = '<p style="text-align:center; padding:10px; color:#64748b; font-size:12px;">لا توجد مستندات محفوظة مطابقة للبحث.</p>';
      return;
    }

    wrap.innerHTML = `
      <table>
        <thead>
          <tr><th>الرقم التسلسلي</th><th>النوع</th><th>التاريخ</th><th>الجهة / الموضوع</th><th class="no-print">إجراءات</th></tr>
        </thead>
        <tbody>
          ${list.map(d => `
            <tr>
              <td><strong>${window.escapeHtml(d.doc_number)}</strong></td>
              <td>${window.escapeHtml(getDocTypeLabel(d.doc_type))}</td>
              <td>${window.escapeHtml(d.doc_date || '-')}</td>
              <td>${window.escapeHtml(d.title_or_party || '-')}</td>
              <td class="no-print" style="display:flex; gap:4px; flex-wrap:wrap;">
                <button type="button" onclick="reprintSavedOfficialDoc('${escapeAttr(d.doc_number)}')" class="nav-btn btn-gold" style="padding:3px 7px; font-size:11px;">🖨️ طباعة</button>
                <button type="button" onclick="deleteOfficialDocumentRecord('${escapeAttr(d.doc_number)}')" class="nav-btn" style="background:#dc2626; color:#fff; padding:3px 7px; font-size:11px;">🗑️</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  };

  window.reprintSavedOfficialDoc = async function(docNumber) {
    const doc = (window.ALL_OFFICIAL_DOCS || []).find(x => x.doc_number === docNumber);
    if (!doc) return alert('⚠️ لم يتم العثور على المستند.');
    const cfg = await window.getFoundationSettings();
    const p = doc.payload || {};

    let bodyHtml = '';
    if (doc.doc_type === 'outgoing') {
      bodyHtml = `
        <h3 style="text-align:center; text-decoration:underline; margin:8px 0 14px;">خطاب صادر رسمي</h3>
        <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:10px;">
          <div><strong>رقم الصادر:</strong> ${window.escapeHtml(doc.doc_number)}</div>
          <div><strong>التاريخ:</strong> ${window.escapeHtml(doc.doc_date || '')}</div>
        </div>
        <p style="font-size:13px; line-height:2;">
          <strong>الجهة المرسل إليها:</strong> ${window.escapeHtml(p.to_party || '')}<br>
          <strong>الموضوع:</strong> ${window.escapeHtml(p.subject || '')}<br>
          <strong>المرفقات:</strong> ${window.escapeHtml(p.attachments || 'لا يوجد')}
        </p>
        <p style="text-align:center; font-weight:700;">تحية طيبة وبعد،،،</p>
        <div style="font-size:14px; line-height:2.1; white-space:pre-line; border:1px dashed #cbd5e1; padding:12px; border-radius:6px;">${window.escapeHtml(p.body || '')}</div>
        <p style="text-align:center; font-weight:700; margin-top:18px;">وتفضلوا بقبول فائق الاحترام والتقدير،،،</p>
        <div style="text-align:left; font-weight:700; margin-top:20px; padding-left:24px;">رئيس مجلس الأمناء</div>`;
    } else if (doc.doc_type === 'incoming') {
      bodyHtml = `
        <h3 style="text-align:center; text-decoration:underline; margin:8px 0 14px;">إفادة قيد مستند وارد</h3>
        <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:10px;">
          <div><strong>رقم قيد الوارد:</strong> ${window.escapeHtml(doc.doc_number)}</div>
          <div><strong>تاريخ الورود:</strong> ${window.escapeHtml(doc.doc_date || '')}</div>
        </div>
        <p style="font-size:13px; line-height:2.1;">
          <strong>الجهة الوارد منها:</strong> ${window.escapeHtml(p.from_party || '')}<br>
          <strong>رقم وتاريخ خطاب الجهة:</strong> ${window.escapeHtml(p.ref_no_date || '-')}<br>
          <strong>الموضوع:</strong> ${window.escapeHtml(p.subject || '')}<br>
          <strong>المرفقات:</strong> ${window.escapeHtml(p.attachments || '-')}<br>
          <strong>التوجيه الإداري:</strong> ${window.escapeHtml(p.directive || '-')}
        </p>
        <div style="display:flex; justify-content:space-between; margin-top:30px; font-weight:700; font-size:13px;">
          <span>موظف القيد والأرشيف</span><span>اعتماد رئيس مجلس الأمناء</span>
        </div>`;
    } else if (doc.doc_type === 'warehouse_issue' || doc.doc_type === 'warehouse_deposit') {
      const isIssue = doc.doc_type === 'warehouse_issue';
      const items = Array.isArray(p.items) ? p.items : [];
      const rowsHtml = items.map((it, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${window.escapeHtml(it.name || '')}</td>
          <td>${window.escapeHtml(it.unit || 'وحدة')}</td>
          <td>${window.escapeHtml(it.qty || '')}</td>
          <td>${window.escapeHtml(it.notes || '')}</td>
        </tr>`).join('');
      bodyHtml = `
        <h3 style="text-align:center; text-decoration:underline; margin:8px 0 14px;">${isIssue ? 'إيصال / إذن صرف مخزني' : 'إيصال / إذن إيداع واستلام مخزني'}</h3>
        <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:10px;">
          <div><strong>رقم الإيصال:</strong> ${window.escapeHtml(doc.doc_number)}</div>
          <div><strong>التاريخ:</strong> ${window.escapeHtml(doc.doc_date || '')}</div>
        </div>
        <p style="font-size:13px; line-height:2;">
          <strong>${isIssue ? 'المستلم / الجهة المستفيدة:' : 'المودِع / مصدر الإيداع:'}</strong> ${window.escapeHtml(p.party_name || '')}<br>
          <strong>البيان / الغرض:</strong> ${window.escapeHtml(p.purpose || '-')}
        </p>
        <table>
          <thead><tr><th>م</th><th>الصنف / البيان</th><th>الوحدة</th><th>الكمية</th><th>ملاحظات</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div style="display:flex; justify-content:space-between; margin-top:28px; font-weight:700; font-size:13px;">
          <div>${isIssue ? 'توقيع المستلم:' : 'توقيع المودِع / المورِّد:'}<br><br>......................</div>
          <div>أمين المخزن:<br><br>......................</div>
          <div>يعتمد / رئيس مجلس الأمناء:<br><br>......................</div>
        </div>`;
    } else if (p.printableHtml) {
      bodyHtml = p.printableHtml;
    }

    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, bodyHtml, `${getDocTypeLabel(doc.doc_type)} - ${doc.doc_number}`));
  };

    window.reindexDocDynamicLines = function(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    let numCounter = ['bm-agenda', 'bm-dec'].includes(containerId) ? 2 : 1;
    container.querySelectorAll('.dyn-line-row').forEach((row) => {
      const numEl = row.querySelector('.line-num');
      if (row.dataset.numbered === '1' && numEl) {
        numEl.textContent = numCounter + '-';
        numCounter++;
      }
    });
  };

  window.addDocDynamicLine = function(containerId, placeholderText, numbered = true) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const count = container.querySelectorAll('.dyn-line-row').length;
    const hasFixedFirstLine = ['bm-agenda', 'bm-dec'].includes(containerId);
    const lineNum = numbered ? (count + (hasFixedFirstLine ? 2 : 1)) : (count + 1);
    const numHtml = numbered ? `<span class="line-num" style="font-weight:700; min-width:22px;">${lineNum}-</span>` : '';
    const row = document.createElement('div');
    row.className = 'dyn-line-row';
    row.dataset.numbered = numbered ? '1' : '0';
    row.style.cssText = 'display:flex; align-items:center; gap:6px; margin:4px 0;';
    row.innerHTML = `
      ${numHtml}
      <input type="text" placeholder="${placeholderText}" style="flex:1; margin:0; padding:4px 8px;">
      <button type="button" onclick="const p=this.parentElement.parentElement; this.parentElement.remove(); reindexDocDynamicLines(p.id);" class="no-print" style="background:#fee2e2; color:#991b1b; border:none; border-radius:4px; padding:4px 8px; cursor:pointer;">✕</button>
    `;
    container.appendChild(row);
  };

  window.addWarehouseItemRow = function(tbodyId) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    const idx = tbody.querySelectorAll('tr').length + 1;
    const tr = document.createElement('tr');
    tr.className = 'wh-item-row';
    tr.innerHTML = `
      <td class="wh-row-idx" style="text-align:center; font-weight:700;">${idx}</td>
      <td><input type="text" class="wh-name" placeholder="اسم الصنف (مثال: كرتونة مواد غذائية / بطانية)" style="margin:0; padding:4px 6px;"></td>
      <td><input type="text" class="wh-unit" value="وحدة" style="margin:0; padding:4px 6px; width:80px;"></td>
      <td><input type="number" min="0" step="any" class="wh-qty" placeholder="الكمية" style="margin:0; padding:4px 6px; width:90px;"></td>
      <td><input type="text" class="wh-notes" placeholder="ملاحظات / حالة الصنف" style="margin:0; padding:4px 6px;"></td>
      <td class="no-print"><button type="button" onclick="const tb=this.closest('tbody'); this.closest('tr').remove(); reindexWarehouseRows(tb.id);" style="background:#fee2e2; color:#991b1b; border:none; border-radius:4px; padding:4px 7px; cursor:pointer;">✕</button></td>
    `;
    tbody.appendChild(tr);
  };

  window.reindexWarehouseRows = function(tbodyId) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    tbody.querySelectorAll('.wh-item-row').forEach((tr, i) => {
      const cell = tr.querySelector('.wh-row-idx');
      if (cell) cell.textContent = i + 1;
    });
  };

  window.printOfficialDocSheetOnly = async function(saveType = '', docNumInputId = '', docDateInputId = '', titleInputId = '') {
    const sheet = document.getElementById('printable-official-sheet');
    if (!sheet) return;
    const clone = sheet.cloneNode(true);
    clone.querySelectorAll('.no-print').forEach(el => el.remove());
    clone.querySelectorAll('input, textarea, select').forEach(el => {
      const span = document.createElement('span');
      span.style.cssText = 'font-weight:700; border-bottom:1px dotted #64748b; padding:0 4px; display:inline-block; min-width:50px;';
      span.textContent = (el.value || '').trim() || (el.placeholder || '................');
      el.replaceWith(span);
    });

    const cfg = await window.getFoundationSettings();
    const docNum = (document.getElementById(docNumInputId)?.value || '').trim() || window.generateNextOfficialDocNumber(saveType || 'letter');
    const docDate = (document.getElementById(docDateInputId)?.value || '').trim() || new Date().toISOString().slice(0, 10);
    const titleParty = (document.getElementById(titleInputId)?.value || '').trim() || getDocTypeLabel(saveType || 'letter');

    if (saveType) {
      await window.saveOfficialDocumentRecord(saveType, docNum, docDate, titleParty, {
        printableHtml: clone.innerHTML
      });
    }

    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, clone.innerHTML, `${getDocTypeLabel(saveType || 'letter')} - ${docNum}`, false));
  };

  window.saveAndPrintOutgoingDoc = async function() {
    const docNumber = (document.getElementById('out-doc-num')?.value || '').trim() || window.generateNextOfficialDocNumber('outgoing');
    const docDate = (document.getElementById('out-doc-date')?.value || '').trim() || new Date().toISOString().slice(0, 10);
    const toParty = (document.getElementById('out-to-party')?.value || '').trim();
    const subject = (document.getElementById('out-subject')?.value || '').trim();
    const attachments = (document.getElementById('out-attachments')?.value || '').trim();
    const body = (document.getElementById('out-body')?.value || '').trim();

    if (!toParty || !subject || !body) {
      return alert('⚠️ يرجى إدخال الجهة المرسل إليها، والموضوع، ونص الخطاب الصادر.');
    }

    await window.saveOfficialDocumentRecord('outgoing', docNumber, docDate, `${toParty} — ${subject}`, {
      to_party: toParty, subject, attachments, body
    });
    await window.reprintSavedOfficialDoc(docNumber);
  };

  window.saveAndPrintIncomingDoc = async function() {
    const docNumber = (document.getElementById('in-doc-num')?.value || '').trim() || window.generateNextOfficialDocNumber('incoming');
    const docDate = (document.getElementById('in-doc-date')?.value || '').trim() || new Date().toISOString().slice(0, 10);
    const fromParty = (document.getElementById('in-from-party')?.value || '').trim();
    const refNoDate = (document.getElementById('in-ref-no-date')?.value || '').trim();
    const subject = (document.getElementById('in-subject')?.value || '').trim();
    const attachments = (document.getElementById('in-attachments')?.value || '').trim();
    const directive = (document.getElementById('in-directive')?.value || '').trim();

    if (!fromParty || !subject) {
      return alert('⚠️ يرجى إدخال الجهة الوارد منها وموضوع الوارد.');
    }

    await window.saveOfficialDocumentRecord('incoming', docNumber, docDate, `${fromParty} — ${subject}`, {
      from_party: fromParty, ref_no_date: refNoDate, subject, attachments, directive
    });
    await window.reprintSavedOfficialDoc(docNumber);
  };

  window.saveAndPrintWarehouseReceipt = async function(kind) {
    const isIssue = kind === 'warehouse_issue';
    const docNumber = (document.getElementById('wh-doc-num')?.value || '').trim() || window.generateNextOfficialDocNumber(kind);
    const docDate = (document.getElementById('wh-doc-date')?.value || '').trim() || new Date().toISOString().slice(0, 10);
    const partyName = (document.getElementById('wh-party-name')?.value || '').trim();
    const purpose = (document.getElementById('wh-purpose')?.value || '').trim();

    const items = [];
    document.querySelectorAll('#wh-items-tbody .wh-item-row').forEach(tr => {
      const name = (tr.querySelector('.wh-name')?.value || '').trim();
      const unit = (tr.querySelector('.wh-unit')?.value || 'وحدة').trim();
      const qty = (tr.querySelector('.wh-qty')?.value || '').trim();
      const notes = (tr.querySelector('.wh-notes')?.value || '').trim();
      if (name || qty) items.push({ name, unit, qty, notes });
    });

    if (!partyName || items.length === 0) {
      return alert(`⚠️ يرجى إدخال ${isIssue ? 'اسم المستلم/الجهة' : 'اسم المودِع/مصدر الإيداع'} وإضافة صنف واحد على الأقل.`);
    }

    await window.saveOfficialDocumentRecord(kind, docNumber, docDate, `${partyName} (${items.length} أصناف)`, {
      party_name: partyName, purpose, items
    });
    await window.reprintSavedOfficialDoc(docNumber);
  };
    window.addFinancialItemRow = function(tbodyId) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    const idx = tbody.querySelectorAll('tr').length + 1;
    const tr = document.createElement('tr');
    tr.className = 'fin-item-row';
    tr.innerHTML = `
      <td class="fin-row-idx" style="text-align:center; font-weight:700;">${idx}</td>
      <td><input type="text" class="fin-name" placeholder="اسم الصنف ومواصفاته..." style="margin:0; padding:4px 6px;"></td>
      <td><input type="text" class="fin-unit" value="وحدة" style="margin:0; padding:4px 6px; width:75px;"></td>
      <td><input type="number" min="0" step="any" class="fin-qty" oninput="recalcFinancialTable('${tbodyId}')" placeholder="0" style="margin:0; padding:4px 6px; width:80px;"></td>
      <td><input type="number" min="0" step="any" class="fin-price" oninput="recalcFinancialTable('${tbodyId}')" placeholder="0" style="margin:0; padding:4px 6px; width:95px;"></td>
      <td class="fin-row-total" style="font-weight:800; text-align:center;">0</td>
      <td class="no-print"><button type="button" onclick="this.closest('tr').remove(); recalcFinancialTable('${tbodyId}');" style="background:#fee2e2; color:#991b1b; border:none; border-radius:4px; padding:4px 7px; cursor:pointer;">✕</button></td>`;
    tbody.appendChild(tr);
  };

  window.recalcFinancialTable = function(tbodyId) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    let grandTotal = 0;
    tbody.querySelectorAll('.fin-item-row').forEach((tr, i) => {
      const idxCell = tr.querySelector('.fin-row-idx');
      if (idxCell) idxCell.textContent = i + 1;
      const q = Number(tr.querySelector('.fin-qty')?.value || 0);
      const p = Number(tr.querySelector('.fin-price')?.value || 0);
      const sub = q * p;
      grandTotal += sub;
      const totCell = tr.querySelector('.fin-row-total');
      if (totCell) totCell.textContent = sub.toLocaleString('ar-EG');
    });
    const grandEl = document.getElementById('fin-grand-total');
    if (grandEl) grandEl.textContent = grandTotal.toLocaleString('ar-EG');
  };

  window.saveAndPrintFinancialDoc = async function(kind) {
    const isPurchase = kind === 'purchase';
    const docNumber = (document.getElementById('fin-doc-num')?.value || '').trim() || window.generateNextOfficialDocNumber(kind);
    const docDate = (document.getElementById('fin-doc-date')?.value || '').trim() || new Date().toISOString().slice(0, 10);
    const party = (document.getElementById('fin-party')?.value || '').trim();
    const committee = (document.getElementById('fin-committee')?.value || '').trim();
    const notes = (document.getElementById('fin-notes')?.value || '').trim();

    const items = [];
    let grandTotal = 0;
    document.querySelectorAll('#fin-items-tbody .fin-item-row').forEach(tr => {
      const name = (tr.querySelector('.fin-name')?.value || '').trim();
      const unit = (tr.querySelector('.fin-unit')?.value || 'وحدة').trim();
      const qty = Number(tr.querySelector('.fin-qty')?.value || 0);
      const price = Number(tr.querySelector('.fin-price')?.value || 0);
      const total = qty * price;
      if (name || qty > 0) { grandTotal += total; items.push({ name, unit, qty, price, total }); }
    });

    if (!party || items.length === 0) return alert('⚠️ أدخل اسم المورد/المتبرع وصنفاً واحداً على الأقل.');
    const cfg = await window.getFoundationSettings();
    const rowsHtml = items.map((it, i) => `<tr><td>${i + 1}</td><td>${window.escapeHtml(it.name)}</td><td>${window.escapeHtml(it.unit)}</td><td>${it.qty}</td><td>${it.price.toLocaleString('ar-EG')}</td><td><strong>${it.total.toLocaleString('ar-EG')}</strong></td></tr>`).join('');
    const printableHtml = `
      <h3 style="text-align:center; text-decoration:underline; margin:8px 0 14px;">${isPurchase ? 'محضر شراء رسمي (لجنة المشتريات)' : 'محضر تثمين وتقييم عيني'}</h3>
      <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:10px;">
        <div><strong>رقم المحضر:</strong> ${window.escapeHtml(docNumber)}</div>
        <div><strong>التاريخ:</strong> ${window.escapeHtml(docDate)}</div>
      </div>
      <p style="font-size:13px; line-height:2;">
        <strong>${isPurchase ? 'المورد / الجهة البائعة:' : 'المتبرع / مصدر الأصناف:'}</strong> ${window.escapeHtml(party)}<br>
        <strong>أعضاء اللجنة:</strong> ${window.escapeHtml(committee || 'لجنة المشتريات والتثمين بالمؤسسة')}<br>
        ${notes ? `<strong>ملاحظات / عروض الأسعار:</strong> ${window.escapeHtml(notes)}` : ''}
      </p>
      <table>
        <thead><tr><th>م</th><th>الصنف ومواصفاته</th><th>الوحدة</th><th>الكمية</th><th>${isPurchase ? 'سعر الوحدة' : 'القيمة التقديرية'}</th><th>الإجمالي (ج.م)</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot><tr><th colspan="5" style="text-align:left;">الإجمالي الكلي:</th><th>${grandTotal.toLocaleString('ar-EG')} ج.م</th></tr></tfoot>
      </table>
      <div style="display:flex; justify-content:space-between; margin-top:32px; font-weight:700; font-size:13px;">
        <span>أعضاء اللجنة: ....................</span><span>أمين الصندوق / المخزن: ....................</span><span>رئيس مجلس الأمناء: ....................</span>
      </div>`;

    await window.saveOfficialDocumentRecord(kind, docNumber, docDate, `${party} (${grandTotal.toLocaleString('ar-EG')} ج.م)`, { printableHtml });
    if (typeof window.logAdminAudit === 'function') await window.logAdminAudit(isPurchase ? 'تحرير محضر شراء' : 'تحرير محضر تثمين', `${docNumber} — ${grandTotal} ج.م`);
    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, printableHtml, `${getDocTypeLabel(kind)} - ${docNumber}`));
  };

  window.renderAdminOfficialSection = async function() {
    const box = document.getElementById('admin-tab-official');
    if (!box) return;
    await window.loadOfficialDocumentsList();

    box.innerHTML = `
            <div class="no-print" style="background:#f8fafc; border:1px solid #cbd5e1; padding:12px; border-radius:10px; margin-bottom:12px; display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <label for="official-doc-type-select" style="font-weight:800; color:#064e3b; margin:0; font-size:13px;">📄 اختر نوع المحضر أو المستند الرسمي:</label>
        <select id="official-doc-type-select" onchange="renderOfficialDocTemplate(this.value)" style="margin:0; flex:1; min-width:260px; max-width:440px; font-weight:700; border:1.5px solid #059669;">
          <optgroup label="🏛️ المحاضر الإدارية واللجان">
            <option value="board">📋 محضر اجتماع مجلس الأمناء</option>
            <option value="exec_committee">🏛️ محضر اجتماع اللجنة التنفيذية</option>
            <option value="delegation">📄 التفويض الرسمي</option>
            <option value="field_inspection">📝 محضر معاينة / بحث اجتماعي ميداني</option>
          </optgroup>
          <optgroup label="✉️ المراسلات الرسمية">
            <option value="letter">✉️ خطاب رسمي عام</option>
            <option value="outgoing">📤 قيد وتحرير خطاب صادر</option>
            <option value="incoming">📥 قيد مستند وارد</option>
          </optgroup>
          <optgroup label="💰 الإيصالات المالية والمشتريات">
            <option value="cash_receipt">🧾 إيصال استلام نقدي / تبرع مالي</option>
            <option value="payment_voucher">💸 إذن / سند صرف نقدي</option>
            <option value="purchase">🛒 محضر شراء رسمي (لجنة المشتريات)</option>
            <option value="valuation">⚖️ محضر تثمين وتقييم عيني</option>
            <option value="tender">📑 محضر فتح مظاريف وترسية</option>
          </optgroup>
          <optgroup label="📦 المخازن والعهد">
            <option value="warehouse_deposit">📥 إيصال إيداع مخزني</option>
            <option value="warehouse_issue">📦 إيصال صرف مخزني</option>
            <option value="custody_handover">📑 محضر تسليم واستلام عهدة</option>
            <option value="stocktake">📊 محضر جرد مخزني</option>
            <option value="disposal">🗑️ محضر إعدام / تكهين أصناف تالفة</option>
          </optgroup>
        </select>
      </div>

      <div id="official-doc-editor-box"></div>

      <div class="card no-print" style="margin-top:16px; border-top:3px solid #064e3b;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <h4 style="margin:0; color:#064e3b;">🗂️ سجل المستندات والإيصالات المحفوظة إلكترونياً</h4>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <select id="doc-archive-filter" onchange="renderOfficialDocsArchiveTable()" style="margin:0; padding:4px 8px; font-size:12px;">
              <option value="">-- كل المستندات --</option>
              <option value="outgoing">الصادر</option>
              <option value="incoming">الوارد</option>
              <option value="warehouse_issue">إيصالات الصرف المخزني</option>
              <option value="warehouse_deposit">إيصالات الإيداع المخزني</option>
              <option value="board">محاضر مجلس الأمناء</option>
              <option value="delegation">التفويضات الرسمية</option>
              <option value="letter">الخطابات الرسمية</option>
              <option value="cash_receipt">إيصالات الاستلام النقدي</option>
              <option value="field_inspection">محاضر المعاينة الميدانية</option>
              <option value="custody_handover">محاضر تسليم العهد</option>
              <option value="stocktake">محاضر الجرد المخزني</option>
              <option value="purchase">محاضر الشراء</option>
              <option value="valuation">محاضر التثمين</option>
              <option value="payment_voucher">سندات الصرف النقدي</option>
              <option value="exec_committee">محاضر اللجنة التنفيذية</option>
              <option value="disposal">محاضر الإعدام والتكهين</option>
              <option value="tender">محاضر فتح المظاريف</option>
            </select>
            <input id="doc-archive-search" oninput="renderOfficialDocsArchiveTable()" placeholder="بحث بالرقم أو الجهة أو الموضوع..." style="margin:0; padding:4px 8px; font-size:12px;">
          </div>
        </div>
        <div id="official-docs-archive-wrap" style="overflow-x:auto;"></div>
      </div>`;

    window.renderOfficialDocsArchiveTable();
    window.renderOfficialDocTemplate('board');
  };

  window.renderOfficialDocTemplate = async function(type) {
    const editor = document.getElementById('official-doc-editor-box');
    if (!editor) return;
    const cfg = await window.getFoundationSettings();
    const header = window.getOfficialHeaderHtml(cfg);
    const footer = window.getOfficialFooterHtml(cfg);
    const today = new Date().toISOString().slice(0, 10);

    if (type === 'board') {
      const nextBoardNum = window.generateNextOfficialDocNumber('board');
      editor.innerHTML = `
        <div id="printable-official-sheet" class="card" style="background:#fff; color:#0f172a;">
          <div>
            ${header}
            <h4 style="text-align:center; text-decoration:underline; margin:6px 0 14px;">
              محضر مجلس الأمناء رقم ( <input id="brd-doc-num" value="${window.escapeHtml(nextBoardNum)}" style="width:145px; display:inline; padding:3px; margin:0; text-align:center; font-weight:700;"> )
            </h4>
            <strong style="text-decoration:underline;">جدول الأعمال</strong>
            <div style="margin:6px 0 12px; font-size:13px;">
              <div>1- النظر في الجلسة السابقة والتصديق عليها</div>
              <div id="bm-agenda"></div>
              <button type="button" onclick="addDocDynamicLine('bm-agenda', '........................................', true)" class="nav-btn no-print" style="margin-top:4px; font-size:11px;">+ إضافة سطر</button>
            </div>
            <div style="text-align:center; font-weight:700; text-decoration:underline; margin-bottom:6px;">محضر الجلسة</div>
            <p style="font-size:13px; line-height:2.1;">
              إنه في يوم <input placeholder="الأربعاء" style="width:90px; display:inline; padding:3px; margin:0;">
              الموافق <input id="brd-doc-date" type="date" value="${today}" style="width:140px; display:inline; padding:3px; margin:0;">
              وفي تمام الساعة <input placeholder=".... ص" style="width:80px; display:inline; padding:3px; margin:0;">
              بمقر المؤسسة اجتمع أعضاء مجلس الأمناء برئاسة السيد / <input id="brd-chairman" placeholder="..............." style="width:160px; display:inline; padding:3px; margin:0;"> رئيس مجلس الأمناء
              و السيد <input placeholder="...................." style="width:160px; display:inline; padding:3px; margin:0;">
              بصفته <input placeholder="............." style="width:110px; display:inline; padding:3px; margin:0;">
              قائم بأعمال <input placeholder="..................." style="width:140px; display:inline; padding:3px; margin:0;">
            </p>
            <div style="font-size:13px; margin-bottom:10px;">
              <strong>بحضور كلا من:-</strong>
              <div id="bm-att"></div>
              <button type="button" onclick="addDocDynamicLine('bm-att', '....................................', false)" class="nav-btn no-print" style="margin-top:4px; font-size:11px;">+ إضافة سطر</button>
            </div>
            <p style="font-size:13px; line-height:2;">
              ونظراً لاكتمال النصاب القانوني لاجتماع مجلس الأمناء بحضور ( <input placeholder="... الأعضاء" style="width:95px; display:inline; padding:3px; margin:0; text-align:center;"> ) تم بدء النظر في جدول الأعمال واتخاذ القرارات الآتية:
            </p>
            <div style="font-size:13px; margin-bottom:12px;">
              <div>1- تُلي محضر مجلس الجلسة السابقة والتصديق عليه</div>
              <div id="bm-dec"></div>
              <button type="button" onclick="addDocDynamicLine('bm-dec', '........................................', true)" class="nav-btn no-print" style="margin-top:4px; font-size:11px;">+ إضافة سطر</button>
            </div>
            <p style="font-size:13px;">الانتهاء من النظر في جدول الأعمال ورُفعت الجلسة في تمام الساعة <input placeholder="......" style="width:80px; display:inline; padding:3px; margin:0; text-align:center;"> صباحاً</p>
            <div style="display:flex; justify-content:space-between; margin-top:26px; font-weight:700;">
              <span>سكرتير المؤسسة</span><span>رئيس مجلس الأمناء</span>
            </div>
          </div>
          ${footer}
        </div>
        <button type="button" onclick="printOfficialDocSheetOnly('board', 'brd-doc-num', 'brd-doc-date', 'brd-chairman')" class="action-btn no-print">💾 حفظ وطباعة المحضر</button>`;
      window.addDocDynamicLine('bm-agenda', '........................................', true);
      window.addDocDynamicLine('bm-att', '....................................', false);
      window.addDocDynamicLine('bm-dec', '........................................', true);
    } else if (type === 'delegation') {
      const nextDlgNum = window.generateNextOfficialDocNumber('delegation');
      editor.innerHTML = `
        <div id="printable-official-sheet" class="card" style="background:#fff; color:#0f172a;">
          <div>
            ${header}
            <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:8px;">
              <span><strong>رقم التفويض:</strong> <input id="dlg-doc-num" value="${window.escapeHtml(nextDlgNum)}" style="width:140px; display:inline; padding:2px 6px; margin:0; font-weight:700;"></span>
              <span><strong>التاريخ:</strong> <input id="dlg-doc-date" type="date" value="${today}" style="width:135px; display:inline; padding:2px 6px; margin:0;"></span>
            </div>
            <p style="font-weight:700;">السادة الأفاضل / <input placeholder="............................................." style="width:65%; display:inline; padding:4px; margin:0;"></p>
            <p style="text-align:center; font-weight:700;">تحية طيبة وبعد،،،</p>
            <p style="font-size:13px; line-height:2;">
              تتشرف مؤسسة الحافظ، المشهرة برقم (2202) لسنة 2025 ونطاق عملها جمهورية مصر العربية، بأن تتقدم لسيادتكم بوافر التقدير على دوركم الرائد في العمل الأهلي.<br>
              وفي إطار سعي المؤسسة لتوسيع دائرة التعاون مع مؤسستكم الموقرة لخدمة الفئات الأولى بالرعاية، فقد تقرر:<br>
              <strong>تفويض السيد/ه</strong> <input id="dlg-person" placeholder="............................................." style="width:60%; display:inline; padding:4px; margin:2px 0;"><br>
              <strong>بطاقة رقم قومي</strong> <input maxlength="14" placeholder="............................................." style="width:60%; display:inline; padding:4px; margin:2px 0;"><br>
              <strong>بصفته /</strong> <input placeholder="............................................." style="width:65%; display:inline; padding:4px; margin:2px 0;"><br>
              وذلك للتمثيل والتنسيق والتعامل في كافة الأنشطة والخدمات والتي تشمل: مشروعات البنية التحتية، المساعدات الموسمية، الجانب الطبي، التمكين الاقتصادي، والجانب الاجتماعي، وللمفوض الحق في تقديم طلبات التعاون وتوقيع محاضر التنسيق الميداني واستلام وتسليم الكشوف والبحوث الاجتماعية الخاصة بالمستفيدين وتمثيل المؤسسة في الاجتماعات التنسيقية والمتابعة الميدانية.<br>
              هذا التفويض سارٍ من تاريخه وحتى إلغاؤه رسمياً.
            </p>
            <p style="text-align:center; font-weight:700;">وتفضلوا بقبول فائق الاحترام والتقدير،،،</p>
            <div style="margin-top:18px; font-weight:700; line-height:2;">
              اعتماد رئيس مجلس الأمناء<br>
              الاسم: <input placeholder="............................" style="width:200px; display:inline; padding:4px; margin:0;"><br>
              الختم:
            </div>
          </div>
          ${footer}
        </div>
        <button type="button" onclick="printOfficialDocSheetOnly('delegation', 'dlg-doc-num', 'dlg-doc-date', 'dlg-person')" class="action-btn no-print">💾 حفظ وطباعة التفويض</button>`;
    } else if (type === 'letter') {
      const nextLtrNum = window.generateNextOfficialDocNumber('letter');
      editor.innerHTML = `
        <div id="printable-official-sheet" class="card" style="background:#fff; color:#0f172a;">
          <div>
            ${header}
            <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:8px;">
              <span><strong>رقم الخطاب:</strong> <input id="ltr-doc-num" value="${window.escapeHtml(nextLtrNum)}" style="width:140px; display:inline; padding:2px 6px; margin:0; font-weight:700;"></span>
              <span><strong>التاريخ:</strong> <input id="ltr-doc-date" type="date" value="${today}" style="width:135px; display:inline; padding:2px 6px; margin:0;"></span>
            </div>
            <div style="font-weight:800; margin-top:8px;">السيد / <input id="ltr-to" placeholder="................................................" style="width:70%; display:inline; padding:4px; margin:0;"></div>
            <p style="text-align:center; font-weight:700;">تحية طيبة وبعد،</p>
            <div style="font-weight:700; margin-bottom:8px;">الموضوع: <input placeholder="................................................" style="width:72%; display:inline; padding:4px; margin:0;"></div>
            <div id="let-lines"></div>
            <div class="no-print" style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">
              <button type="button" onclick="addDocDynamicLine('let-lines', '....................................................................', false)" class="nav-btn" style="font-size:11px;">+ إضافة سطر</button>
              <button type="button" onclick="addDocDynamicLine('let-lines', '....................................................................', true)" class="nav-btn btn-gold" style="font-size:11px;">+ إضافة بند مرقم</button>
            </div>
            <p style="text-align:center; font-weight:700; margin-top:24px;">وتفضلوا بقبول وافر التحية والتقدير،</p>
            <div style="text-align:left; font-weight:700; margin-top:20px; padding-left:24px;">رئيس مجلس الأمناء</div>
          </div>
          ${footer}
        </div>
        <button type="button" onclick="printOfficialDocSheetOnly('letter', 'ltr-doc-num', 'ltr-doc-date', 'ltr-to')" class="action-btn no-print">💾 حفظ وطباعة الخطاب</button>`;
      window.addDocDynamicLine('let-lines', '....................................................................', false);
    } else if (type === 'outgoing') {
      const nextOutNum = window.generateNextOfficialDocNumber('outgoing');
      editor.innerHTML = `
        <div class="card" style="background:#fff; color:#0f172a;">
          <h4 style="margin:0 0 10px; color:#0f766e;">📤 تحرير وحفظ خطاب صادر جديد</h4>
          <div class="grid-3">
            <div><label style="font-size:11px; font-weight:700;">رقم الصادر (تلقائي):</label><input id="out-doc-num" value="${window.escapeHtml(nextOutNum)}" style="margin:0; font-weight:700;"></div>
            <div><label style="font-size:11px; font-weight:700;">تاريخ الصادر:</label><input id="out-doc-date" type="date" value="${today}" style="margin:0;"></div>
            <div><label style="font-size:11px; font-weight:700;">المرفقات (اختياري):</label><input id="out-attachments" placeholder="مثال: كشف أسماء / صورة مستند" style="margin:0;"></div>
          </div>
          <div class="grid-2" style="margin-top:8px;">
            <div><label style="font-size:11px; font-weight:700;">الجهة المرسل إليها *:</label><input id="out-to-party" placeholder="مثال: إدارة إهناسيا الاجتماعية / بنك الطعام..." style="margin:0;"></div>
            <div><label style="font-size:11px; font-weight:700;">الموضوع *:</label><input id="out-subject" placeholder="موضوع الخطاب الصادر" style="margin:0;"></div>
          </div>
          <div style="margin-top:8px;">
            <label style="font-size:11px; font-weight:700;">نص الخطاب الصادر *:</label>
            <textarea id="out-body" rows="5" placeholder="اكتب نص الخطاب الصادر بوضوح..." style="margin:0;"></textarea>
          </div>
          <div style="margin-top:10px; display:flex; gap:8px;">
            <button type="button" onclick="saveAndPrintOutgoingDoc()" class="action-btn" style="background:#0f766e;">💾 حفظ في السجل وطباعة الصادر</button>
          </div>
        </div>`;
    } else if (type === 'incoming') {
      const nextInNum = window.generateNextOfficialDocNumber('incoming');
      editor.innerHTML = `
        <div class="card" style="background:#fff; color:#0f172a;">
          <h4 style="margin:0 0 10px; color:#1d4ed8;">📥 قيد وحفظ مستند وارد جديد</h4>
          <div class="grid-3">
            <div><label style="font-size:11px; font-weight:700;">رقم قيد الوارد (تلقائي):</label><input id="in-doc-num" value="${window.escapeHtml(nextInNum)}" style="margin:0; font-weight:700;"></div>
            <div><label style="font-size:11px; font-weight:700;">تاريخ الورود:</label><input id="in-doc-date" type="date" value="${today}" style="margin:0;"></div>
            <div><label style="font-size:11px; font-weight:700;">رقم وتاريخ خطاب الجهة:</label><input id="in-ref-no-date" placeholder="مثال: 412 بتاريخ 15/11/2026" style="margin:0;"></div>
          </div>
          <div class="grid-2" style="margin-top:8px;">
            <div><label style="font-size:11px; font-weight:700;">الجهة الوارد منها *:</label><input id="in-from-party" placeholder="اسم الجهة أو المؤسسة أو الشخص" style="margin:0;"></div>
            <div><label style="font-size:11px; font-weight:700;">الموضوع *:</label><input id="in-subject" placeholder="موضوع الوارد" style="margin:0;"></div>
          </div>
          <div class="grid-2" style="margin-top:8px;">
            <div><label style="font-size:11px; font-weight:700;">المرفقات:</label><input id="in-attachments" placeholder="عدد الأوراق أو المرفقات" style="margin:0;"></div>
            <div><label style="font-size:11px; font-weight:700;">التوجيه الإداري:</label><input id="in-directive" placeholder="مثال: يُحال للبحث الميداني / يُحفظ بالملف" style="margin:0;"></div>
          </div>
          <div style="margin-top:10px;">
            <button type="button" onclick="saveAndPrintIncomingDoc()" class="action-btn" style="background:#1d4ed8;">💾 حفظ في سجل الوارد وطباعة الإفادة</button>
          </div>
        </div>`;
    } else if (type === 'warehouse_issue' || type === 'warehouse_deposit') {
      const isIssue = type === 'warehouse_issue';
      const nextWhNum = window.generateNextOfficialDocNumber(type);
      editor.innerHTML = `
        <div class="card" style="background:#fff; color:#0f172a;">
          <h4 style="margin:0 0 10px; color:${isIssue ? '#9a3412' : '#166534'};">
            ${isIssue ? '📦 تحرير إيصال / إذن صرف مخزني' : '📥 تحرير إيصال / إذن إيداع واستلام مخزني'}
          </h4>
          <div class="grid-3">
            <div><label style="font-size:11px; font-weight:700;">رقم الإيصال (تلقائي):</label><input id="wh-doc-num" value="${window.escapeHtml(nextWhNum)}" style="margin:0; font-weight:700;"></div>
            <div><label style="font-size:11px; font-weight:700;">التاريخ:</label><input id="wh-doc-date" type="date" value="${today}" style="margin:0;"></div>
            <div><label style="font-size:11px; font-weight:700;">${isIssue ? 'اسم المستلم / الجهة *:' : 'المودِع / مصدر الإيداع *:'}</label><input id="wh-party-name" placeholder="${isIssue ? 'اسم المستلم أو القرية/المبادرة' : 'اسم المتبرع / المورِّد / الجهة'}" style="margin:0;"></div>
          </div>
          <div style="margin-top:8px;">
            <label style="font-size:11px; font-weight:700;">البيان / الغرض:</label>
            <input id="wh-purpose" placeholder="${isIssue ? 'صرف مساعدات موسمية / قافلة طبية...' : 'إيداع تبرعات عينية / مشتريات مخزنية...'}" style="margin:0;">
          </div>
          <div style="overflow-x:auto; margin-top:10px;">
            <table>
              <thead>
                <tr><th style="width:45px;">م</th><th>الصنف / البيان</th><th style="width:95px;">الوحدة</th><th style="width:105px;">الكمية</th><th>ملاحظات</th><th style="width:45px;">حذف</th></tr>
              </thead>
              <tbody id="wh-items-tbody"></tbody>
            </table>
          </div>
          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:10px;">
            <button type="button" onclick="addWarehouseItemRow('wh-items-tbody')" class="nav-btn btn-gold" style="font-size:12px;">+ إضافة صنف</button>
            <button type="button" onclick="saveAndPrintWarehouseReceipt('${type}')" class="action-btn" style="background:${isIssue ? '#9a3412' : '#166534'};">💾 حفظ الإيصال وطباعته</button>
          </div>
        </div>`;
      window.addWarehouseItemRow('wh-items-tbody');
    } else if (type === 'cash_receipt') {
      const nextCshNum = window.generateNextOfficialDocNumber('cash_receipt');
      editor.innerHTML = `
        <div id="printable-official-sheet" class="card" style="background:#fff; color:#0f172a;">
          <div>
            ${header}
            <h4 style="text-align:center; text-decoration:underline; margin:6px 0 14px;">
              إيصال استلام نقدي / تبرع مالي رقم ( <input id="csh-doc-num" value="${window.escapeHtml(nextCshNum)}" style="width:145px; display:inline; padding:3px; margin:0; text-align:center; font-weight:700;"> )
            </h4>
            <p style="font-size:13px; line-height:2.1;">
              التاريخ: <input id="csh-doc-date" type="date" value="${today}" style="width:140px; display:inline; padding:3px; margin:0;"><br>
              استلمنا من السيد / السادة: <input id="csh-donor" placeholder="................................................" style="width:65%; display:inline; padding:4px; margin:0;"><br>
              مبلغ وقدره: <input placeholder="..................." style="width:150px; display:inline; padding:4px; margin:0;"> جنيه مصري (فقط: <input placeholder="........................................" style="width:45%; display:inline; padding:4px; margin:0;">)<br>
              طريقة السداد: <select style="width:170px; display:inline; padding:3px; margin:0;"><option>نقدي</option><option>تحويل بنكي / إنستا باي</option><option>شيك</option></select>
              — البند / الغرض: <input placeholder="تبرع عام / زكاة / صدقة / كفالة / مشروع" style="width:45%; display:inline; padding:4px; margin:0;">
            </p>
            <div style="display:flex; justify-content:space-between; margin-top:32px; font-weight:700; font-size:13px;">
              <span>المُسلِّم / المتبرع</span><span>أمين الصندوق / المستلم</span><span>اعتماد رئيس مجلس الأمناء</span>
            </div>
          </div>
          ${footer}
        </div>
        <button type="button" onclick="printOfficialDocSheetOnly('cash_receipt', 'csh-doc-num', 'csh-doc-date', 'csh-donor')" class="action-btn no-print">💾 حفظ وطباعة الإيصال النقدي</button>`;
    } else if (type === 'field_inspection') {
      const nextInspNum = window.generateNextOfficialDocNumber('field_inspection');
      editor.innerHTML = `
        <div id="printable-official-sheet" class="card" style="background:#fff; color:#0f172a;">
          <div>
            ${header}
            <h4 style="text-align:center; text-decoration:underline; margin:6px 0 14px;">
              محضر معاينة / بحث اجتماعي ميداني رقم ( <input id="insp-doc-num" value="${window.escapeHtml(nextInspNum)}" style="width:145px; display:inline; padding:3px; margin:0; text-align:center; font-weight:700;"> )
            </h4>
            <p style="font-size:13px; line-height:2.1;">
              بتاريخ <input id="insp-doc-date" type="date" value="${today}" style="width:140px; display:inline; padding:3px; margin:0;">
              تم إجراء معاينة ميدانية للحالة / الأسرة: <input id="insp-case-name" placeholder="................................................" style="width:55%; display:inline; padding:4px; margin:0;"><br>
              العنوان / القرية: <input placeholder="................................................" style="width:65%; display:inline; padding:4px; margin:0;">
            </p>
            <div id="insp-lines"></div>
            <button type="button" onclick="addDocDynamicLine('insp-lines', '....................................................................', true)" class="nav-btn no-print" style="margin-top:6px; font-size:11px;">+ إضافة ملاحظة معاينة</button>
            <div style="display:flex; justify-content:space-between; margin-top:28px; font-weight:700; font-size:13px;">
              <span>الباحث الميداني</span><span>مراجع الحالة</span><span>رئيس مجلس الأمناء</span>
            </div>
          </div>
          ${footer}
        </div>
        <button type="button" onclick="printOfficialDocSheetOnly('field_inspection', 'insp-doc-num', 'insp-doc-date', 'insp-case-name')" class="action-btn no-print">💾 حفظ وطباعة محضر المعاينة</button>`;
      window.addDocDynamicLine('insp-lines', 'وصف حالة المسكن والأسرة والاحتياج الفعلي: ............................', true);
    } else if (type === 'custody_handover') {
      const nextCstNum = window.generateNextOfficialDocNumber('custody_handover');
      editor.innerHTML = `
        <div id="printable-official-sheet" class="card" style="background:#fff; color:#0f172a;">
          <div>
            ${header}
            <h4 style="text-align:center; text-decoration:underline; margin:6px 0 14px;">
              محضر تسليم واستلام عهدة / مساعدات رقم ( <input id="cst-doc-num" value="${window.escapeHtml(nextCstNum)}" style="width:145px; display:inline; padding:3px; margin:0; text-align:center; font-weight:700;"> )
            </h4>
            <p style="font-size:13px; line-height:2.1;">
              التاريخ: <input id="cst-doc-date" type="date" value="${today}" style="width:140px; display:inline; padding:3px; margin:0;">
              — المُسلِّم: <input placeholder="......................................" style="width:45%; display:inline; padding:4px; margin:0;"><br>
              المُستلِم / صاحب العهدة: <input id="cst-receiver" placeholder="......................................" style="width:55%; display:inline; padding:4px; margin:0;">
            </p>
            <div id="cst-lines"></div>
            <button type="button" onclick="addDocDynamicLine('cst-lines', '....................................................................', true)" class="nav-btn no-print" style="margin-top:6px; font-size:11px;">+ إضافة بند عهدة/مساعدة</button>
            <div style="display:flex; justify-content:space-between; margin-top:28px; font-weight:700; font-size:13px;">
              <span>المُسلِّم</span><span>المُستلِم</span><span>اعتماد الإدارة</span>
            </div>
          </div>
          ${footer}
        </div>
        <button type="button" onclick="printOfficialDocSheetOnly('custody_handover', 'cst-doc-num', 'cst-doc-date', 'cst-receiver')" class="action-btn no-print">💾 حفظ وطباعة محضر العهدة</button>`;
            window.addDocDynamicLine('cst-lines', '....................................................................', true);
    } else if (type === 'stocktake') {
      const nextStkNum = window.generateNextOfficialDocNumber('stocktake');
      editor.innerHTML = `
        <div id="printable-official-sheet" class="card" style="background:#fff; color:#0f172a;">
          <div>
            ${header}
            <h4 style="text-align:center; text-decoration:underline; margin:6px 0 14px;">
              محضر جرد مخزني / تسوية عهدة رقم ( <input id="stk-doc-num" value="${window.escapeHtml(nextStkNum)}" style="width:145px; display:inline; padding:3px; margin:0; text-align:center; font-weight:700;"> )
            </h4>
            <p style="font-size:13px; line-height:2.1;">
              التاريخ: <input id="stk-doc-date" type="date" value="${today}" style="width:140px; display:inline; padding:3px; margin:0;">
              — المخزن / الموقع: <input id="stk-loc" placeholder="مخزن المؤسسة الرئيسي" style="width:55%; display:inline; padding:4px; margin:0;">
            </p>
            <div id="stk-lines"></div>
            <button type="button" onclick="addDocDynamicLine('stk-lines', '....................................................................', true)" class="nav-btn no-print" style="margin-top:6px; font-size:11px;">+ إضافة صنف للجرد</button>
            <div style="display:flex; justify-content:space-between; margin-top:28px; font-weight:700; font-size:13px;">
              <span>أمين المخزن</span><span>لجنة الجرد</span><span>رئيس مجلس الأمناء</span>
            </div>
          </div>
          ${footer}
        </div>
        <button type="button" onclick="printOfficialDocSheetOnly('stocktake', 'stk-doc-num', 'stk-doc-date', 'stk-loc')" class="action-btn no-print" style="background:#064e3b; color:#fff;">💾 حفظ وطباعة محضر الجرد</button>`;
      window.addDocDynamicLine('stk-lines', '....................................................................', true);
    } else if (type === 'purchase' || type === 'valuation') {
      const isPurchase = type === 'purchase';
      const nextFinNum = window.generateNextOfficialDocNumber(type);
      editor.innerHTML = `
        <div class="card" style="background:#fff; color:#0f172a;">
          <h4 style="margin:0 0 10px; color:${isPurchase ? '#065f46' : '#5b21b6'};">${isPurchase ? '🛒 محضر شراء رسمي (لجنة المشتريات)' : '⚖️ محضر تثمين وتقييم عيني'}</h4>
          <div class="grid-3">
            <div><label style="font-size:11px;">رقم المحضر:</label><input id="fin-doc-num" value="${window.escapeHtml(nextFinNum)}" style="margin:0; font-weight:700;"></div>
            <div><label style="font-size:11px;">التاريخ:</label><input id="fin-doc-date" type="date" value="${today}" style="margin:0;"></div>
            <div><label style="font-size:11px;">${isPurchase ? 'اسم المورد *:' : 'اسم المتبرع / المصدر *:'}</label><input id="fin-party" placeholder="الاسم..." style="margin:0;"></div>
          </div>
          <div class="grid-2" style="margin-top:8px;">
            <div><label style="font-size:11px;">أعضاء اللجنة:</label><input id="fin-committee" placeholder="أ/ فلان، أ/ فلان..." style="margin:0;"></div>
            <div><label style="font-size:11px;">ملاحظات / عروض الأسعار:</label><input id="fin-notes" placeholder="تفاصيل..." style="margin:0;"></div>
          </div>
          <div style="overflow-x:auto; margin-top:10px;">
            <table>
              <thead><tr><th style="width:40px;">م</th><th>الصنف</th><th style="width:80px;">الوحدة</th><th style="width:85px;">الكمية</th><th style="width:100px;">${isPurchase ? 'سعر الوحدة' : 'القيمة التقديرية'}</th><th style="width:100px;">الإجمالي</th><th style="width:45px;">حذف</th></tr></thead>
              <tbody id="fin-items-tbody"></tbody>
              <tfoot><tr><th colspan="5" style="text-align:left;">الإجمالي الكلي (ج.م):</th><th id="fin-grand-total" style="text-align:center;">0</th><th></th></tr></tfoot>
            </table>
          </div>
          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:10px;">
            <button type="button" onclick="addFinancialItemRow('fin-items-tbody')" class="nav-btn btn-gold" style="font-size:12px;">+ إضافة صنف</button>
            <button type="button" onclick="saveAndPrintFinancialDoc('${type}')" class="action-btn" style="background:${isPurchase ? '#065f46' : '#5b21b6'}; color:#fff;">💾 حفظ وطباعة المحضر</button>
          </div>
        </div>`;
      window.addFinancialItemRow('fin-items-tbody');
    } else if (type === 'payment_voucher') {
      const nextPayNum = window.generateNextOfficialDocNumber('payment_voucher');
      editor.innerHTML = `
        <div id="printable-official-sheet" class="card" style="background:#fff; color:#0f172a;">
          <div>
            ${header}
            <h4 style="text-align:center; text-decoration:underline; margin:6px 0 14px;">إذن / سند صرف نقدي رقم ( <input id="pay-doc-num" value="${window.escapeHtml(nextPayNum)}" style="width:145px; display:inline; padding:3px; margin:0; text-align:center; font-weight:700;"> )</h4>
            <p style="font-size:13px; line-height:2.1;">
              التاريخ: <input id="pay-doc-date" type="date" value="${today}" style="width:140px; display:inline; padding:3px; margin:0;"><br>
              يُصرف للسيد / الجهة: <input id="pay-to" placeholder="................................................" style="width:65%; display:inline; padding:4px; margin:0;"><br>
              مبلغ وقدره: <input placeholder="..................." style="width:150px; display:inline; padding:4px; margin:0;"> جنيه مصري (فقط: <input placeholder="........................................" style="width:45%; display:inline; padding:4px; margin:0;">)<br>
              وذلك قيمة / مقابل: <input placeholder="مساعدة مالية / مشتريات / مصروفات تشغيل..." style="width:68%; display:inline; padding:4px; margin:0;"><br>
              البند المحاسبي: <select style="width:190px; display:inline; padding:3px; margin:0;"><option>زكاة مال</option><option>صدقة / مساعدات</option><option>مشروعات وقوافل</option><option>مصاريف إدارية</option></select>
            </p>
            <div style="display:flex; justify-content:space-between; margin-top:32px; font-weight:700; font-size:13px;">
              <span>توقيع المستلم: ....................</span><span>أمين الصندوق: ....................</span><span>اعتماد رئيس مجلس الأمناء: ....................</span>
            </div>
          </div>
          ${footer}
        </div>
        <button type="button" onclick="printOfficialDocSheetOnly('payment_voucher', 'pay-doc-num', 'pay-doc-date', 'pay-to')" class="action-btn no-print" style="background:#be123c; color:#fff;">💾 حفظ وطباعة سند الصرف</button>`;
    } else if (type === 'exec_committee' || type === 'disposal' || type === 'tender') {
      const titlesMap = { exec_committee: 'محضر اجتماع اللجنة التنفيذية', disposal: 'محضر إعدام / تكهين أصناف تالفة', tender: 'محضر فتح مظاريف وترسية عروض أسعار' };
      const nextMiscNum = window.generateNextOfficialDocNumber(type);
      editor.innerHTML = `
        <div id="printable-official-sheet" class="card" style="background:#fff; color:#0f172a;">
          <div>
            ${header}
            <h4 style="text-align:center; text-decoration:underline; margin:6px 0 14px;">${titlesMap[type]} رقم ( <input id="misc-doc-num" value="${window.escapeHtml(nextMiscNum)}" style="width:145px; display:inline; padding:3px; margin:0; text-align:center; font-weight:700;"> )</h4>
            <p style="font-size:13px; line-height:2.1;">
              التاريخ: <input id="misc-doc-date" type="date" value="${today}" style="width:140px; display:inline; padding:3px; margin:0;">
              — الموضوع / البيان: <input id="misc-title" placeholder="................................................" style="width:55%; display:inline; padding:4px; margin:0;">
            </p>
            <div id="misc-lines"></div>
            <button type="button" onclick="addDocDynamicLine('misc-lines', '....................................................................', true)" class="nav-btn no-print" style="margin-top:6px; font-size:11px;">+ إضافة بند / سطر</button>
            <div style="display:flex; justify-content:space-between; margin-top:32px; font-weight:700; font-size:13px;">
              <span>أعضاء اللجنة: ....................</span><span>أمين الصندوق / المخزن: ....................</span><span>اعتماد رئيس مجلس الأمناء: ....................</span>
            </div>
          </div>
          ${footer}
        </div>
        <button type="button" onclick="printOfficialDocSheetOnly('${type}', 'misc-doc-num', 'misc-doc-date', 'misc-title')" class="action-btn no-print" style="background:#064e3b; color:#fff;">💾 حفظ وطباعة المحضر</button>`;
      window.addDocDynamicLine('misc-lines', '....................................................................', true);
    }
  };

     window.openPartnerRegister = function() {
    document.getElementById('login-box')?.classList.add('hidden');
    const box = document.getElementById('partner-register-box');
    if (!box) return;
    box.classList.remove('hidden');
    box.innerHTML = `
      <h4 style="color:var(--primary-dark); margin-top:0;">+ طلب انضمام جديد للمنظومة</h4>
      <form onsubmit="event.preventDefault(); submitNewMembershipRequest();">
        <select id="req-role">
          <optgroup label="🏛️ العمل الخيري والإدارة">
            <option value="researcher">باحث ميداني</option>
            <option value="volunteer">متطوع</option>
            <option value="partner">جهة شريكة / جمعية</option>
            <option value="donor">جهة مانحة</option>
          </optgroup>
          <optgroup label="🏥 الطاقم الطبي والفني">
            <option value="med_doctor">طبيب معالج</option>
            <option value="med_nurse">تمريض وفرز طبي</option>
            <option value="med_reception">موظف استقبال وخزينة</option>
            <option value="med_lab">أخصائي معمل وأشعة</option>
            <option value="med_pharmacist">صيدلي</option>
            <option value="med_accountant">محاسب طبي ورواتب</option>
          </optgroup>
          <optgroup label="🛠️ الخدمات المعاونة والتشغيل">
            <option value="srv_security">أمن وحراسة</option>
            <option value="srv_cleaner">عامل نظافة وتعقيم</option>
            <option value="srv_buffet">عامل بوفيه وضيافة</option>
            <option value="srv_driver">سائق / مندوب تحصيل</option>
            <option value="srv_maintenance">فني صيانة وتشغيل</option>
          </optgroup>
        </select>
        <input id="req-name" placeholder="الاسم الكامل أو اسم الجهة *" required>
        <input id="req-job" placeholder="التخصص الطبي / المؤهل / المسمى الوظيفي">
        <input id="req-phone" maxlength="11" placeholder="رقم الهاتف / واتساب (11 رقم) *" required>
        <input id="req-email" type="email" autocomplete="username" placeholder="البريد الإلكتروني (إلزامي) *" required>
        <input id="req-pass" type="password" autocomplete="new-password" placeholder="كلمة المرور المقترحة *" required>
        <button type="submit" class="action-btn" style="width:100%; margin-bottom:8px;">إرسال طلب الانضمام (بانتظار الاعتماد)</button>
        <button type="button" onclick="location.reload()" class="nav-btn" style="width:100%;">رجوع</button>
      </form>`;
  };

    window.submitNewMembershipRequest = async function() {
    const role = document.getElementById('req-role')?.value || 'researcher';
    const full_name = (document.getElementById('req-name')?.value || '').trim();
    const job_title = (document.getElementById('req-job')?.value || '').trim();
    const phone = (document.getElementById('req-phone')?.value || '').trim();
    const email = (document.getElementById('req-email')?.value || '').trim().toLowerCase();
    const password_hash = (document.getElementById('req-pass')?.value || '').trim();

    if (!full_name || !phone || !email || !password_hash) {
      return alert('⚠️ استكمل جميع الحقول الأساسية بما فيها البريد الإلكتروني ورقم الهاتف.');
    }
    if (!/^01[0125]\d{8}$/.test(phone)) {
      return alert('⚠️ رقم الهاتف يجب أن يتكون من 11 رقماً يبدأ بـ 01.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return alert('⚠️ يرجى إدخال بريد إلكتروني صحيح.');
    }

    const prefixMap = {
      volunteer: 'VOL', partner: 'PRT', donor: 'DNR', researcher: 'RES',
      med_doctor: 'DOC', med_nurse: 'NRS', med_reception: 'REC',
      med_lab: 'LAB', med_pharmacist: 'PHM', med_accountant: 'ACC',
      srv_security: 'SEC', srv_cleaner: 'CLN', srv_buffet: 'BUF',
      srv_driver: 'DRV', srv_maintenance: 'MNT'
    };
    const member_code = (prefixMap[role] || 'MEM') + '-' + Math.floor(1000 + Math.random() * 9000);

    const { error } = await window.supabaseClient.from('users_profiles').insert([{
      member_code,
      full_name,
      job_title,
      phone,
      email,
      password_hash,
      role,
      account_status: 'pending'
    }]);
    if (error) return alert('❌ خطأ: ' + error.message);

    const officialWhatsApp = (window.FOUNDATION_CONFIG && window.FOUNDATION_CONFIG.whatsappPhone) || '01000880156';
    const noticeMsg = [
      `مؤسسة الحافظ للتنمية والخدمات (واتساب رسمي: ${officialWhatsApp})`,
      `تم استلام طلب انضمامكم بنجاح بكود (${member_code}) وهو قيد المراجعة والاعتماد.`,
      `الاسم: ${full_name}`,
      job_title ? `التخصص / الوظيفة: ${job_title}` : '',
      `البريد الإلكتروني: ${email}`
    ].filter(Boolean).join('\n');

    await sendDualChannelNotice({
      phone,
      email,
      subject: `تأكيد استلام طلب الانضمام (${member_code}) - مؤسسة الحافظ`,
      message: noticeMsg
    });

    alert('✅ تم إرسال طلب الانضمام وحفظه في قاعدة البيانات بنجاح. سيتم مراجعته وتفعيله من الإدارة.');
    location.reload();
  };

    // === إضافات الإدارة المتكاملة: التبرعات + الحملة المباشرة + الشركاء + المتطوعون + النسخ الاحتياطي والاستعادة ===
  window.ALL_ADMIN_DONATIONS = window.ALL_ADMIN_DONATIONS || [];
  window.ALL_ADMIN_VOLUNTEERS = window.ALL_ADMIN_VOLUNTEERS || [];

    window.renderAdminDonationsTab = async function() {
    const box = document.getElementById('admin-tab-donations');
    if (!box) return;
    box.innerHTML = '<p style="font-size:13px;">⏳ جارٍ تحميل سجل التبرعات...</p>';
    const { data } = await window.supabaseClient.from('donations').select('*').order('created_at', { ascending: false });
    window.ALL_ADMIN_DONATIONS = data || [];
    const list = window.ALL_ADMIN_DONATIONS;

    const totalBank = list.filter(d => d.donation_kind === 'bank_transfer' && d.status === 'approved')
      .reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const pendingCnt = list.filter(d => d.status !== 'approved' && d.status !== 'not_completed').length;

    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; background:#ecfdf5; padding:12px; border-radius:10px; border:1px solid #a7f3d0; margin-bottom:12px; color:#064e3b;">
        <div><strong>💰 التبرعات البنكية المعتمدة:</strong> ${totalBank.toLocaleString('ar-EG')} ج.م | <strong>⏳ بانتظار المراجعة:</strong> ${pendingCnt}</div>
        <button type="button" onclick="renderAdminDonationsTab()" class="nav-btn" style="font-size:12px;">🔄 تحديث</button>
      </div>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>كود التبرع</th><th>النوع</th><th>المتبرع والهاتف</th><th>القيمة / الصنف</th>
              <th>المصرف / الوجهة</th><th>المرجع / التسليم</th><th>الحالة</th><th>الإجراء</th>
            </tr>
          </thead>
          <tbody>
            ${list.length === 0 ? '<tr><td colspan="8" style="text-align:center;">لا توجد تبرعات مسجلة بعد.</td></tr>' : list.map(d => {
              const isBank = d.donation_kind === 'bank_transfer';
              const valText = isBank
                ? `${Number(d.amount || 0).toLocaleString('ar-EG')} ج.م${d.admin_support_amount ? ' (+' + d.admin_support_amount + ' إداري)' : ''}`
                : `${window.escapeHtml(d.item_category || '')}: ${window.escapeHtml(d.item_description || '')} (${window.escapeHtml(d.item_quantity || '')})`;
              const refText = isBank
                ? `مرجع: ${window.escapeHtml(d.transfer_ref || '—')}${d.receipt_image_url ? ` <a href="${escapeAttr(window.normalizeDriveImageUrl ? window.normalizeDriveImageUrl(d.receipt_image_url) : d.receipt_image_url)}" target="_blank">[صورة]</a>` : ''}`
                : `${window.escapeHtml(d.delivery_method || '')} ${d.donor_address ? '(' + window.escapeHtml(d.donor_address) + ')' : ''}`;
              const stBadge = d.status === 'approved'
                ? `<span style="color:#047857; font-weight:800;">✅ معتمد (${window.escapeHtml(d.linked_doc_number || '')})</span>`
                : (d.status === 'not_completed'
                    ? `<span style="color:#b91c1c; font-weight:800;">❌ لم يتم / ملغى</span>`
                    : `<span style="color:#b45309; font-weight:800;">⏳ قيد المراجعة</span>`);

              return `
                <tr>
                  <td><strong>${window.escapeHtml(d.donation_code)}</strong>${d.is_campaign_contribution ? '<br><span style="font-size:10px; background:#fef3c7; color:#92400e; padding:1px 5px; border-radius:4px;">🎯 حملة</span>' : ''}</td>
                  <td>${isBank ? '🏦 تحويل بنكي' : '📦 تبرع عيني'}</td>
                  <td>${window.escapeHtml(d.donor_name || 'فاعل خير')}<br><small>${window.escapeHtml(d.phone || '')}</small></td>
                  <td><strong>${valText}</strong></td>
                  <td>${window.escapeHtml(d.sharia_category || 'تبرع عيني')}</td>
                  <td>${refText}</td>
                  <td>${stBadge}</td>
                  <td style="display:flex; gap:4px; flex-wrap:wrap;">
                    ${d.status !== 'approved' ? `<button type="button" onclick="approveDonationRecord('${escapeAttr(d.id)}')" class="action-btn" style="font-size:11px; padding:4px 8px;">✅ اعتماد وشكر</button>` : ''}
                    ${d.status === 'approved' ? `<button type="button" onclick="sendDonationFinalThanks('${escapeAttr(d.id)}')" class="nav-btn" style="font-size:11px; padding:4px 8px;">💬 شكر</button>` : ''}
                    ${d.status !== 'not_completed' ? `<button type="button" onclick="markDonationNotCompleted('${escapeAttr(d.id)}')" class="nav-btn" style="background:#f59e0b; color:#fff; font-size:11px; padding:4px 8px;">❌ لم يتم</button>` : ''}
                    <button type="button" onclick="editDonationRecord('${escapeAttr(d.id)}')" class="nav-btn" style="background:#4f46e5; color:#fff; font-size:11px; padding:4px 7px;">✏️</button>
                    <button type="button" onclick="deleteDonationRecord('${escapeAttr(d.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; font-size:11px; padding:4px 7px;">🗑️</button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  };


  window.approveDonationRecord = async function(donId) {
    const d = (window.ALL_ADMIN_DONATIONS || []).find(x => String(x.id) === String(donId));
    if (!d) return;
    if (!confirm(`تأكيد اعتماد استلام التبرع (${d.donation_code}) وإرسال رسالة الشكر النهائية للمتبرع؟`)) return;

    const isBank = d.donation_kind === 'bank_transfer';
    const docNum = (isBank ? 'CSH-' : 'DEP-') + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);

    const { error } = await window.supabaseClient.from('donations').update({
      status: 'approved', linked_doc_number: docNum,
      approved_by: window.currentUser?.name || 'الإدارة', approved_at: new Date().toISOString()
    }).eq('id', d.id);
    if (error) return alert('❌ تعذر اعتماد التبرع: ' + error.message);

    if (d.is_campaign_contribution && isBank && Number(d.amount) > 0) {
      const cfg = await window.getFoundationSettings();
      const nextVal = (Number(cfg.campaign_current) || 0) + Number(d.amount);
      await window.supabaseClient.from('site_settings').update({ campaign_current: nextVal }).eq('id', 1);
    }

    d.status = 'approved';
    d.linked_doc_number = docNum;
    window.sendDonationFinalThanks(d.id);
    window.renderAdminDonationsTab();
  };

  window.sendDonationFinalThanks = function(donId) {
    const d = (window.ALL_ADMIN_DONATIONS || []).find(x => String(x.id) === String(donId));
    if (!d) return;
    const isBank = d.donation_kind === 'bank_transfer';
    const detailText = isBank
      ? `تبرعكم المالي عبر التحويل البنكي بمبلغ ${d.amount} ج.م لصالح (${d.sharia_category || 'أوجه الخير'}) وإدراجه رسمياً بإيصال رقم (${d.linked_doc_number})`
      : `تبرعكم العيني (${d.item_category}: ${d.item_description} - الكمية: ${d.item_quantity}) وإيداعه رسمياً بمخزن المؤسسة بإذن رقم (${d.linked_doc_number})`;

    window.triggerInstantWhatsApp(d.phone,
      `مؤسسة الحافظ للتنمية والخدمات (إشهار 2202 لسنة 2025)\n` +
      `جزاكم الله خيراً أ/ ${d.donor_name || 'فاعل خير'}، نؤكد لكم أنه تم مراجعة واعتماد استلام ${detailText}.\n` +
      `نسأل الله أن يتقبل منكم ويبارك في مالكم وأهلكم.`);
  };
    window.markDonationNotCompleted = async function(donId) {
    const d = (window.ALL_ADMIN_DONATIONS || []).find(x => String(x.id) === String(donId));
    if (!d) return;
    const reason = prompt('سبب عدم إتمام التبرع (اختياري — مثال: لم يظهر التحويل في كشف الحساب):', '') ?? null;
    if (reason === null) return;
    const { error } = await window.supabaseClient.from('donations').update({ status: 'not_completed' }).eq('id', d.id);
    if (error) return alert('❌ تعذر التحديث: ' + error.message);
    window.renderAdminDonationsTab();
  };

  window.editDonationRecord = async function(donId) {
    const d = (window.ALL_ADMIN_DONATIONS || []).find(x => String(x.id) === String(donId));
    if (!d) return;
    const newName = prompt('تعديل اسم المتبرع:', d.donor_name || 'فاعل خير');
    if (newName === null) return;
    const newPhone = prompt('تعديل رقم الهاتف:', d.phone || '');
    if (newPhone === null) return;
    const patch = { donor_name: newName.trim() || 'فاعل خير', phone: newPhone.trim() };
    if (d.donation_kind === 'bank_transfer') {
      const newAmt = prompt('تعديل المبلغ (جنيه مصري):', String(d.amount || 0));
      if (newAmt === null) return;
      patch.amount = Number(newAmt) || 0;
    } else {
      const newQty = prompt('تعديل الكمية / العدد:', String(d.item_quantity || ''));
      if (newQty === null) return;
      patch.item_quantity = newQty.trim();
    }
    const { error } = await window.supabaseClient.from('donations').update(patch).eq('id', d.id);
    if (error) return alert('❌ تعذر التعديل: ' + error.message);
    window.renderAdminDonationsTab();
  };

  window.deleteDonationRecord = async function(donId) {
    if (!confirm('⚠️ هل أنت متأكد من حذف سجل هذا التبرع نهائياً؟')) return;
    const { error } = await window.supabaseClient.from('donations').delete().eq('id', donId);
    if (error) return alert('❌ تعذر الحذف: ' + error.message);
    window.renderAdminDonationsTab();
  };

    window.renderAdminCampaignAndSettingsTab = async function(forceRefresh = false) {
    const box = document.getElementById('admin-tab-campaign');
    if (!box) return;

    // 1. إذا كانت البيانات محملة مسبقاً، اعرضها فوراً دون انتظار الشبكة
    if (!forceRefresh && window._CAMP_TAB_HTML_CACHE && box.innerHTML.trim() === '') {
      box.innerHTML = window._CAMP_TAB_HTML_CACHE;
    } else if (!window._CAMP_TAB_HTML_CACHE) {
      box.innerHTML = '<p style="font-size:13px; color:#064e3b;">⏳ جارٍ تحميل الحملات والإعدادات...</p>';
    }

    try {
      const [cfg, campsRes] = await Promise.all([
        window.SITE_CONFIG_CACHE ? Promise.resolve(window.SITE_CONFIG_CACHE) : (typeof window.getFoundationSettings === 'function' ? window.getFoundationSettings() : Promise.resolve({})),
        window.supabaseClient
          .from('campaigns')
          .select('id, title, description, unit, target_amount, current_amount, is_active, created_at')
          .order('created_at', { ascending: false })
          .limit(15)
      ]);
      window.ALL_ADMIN_CAMPAIGNS = campsRes.data || [];
      // ... أكمل باقي كود بناء box.innerHTML كما هو ثم احفظ النسخة في الكاش في نهاية الدالة:
          
    box.innerHTML = `
      <div style="background:#fffbeb; border:1px solid #f59e0b; padding:14px; border-radius:10px; margin-bottom:14px; color:#0f172a;">
        <h4 id="camp-form-heading" style="margin:0 0 10px; color:#92400e;">🎯 نشر أو تعديل حملة ميدانية في الصفحة الرئيسية</h4>
        <input type="hidden" id="edit-camp-id" value="">
        <div class="grid-2">
          <div><label style="font-size:12px;">عنوان الحملة *:</label><input id="new-camp-title" placeholder="مثال: حملة دفء الشتاء وتوفير البطاطين" style="margin:0;"></div>
          <div><label style="font-size:12px;">وحدة القياس *:</label><input id="new-camp-unit" value="بطانية" placeholder="بطانية / جنيه / كتاب / كرتونة" style="margin:0;"></div>
        </div>
        <div style="margin-top:8px;"><label style="font-size:12px;">وصف الحملة المختصر:</label><input id="new-camp-desc" placeholder="تفاصيل الحملة والقرى المستهدفة..." style="margin:0;"></div>
        <div class="grid-3" style="margin-top:8px;">
          <div><label style="font-size:12px;">الهدف الإجمالي *:</label><input id="new-camp-target" type="number" value="500" style="margin:0;"></div>
          <div><label style="font-size:12px;">الرصيد المحقق حالياً:</label><input id="new-camp-current" type="number" value="0" style="margin:0;"></div>
          <div>
            <label style="font-size:12px;">📷 صورة الحملة (اختياري):</label>
            <div style="display:flex; align-items:center; gap:8px;">
              <input type="file" id="new-camp-img" accept="image/*" onchange="previewAndCompressImage(this, 'prev-camp-img')" style="margin:0; flex:1;">
              <img id="prev-camp-img" class="hidden" style="width:48px; height:48px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;">
            </div>
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
          <button type="button" id="btn-publish-camp" onclick="adminSaveOrPublishCampaign()" class="action-btn" style="background:#047857;">🚀 نشر / حفظ الحملة</button>
          <button type="button" onclick="resetCampaignForm()" class="nav-btn">➕ حملة جديدة</button>
        </div>

        <div class="grid-2" style="margin-top:14px;">
          ${window.ALL_ADMIN_CAMPAIGNS.map(c => {
            const img = c.image_url ? (window.normalizeDriveImageUrl ? window.normalizeDriveImageUrl(c.image_url) : c.image_url) : '';
            return `
              <div style="background:#fff; border:1px solid #cbd5e1; padding:12px; border-radius:8px;">
                ${img && img !== 'logo.jpg' ? `<img src="${escapeAttr(img)}" style="width:100%; height:140px; object-fit:cover; border-radius:6px; margin-bottom:6px;" onerror="this.style.display='none'">` : ''}
                <strong>${window.escapeHtml(c.title)}</strong>
                <p style="font-size:12px; margin:4px 0;">المحقق: <strong>${c.current_amount}</strong> من <strong>${c.target_amount} ${window.escapeHtml(c.unit || '')}</strong></p>
                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">
                  <button type="button" onclick="adminEditCampaign('${escapeAttr(c.id)}')" class="nav-btn btn-gold" style="font-size:11px; padding:4px 8px;">✏️ تعديل</button>
                  <button type="button" onclick="adminDeleteCampaign('${escapeAttr(c.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; font-size:11px; padding:4px 8px;">🗑️ حذف</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>

      <div style="background:var(--bg-color); border:1px solid var(--border); padding:14px; border-radius:10px;">
        <h4 style="margin:0 0 10px; color:var(--primary-dark);">⚙️ إعدادات المؤسسة والحساب البنكي الرسمي</h4>
        <div class="grid-2">
          <div><label style="font-size:12px;">اسم البنك والفرع المعتمد للتبرعات:</label><input id="cfg-bank-title" value="${escapeAttr(cfg.bank_account_title || '')}" style="margin:0;"></div>
          <div><label style="font-size:12px;">رقم الحساب البنكي الرسمي:</label><input id="cfg-bank-num" value="${escapeAttr(cfg.bank_account_number || '')}" style="margin:0;"></div>
        </div>
        <div class="grid-3" style="margin-top:8px;">
          <div><label style="font-size:12px;">رقم الواتساب الرسمي:</label><input id="cfg-wa-phone" value="${escapeAttr(cfg.phone_whatsapp || '01000880156')}" style="margin:0;"></div>
          <div><label style="font-size:12px;">هاتف الإدارة:</label><input id="cfg-adm-phone" value="${escapeAttr(cfg.phone_admin || '01155540066')}" style="margin:0;"></div>
          <div><label style="font-size:12px;">البريد الإلكتروني الرسمي:</label><input id="cfg-adm-email" value="${escapeAttr(cfg.admin_email || 'alhafiz52025@gmail.com')}" style="margin:0;"></div>
        </div>
        <div style="margin-top:8px;"><label style="font-size:12px;">عنوان المقر الرئيسي:</label><input id="cfg-hq-addr" value="${escapeAttr(cfg.hq_address || '')}" style="margin:0;"></div>
        <button type="button" onclick="adminSaveGeneralFoundationSettings()" class="action-btn" style="margin-top:10px;">💾 حفظ الإعدادات العامة للمؤسسة</button>
           <div style="background:#ecfdf5; border:1px solid #10b981; padding:14px; border-radius:10px; margin-top:14px; color:#064e3b;">
     <h4 style="margin:0 0 8px;">🎛️ التحكم في أنواع المساعدات المتاحة للتقديم حالياً</h4>
     <p style="font-size:12px; margin:0 0 10px;">حدّد البرامج المتاحة حالياً لاستقبال طلبات المواطنين (البرامج غير المحددة تُغلق مؤقتاً في استمارة التقديم):</p>
     <div class="grid-2" style="gap:8px;">
       ${(window.AID_TYPES || []).map(aid => {
         const activeList = (Array.isArray(cfg.active_aid_types) && cfg.active_aid_types.length > 0) ? cfg.active_aid_types : (window.AID_TYPES || []);
         const isChecked = activeList.includes(aid);
         return `
           <label style="display:flex; align-items:center; gap:8px; background:#fff; padding:8px 10px; border-radius:8px; border:1px solid #cbd5e1; font-size:13px; cursor:pointer; margin:0;">
             <input type="checkbox" class="chk-active-aid" value="${escapeAttr(aid)}" ${isChecked ? 'checked' : ''} style="width:auto; margin:0;">
             <span>${window.escapeHtml(aid)}</span>
           </label>`;
       }).join('')}
     </div>
     <button type="button" onclick="adminSaveActiveAidTypes()" class="action-btn" style="margin-top:10px; background:#047857;">💾 حفظ البرامج المتاحة حالياً</button>
   </div>
      </div>`;
      window._CAMP_TAB_HTML_CACHE = box.innerHTML;
    } catch (err) {
      box.innerHTML = `<p style="color:#b91c1c; font-size:13px;">❌ تعذر تحميل البيانات: ${window.escapeHtml(err.message || err)}</p>`;
    }
  };
  window.resetCampaignForm = function() {
    document.getElementById('edit-camp-id').value = '';
    document.getElementById('new-camp-title').value = '';
    document.getElementById('new-camp-desc').value = '';
    document.getElementById('new-camp-target').value = '500';
    document.getElementById('new-camp-current').value = '0';
    const prev = document.getElementById('prev-camp-img');
    if (prev) { prev.src = ''; prev.classList.add('hidden'); }
  };

  window.adminEditCampaign = function(id) {
    const c = (window.ALL_ADMIN_CAMPAIGNS || []).find(x => String(x.id) === String(id));
    if (!c) return;
    document.getElementById('edit-camp-id').value = c.id;
    document.getElementById('new-camp-title').value = c.title || '';
    document.getElementById('new-camp-unit').value = c.unit || 'بطانية';
    document.getElementById('new-camp-desc').value = c.description || '';
    document.getElementById('new-camp-target').value = c.target_amount || 500;
    document.getElementById('new-camp-current').value = c.current_amount || 0;
    const prev = document.getElementById('prev-camp-img');
    if (prev && c.image_url) { prev.src = window.normalizeDriveImageUrl(c.image_url); prev.classList.remove('hidden'); }
    document.getElementById('new-camp-title').focus();
  };

    window.adminSaveOrPublishCampaign = async function() {
    const editId = (document.getElementById('edit-camp-id')?.value || '').trim();
    const title = (document.getElementById('new-camp-title')?.value || '').trim();
    const unit = (document.getElementById('new-camp-unit')?.value || 'بطانية').trim();
    const description = (document.getElementById('new-camp-desc')?.value || '').trim();
    const target_amount = Number(document.getElementById('new-camp-target')?.value || 500);
    const current_amount = Number(document.getElementById('new-camp-current')?.value || 0);
    const rawFile = document.getElementById('new-camp-img')?.files?.item(0);

    if (!title) return alert('⚠️ اكتب عنوان الحملة أولاً.');
    const btn = document.getElementById('btn-publish-camp');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ ضغط الصورة والحفظ...'; }

    try {
      let image_url = '';
      if (rawFile && typeof window.uploadPublicDisplayImage === 'function') {
        image_url = await window.uploadPublicDisplayImage(rawFile, 'campaigns');
      }

      const payload = { title, description, unit, target_amount, current_amount, is_active: true };
      if (image_url) payload.image_url = image_url;

      const { error } = editId
        ? await window.supabaseClient.from('campaigns').update(payload).eq('id', editId)
        : await window.supabaseClient.from('campaigns').insert([payload]);
      if (error) throw error;

      // 1. تحديث ذاكرة الصفحة الرئيسية الفورية (0 ثانية انتظار)
      try {
        localStorage.removeItem('hf_active_campaigns_cache');
        const pct = Math.min(100, Math.round((current_amount / (target_amount || 1)) * 100));
        const rem = Math.max(0, target_amount - current_amount);
        if (document.getElementById('camp-title')) document.getElementById('camp-title').textContent = title;
        if (document.getElementById('camp-desc')) document.getElementById('camp-desc').textContent = description;
        if (document.getElementById('camp-progress-fill')) document.getElementById('camp-progress-fill').style.width = pct + '%';
        if (document.getElementById('camp-stats')) {
          document.getElementById('camp-stats').innerHTML = `تم تحقيق: <strong>${current_amount} ${unit}</strong> (${pct}%) من إجمالي <strong>${target_amount} ${unit}</strong> — المتبقي: <strong>${rem} ${unit}</strong>`;
        }
      } catch (_) {}

      // 2. مسح كاش الإعدادات وإعادة رسم التبويب فوراً
      window._CAMP_TAB_HTML_CACHE = null;
      alert(editId ? '✅ تم تعديل الحملة بنجاح!' : '✅ تم نشر الحملة الجديدة بصورتها بنجاح!');
      await window.renderAdminCampaignAndSettingsTab(true);
    } catch (err) {
      alert('❌ تعذر الحفظ: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🚀 نشر / حفظ الحملة'; }
    }
  };

  window.adminUpdateCampaignProgress = async function(id, curVal) {
    const nextVal = prompt('أدخل الرصيد المحقق الجديد للحملة:', String(curVal));
    if (nextVal === null) return;
    await window.supabaseClient.from('campaigns').update({ current_amount: Number(nextVal) || 0 }).eq('id', id);
    window.renderAdminCampaignAndSettingsTab();
  };

  window.adminDeleteCampaign = async function(id) {
    if (!confirm('هل أنت متأكد من حذف هذه الحملة نهائياً؟')) return;
    await window.supabaseClient.from('campaigns').delete().eq('id', id);
    window.renderAdminCampaignAndSettingsTab();
  };

  window.adminSaveGeneralFoundationSettings = async function() {
    const patch = {
      id: 1,
      bank_account_title: (document.getElementById('cfg-bank-title')?.value || '').trim(),
      bank_account_number: (document.getElementById('cfg-bank-num')?.value || '').trim(),
      phone_whatsapp: (document.getElementById('cfg-wa-phone')?.value || '').trim(),
      phone_admin: (document.getElementById('cfg-adm-phone')?.value || '').trim(),
      admin_email: (document.getElementById('cfg-adm-email')?.value || '').trim(),
      hq_address: (document.getElementById('cfg-hq-addr')?.value || '').trim()
    };
    const { error } = await window.supabaseClient.from('site_settings').upsert([patch], { onConflict: 'id' });
    if (error) return alert('❌ تعذر حفظ الإعدادات: ' + error.message);
    alert('✅ تم حفظ الإعدادات العامة للمؤسسة بنجاح.');
  };
  window.adminSaveActiveAidTypes = async function() {
const selected = Array.from(document.querySelectorAll('.chk-active-aid:checked')).map(el => el.value);
if (selected.length === 0) return alert('⚠️ يجب تفعيل برنامج مساعدة واحد على الأقل.');
const { error } = await window.supabaseClient.from('site_settings').upsert([{ id: 1, active_aid_types: selected }], { onConflict: 'id' });
if (error) return alert('❌ تعذر حفظ البرامج المتاحة: ' + error.message);
window.ACTIVE_AID_TYPES = selected;
alert('✅ تم تحديث أنواع المساعدات المتاحة للتقديم بنجاح!');
   };
  window.renderAdminPartnersAndVolunteersTab = async function() {
    const box = document.getElementById('admin-tab-partners-vol');
    if (!box) return;
    box.innerHTML = '<p style="font-size:13px;">⏳ جارٍ تحميل سجلات الشركاء والمتطوعين...</p>';

    const [orgsRes, volsRes] = await Promise.all([
      window.supabaseClient.from('organizations').select('*').order('created_at', { ascending: false }),
      window.supabaseClient.from('volunteers').select('*').order('created_at', { ascending: false })
    ]);
    const orgs = orgsRes.data || [];
    const vols = volsRes.data || [];
    window.ALL_ADMIN_ORGANIZATIONS = orgs;
    window.ALL_ADMIN_VOLUNTEERS = vols;

    box.innerHTML = `
      <div style="background:var(--bg-color); border:1px solid var(--border); padding:12px; border-radius:10px; margin-bottom:14px;">
        <h4 id="org-form-heading" style="margin:0 0 8px; color:var(--primary-dark);">🤝 إضافة أو تعديل جمعية قاعدية أو مؤسسة شريكة</h4>
        <input type="hidden" id="edit-org-id" value="">
        <div class="grid-3">
          <input id="adm-org-name" placeholder="اسم الجمعية / المؤسسة *" style="margin:0;">
          <input id="adm-org-reg" placeholder="رقم الإشهار" style="margin:0;">
          <select id="adm-org-type" style="margin:0;">
            <option value="جمعية أهلية قاعدية">جمعية أهلية قاعدية</option>
            <option value="مؤسسة مانحة">مؤسسة مانحة</option>
            <option value="شركة راعية">شركة راعية</option>
          </select>
        </div>
        <div class="grid-3" style="margin-top:8px;">
          <input id="adm-org-rep" placeholder="اسم ممثل الجمعية / رئيس المجلس *" style="margin:0;">
          <input id="adm-org-phone" placeholder="رقم الهاتف / واتساب *" style="margin:0;">
          <input id="adm-org-scope" placeholder="القرية / نطاق العمل" style="margin:0;">
        </div>
        <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <label style="font-size:12px; font-weight:700; margin:0;">📷 شعار الجمعية/المؤسسة:</label>
          <input type="file" id="adm-org-logo" accept="image/*" onchange="previewAndCompressImage(this, 'prev-org-logo')" style="margin:0; max-width:240px;">
          <img id="prev-org-logo" class="hidden" style="width:44px; height:44px; object-fit:contain; border-radius:6px; border:1px solid #cbd5e1; background:#fff;">
          <button type="button" id="btn-save-org" onclick="adminSaveOrAddPartnerOrg()" class="action-btn" style="margin:0;">💾 حفظ واعتماد الشريك</button>
          <button type="button" onclick="resetPartnerOrgForm()" class="nav-btn" style="margin:0;">➕ جديد</button>
        </div>
        <div style="overflow-x:auto; margin-top:10px;">
          <table>
            <thead><tr><th>الشعار</th><th>الجمعية / المؤسسة</th><th>رقم الإشهار</th><th>ممثل الجمعية والهاتف</th><th>النطاق</th><th>الظهور بالرئيسية</th><th>إجراءات</th></tr></thead>
            <tbody>
              ${orgs.map(o => {
                const logoSrc = o.logo_url ? (window.normalizeDriveImageUrl ? window.normalizeDriveImageUrl(o.logo_url) : o.logo_url) : '';
                return `
                <tr>
                  <td>${logoSrc ? `<img src="${escapeAttr(logoSrc)}" style="width:42px; height:42px; object-fit:contain; border-radius:6px; border:1px solid #cbd5e1; background:#fff;" onerror="this.style.display='none'">` : '—'}</td>
                  <td><strong>${window.escapeHtml(o.org_name || o.name || '')}</strong><br><small>${window.escapeHtml(o.org_type || '')}</small></td>
                  <td>${window.escapeHtml(o.registration_number || '-')}</td>
                  <td>${window.escapeHtml(o.representative_name || '-')}<br><small>${window.escapeHtml(o.phone || '')}</small></td>
                  <td>${window.escapeHtml(o.village_scope || '-')}</td>
                  <td><button type="button" onclick="adminToggleOrgHome('${escapeAttr(o.id)}', ${!o.show_on_home})" class="nav-btn" style="font-size:11px; padding:3px 8px;">${o.show_on_home ? '✅ ظاهر' : '🚫 مخفي'}</button></td>
                  <td style="display:flex; gap:4px; flex-wrap:wrap;">
                    <button type="button" onclick="adminEditPartnerOrg('${escapeAttr(o.id)}')" class="nav-btn btn-gold" style="font-size:11px; padding:3px 7px;">✏️ تعديل</button>
                    <button type="button" onclick="adminDeletePartnerOrg('${escapeAttr(o.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; font-size:11px; padding:3px 7px;">🗑️</button>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div style="background:var(--bg-color); border:1px solid var(--border); padding:12px; border-radius:10px;">
        <h4 style="margin:0 0 8px; color:var(--primary-dark);">🙋 سجل المتطوعين المسجلين (${vols.length})</h4>
        <div style="overflow-x:auto;">
          <table>
            <thead><tr><th>الكود</th><th>الاسم والقرية</th><th>الهاتف والمؤهل</th><th>المهارات والتفرغ</th><th>الحالة</th><th>إجراءات</th></tr></thead>
            <tbody>
              ${vols.length === 0 ? '<tr><td colspan="6" style="text-align:center;">لا يوجد متطوعون مسجلون بعد.</td></tr>' : vols.map(v => `
                <tr>
                  <td><strong>${window.escapeHtml(v.volunteer_code || '')}</strong></td>
                  <td>${window.escapeHtml(v.full_name || '')}<br><small>${window.escapeHtml(v.village || '')}</small></td>
                  <td>${window.escapeHtml(v.phone || '')}<br><small>${window.escapeHtml(v.qualification || '')}</small></td>
                  <td>${window.escapeHtml(v.skills || '')}<br><small>${window.escapeHtml(v.availability || '')}</small></td>
                  <td>${v.status === 'approved' ? '✅ معتمد' : '⏳ جديد'}</td>
                  <td style="display:flex; gap:4px; flex-wrap:wrap;">
                    <button type="button" onclick="adminPromoteVolunteerToResearcher('${escapeAttr(v.id)}')" class="action-btn" style="font-size:11px; padding:4px 7px;">⬆️ تفعيل</button>
                    <button type="button" onclick="adminEditVolunteer('${escapeAttr(v.id)}')" class="nav-btn" style="background:#4f46e5; color:#fff; font-size:11px; padding:4px 7px;">✏️ تعديل</button>
                    <button type="button" onclick="window.triggerInstantWhatsApp('${escapeAttr(v.phone)}', 'مرحباً أ/ ${escapeAttr(v.full_name)}، ندعوك للمشاركة في قافلة مؤسسة الحافظ القادمة.')" class="nav-btn btn-gold" style="font-size:11px; padding:4px 7px;">💬</button>
                    <button type="button" onclick="adminDeleteVolunteer('${escapeAttr(v.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; font-size:11px; padding:4px 7px;">🗑️</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  };

  window.resetPartnerOrgForm = function() {
    document.getElementById('edit-org-id').value = '';
    document.getElementById('adm-org-name').value = '';
    document.getElementById('adm-org-reg').value = '';
    document.getElementById('adm-org-rep').value = '';
    document.getElementById('adm-org-phone').value = '';
    document.getElementById('adm-org-scope').value = '';
    const prev = document.getElementById('prev-org-logo');
    if (prev) { prev.src = ''; prev.classList.add('hidden'); }
  };

  window.adminEditPartnerOrg = function(id) {
    const o = (window.ALL_ADMIN_ORGANIZATIONS || []).find(x => String(x.id) === String(id));
    if (!o) return;
    document.getElementById('edit-org-id').value = o.id;
    document.getElementById('adm-org-name').value = o.org_name || o.name || '';
    document.getElementById('adm-org-reg').value = o.registration_number || '';
    document.getElementById('adm-org-type').value = o.org_type || 'جمعية أهلية قاعدية';
    document.getElementById('adm-org-rep').value = o.representative_name || '';
    document.getElementById('adm-org-phone').value = o.phone || '';
    document.getElementById('adm-org-scope').value = o.village_scope || '';
    const prev = document.getElementById('prev-org-logo');
    if (prev && o.logo_url) { prev.src = window.normalizeDriveImageUrl(o.logo_url); prev.classList.remove('hidden'); }
    document.getElementById('adm-org-name').focus();
  };

  window.adminSaveOrAddPartnerOrg = async function() {
    const editId = (document.getElementById('edit-org-id')?.value || '').trim();
    const org_name = (document.getElementById('adm-org-name')?.value || '').trim();
    const registration_number = (document.getElementById('adm-org-reg')?.value || '').trim();
    const org_type = document.getElementById('adm-org-type')?.value || 'جمعية أهلية قاعدية';
    const representative_name = (document.getElementById('adm-org-rep')?.value || '').trim();
    const phone = (document.getElementById('adm-org-phone')?.value || '').trim();
    const village_scope = (document.getElementById('adm-org-scope')?.value || '').trim();
    const logoFile = document.getElementById('adm-org-logo')?.files?.item(0);

    if (!org_name) return alert('⚠️ أدخل اسم الجمعية أو المؤسسة.');
    const btn = document.getElementById('btn-save-org');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ حفظ الشعار والبيانات...'; }

    try {
      let logo_url = '';
      if (logoFile && typeof window.uploadPublicDisplayImage === 'function') {
        logo_url = await window.uploadPublicDisplayImage(logoFile, 'partners');
      }

      const payload = {
        org_name, name: org_name, registration_number, org_type,
        representative_name, phone, whatsapp: phone, village_scope,
        show_on_home: true, status: 'approved'
      };
      if (logo_url) payload.logo_url = logo_url;

      const { error } = editId
        ? await window.supabaseClient.from('organizations').update(payload).eq('id', editId)
        : await window.supabaseClient.from('organizations').insert([payload]);
      if (error) throw error;
      alert(editId ? '✅ تم تعديل بيانات الشريك وشعاره بنجاح.' : '✅ تم حفظ واعتماد الشريك وإظهاره في شريط شركاء النجاح.');
window.renderAdminPartnersAndVolunteersTab();
if (typeof window.renderPublicPartnersMarquee === 'function') window.renderPublicPartnersMarquee();
} catch (err) {
alert('❌ تعذر الحفظ: ' + (err.message || err));
if (btn) { btn.disabled = false; btn.textContent = '💾 حفظ واعتماد الشريك'; }
}
};
window.adminToggleOrgHome = async function(id, nextShow) {
await window.supabaseClient.from('organizations').update({ show_on_home: nextShow }).eq('id', id);
window.renderAdminPartnersAndVolunteersTab();
};
window.adminDeletePartnerOrg = async function(id) {
if (!confirm('حذف هذه الجهة الشريكة؟')) return;
await window.supabaseClient.from('organizations').delete().eq('id', id);
window.renderAdminPartnersAndVolunteersTab();
};

  window.adminPromoteVolunteerToResearcher = async function(volId) {
    const v = (window.ALL_ADMIN_VOLUNTEERS || []).find(x => String(x.id) === String(volId));
    if (!v) return;
    const email = (v.email || prompt('أدخل البريد الإلكتروني لتفعيل حساب الدخول للمتطوع:', '') || '').trim().toLowerCase();
    if (!email) return;
    const pass = '123456';

    await window.supabaseClient.from('volunteers').update({ status: 'approved', promoted_to_user: true, email }).eq('id', v.id);
    await window.supabaseClient.from('users_profiles').upsert([{
      full_name: v.full_name, email, phone: v.phone, role: 'researcher', password_hash: pass, account_status: 'active'
    }], { onConflict: 'email' });

    window.triggerInstantWhatsApp(v.phone, `مؤسسة الحافظ للتنمية والخدمات\nمبارك أ/ ${v.full_name}، تم تفعيل حسابك كباحث/متطوع معتمد.\nالبريد: ${email}\nكلمة المرور: ${pass}`);
    alert('✅ تم اعتماد المتطوع وتفعيل حساب دخوله بنجاح.');
    window.renderAdminPartnersAndVolunteersTab();
  };
    window.adminEditVolunteer = async function(volId) {
    const v = (window.ALL_ADMIN_VOLUNTEERS || []).find(x => String(x.id) === String(volId));
    if (!v) return;
    const name = prompt('تعديل اسم المتطوع:', v.full_name || '');
    if (name === null) return;
    const village = prompt('تعديل القرية / المركز:', v.village || '');
    if (village === null) return;
    const phone = prompt('تعديل رقم الهاتف / واتساب:', v.phone || '');
    if (phone === null) return;
    const skills = prompt('تعديل المهارات:', v.skills || '');
    if (skills === null) return;
    await window.supabaseClient.from('volunteers').update({
      full_name: name.trim(), village: village.trim(), phone: phone.trim(), skills: skills.trim()
    }).eq('id', volId);
    alert('✅ تم تحديث بيانات المتطوع.');
    window.renderAdminPartnersAndVolunteersTab();
  };

  window.adminDeleteVolunteer = async function(volId) {
    if (!confirm('هل أنت متأكد من حذف سجل هذا المتطوع؟')) return;
    await window.supabaseClient.from('volunteers').delete().eq('id', volId);
    window.renderAdminPartnersAndVolunteersTab();
  };

  window.renderAdminBackupRestoreTab = function() {
    const box = document.getElementById('admin-tab-backup');
    if (!box) return;
    box.innerHTML = `
      <div style="background:#ecfdf5; border:1px solid #10b981; padding:16px; border-radius:12px; margin-bottom:14px; color:#064e3b;">
        <h4 style="margin:0 0 8px;">☁️ إنشاء نسخة احتياطية كاملة للموقع وحفظها في Google Drive</h4>
        <p style="font-size:13px; margin:0 0 12px;">يجمع هذا الزر جميع بيانات المؤسسة (الحالات، التبرعات، المتطوعين، الجمعيات الشريكة، الأعضاء، المنح، الإنجازات، التظلمات، المحاضر، والإعدادات) ويحفظها فوراً في مجلد <strong>Supabase_Backups</strong> على Google Drive مع تنزيل نسخة احتياطية على جهازك.</p>
        <button type="button" id="btn-full-drive-backup" onclick="runFullSiteDriveBackup()" class="action-btn">☁️ حفظ نسخة احتياطية كاملة في Google Drive + جهازي الآن</button>
      </div>

      <div style="background:#fffbeb; border:1px solid #f59e0b; padding:16px; border-radius:12px; color:#78350f;">
        <h4 style="margin:0 0 8px;">♻️ استعادة بيانات الموقع من ملف نسخة احتياطية (.json)</h4>
        <p style="font-size:13px; margin:0 0 10px;">اختر ملف النسخة الاحتياطية المحفوظ مسبقاً على جهازك أو من مجلد <strong>Supabase_Backups</strong> في Google Drive لاستعادة السجلات بأمان:</p>
        <input type="file" id="restore-backup-file" accept=".json,application/json" style="background:#fff;">
        <button type="button" id="btn-restore-backup" onclick="restoreSiteFromBackupFile()" class="action-btn" style="background:#b45309;">♻️ استعادة البيانات من الملف المحدد</button>
      </div>`;
  };

  window.runFullSiteDriveBackup = async function() {
    const btn = document.getElementById('btn-full-drive-backup');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ تجميع وحفظ النسخة الاحتياطية...'; }
    try {
      const tables = ['families', 'donations', 'volunteers', 'organizations', 'users_profiles', 'announcements', 'achievements', 'grievances', 'official_documents', 'site_settings'];
      const backupObj = { exported_at: new Date().toISOString(), foundation: 'مؤسسة الحافظ للتنمية والخدمات', tables: {} };

      for (const tbl of tables) {
        const { data } = await window.supabaseClient.from(tbl).select('*');
        backupObj.tables[tbl] = data || [];
      }

      const fileName = `AlHafiz_Full_Backup_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      const jsonStr = JSON.stringify(backupObj, null, 2);

      // تنزيل نسخة على الجهاز
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();

      // رفع النسخة إلى Google Drive
      const driveUrl = String(window.GOOGLE_DRIVE_WEB_APP_URL || '').trim();
      if (driveUrl) {
        const formBody = new URLSearchParams();
        formBody.append('payload', JSON.stringify({ action: 'archive_db', fileName, records: backupObj }));
        await fetch(driveUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: formBody.toString() });
      }

      alert(`✅ تم إنشاء النسخة الاحتياطية الكاملة بنجاح وحفظها في Google Drive وعلى جهازك:\n${fileName}`);
    } catch (err) {
      alert('❌ تعذر إتمام النسخ الاحتياطي: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '☁️ حفظ نسخة احتياطية كاملة في Google Drive + جهازي الآن'; }
    }
  };

  window.restoreSiteFromBackupFile = async function() {
    const file = document.getElementById('restore-backup-file')?.files?.item(0);
    if (!file) return alert('⚠️ اختر ملف النسخة الاحتياطية (.json) أولاً.');
    if (!confirm('⚠️ هل أنت متأكد من استعادة البيانات من هذا الملف؟ سيتم تحديث السجلات المطابقة في قاعدة البيانات.')) return;

    const btn = document.getElementById('btn-restore-backup');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ استعادة البيانات...'; }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const tbls = parsed.tables || {};
      const order = ['site_settings', 'users_profiles', 'organizations', 'volunteers', 'announcements', 'achievements', 'families', 'donations', 'grievances', 'official_documents'];

      for (const tbl of order) {
        const rows = tbls[tbl];
        if (Array.isArray(rows) && rows.length > 0) {
          await window.supabaseClient.from(tbl).upsert(rows, { onConflict: 'id' });
        }
      }
      alert('✅ تمت استعادة بيانات الموقع بنجاح! سيتم إعادة تحميل اللوحة.');
      location.reload();
    } catch (err) {
      alert('❌ ملف النسخة الاحتياطية غير صالح أو تعذرت الاستعادة: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '♻️ استعادة البيانات من الملف المحدد'; }
    }
  };

  // === 📒 دفتر الحسابات المالية المبسط للمؤسسة ===
  window.ALL_FINANCE_ENTRIES = window.ALL_FINANCE_ENTRIES || [];

  window.renderAdminFinanceTab = async function() {
    const box = document.getElementById('admin-tab-finance');
    if (!box) return;
    box.innerHTML = '<p style="font-size:13px;">⏳ جارٍ تحميل السجل المالي والأرصدة...</p>';

    const [finRes, donRes] = await Promise.all([
      window.supabaseClient.from('financial_ledger').select('*').order('entry_date', { ascending: false }),
      window.supabaseClient.from('donations').select('*').eq('status', 'approved')
    ]);
    const entries = finRes.data || [];
    const approvedDons = donRes.data || [];
    window.ALL_FINANCE_ENTRIES = entries;

    const donIncome = approvedDons.filter(d => d.donation_kind === 'bank_transfer').reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const manualIncome = entries.filter(e => e.entry_type === 'income').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalExpense = entries.filter(e => e.entry_type === 'expense').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalIncome = donIncome + manualIncome;
    const netBalance = totalIncome - totalExpense;
    const canDelete = isSuperAdmin();

    box.innerHTML = `
      <div class="grid-3" style="margin-bottom:12px; text-align:center;">
        <div style="background:#ecfdf5; border:1px solid #a7f3d0; padding:10px; border-radius:10px; color:#065f46;">
          <strong>📥 إجمالي الإيرادات (تبرعات معتمدة + أخرى)</strong>
          <div style="font-size:20px; font-weight:800;">${totalIncome.toLocaleString('ar-EG')} ج.م</div>
          <small>منها تبرعات بنكية معتمدة: ${donIncome.toLocaleString('ar-EG')} ج.م</small>
        </div>
        <div style="background:#fef2f2; border:1px solid #fecaca; padding:10px; border-radius:10px; color:#991b1b;">
          <strong>📤 إجمالي المصروفات والمشتريات</strong>
          <div style="font-size:20px; font-weight:800;">${totalExpense.toLocaleString('ar-EG')} ج.م</div>
        </div>
        <div style="background:#eff6ff; border:1px solid #bfdbfe; padding:10px; border-radius:10px; color:#1e3a8a;">
          <strong>💰 صافي الرصيد الفعلي</strong>
          <div style="font-size:20px; font-weight:800;">${netBalance.toLocaleString('ar-EG')} ج.م</div>
        </div>
      </div>

      <div style="background:var(--bg-color); border:1px solid var(--border); padding:12px; border-radius:10px; margin-bottom:12px;">
        <h4 style="margin:0 0 8px; color:var(--primary-dark);">➕ تسجيل قيد مالي (إيراد أو مصروف)</h4>
        <div class="grid-4">
          <select id="fin-e-type" style="margin:0;"><option value="expense">📤 مصروف / صرف مساعدة / شراء</option><option value="income">📥 إيراد / إيداع إضافي</option></select>
          <input id="fin-e-amount" type="number" min="0" step="any" placeholder="المبلغ (ج.م) *" style="margin:0;">
          <input id="fin-e-date" type="date" value="${new Date().toISOString().slice(0, 10)}" style="margin:0;">
          <select id="fin-e-fund" style="margin:0;">
            <option value="زكاة مال">زكاة مال</option>
            <option value="صدقة عامة">صدقة عامة</option>
            <option value="كفالة أيتام">كفالة أيتام</option>
            <option value="مشروعات وقوافل">مشروعات وقوافل</option>
            <option value="مصاريف إدارية">مصاريف إدارية</option>
          </select>
        </div>
        <div class="grid-3" style="margin-top:8px;">
          <input id="fin-e-party" placeholder="الجهة / المستفيد / المورد" style="margin:0;">
          <input id="fin-e-desc" placeholder="البيان التفصيلي للعملية *" style="margin:0;">
          <input id="fin-e-doc" placeholder="رقم المستند المربوط (اختياري)" style="margin:0;">
        </div>
        <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" onclick="adminAddFinanceEntry()" class="action-btn">💾 حفظ القيد المالي</button>
          <button type="button" onclick="printFinanceLedgerSheet()" class="nav-btn btn-gold">🖨️ طباعة كشف الحسابات</button>
        </div>
      </div>

      <div style="overflow-x:auto;">
        <table>
          <thead><tr><th>الكود</th><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>البند الشرعي</th><th>البيان والجهة</th><th>المستند</th>${canDelete ? '<th>حذف</th>' : ''}</tr></thead>
          <tbody>
            ${entries.length === 0 ? '<tr><td colspan="8" style="text-align:center;">لا توجد قيود مالية يدوية مسجلة بعد.</td></tr>' : entries.map(e => `
              <tr>
                <td><strong>${window.escapeHtml(e.entry_code)}</strong></td>
                <td>${window.escapeHtml(e.entry_date || '')}</td>
                <td>${e.entry_type === 'income' ? '<span style="color:#047857; font-weight:700;">📥 إيراد</span>' : '<span style="color:#b91c1c; font-weight:700;">📤 مصروف</span>'}</td>
                <td><strong>${Number(e.amount || 0).toLocaleString('ar-EG')} ج.م</strong></td>
                <td>${window.escapeHtml(e.sharia_fund || '')}</td>
                <td>${window.escapeHtml(e.description || '')} ${e.party_name ? `(${window.escapeHtml(e.party_name)})` : ''}</td>
                <td>${window.escapeHtml(e.linked_doc_number || '—')}</td>
                ${canDelete ? `<td><button type="button" onclick="adminDeleteFinanceEntry('${escapeAttr(e.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; padding:3px 7px; font-size:11px;">🗑️</button></td>` : ''}
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  };

  window.adminAddFinanceEntry = async function() {
    const entry_type = document.getElementById('fin-e-type')?.value || 'expense';
    const amount = Number(document.getElementById('fin-e-amount')?.value || 0);
    const entry_date = document.getElementById('fin-e-date')?.value || new Date().toISOString().slice(0, 10);
    const sharia_fund = document.getElementById('fin-e-fund')?.value || 'صدقة عامة';
    const party_name = (document.getElementById('fin-e-party')?.value || '').trim();
    const description = (document.getElementById('fin-e-desc')?.value || '').trim();
    const linked_doc_number = (document.getElementById('fin-e-doc')?.value || '').trim();

    if (amount <= 0 || !description) return alert('⚠️ أدخل مبلغاً صحيحاً وبيان العملية.');
    const entry_code = (entry_type === 'income' ? 'INC-' : 'EXP-') + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    const actor = window.currentUser?.name || 'الإدارة';

    const { error } = await window.supabaseClient.from('financial_ledger').insert([{
      entry_code, entry_type, entry_date, amount, sharia_fund, party_name, description, linked_doc_number, created_by: actor
    }]);
    if (error) return alert('❌ تعذر حفظ القيد المالي: ' + error.message);
    await window.logAdminAudit('إضافة قيد مالي', `${entry_code}: ${amount} ج.م (${description})`);
    window.renderAdminFinanceTab();
  };

  window.adminDeleteFinanceEntry = async function(id) {
    if (!isSuperAdmin()) return alert('⛔ حذف القيود المالية متاح لرئيس مجلس الأمناء فقط.');
    if (!confirm('هل أنت متأكد من حذف هذا القيد المالي؟')) return;
    await window.supabaseClient.from('financial_ledger').delete().eq('id', id);
    await window.logAdminAudit('حذف قيد مالي', id);
    window.renderAdminFinanceTab();
  };

  window.printFinanceLedgerSheet = async function() {
    const cfg = await window.getFoundationSettings();
    const rows = (window.ALL_FINANCE_ENTRIES || []).map((e, i) => `
      <tr><td>${i + 1}</td><td>${window.escapeHtml(e.entry_code)}</td><td>${window.escapeHtml(e.entry_date || '')}</td><td>${e.entry_type === 'income' ? 'إيراد' : 'مصروف'}</td><td>${Number(e.amount || 0).toLocaleString('ar-EG')} ج.م</td><td>${window.escapeHtml(e.sharia_fund || '')}</td><td>${window.escapeHtml(e.description || '')}</td></tr>`).join('');
    const bodyHtml = `<h3 style="text-align:center; text-decoration:underline; margin:8px 0;">كشف حركة الحسابات المالية</h3>
      <table><thead><tr><th>م</th><th>الكود</th><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>البند</th><th>البيان</th></tr></thead><tbody>${rows}</tbody></table>
      <div style="display:flex; justify-content:space-between; margin-top:28px; font-weight:700;"><span>أمين الصندوق / المحاسب</span><span>اعتماد رئيس مجلس الأمناء</span></div>`;
    openPrintWindowWithHtml(buildPrintableSheetHtml(cfg, bodyHtml, 'كشف الحسابات المالية - مؤسسة الحافظ'));
  };
  // === 🏛️ خزينة الأوراق التأسيسية للمؤسسة (Google Drive) + سجل الرقابة ===
  window.ALL_FOUNDATION_ARCHIVE = window.ALL_FOUNDATION_ARCHIVE || [];

  window.renderAdminArchiveTab = async function() {
    const box = document.getElementById('admin-tab-archive');
    if (!box) return;
    box.innerHTML = '<p style="font-size:13px;">⏳ جارٍ تحميل خزينة الأوراق الرسمية وسجل الرقابة...</p>';

    const [archRes, logRes] = await Promise.all([
      window.supabaseClient.from('foundation_archive').select('*').order('created_at', { ascending: false }),
      window.supabaseClient.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(25)
    ]);
    const docs = archRes.data || [];
    const logs = logRes.data || [];
    window.ALL_FOUNDATION_ARCHIVE = docs;
    const canDelete = isSuperAdmin();

    box.innerHTML = `
      <div style="background:var(--bg-color); border:1px solid var(--border); padding:12px; border-radius:10px; margin-bottom:14px;">
        <h4 style="margin:0 0 8px; color:var(--primary-dark);">🏛️ رفع وحفظ أوراق المؤسسة التأسيسية والرسمية (على Google Drive)</h4>
        <input type="hidden" id="edit-arch-id" value="">
        <div class="grid-3">
          <select id="arch-cat" style="margin:0;">
            <option value="قرار وشهادة الإشهار">قرار وشهادة الإشهار (2202 لسنة 2025)</option>
            <option value="لائحة النظام الأساسي">لائحة النظام الأساسي المعتمدة</option>
            <option value="تشكيل مجلس الأمناء">محضر الجمعية التأسيسية وتشكيل المجلس</option>
            <option value="البطاقة الضريبية والحساب البنكي">البطاقة الضريبية وملف الحساب البنكي</option>
            <option value="عقود المقر والتراخيص">عقود مقر المؤسسة والتراخيص</option>
            <option value="بروتوكولات التعاون">بروتوكولات التعاون والاتفاقيات</option>
          </select>
          <input id="arch-title" placeholder="اسم المستند التفصيلي *" style="margin:0;">
          <input id="arch-num" placeholder="رقم المستند / القرار (اختياري)" style="margin:0;">
        </div>
        <div class="grid-3" style="margin-top:8px;">
          <input id="arch-date" type="date" value="${new Date().toISOString().slice(0, 10)}" style="margin:0;">
          <input id="arch-notes" placeholder="ملاحظات إضافية..." style="margin:0;">
          <input type="file" id="arch-file" accept="image/*,.pdf,application/pdf" style="margin:0;">
        </div>
        <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" id="btn-save-arch" onclick="adminSaveFoundationArchiveDoc()" class="action-btn">☁️ رفع وحفظ المستند في Google Drive</button>
          <button type="button" onclick="document.getElementById('edit-arch-id').value=''; document.getElementById('arch-title').value='';" class="nav-btn">➕ جديد</button>
        </div>

        <div style="overflow-x:auto; margin-top:12px;">
          <table>
            <thead><tr><th>التصنيف</th><th>اسم المستند</th><th>الرقم والتاريخ</th><th>ملاحظات</th><th>إجراءات</th></tr></thead>
            <tbody>
              ${docs.length === 0 ? '<tr><td colspan="5" style="text-align:center;">لم يتم رفع مستندات تأسيسية بعد.</td></tr>' : docs.map(d => {
                const url = window.normalizeDriveImageUrl ? window.normalizeDriveImageUrl(d.file_url) : d.file_url;
                return `<tr>
                  <td><strong>${window.escapeHtml(d.doc_category)}</strong></td>
                  <td>${window.escapeHtml(d.doc_title)}</td>
                  <td>${window.escapeHtml(d.doc_number || '-')}<br><small>${window.escapeHtml(d.issue_date || '')}</small></td>
                  <td>${window.escapeHtml(d.notes || '')}</td>
                  <td style="display:flex; gap:4px; flex-wrap:wrap;">
                    <a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" class="nav-btn" style="background:#0284c7; color:#fff; padding:3px 7px; font-size:11px;">👁️ فتح / تنزيل</a>
                    <button type="button" onclick="adminEditFoundationArchiveDoc('${escapeAttr(d.id)}')" class="nav-btn btn-gold" style="padding:3px 7px; font-size:11px;">✏️ تعديل</button>
                    ${canDelete ? `<button type="button" onclick="adminDeleteFoundationArchiveDoc('${escapeAttr(d.id)}')" class="nav-btn" style="background:#dc2626; color:#fff; padding:3px 7px; font-size:11px;">🗑️</button>` : ''}
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      ${canDelete ? `
      <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:12px; border-radius:10px;">
        <h4 style="margin:0 0 8px; color:#334155;">🛡️ سجل الرقابة الإدارية (آخر 25 حركة للفريق)</h4>
        <div style="max-height:220px; overflow-y:auto; font-size:12px;">
          ${logs.length === 0 ? '<p>لا توجد حركات مسجلة بعد.</p>' : logs.map(l => `<div style="padding:5px 0; border-bottom:1px solid #e2e8f0;"><strong>${window.escapeHtml(l.actor_name)}</strong> (${window.escapeHtml(l.actor_role || '')}): ${window.escapeHtml(l.action_title)} — <small>${window.escapeHtml(l.details || '')}</small> <span style="color:#64748b;">[${new Date(l.created_at).toLocaleString('ar-EG')}]</span></div>`).join('')}
        </div>
      </div>` : ''}`;
  };

  window.adminEditFoundationArchiveDoc = function(id) {
    const d = (window.ALL_FOUNDATION_ARCHIVE || []).find(x => String(x.id) === String(id));
    if (!d) return;
    document.getElementById('edit-arch-id').value = d.id;
    document.getElementById('arch-cat').value = d.doc_category || 'قرار وشهادة الإشهار';
    document.getElementById('arch-title').value = d.doc_title || '';
    document.getElementById('arch-num').value = d.doc_number || '';
    document.getElementById('arch-date').value = d.issue_date || '';
    document.getElementById('arch-notes').value = d.notes || '';
    document.getElementById('arch-title').focus();
  };

  window.adminSaveFoundationArchiveDoc = async function() {
    const editId = (document.getElementById('edit-arch-id')?.value || '').trim();
    const doc_category = document.getElementById('arch-cat')?.value || 'قرار وشهادة الإشهار';
    const doc_title = (document.getElementById('arch-title')?.value || '').trim();
    const doc_number = (document.getElementById('arch-num')?.value || '').trim();
    const issue_date = document.getElementById('arch-date')?.value || null;
    const notes = (document.getElementById('arch-notes')?.value || '').trim();
    const file = document.getElementById('arch-file')?.files?.item(0);

    if (!doc_title) return alert('⚠️ أدخل اسم المستند التفصيلي.');
    if (!editId && !file) return alert('⚠️ اختر ملف المستند (صورة أو PDF) لرفعه.');
    const btn = document.getElementById('btn-save-arch');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ الرفع إلى Google Drive...'; }

    try {
      let file_url = '';
      if (file && typeof window.uploadFileToDriveOrStorage === 'function') {
        const up = await window.uploadFileToDriveOrStorage(file, {
          year: new Date().getFullYear().toString(), village: 'الأوراق_التأسيسية_للمؤسسة',
          submissionType: doc_category, trackingCode: doc_number || ('ARCH-' + Date.now()), prefix: 'FoundationDoc'
        });
        if (!up || !up.uploaded) throw new Error('تعذر رفع الملف إلى Google Drive.');
        file_url = up.directUrl || up.url || '';
      }

      const payload = { doc_category, doc_title, doc_number, issue_date, notes, uploaded_by: window.currentUser?.name || 'الإدارة' };
      if (file_url) payload.file_url = file_url;

      const { error } = editId
        ? await window.supabaseClient.from('foundation_archive').update(payload).eq('id', editId)
        : await window.supabaseClient.from('foundation_archive').insert([payload]);
      if (error) throw error;

      await window.logAdminAudit(editId ? 'تعديل مستند تأسيسي' : 'رفع مستند تأسيسي', `${doc_category}: ${doc_title}`);
      alert('✅ تم حفظ المستند في خزينة المؤسسة على Google Drive بنجاح.');
      window.renderAdminArchiveTab();
    } catch (err) {
      alert('❌ خطأ: ' + (err.message || err));
      if (btn) { btn.disabled = false; btn.textContent = '☁️ رفع وحفظ المستند في Google Drive'; }
    }
  };

   window.adminDeleteFoundationArchiveDoc = async function(id) {
    if (!isSuperAdmin()) return alert('⛔ حذف الأوراق التأسيسية متاح لرئيس مجلس الأمناء فقط.');
    if (!confirm('⚠️ هل أنت متأكد من حذف هذا المستند من السجل؟')) return;
    await window.supabaseClient.from('foundation_archive').delete().eq('id', id);
    await window.logAdminAudit('حذف مستند تأسيسي', id);
    window.renderAdminArchiveTab();
  };

   // حقن التبويبات وتطبيق الصلاحيات الدقيقة لأعضاء المجلس والطاقم الطبي والعاملين
  const origRenderAdmin = window.renderAdminFullDashboard;
  window.renderAdminFullDashboard = async function(user) {
    await origRenderAdmin(user);
    const officialBtn = document.getElementById('tab-btn-official');
    const officialTab = document.getElementById('admin-tab-official');
    if (officialBtn && officialBtn.parentElement && !document.getElementById('tab-btn-donations')) {
      officialBtn.parentElement.insertAdjacentHTML('beforeend', `
        <button type="button" onclick="switchAdminTab('donations')" class="nav-btn" id="tab-btn-donations">💰 التبرعات</button>
        <button type="button" onclick="switchAdminTab('finance')" class="nav-btn" id="tab-btn-finance">📒 الحسابات المالية</button>
        <button type="button" onclick="switchAdminTab('archive')" class="nav-btn" id="tab-btn-archive">🗂️ الأرشيف</button>
        <button type="button" onclick="switchAdminTab('medical')" class="nav-btn" id="tab-btn-medical">🏥 المجمع الطبي والمراكز</button>
        <button type="button" onclick="switchAdminTab('payroll')" class="nav-btn" id="tab-btn-payroll">💳 الرواتب والأجور</button>
        <button type="button" onclick="switchAdminTab('campaign')" class="nav-btn" id="tab-btn-campaign">🎯 الحملة والإعدادات</button>
        <button type="button" onclick="switchAdminTab('partners-vol')" class="nav-btn" id="tab-btn-partners-vol">🤝 الشركاء والمتطوعون</button>
        <button type="button" onclick="switchAdminTab('backup')" class="nav-btn btn-gold" id="tab-btn-backup">☁️ النسخ الاحتياطي</button>
      `);
      officialTab.insertAdjacentHTML('afterend', `
        <div id="admin-tab-donations" class="hidden" style="margin-top:12px;"></div>
        <div id="admin-tab-finance" class="hidden" style="margin-top:12px;"></div>
        <div id="admin-tab-archive" class="hidden" style="margin-top:12px;"></div>
        <div id="admin-tab-medical" class="hidden" style="margin-top:12px;"></div>
        <div id="admin-tab-payroll" class="hidden" style="margin-top:12px;"></div>
        <div id="admin-tab-campaign" class="hidden" style="margin-top:12px;"></div>
        <div id="admin-tab-partners-vol" class="hidden" style="margin-top:12px;"></div>
        <div id="admin-tab-backup" class="hidden" style="margin-top:12px;"></div>
      `);
    }

    const allTabKeys = ['cases', 'members', 'announcements', 'achievements', 'grievances', 'official', 'donations', 'finance', 'archive', 'medical', 'payroll', 'campaign', 'partners-vol', 'backup'];

    if (isSuperAdmin(user)) {
      allTabKeys.forEach(tKey => document.getElementById('tab-btn-' + tKey)?.classList.remove('hidden'));
      return;
    }

    const hasP = (k) => window.hasStaffPermission(k, user);
    const medKeys = ['med_reception', 'med_triage', 'med_clinic', 'med_lab_rad', 'med_pharmacy', 'med_surgery_wards', 'med_view_history', 'med_edit_tickets', 'med_waiting_screen', 'med_local_server', 'med_doc_requests', 'med_reports', 'shared_cases'];

    const tabPermMap = {
      cases: () => hasP('cases_view') || hasP('cases_edit') || hasP('cases_approve'),
      members: () => false,
      announcements: () => hasP('site_content'),
      achievements: () => hasP('site_content'),
      grievances: () => hasP('cases_view'),
      official: () => hasP('minutes_archive'),
      donations: () => hasP('donations_manage'),
      finance: () => hasP('finance_manage'),
      archive: () => hasP('minutes_archive'),
      medical: () => medKeys.some(k => hasP(k)),
      payroll: () => hasP('payroll_manage'),
      campaign: () => hasP('site_content'),
      'partners-vol': () => hasP('site_content'),
      backup: () => false
    };

    let firstAllowed = null;
    allTabKeys.forEach(tKey => {
      const btn = document.getElementById('tab-btn-' + tKey);
      const allowed = Boolean(tabPermMap[tKey] && tabPermMap[tKey]());
      if (btn) btn.classList.toggle('hidden', !allowed);
      if (allowed && !firstAllowed) firstAllowed = tKey;
    });

    if (firstAllowed) {
      window.switchAdminTab(firstAllowed);
    } else {
      allTabKeys.forEach(tKey => document.getElementById('admin-tab-' + tKey)?.classList.add('hidden'));
    }
  };
      // إخفاء بطاقات إحصائيات الحالات والتظلمات عن الموظفين الذين ليس لديهم صلاحية الحالات
    const statsGrid = document.getElementById('stat-card-total')?.closest('.grid-4');
    if (statsGrid) {
      statsGrid.classList.toggle('hidden', !(hasP('cases_view') || hasP('cases_edit') || hasP('cases_approve')));
    }

  const origSwitchTab = window.switchAdminTab;
  window.switchAdminTab = function(tab) {
    const allTabs = ['cases', 'members', 'announcements', 'achievements', 'grievances', 'official', 'donations', 'finance', 'archive', 'medical', 'payroll', 'campaign', 'partners-vol', 'backup'];
    allTabs.forEach(t => {
      document.getElementById('admin-tab-' + t)?.classList.toggle('hidden', t !== tab);
      document.getElementById('tab-btn-' + t)?.classList.toggle('btn-primary', t === tab);
    });
    if (['cases', 'members', 'announcements', 'achievements', 'grievances', 'official'].includes(tab)) {
      origSwitchTab(tab);
    } else if (tab === 'donations') window.renderAdminDonationsTab();
    else if (tab === 'finance') window.renderAdminFinanceTab();
    else if (tab === 'archive') window.renderAdminArchiveTab();
    else if (tab === 'medical' && typeof window.renderAdminMedicalComplexTab === 'function') window.renderAdminMedicalComplexTab();
    else if (tab === 'payroll' && typeof window.renderAdminPayrollTab === 'function') window.renderAdminPayrollTab();
    else if (tab === 'campaign') window.renderAdminCampaignAndSettingsTab();
    else if (tab === 'partners-vol') window.renderAdminPartnersAndVolunteersTab();
    else if (tab === 'backup') window.renderAdminBackupRestoreTab();
  };

  const origGetRoleAr = window.getRoleLabelAr;
  window.getRoleLabelAr = function(role) {
    const extraRoles = {
      med_reception: 'استقبال وخزينة المجمع الطبي',
      med_nurse: 'تمريض وفرز طبي',
      med_doctor: 'طبيب معالج',
      med_lab: 'أخصائي معمل وأشعة',
      med_pharmacist: 'صيدلي (الصيدلية الداخلية)',
      med_accountant: 'محاسب طبي ومراجع خصومات ورواتب',
      srv_security: 'أمن وحراسة',
      srv_cleaner: 'عامل نظافة وتعقيم',
      srv_buffet: 'عامل بوفيه وضيافة',
      srv_driver: 'سائق / مندوب تحصيل',
      srv_maintenance: 'فني صيانة وتشغيل'
    };
    return extraRoles[role] || (typeof origGetRoleAr === 'function' ? origGetRoleAr(role) : role);
  };
  // إضافة أزرار برنامج سطح المكتب وغرفة العمليات الحية تلقائياً داخل لوحة التحكم
window.openAdminLiveOperationsRoom = function() {
  const modal = document.getElementById('policy-modal');
  const body = document.getElementById('policy-modal-body');
  if (!modal || !body || !window.supabaseClient) return;

  const renderOps = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const [tkRes, famRes, donRes] = await Promise.all([
      window.supabaseClient.from('medical_tickets').select('patient_name, specialty_or_service, status').eq('visit_date', today).neq('status', 'completed'),
      window.supabaseClient.from('families').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      window.supabaseClient.from('donations').select('donor_name, sharia_category, amount').order('created_at', { ascending: false }).limit(5)
    ]);

    const tickets = tkRes.data || [];
    const pendingCount = famRes.count || 0;
    const recentDon = donRes.data || [];

    body.innerHTML = `
      <div style="border-bottom:2px solid #047857; padding-bottom:10px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <h3 style="margin:0; color:#064e3b;">📡 غرفة العمليات الحية — مؤسسة الحافظ</h3>
        <span style="background:#dcfce7; color:#166534; padding:4px 10px; border-radius:20px; font-size:12px; font-weight:800;">🟢 بث حي لحظي (${new Date().toLocaleTimeString('ar-EG')})</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; margin-bottom:16px;">
        <div class="card" style="margin:0; text-align:center; border-top:4px solid #0284c7;">
          <small style="color:#64748b;">تذاكر العيادات النشطة اليوم</small>
          <strong style="display:block; font-size:22px; color:#0284c7;">${tickets.length}</strong>
        </div>
        <div class="card" style="margin:0; text-align:center; border-top:4px solid #d97706;">
          <small style="color:#64748b;">طلبات مساعدة بانتظار المراجعة</small>
          <strong style="display:block; font-size:22px; color:#d97706;">${pendingCount}</strong>
        </div>
      </div>
      <h4 style="color:#064e3b; margin:10px 0 6px;">🏥 حركة العيادات والصيدلية والمختبر اليوم:</h4>
      <div style="max-height:180px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:8px; padding:8px; margin-bottom:14px; font-size:12.5px;">
        ${tickets.length ? tickets.map(t => `<div style="padding:6px; border-bottom:1px solid #f1f5f9; display:flex; justify-content:space-between;"><span><b>${window.escapeHtml(t.patient_name || 'مراجع')}</b> — ${window.escapeHtml(t.specialty_or_service || 'كشف')}</span><span style="color:#047857; font-weight:700;">${window.escapeHtml(t.status || 'بالانتظار')}</span></div>`).join('') : '<p style="color:#64748b; margin:4px;">لا توجد تذاكر نشطة اليوم.</p>'}
      </div>
      <h4 style="color:#064e3b; margin:10px 0 6px;">💚 أحدث 5 تبرعات مسجلة:</h4>
      <div style="border:1px solid #e2e8f0; border-radius:8px; padding:8px; font-size:12.5px;">
        ${recentDon.length ? recentDon.map(d => `<div style="padding:6px; border-bottom:1px solid #f1f5f9; display:flex; justify-content:space-between;"><span>${window.escapeHtml(d.donor_name || 'فاعل خير')} (${window.escapeHtml(d.sharia_category || 'عام')})</span><strong style="color:#16a34a;">${Number(d.amount || 0).toLocaleString('ar-EG')} ج.م</strong></div>`).join('') : '<p style="color:#64748b; margin:4px;">لا توجد تبرعات مسجلة بعد.</p>'}
      </div>
    `;
  };

  renderOps();
  modal.classList.remove('hidden');
  clearInterval(window.__hfLiveOpsTimer);
  window.__hfLiveOpsTimer = setInterval(() => {
    if (!modal.classList.contains('hidden')) renderOps();
    else clearInterval(window.__hfLiveOpsTimer);
  }, 6000);
};

// حقن شريط الأدوات السريع تلقائياً داخل لوحة التحكم عند ظهورها
new MutationObserver(() => {
  const dash = document.getElementById('dashboard-area');
  if (!dash || dash.classList.contains('hidden') || document.getElementById('hf-live-ops-bar')) return;
  const bar = document.createElement('div');
  bar.id = 'hf-live-ops-bar';
  bar.className = 'no-print';
  bar.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px; padding:10px; background:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px;';
  bar.innerHTML = `
    <button type="button" onclick="openAdminLiveOperationsRoom()" class="nav-btn" style="background:#dc2626; color:#fff; font-weight:800;">📡 غرفة العمليات الحية (مباشر)</button>
    ${!window.__HF_DESKTOP_MODE ? '<a href="./desktop.html" target="_blank" class="nav-btn btn-gold" style="text-decoration:none; font-weight:800;">🖥️ فتح برنامج سطح المكتب المستقل</a>' : ''}
  `;
  dash.prepend(bar);
}).observe(document.body, { childList: true, subtree: true, attributes: true });

})();
