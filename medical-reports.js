// medical-reports.js - التقارير الإحصائية والمالية المتقدمة للمجمع الطبي
(function() {
  function getDefaultDateRange() {
    const today = new Date().toISOString().slice(0, 10);
    const firstDay = today.slice(0, 8) + '01';
    return { from: firstDay, to: today };
  }

  window.renderAdvancedMedicalReports = async function(customFrom, customTo) {
    const host = document.getElementById('medical-sub-view-host');
    if (!host) return;
        // قفل الصلاحيات: متاح للأدمن أو مدير المجمع الطبي / المدير المالي فقط
    const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
    const role = String(u?.role || '').toLowerCase();
    const job = String(u?.job_title || '').toLowerCase();
    const perms = Array.isArray(u?.permissions) ? u.permissions : [];
    const isAllowed = ['admin', 'super_admin', 'مدير', 'أدمن'].includes(role)
      || job.includes('مدير المجمع') || job.includes('مدير مالي') || job.includes('أمين الصندوق')
      || perms.includes('medical_reports');

    if (!isAllowed) {
      host.innerHTML = `<div style="background:#fef2f2; border:1px solid #fecaca; color:#991b1b; padding:18px; border-radius:12px; font-weight:800; text-align:center;">
        ⛔ عذراً، الاطلاع على التقارير المالية والإحصائية وطباعتها مقتصر على الإدارة العليا ومدير المجمع الطبي فقط.
      </div>`;
      return;
    }
    
    const def = getDefaultDateRange();
    const fromDate = customFrom || def.from;
    const toDate = customTo || def.to;

    host.innerHTML = `<div style="padding:20px; text-align:center; font-weight:700; color:#065f46;">⏳ جارٍ تجميع وتحليل البيانات الإحصائية للمجمع الطبي...</div>`;

    const sb = window.supabaseClient;
    const [tkRes, opRes, wardRes] = await Promise.all([
      sb.from('medical_tickets').select('*'),
      sb.from('medical_operations').select('*'),
      sb.from('medical_ward_beds').select('*')
    ]);

    const allTickets = Array.isArray(tkRes.data) ? tkRes.data : [];
    const tickets = allTickets.filter(t => {
      const d = String(t.visit_date || (t.created_at || '').slice(0, 10));
      return d >= fromDate && d <= toDate;
    });

    const ops = (Array.isArray(opRes.data) ? opRes.data : []).filter(o => {
      const d = String(o.scheduled_date || (o.created_at || '').slice(0, 10));
      return d >= fromDate && d <= toDate;
    });

    const wards = Array.isArray(wardRes.data) ? wardRes.data : [];

    // حساب المؤشرات المالية والطبية بدقة
    let totalRevenue = 0, totalDoctorShare = 0, exemptCount = 0, paidCount = 0;
    const bySpecialty = {};
    const byDoctor = {};

    tickets.forEach(t => {
      const fee = Number(t.fee_amount || 0);
      const docShare = Number(t.doctor_share_amount || 0);
      totalRevenue += fee;
      totalDoctorShare += docShare;
      if (t.is_exempt_case || fee === 0) exemptCount++; else paidCount++;

      const spec = t.specialty_or_service || t.unit_type || 'عيادات عامة';
      if (!bySpecialty[spec]) bySpecialty[spec] = { count: 0, exempt: 0, revenue: 0 };
      bySpecialty[spec].count++;
      if (t.is_exempt_case || fee === 0) bySpecialty[spec].exempt++;
      bySpecialty[spec].revenue += fee;

      const doc = t.doctor_name || 'غير محدد';
      if (!byDoctor[doc]) byDoctor[doc] = { count: 0, revenue: 0, share: 0 };
      byDoctor[doc].count++;
      byDoctor[doc].revenue += fee;
      byDoctor[doc].share += docShare;
    });

    window.__hfLastMedReport = { fromDate, toDate, tickets, ops, wards, totalRevenue, totalDoctorShare, exemptCount, paidCount, bySpecialty, byDoctor };
    window.__hfDrawMedicalReportsUI(host, window.__hfLastMedReport);
  };
  window.__hfDrawMedicalReportsUI = function(host, r) {
    const netCenter = r.totalRevenue - r.totalDoctorShare;
    const occupiedBeds = r.wards.filter(w => w.is_occupied).length;
    const specRows = Object.entries(r.bySpecialty).sort((a, b) => b[1].count - a[1].count).map(([k, v]) => `
      <tr>
        <td style="padding:8px; border:1px solid #cbd5e1; font-weight:700;">${k}</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center;">${v.count}</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center; color:#15803d;">${v.exempt}</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center;">${v.count - v.exempt}</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center; font-weight:700;">${v.revenue.toLocaleString()} ج.م</td>
      </tr>`).join('') || '<tr><td colspan="5" style="text-align:center; padding:12px;">لا توجد بيانات في هذه الفترة</td></tr>';

    const docRows = Object.entries(r.byDoctor).sort((a, b) => b[1].count - a[1].count).map(([k, v]) => `
      <tr>
        <td style="padding:8px; border:1px solid #cbd5e1; font-weight:700;">${k}</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center;">${v.count}</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center;">${v.revenue.toLocaleString()} ج.م</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center; color:#0369a1;">${v.share.toLocaleString()} ج.م</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center; font-weight:700; color:#065f46;">${(v.revenue - v.share).toLocaleString()} ج.م</td>
      </tr>`).join('') || '<tr><td colspan="5" style="text-align:center; padding:12px;">لا توجد بيانات أطباء</td></tr>';

    host.innerHTML = `
      <div style="background:#fff; border:1px solid #cbd5e1; border-radius:14px; padding:16px;">
        <div class="no-print" style="display:flex; gap:10px; flex-wrap:wrap; align-items:end; background:#f8fafc; padding:12px; border-radius:10px; margin-bottom:16px;">
          <div><label style="font-size:12px; font-weight:700; display:block;">من تاريخ:</label><input type="date" id="rep-med-from" value="${r.fromDate}" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px;"></div>
          <div><label style="font-size:12px; font-weight:700; display:block;">إلى تاريخ:</label><input type="date" id="rep-med-to" value="${r.toDate}" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px;"></div>
          <button type="button" onclick="renderAdvancedMedicalReports(document.getElementById('rep-med-from').value, document.getElementById('rep-med-to').value)" class="action-btn" style="padding:7px 14px;">🔍 تحديث التقرير</button>
          <button type="button" onclick="exportMedicalReportCSV()" class="nav-btn" style="background:#15803d; color:#fff;">📥 تصدير Excel</button>
          <button type="button" onclick="printOfficialMedicalReport()" class="nav-btn" style="background:#1e293b; color:#fff;">🖨️ طباعة التقرير الرسمي</button>
        </div>

        <h3 style="margin:0 0 12px; color:#064e3b;">📊 التقرير الإحصائي والمالي للمجمع الطبي (${r.fromDate} إلى ${r.toDate})</h3>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-bottom:18px;">
          <div style="background:#ecfdf5; border:1px solid #6ee7b7; padding:12px; border-radius:10px; text-align:center;"><div style="font-size:12px;">إجمالي المترددين</div><strong style="font-size:22px; color:#065f46;">${r.tickets.length}</strong></div>
          <div style="background:#fefce8; border:1px solid #fde047; padding:12px; border-radius:10px; text-align:center;"><div style="font-size:12px;">حالات مجانية (غير قادرين)</div><strong style="font-size:22px; color:#a16207;">${r.exemptCount}</strong></div>
          <div style="background:#eff6ff; border:1px solid #93c5fd; padding:12px; border-radius:10px; text-align:center;"><div style="font-size:12px;">إجمالي المتحصلات</div><strong style="font-size:20px; color:#1d4ed8;">${r.totalRevenue.toLocaleString()} ج.م</strong></div>
          <div style="background:#f0fdf4; border:1px solid #86efac; padding:12px; border-radius:10px; text-align:center;"><div style="font-size:12px;">صافي إيراد المجمع</div><strong style="font-size:20px; color:#15803d;">${netCenter.toLocaleString()} ج.م</strong></div>
          <div style="background:#fdf2f8; border:1px solid #f9a8d4; padding:12px; border-radius:10px; text-align:center;"><div style="font-size:12px;">العمليات / إشغال الأسرّة</div><strong style="font-size:18px; color:#be185d;">${r.ops.length} عملية | ${occupiedBeds}/${r.wards.length}</strong></div>
        </div>

        <h4 style="margin:14px 0 8px; color:#0f172a;">🏥 توزيع الحالات والإيرادات حسب القسم / التخصص</h4>
        <div style="overflow-x:auto; margin-bottom:18px;"><table style="width:100%; border-collapse:collapse; font-size:13px;">
          <thead><tr style="background:#064e3b; color:#fff;"><th style="padding:8px;">القسم / العيادة</th><th>إجمالي الحالات</th><th>المعفاة مجاناً</th><th>المدفوعة</th><th>إجمالي التحصيل</th></tr></thead>
          <tbody>${specRows}</tbody>
        </table></div>

        <h4 style="margin:14px 0 8px; color:#0f172a;">👨‍⚕️ كشف مستحقات الأطباء ونشاط العيادات</h4>
        <div style="overflow-x:auto;"><table style="width:100%; border-collapse:collapse; font-size:13px;">
          <thead><tr style="background:#1e3a8a; color:#fff;"><th style="padding:8px;">اسم الطبيب / المختص</th><th>عدد الحالات</th><th>إجمالي الكشوفات</th><th>نسبة الطبيب</th><th>صافي المجمع</th></tr></thead>
          <tbody>${docRows}</tbody>
        </table></div>
      </div>`;
  };

  window.exportMedicalReportCSV = function() {
    const r = window.__hfLastMedReport;
    if (!r) return;
    let csv = '\uFEFFالقسم,إجمالي الحالات,الحالات المجانية,الإيراد\n';
    Object.entries(r.bySpecialty).forEach(([k, v]) => { csv += `"${k}",${v.count},${v.exempt},${v.revenue}\n`; });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `تقرير_المجمع_الطبي_${r.fromDate}_الى_${r.toDate}.csv`;
    a.click();
  };
    // 1. دالة الطباعة الرسمية بترويسة المؤسسة وتوقيعات الاعتماد (للأدمن والمخولين فقط)
    window.printOfficialMedicalReport = function() {
    const r = window.__hfLastMedReport;
    const box = document.querySelector('#medical-sub-view-host > div');
    if (!r || !box) return;
    const u = window.currentUser || JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');

    const clone = box.cloneNode(true);
    clone.querySelectorAll('.no-print').forEach(el => el.remove());

    const w = window.open('', '_blank', 'width=900,height=750');
    w.document.write(`
      <html lang="ar" dir="rtl"><head><title>تقرير المجمع الطبي - مؤسسة الحافظ</title>
      <style>
        body { font-family: Tahoma, Arial, sans-serif; padding: 20px; color: #0f172a; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
        th, td { border: 1px solid #94a3b8; padding: 8px; text-align: center; }
        th { background: #064e3b !important; color: #fff !important; -webkit-print-color-adjust: exact; }
      </style></head>
      <body>
        <div style="border-bottom:3px solid #064e3b; padding-bottom:10px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <strong style="font-size:19px; color:#064e3b;">🏛 مؤسسة الحافظ للتنمية والخدمات — المجمع الطبي</strong>
            <div style="font-size:12px; color:#334155;">مشهرة برقم 2202 لسنة 2025 بوزارة التضامن الاجتماعي — منشأة عبد الصمد، مركز إهناسيا، بني سويف</div>
          </div>
          <div style="text-align:left; font-size:11px; color:#475569;">
            <div>تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG')}</div>
            <div>طُبع بواسطة: ${u?.name || 'الإدارة'}</div>
          </div>
        </div>
        ${clone.innerHTML}
        <div style="margin-top:32px; display:grid; grid-template-columns:repeat(3, 1fr); text-align:center; font-size:13px; font-weight:700;">
          <div>مدير المجمع الطبي<br><br>......................</div>
          <div>أمين الصندوق / المدير المالي<br><br>......................</div>
          <div>يعتمد / رئيس مجلس الأمناء<br><br>......................</div>
        </div>
        <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
      </body></html>`);
    w.document.close();
  };

    const box = document.querySelector('#medical-sub-view-host > div');
    if (!box) return window.print();
    box.insertAdjacentHTML('afterbegin', headerHtml);
    box.insertAdjacentHTML('beforeend', footerHtml);
    window.print();
    setTimeout(() => {
      document.getElementById('hf-med-print-header')?.remove();
      document.getElementById('hf-med-print-footer')?.remove();
    }, 500);
  };

  // 2. حقن خانة صلاحية (تقارير المجمع الطبي) تلقائياً في شاشة صلاحيات الأعضاء لدى الأدمن
  const permObserver = new MutationObserver(() => {
    const permGrid = document.querySelector('#admin-user-modal input[type="checkbox"][value="medical_complex"]')?.closest('div');
    if (permGrid && !document.getElementById('chk-perm-med-reports')) {
      const label = document.createElement('label');
      label.id = 'chk-perm-med-reports';
      label.style.cssText = 'display:flex; align-items:center; gap:6px; font-size:12.5px; font-weight:700; color:#065f46; cursor:pointer;';
      label.innerHTML = `<input type="checkbox" class="adm-perm-chk" value="medical_reports"> 📊 تقارير المجمع الطبي والمالية`;
      permGrid.appendChild(label);
    }
  });
  permObserver.observe(document.body, { childList: true, subtree: true });

})();
