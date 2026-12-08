// app-core.js - المحرك الأساسي الموحد لمؤسسة الحافظ للتنمية والخدمات
(function() {
  window.currentUser = JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
  let currentLang = 'ar';
  let currentFontScale = 100;
  let pending2FAUser = null;
  let pending2FACode = '';
  let pending2FAExpires = 0;

  window.getSupabase = function() {
    if (window.supabaseClient) return window.supabaseClient;
    const sbUrl = window.SB_URL || 'https://fwyacpvbhwdlivzeiper.supabase.co';
    const sbKey = window.SB_KEY || 'sb_publishable_6xYRIb6tT-Na8wvnDoGMsQ_EeMfQzdz';
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      window.supabaseClient = window.supabase.createClient(sbUrl, sbKey);
    }
    return window.supabaseClient;
  };
  window.getSupabase();

  // محرك اتصال احتياطي مباشر بقاعدة بيانات Supabase REST في حال تعثر تحميل CDN
  if (!window.supabaseClient) {
    const baseUrl = (window.SB_URL || 'https://fwyacpvbhwdlivzeiper.supabase.co').replace(/\/+$/, '') + '/rest/v1';
    const apiKey = window.SB_KEY || 'sb_publishable_6xYRIb6tT-Na8wvnDoGMsQ_EeMfQzdz';

    window.supabaseClient = {
      from(table) {
        let method = 'GET', bodyData = null, filters = [], orderStr = '', singleMode = false, upsertConflict = '', headOnly = false, exactCount = false;
        const reqHeaders = {
          'apikey': apiKey,
          'Authorization': 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        };
        const q = {
          select(_cols = '*', opt = {}) {
            if (opt && opt.head) headOnly = true;
            if (opt && opt.count === 'exact') {
              exactCount = true;
              reqHeaders['Prefer'] = headOnly ? 'count=exact' : 'count=exact,return=representation';
            }
            return q;
          },
          eq(col, val) { filters.push(`${col}=eq.${encodeURIComponent(val)}`); return q; },
          neq(col, val) { filters.push(`${col}=neq.${encodeURIComponent(val)}`); return q; },
          gt(col, val) { filters.push(`${col}=gt.${encodeURIComponent(val)}`); return q; },
          gte(col, val) { filters.push(`${col}=gte.${encodeURIComponent(val)}`); return q; },
          lt(col, val) { filters.push(`${col}=lt.${encodeURIComponent(val)}`); return q; },
          lte(col, val) { filters.push(`${col}=lte.${encodeURIComponent(val)}`); return q; },
          in(col, arr) { filters.push(`${col}=in.(${(arr || []).map(v => encodeURIComponent(v)).join(',')})`); return q; },
          ilike(col, val) { filters.push(`${col}=ilike.${encodeURIComponent(val)}`); return q; },
          or(expr) { filters.push(`or=(${encodeURIComponent(expr)})`); return q; },
          order(col, opt = {}) { orderStr = `order=${col}.${opt.ascending === false ? 'desc' : 'asc'}`; return q; },
          limit(n) { filters.push(`limit=${Number(n)}`); return q; },
          single() { singleMode = true; return q; },
          maybeSingle() { singleMode = true; return q; },
          insert(rows) { method = 'POST'; bodyData = JSON.stringify(rows); return q; },
          update(patch) { method = 'PATCH'; bodyData = JSON.stringify(patch); return q; },
          upsert(rows, opt = {}) {
            method = 'POST';
            upsertConflict = opt.onConflict ? `on_conflict=${opt.onConflict}` : '';
            reqHeaders['Prefer'] = 'resolution=merge-duplicates,return=representation';
            bodyData = JSON.stringify(rows);
            return q;
          },
          delete() { method = 'DELETE'; return q; },
          then(resolve, reject) {
            const run = async () => {
              const qs = [upsertConflict, ...filters, orderStr].filter(Boolean).join('&');
              const res = await fetch(`${baseUrl}/${table}${qs ? '?' + qs : ''}`, {
                method: headOnly ? 'HEAD' : method,
                headers: reqHeaders,
                body: headOnly ? null : bodyData
              });
              let count = null;
              if (exactCount) {
                const cr = res.headers.get('content-range') || '';
                const parts = cr.split('/');
                if (parts[1] && parts[1] !== '*') count = Number(parts[1]);
              }
              if (headOnly || res.status === 204) {
                if (!res.ok) return { data: null, count, error: { message: res.statusText } };
                return { data: [], count, error: null };
              }
              const json = await res.json();
              if (!res.ok) return { data: null, count, error: { message: json.message || res.statusText } };
              const out = singleMode ? (Array.isArray(json) ? (json.at(0) || null) : json) : json;
              return { data: out, count, error: null };
            };
            return run().then(resolve, reject);
          }
        };
        return q;
      },
      async rpc(fnName, params = {}) {
        try {
          const res = await fetch(`${baseUrl}/rpc/${fnName}`, {
            method: 'POST',
            headers: { 'apikey': apiKey, 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
            body: JSON.stringify(params)
          });
          const json = await res.json();
          if (!res.ok) return { data: null, error: { message: json.message || res.statusText } };
          return { data: json, error: null };
        } catch (e) {
          return { data: null, error: { message: e.message } };
        }
      }
    };
  }

  function hasDbClient() {
    return !!(window.supabaseClient && typeof window.supabaseClient.from === 'function');
  }

  window.escapeHtml = function(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  window.normalizeDriveImageUrl = function(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s || s === 'logo.jpg') return s;
    const cleanId = s
      .replace(/^https?:\/\/(lh3\.)?googleusercontent\.com(\/d\/)?/i, '')
      .replace(/^https?:\/\/drive\.google\.com\/file\/d\//i, '')
      .replace(/^https?:\/\/drive\.google\.com\/(open|uc|thumbnail)\?id=/i, '')
      .replace(/[\/?#&].*$/, '')
      .trim();
    if (/^[a-zA-Z0-9_-]{20,}$/.test(cleanId)) {
      return `https://drive.google.com/thumbnail?id=${encodeURIComponent(cleanId)}&sz=w1000`;
    }
    return s;
  };

  window.triggerInstantWhatsApp = function(rawPhone, messageText) {
    const clean = String(rawPhone || '').replace(/\D/g, '');
    if (!clean) return;
    const intl = clean.startsWith('20') ? clean : ('20' + clean.replace(/^0/, ''));
    const waUrl = `https://wa.me/${intl}?text=${encodeURIComponent(messageText || '')}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  window.isValidEgyptPhone = function(rawPhone) {
    const clean = String(rawPhone || '').replace(/\D/g, '');
    return clean.length === 11 && (clean.startsWith('010') || clean.startsWith('011') || clean.startsWith('012') || clean.startsWith('015'));
  };

  window.openFoundationWhatsApp = function(customText) {
    const cfg = window.SITE_CONFIG_CACHE || {};
    const raw = String(cfg.phone_whatsapp || '01000880156').replace(/\D/g, '');
    const intl = raw.startsWith('20') ? raw : ('20' + raw.replace(/^0/, ''));
    const msg = customText || 'مرحباً بمؤسسة الحافظ للتنمية والخدمات، أرغب في الاستفسار والتواصل معكم.';
    const u = new URL('https://wa.me');
    u.pathname = intl;
    u.searchParams.set('text', msg);
    window.open(u.toString(), '_blank', 'noopener,noreferrer');
  };

  window.uploadFileToDriveOrStorage = async function(file, meta = {}) {
    const driveUrl = String(window.GOOGLE_DRIVE_WEB_APP_URL || '').trim();
    if (driveUrl && file) {
      try {
        const base64Data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const str = String(reader.result || '');
            const idx = str.indexOf(',');
            resolve(idx >= 0 ? str.slice(idx + 1) : str);
          };
          reader.onerror = (err) => reject(err);
          reader.readAsDataURL(file);
        });

        const payload = {
          year: String(meta.year || new Date().getFullYear()),
          village: String(meta.village || 'إهناسيا').trim(),
          submissionType: String(meta.submissionType || 'عام').trim(),
          trackingCode: String(meta.trackingCode || ('TRK-' + Date.now())).trim(),
          fileName: (meta.prefix ? meta.prefix + '_' : '') + (file.name || ('doc_' + Date.now() + '.jpg')),
          mimeType: file.type || 'image/jpeg',
          fileBase64: base64Data
        };

        const formBody = new URLSearchParams();
        formBody.append('payload', JSON.stringify(payload));

        const res = await fetch(driveUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: formBody.toString()
        });
        const json = await res.json();
        if (json && json.status === 'success') {
          const fid = String(json.fileId || '').trim();
          const thumbUrl = fid ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(fid)}&sz=w1000` : (json.fileUrl || '');
          return {
            name: payload.fileName,
            fileName: payload.fileName,
            size: file.size || 0,
            mimeType: file.type || 'image/jpeg',
            url: json.fileUrl || thumbUrl,
            publicUrl: json.fileUrl || thumbUrl,
            directUrl: thumbUrl,
            folderUrl: json.folderUrl || '',
            fileId: fid,
            storageProvider: 'google_drive',
            uploaded: true
          };
        }
      } catch (driveErr) {
        console.warn('Drive upload fallback:', driveErr);
      }
    }

    if (window.supabaseClient && window.supabaseClient.storage && file) {
      const safeName = String(file.name || 'file').replace(/[^\w.-]/g, '_');
      const path = `${meta.trackingCode || 'DRAFT'}/${meta.folder || 'docs'}/${Date.now()}_${safeName}`;
      const { error } = await window.supabaseClient.storage.from('foundation-docs').upload(path, file, { upsert: true });
      if (!error) {
        const { data: pubData } = window.supabaseClient.storage.from('foundation-docs').getPublicUrl(path);
        return {
          name: file.name, fileName: file.name, size: file.size, mimeType: file.type || '',
          path, url: pubData?.publicUrl || '', publicUrl: pubData?.publicUrl || '',
          directUrl: pubData?.publicUrl || '', storageProvider: 'supabase', uploaded: true
        };
      }
    }
    return { name: file?.name || 'file', uploaded: false, uploadError: 'تعذر رفع الملف' };
  };

  window.getFoundationSettings = async function() {
    const defaults = {
      org_name: 'مؤسسة الحافظ للتنمية والخدمات',
      reg_no: 'مشهرة برقم 2202 لسنة 2025',
      phone_whatsapp: '01000880156',
      phone_admin: '01155540066',
      admin_email: 'alhafiz52025@gmail.com',
      bank_account_title: 'البنك الزراعي المصري - فرع منهرة',
      bank_account_number: '10010395839201011',
      hq_address: 'منشأة عبد الصمد – مركز إهناسيا – محافظة بني سويف',
      facebook_url: 'https://facebook.com',
      stat_food_bags: '+450',
      stat_cash_aid: '+112',
      stat_blankets: '+100',
      stat_villages: '14',
      campaign_active: true,
      campaign_title: 'حملة دفء الشتاء وتوفير البطاطين 2026',
      campaign_desc: 'ساهم معنا في توفير البطاطين والأغطية للأسر الأولى بالرعاية في قرى وعزب مركز إهناسيا.',
      campaign_unit: 'بطانية',
      campaign_target: 500,
      campaign_current: 325
    };
    if (hasDbClient()) {
      try {
        const { data } = await window.supabaseClient.from('site_settings').select('*').eq('id', 1).maybeSingle();
        if (data && typeof data === 'object') return { ...defaults, ...data };
      } catch (_) {}
    }
    return defaults;
  };

  async function applyDynamicSiteSettings() {
    try {
      const savedLoginId = localStorage.getItem('hf_remembered_login_id');
      const loginInp = document.getElementById('login-email');
      if (savedLoginId && loginInp && !loginInp.value) loginInp.value = savedLoginId;

      const cfg = await window.getFoundationSettings();
      window.SITE_CONFIG_CACHE = cfg;
      window.ACTIVE_AID_TYPES = (Array.isArray(cfg.active_aid_types) && cfg.active_aid_types.length > 0)
        ? cfg.active_aid_types : (window.AID_TYPES || []);

      const map = {
        'stat-food': cfg.stat_food_bags,
        'stat-cash': cfg.stat_cash_aid,
        'stat-blankets': cfg.stat_blankets,
        'stat-villages': cfg.stat_villages,
        'disp-bank-title': cfg.bank_account_title,
        'disp-bank-num': cfg.bank_account_number,
        'disp-hq-address': cfg.hq_address
      };
      Object.keys(map).forEach(id => {
        const el = document.getElementById(id);
        if (el && map[id]) el.textContent = map[id];
      });

      const campBox = document.getElementById('live-campaign-section');
      if (campBox) {
        const renderCampaignsList = (campsList) => {
          if (!Array.isArray(campsList) || campsList.length === 0) {
            campBox.classList.add('hidden');
            return;
          }
          campBox.classList.remove('hidden');
          campBox.style.background = 'transparent';
          campBox.style.border = 'none';
          campBox.style.padding = '0';
          campBox.innerHTML = campsList.map(c => {
            const target = Math.max(1, Number(c.target_amount) || 500);
            const current = Math.max(0, Number(c.current_amount) || 0);
            const pct = Math.min(100, Math.round((current / target) * 100));
            const rem = Math.max(0, target - current);
            const unit = (c.unit || 'وحدة').trim();
            const img = c.image_url ? window.normalizeDriveImageUrl(c.image_url) : '';
            const hasImg = img && img !== 'logo.jpg';
            return `
              <div class="campaign-tracker-card ${hasImg ? 'side-media-card' : ''}" style="margin-bottom:10px;">
                <div>
                  <span style="background:#047857; color:#fff; padding:3px 10px; border-radius:999px; font-size:11px; font-weight:800;">🎯 حملة ميدانية جارية</span>
                  <h3 style="color:#064e3b; margin:6px 0 4px; font-size:18px;">${window.escapeHtml(c.title)}</h3>
                  <p style="font-size:13px; color:#334155; margin:4px 0 8px;">${window.escapeHtml(c.description || '')}</p>
                  <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
                  <div style="font-size:12.5px; color:#064e3b; margin-bottom:10px;">تم تحقيق: <strong>${current.toLocaleString('ar-EG')} ${window.escapeHtml(unit)}</strong> (${pct}%) من <strong>${target.toLocaleString('ar-EG')} ${window.escapeHtml(unit)}</strong> — المتبقي: <strong>${rem.toLocaleString('ar-EG')} ${window.escapeHtml(unit)}</strong></div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" onclick="openDonateForCampaign('${window.escapeHtml(c.id)}')" class="action-btn" style="background:#b45309; padding:7px 14px; font-size:12px;">💚 ساهم في إكمال المتبقي</button>
                    <button type="button" onclick="shareInitiativeWhatsApp('${window.escapeHtml(c.title)}')" class="nav-btn" style="padding:7px 12px; font-size:12px;">📤 مشاركة</button>
                  </div>
                </div>
                ${hasImg ? `<div><img loading="lazy" src="${window.escapeHtml(img)}" alt="${window.escapeHtml(c.title)}" onerror="this.style.display='none'"></div>` : ''}
              </div>`;
          }).join('');
        };

        // 1. العرض الفوري من الكاش (0 ثانية انتظار)
        try {
          const cachedList = JSON.parse(localStorage.getItem('hf_active_campaigns_cache') || 'null');
          if (Array.isArray(cachedList) && cachedList.length > 0) renderCampaignsList(cachedList);
        } catch (_) {}

        // 2. جلب أحدث البيانات وتحديث الكاش
        if (hasDbClient()) {
          const { data: camps, error } = await window.supabaseClient
            .from('campaigns')
            .select('id, title, description, unit, target_amount, current_amount, image_url, is_active, created_at')
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .limit(5);

          if (!error && Array.isArray(camps)) {
            renderCampaignsList(camps);
            try { localStorage.setItem('hf_active_campaigns_cache', JSON.stringify(camps)); } catch (_) {}
          }
        }
      }
    } catch (_) {}
  }

  window.renderPublicAnnouncements = async function() {
    const box = document.getElementById('public-announcements-container');
    if (!box || !hasDbClient()) return;
    try {
      const { data } = await window.supabaseClient.from('announcements').select('*').eq('is_active', true).order('created_at', { ascending: false });
      if (!data || data.length === 0) {
        box.innerHTML = '<p style="grid-column:1/-1; text-align:center; color:#64748b;">لا توجد منح أو مبادرات مفتوحة حالياً.</p>';
        return;
      }
      box.className = 'grid-2';
      box.innerHTML = data.map(item => {
        const imgUrl = window.normalizeDriveImageUrl(item.image_url);
        const hasImg = imgUrl && imgUrl !== 'logo.jpg';
        return `
          <div class="${hasImg ? 'side-media-card' : ''}" style="background:var(--bg-color); border:1px solid #f59e0b; border-radius:12px; padding:14px;">
            <div>
              <span style="background:#fef3c7; color:#92400e; padding:3px 8px; border-radius:6px; font-size:11px; font-weight:700;">${window.escapeHtml(item.category || 'مبادرة مفتوحة')}</span>
              <h4 style="color:var(--primary-dark); margin:8px 0 6px;">${window.escapeHtml(item.title)}</h4>
              <p style="font-size:13px; margin:0 0 10px;">${window.escapeHtml(item.description || item.body || '')}</p>
              <div style="display:flex; gap:6px;">
                <button type="button" onclick="showSection('apply')" class="action-btn" style="font-size:12px;">+ التقديم الآن</button>
                <button type="button" onclick="shareInitiativeWhatsApp('${window.escapeHtml(item.title)}')" class="nav-btn" style="font-size:12px;">📤 مشاركة</button>
              </div>
            </div>
            ${hasImg ? `<div><img src="${window.escapeHtml(imgUrl)}" onerror="this.style.display='none'"></div>` : ''}
          </div>`;
      }).join('');
    } catch (_) {}
  };

  window.renderPublicAchievements = async function() {
    const box = document.getElementById('public-achievements-container');
    if (!box || !hasDbClient()) return;
    try {
      const { data } = await window.supabaseClient.from('achievements').select('*').order('created_at', { ascending: false });
      if (!data || data.length === 0) {
        box.innerHTML = '<p style="grid-column:1/-1; text-align:center; color:#64748b;">لا توجد إنجازات منشورة حالياً.</p>';
        return;
      }
      box.className = 'grid-2';
      box.innerHTML = data.map(s => {
        const imgUrl = window.normalizeDriveImageUrl(s.image_url);
        const hasImg = imgUrl && imgUrl !== 'logo.jpg';
        return `
          <div class="${hasImg ? 'side-media-card' : ''}" style="background:var(--bg-color); border:1px solid var(--border); border-radius:12px; padding:14px;">
            <div>
              <strong style="color:var(--primary-dark); font-size:15px; display:block; margin-bottom:6px;">${window.escapeHtml(s.title)}</strong>
              <p style="font-size:13px; margin:0 0 10px;">${window.escapeHtml(s.description || '')}</p>
              <button type="button" onclick="shareInitiativeWhatsApp('${window.escapeHtml(s.title)}')" class="nav-btn" style="font-size:11px; padding:4px 10px;">📤 مشاركة الإنجاز</button>
            </div>
            ${hasImg ? `<div><img src="${window.escapeHtml(imgUrl)}" onerror="this.style.display='none'"></div>` : ''}
          </div>`;
      }).join('');
    } catch (_) {}
  };

  window.renderPublicPartners = async function() {
    const box = document.getElementById('public-partners-track');
    if (!box || !hasDbClient()) return;
    try {
      const { data } = await window.supabaseClient
        .from('organizations').select('*').eq('show_on_home', true).order('created_at', { ascending: false });

      if (!data || data.length === 0) {
        box.innerHTML = `
          <div class="partner-badge-card" style="min-width:100%; background:#ecfdf5; border-color:#a7f3d0;">
            <strong style="color:#064e3b;">🤝 مظلة التعاون مع الجمعيات القاعدية والمؤسسات المانحة</strong>
            <p style="font-size:12px; color:#475569; margin:6px 0;">ندعو الجمعيات الأهلية بمركز إهناسيا وبني سويف والمؤسسات الداعمة للانضمام لشبكة الشراكة وتنسيق الجهود.</p>
            <button type="button" onclick="showSection('partners-join')" class="action-btn" style="font-size:12px;">+ تسجيل جمعية / مؤسسة شريكة</button>
          </div>
        `;
        return;
      }

      box.innerHTML = data.map(p => {
        const logo = window.normalizeDriveImageUrl(p.logo_url);
        return `
          <div class="partner-badge-card">
            ${logo ? `<img src="${window.escapeHtml(logo)}" style="width:64px; height:64px; object-fit:contain; border-radius:10px; margin-bottom:6px;" onerror="this.style.display='none'">` : '<div style="font-size:32px;">🏛️</div>'}
            <strong style="display:block; color:var(--primary-dark); font-size:14px;">${window.escapeHtml(p.org_name || p.name || '')}</strong>
            <span style="font-size:11px; color:#64748b; display:block;">${window.escapeHtml(p.org_type || 'جمعية شريكة')} ${p.village_scope ? '— ' + window.escapeHtml(p.village_scope) : ''}</span>
            ${p.registration_number ? `<span style="font-size:10px; color:#047857; font-weight:700;">إشهار: ${window.escapeHtml(p.registration_number)}</span>` : ''}
          </div>
        `;
      }).join('');
    } catch (_) {}
  };

  window.shareInitiativeWhatsApp = function(title) {
    const url = window.location.origin + window.location.pathname;
    const msg = `مؤسسة الحافظ للتنمية والخدمات (إشهار 2202 لسنة 2025 - إهناسيا، بني سويف)\n📌 ${title}\nشارك معنا في الخير أو قدّم الآن عبر المنصة الرسمية:\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const SECTION_TITLES_AR = {
    home: 'مؤسسة الحافظ للتنمية والخدمات | إهناسيا - بني سويف',
    about: 'عن المؤسسة ومجلس الأمناء | مؤسسة الحافظ للتنمية والخدمات',
    faq: 'الأسئلة الشائعة والأوراق المطلوبة | مؤسسة الحافظ للتنمية والخدمات',
    medical: 'المجمع الطبي ومراكز التمكين | مؤسسة الحافظ للتنمية والخدمات',
    programs: 'مجالات العمل التنموية | مؤسسة الحافظ للتنمية والخدمات',
    announcements: 'المنح والمبادرات المفتوحة | مؤسسة الحافظ للتنمية والخدمات',
    achievements: 'معرض الإنجازات الميدانية | مؤسسة الحافظ للتنمية والخدمات',
    donate: 'بوابة التبرع الرسمية والزكاة | مؤسسة الحافظ للتنمية والخدمات',
    volunteer: 'انضم كمتطوع | مؤسسة الحافظ للتنمية والخدمات',
    partners: 'شراكة الجمعيات والمؤسسات | مؤسسة الحافظ للتنمية والخدمات',
    'partners-join': 'شراكة الجمعيات والمؤسسات | مؤسسة الحافظ للتنمية والخدمات',
    apply: 'تقديم طلب مساعدة | مؤسسة الحافظ للتنمية والخدمات',
    track: 'الاستعلام الفوري عن طلب أو تبرع | مؤسسة الحافظ للتنمية والخدمات',
    contact: 'اتصل بنا والمقر الرئيسي | مؤسسة الحافظ للتنمية والخدمات',
    grievances: 'التظلمات السرية وبلاغات الخير | مؤسسة الحافظ للتنمية والخدمات',
    login: 'بوابة الإدارة والأعضاء | مؤسسة الحافظ للتنمية والخدمات'
  };

  window.openMobileDrawer = function() {
    const allDrawers = document.querySelectorAll('#mobile-drawer-backdrop');
    if (allDrawers.length > 1) {
      for (let i = 1; i < allDrawers.length; i++) allDrawers[i].remove();
    }
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    if (!backdrop) return;
    if (backdrop.parentElement !== document.body && document.body) document.body.appendChild(backdrop);
    backdrop.classList.remove('hidden');
    backdrop.style.cssText = 'display:flex !important; visibility:visible !important; opacity:1 !important; position:fixed !important; inset:0 !important; background:rgba(0,0,0,0.55) !important; z-index:99999 !important; justify-content:flex-start;';
    const panel = backdrop.querySelector('.mobile-drawer-panel') || backdrop.firstElementChild;
    if (panel) {
      panel.classList.remove('hidden');
      panel.style.cssText = 'display:flex !important; visibility:visible !important; opacity:1 !important; flex-direction:column; justify-content:space-between; width:280px; max-width:85vw; height:100vh; background:var(--card-bg, #ffffff); padding:16px; overflow-y:auto; box-shadow:-6px 0 25px rgba(0,0,0,0.3); transform:none !important; position:relative !important;';
    }
  };

  window.closeMobileDrawer = function() {
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    if (!backdrop) return;
    backdrop.classList.add('hidden');
    backdrop.style.display = 'none';
  };

  window.toggleMobileMenu = function(forceState) {
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    if (!backdrop) return;
    const isOpen = !backdrop.classList.contains('hidden') && backdrop.style.display !== 'none';
    const next = typeof forceState === 'boolean' ? forceState : !isOpen;
    if (next) window.openMobileDrawer();
    else window.closeMobileDrawer();
  };

  window.toggleMobileSub = function(id) {
    document.getElementById(id)?.classList.toggle('hidden');
  };

  window.showSection = function(sectionName, skipHashUpdate = false) {
    const raw = String(sectionName || '').trim();
    const clean = raw.replace(/^(section-|sec-)|(-section)$/g, '');
    const exactMap = {
      partners: 'section-partners-join',
      'partner-reg': 'section-partners-join',
      grievances: 'section-contact',
      grievance: 'section-contact',
      faq: document.getElementById('section-faq') ? 'section-faq' : 'section-about'
    };
    const candidates = [exactMap[clean], 'section-' + clean, 'sec-' + clean, clean + '-section', raw].filter(Boolean);
    const targetEl = candidates.map(id => document.getElementById(id)).find(Boolean);

    if (targetEl) {
      document.querySelectorAll('.container > section, .section-box, .page-section, [id^="section-"], [id^="sec-"]').forEach(el => {
        if (el.id && el.id !== 'mobile-drawer-backdrop' && !el.closest('nav') && !el.closest('header')) {
          el.classList.add('hidden');
          el.style.display = '';
        }
      });
      targetEl.classList.remove('hidden');
      targetEl.style.display = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    document.title = SECTION_TITLES_AR[clean] || SECTION_TITLES_AR.home;

    if (!skipHashUpdate && clean !== 'login' && window.history && window.history.pushState) {
      const nextHash = clean === 'home' ? window.location.pathname : ('#' + clean);
      if (window.location.hash !== ('#' + clean)) {
        window.history.pushState({ sectionName: clean }, '', nextHash);
      }
    }

    window.closeMobileDrawer();

    if (clean === 'faq') {
      setTimeout(() => {
        const faqEl = document.getElementById('faq-box') || Array.from(document.querySelectorAll('h3, h4')).find(h => h.textContent.includes('الأسئلة الشائعة'));
        faqEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
    if (clean === 'grievances' || clean === 'grievance') {
      setTimeout(() => {
        const grvEl = Array.from(document.querySelectorAll('h3, h4')).find(h => h.textContent.includes('التظلمات'));
        grvEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
    if (clean === 'apply' && typeof window.renderWizardStep === 'function') window.renderWizardStep();
    else if (clean === 'announcements') window.renderPublicAnnouncements();
    else if (clean === 'achievements') window.renderPublicAchievements();
    else if (clean === 'medical' && typeof window.renderPublicMedicalComplex === 'function') window.renderPublicMedicalComplex();
    else if (clean === 'home' && typeof window.renderHomeImpactBoards === 'function' && window.SITE_CONFIG_CACHE) {
      window.renderHomeImpactBoards(window.SITE_CONFIG_CACHE);
    }
    else if (clean === 'login' && window.currentUser && typeof window.routeLoggedInUser === 'function') {
      window.routeLoggedInUser(window.currentUser);
    }
  };

  window.addEventListener('popstate', () => {
    const h = (window.location.hash || '').replace('#', '').trim();
    if (h && document.getElementById('section-' + h)) window.showSection(h, true);
    else window.showSection('home', true);
  });

  window.openDonateForCampaign = function() {
    window.showSection('donate');
    const chk = document.getElementById('don-is-campaign');
    if (chk) chk.checked = true;
  };

  window.toggleLanguage = function() {
    currentLang = currentLang === 'ar' ? 'en' : 'ar';
    const root = document.getElementById('html-root') || document.documentElement;
    if (root) { root.lang = currentLang; root.dir = currentLang === 'ar' ? 'rtl' : 'ltr'; }
    if (typeof window.applyLanguageDictionary === 'function') window.applyLanguageDictionary(currentLang);
  };

  window.adjustFontSize = function(delta) {
    currentFontScale = Math.min(130, Math.max(85, currentFontScale + delta * 5));
    document.body.style.fontSize = currentFontScale + '%';
  };

  window.toggleDarkMode = function() { document.body.classList.toggle('dark-mode'); };

  window.copyText = function(txt) {
    const clean = String(txt || '').trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(clean).then(() => alert('✅ تم النسخ: ' + clean));
    } else { prompt('انسخ الرقم:', clean); }
  };

  window.saveDraft = function() {
    localStorage.setItem('hf_wizard_draft', JSON.stringify({ step: window.currentStep || 1, data: window.formData || {} }));
    alert('💾 تم حفظ مسودة الاستمارة محلياً على جهازك.');
  };

  window.calculateZakatAmount = function() {
    const wealth = parseFloat(prompt('أدخل إجمالي قيمة المدخرات النقدية أو الذهب البالغ للنصاب (بالجنيه المصري):', '10000') || '0');
    if (!wealth || wealth <= 0) return;
    const zakat = Math.ceil(wealth * 0.025);
    const amtInput = document.getElementById('don-amount');
    const catSelect = document.getElementById('don-sharia-cat');
    if (amtInput) amtInput.value = zakat;
    if (catSelect) catSelect.value = 'زكاة مال';
    alert(`✅ مقدار زكاة المال الواجبة (2.5%) هو: ${zakat} جنيه مصري، وتم إدراجه في خانة المبلغ.`);
  };

  window.switchDonationTab = function(kind) {
    const bankBox = document.getElementById('donate-bank-form');
    const inKindBox = document.getElementById('donate-inkind-form');
    const btnBank = document.getElementById('tab-btn-bank');
    const btnInKind = document.getElementById('tab-btn-inkind');
    if (kind === 'in_kind') {
      bankBox?.classList.add('hidden');
      inKindBox?.classList.remove('hidden');
      if (btnBank) btnBank.className = 'nav-btn';
      if (btnInKind) btnInKind.className = 'action-btn';
    } else {
      inKindBox?.classList.add('hidden');
      bankBox?.classList.remove('hidden');
      if (btnBank) btnBank.className = 'action-btn';
      if (btnInKind) btnInKind.className = 'nav-btn';
    }
  };

  window.submitBankDonation = async function() {
    const donorName = (document.getElementById('don-name')?.value || '').trim() || 'فاعل خير';
    const phone = (document.getElementById('don-phone')?.value || '').trim();
    const transferRef = (document.getElementById('don-ref')?.value || '').trim();
    const amount = parseFloat(document.getElementById('don-amount')?.value || '0');
    const shariaCat = document.getElementById('don-sharia-cat')?.value || 'صدقة عامة';
    const addAdminSupport = document.getElementById('don-admin-support-chk')?.checked;
    const adminSupportAmt = addAdminSupport ? Math.max(10, Math.round(amount * 0.05)) : 0;
    const isCampaign = !!document.getElementById('don-is-campaign')?.checked;
    const receiptFile = document.getElementById('don-receipt-file')?.files?.item(0);

    if (!window.isValidEgyptPhone(phone)) return alert('⚠️ يرجى إدخال رقم هاتف / واتساب مصري صحيح (11 رقماً).');
    if (!amount || amount <= 0) return alert('⚠️ يرجى إدخال مبلغ التبرع بالجنيه المصري.');

    const btn = document.getElementById('btn-submit-bank-don');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ تسجيل التبرع...'; }

    try {
      const code = 'DON-' + new Date().getFullYear() + '-' + Math.floor(10000 + Math.random() * 90000);
      let receiptUrl = '';
      if (receiptFile) {
        const up = await window.uploadFileToDriveOrStorage(receiptFile, {
          year: new Date().getFullYear().toString(),
          village: 'التبرعات_البنكية',
          submissionType: shariaCat,
          trackingCode: code,
          prefix: 'BankReceipt'
        });
        if (up && up.uploaded) receiptUrl = up.directUrl || up.url || '';
      }

      if (hasDbClient()) {
        const { error } = await window.supabaseClient.from('donations').insert([{
          donation_code: code, donation_kind: 'bank_transfer', donor_name: donorName, phone,
          payment_method: 'تحويل بنكي رسمي', transfer_ref: transferRef, amount,
          admin_support_amount: adminSupportAmt, sharia_category: shariaCat,
          receipt_image_url: receiptUrl, is_campaign_contribution: isCampaign, status: 'pending'
        }]);
        if (error) throw error;
      }

      const cfg = window.SITE_CONFIG_CACHE || await window.getFoundationSettings();
      const msg =
        `مؤسسة الحافظ للتنمية والخدمات (واتساب رسمي: ${cfg.phone_whatsapp || '01000880156'})\n` +
        `جزاكم الله خيراً أ/ ${donorName}، نشكركم على تبرعكم الكريم عبر التحويل البنكي.\n` +
        `• كود التبرع الخاص بكم: ${code}\n` +
        `• المبلغ: ${amount} ج.م${adminSupportAmt ? ' (+ ' + adminSupportAmt + ' ج.م دعم مصاريف إدارية)' : ''}\n` +
        `• المصرف الشرعي / الوجهة: ${shariaCat}\n` +
        `نحيطكم علماً بأنه جارٍ مراجعة كشف الحساب البنكي وسنوافيكم فوراً برسالة تأكيد فور اعتماد الاستلام.\n` +
        `كما يسعدنا تشريفكم في مقر المؤسسة (${cfg.hq_address || 'منشأة عبد الصمد – مركز إهناسيا'}) لاستلام إيصال التبرع الرسمي المختوم. للاستفسار: ${cfg.phone_whatsapp} / ${cfg.phone_admin}`;

      window.triggerInstantWhatsApp(phone, msg);
      alert(`✅ جزاكم الله خيراً! تم تسجيل تبرعكم بنجاح.\nكود التبرع: ${code}`);
      ['don-name', 'don-phone', 'don-ref', 'don-amount'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    } catch (err) {
      alert('❌ خطأ أثناء تسجيل التبرع: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ تأكيد تسجيل التبرع البنكي وإصدار الكود'; }
    }
  };

  window.submitInKindDonation = async function() {
    const donorName = (document.getElementById('ink-name')?.value || '').trim() || 'فاعل خير';
    const phone = (document.getElementById('ink-phone')?.value || '').trim();
    const itemCat = document.getElementById('ink-category')?.value || 'ملابس';
    const itemDesc = (document.getElementById('ink-desc')?.value || '').trim();
    const itemQty = (document.getElementById('ink-qty')?.value || '').trim();
    const delivery = document.getElementById('ink-delivery')?.value || 'التسليم بمقر المؤسسة';
    const address = (document.getElementById('ink-address')?.value || '').trim();

    if (!window.isValidEgyptPhone(phone)) return alert('⚠️ يرجى إدخال رقم تليفون مصري صحيح (11 رقماً).');
    if (!itemDesc || !itemQty) return alert('⚠️ يرجى كتابة وصف الحاجة المتبرع بها والعدد أو الكمية.');
    if (delivery.includes('منزلي') && !address) return alert('⚠️ يرجى كتابة العنوان بالتفصيل ليصلكم مندوب التحصيل المنزلي.');

    const btn = document.getElementById('btn-submit-ink-don');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ تسجيل التبرع العيني...'; }

    try {
      const code = 'INK-' + new Date().getFullYear() + '-' + Math.floor(10000 + Math.random() * 90000);
      if (hasDbClient()) {
        const { error } = await window.supabaseClient.from('donations').insert([{
          donation_code: code, donation_kind: 'in_kind', donor_name: donorName, phone,
          item_category: itemCat, item_description: itemDesc, item_quantity: itemQty,
          delivery_method: delivery, donor_address: address, status: 'pending'
        }]);
        if (error) throw error;
      }

      const cfg = window.SITE_CONFIG_CACHE || await window.getFoundationSettings();
      const msg =
        `مؤسسة الحافظ للتنمية والخدمات (واتساب رسمي: ${cfg.phone_whatsapp || '01000880156'})\n` +
        `جزاكم الله خيراً أ/ ${donorName}، نشكركم على تبرعكم العيني الكريم.\n` +
        `• كود التبرع الخاص بكم: ${code}\n` +
        `• الصنف والكمية: ${itemCat} (${itemDesc} - الكمية: ${itemQty})\n` +
        `• طريقة التسليم: ${delivery}\n` +
        `نحيطكم علماً بأنه جارٍ التنسيق ومراجعة الإيداع المخزني وسنوافيكم فوراً برسالة تأكيد فور الاستلام الفعلي.\n` +
        `عنوان المقر: ${cfg.hq_address || 'منشأة عبد الصمد – مركز إهناسيا'} | للتواصل: ${cfg.phone_whatsapp} / ${cfg.phone_admin}`;

      window.triggerInstantWhatsApp(phone, msg);
      alert(`✅ جزاكم الله خيراً! تم تسجيل تبرعكم العيني بكود: ${code}`);
      ['ink-name', 'ink-phone', 'ink-desc', 'ink-qty', 'ink-address'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    } catch (err) {
      alert('❌ خطأ أثناء تسجيل التبرع العيني: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ تأكيد تسجيل التبرع العيني'; }
    }
  };

  window.submitVolunteerForm = async function() {
    const fullName = (document.getElementById('vol-name')?.value || '').trim();
    const village = (document.getElementById('vol-village')?.value || '').trim();
    const phone = (document.getElementById('vol-phone')?.value || '').trim();
    const email = (document.getElementById('vol-email')?.value || '').trim();
    const qual = (document.getElementById('vol-qual')?.value || '').trim();
    const avail = (document.getElementById('vol-avail')?.value || '').trim();
    const skills = Array.from(document.querySelectorAll('.vol-skill-chk:checked')).map(c => c.value).join('، ');

    if (!fullName || !village || !window.isValidEgyptPhone(phone)) {
      return alert('⚠️ يرجى إدخال الاسم كاملاً، القرية/العزبة، ورقم واتساب مصري صحيح (11 رقماً).');
    }

    const code = 'VOL-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    if (hasDbClient()) {
      const { error } = await window.supabaseClient.from('volunteers').insert([{
        volunteer_code: code, full_name: fullName, village, phone, email,
        qualification: qual, skills: skills || 'تنظيم وتوزيع ميداني', availability: avail, status: 'pending'
      }]);
      if (error) return alert('❌ خطأ أثناء التسجيل: ' + error.message);
    }

    window.triggerInstantWhatsApp(phone, `مؤسسة الحافظ للتنمية والخدمات\nأهلاً بك أ/ ${fullName} في فريق المتطوعين!\nكود التطوع الخاص بك: ${code}\nسيتم التواصل معك فور تنسيق القوافل في (${village}).`);
    alert(`✅ تم تسجيل طلب التطوع بنجاح!\nكود المتطوع: ${code}`);
    ['vol-name', 'vol-village', 'vol-phone', 'vol-email', 'vol-qual', 'vol-avail'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  };

  window.submitPartnerOnboarding = async function() {
    const orgName = (document.getElementById('prt-org-name')?.value || '').trim();
    const regNo = (document.getElementById('prt-reg-no')?.value || '').trim();
    const orgType = document.getElementById('prt-type')?.value || 'جمعية أهلية قاعدية';
    const repName = (document.getElementById('prt-rep-name')?.value || '').trim();
    const repRole = (document.getElementById('prt-rep-role')?.value || '').trim();
    const phone = (document.getElementById('prt-phone')?.value || '').trim();
    const scope = (document.getElementById('prt-scope')?.value || '').trim();

    if (!orgName || !repName || !window.isValidEgyptPhone(phone)) {
      return alert('⚠️ يرجى إدخال اسم الجمعية/المؤسسة، اسم الممثل، ورقم هاتف مصري صحيح (11 رقماً).');
    }

    if (hasDbClient()) {
      const { error } = await window.supabaseClient.from('organizations').insert([{
        org_name: orgName, registration_number: regNo, org_type: orgType,
        representative_name: repName, representative_role: repRole,
        phone, whatsapp: phone, village_scope: scope, show_on_home: false, status: 'pending'
      }]);
      if (error) return alert('❌ خطأ أثناء إرسال طلب الشراكة: ' + error.message);
    }

    alert('✅ تم إرسال طلب الشراكة بنجاح! ستقوم إدارة المؤسسة بمراجعة البيانات واعتماد الظهور في شبكة الشركاء.');
    ['prt-org-name', 'prt-reg-no', 'prt-rep-name', 'prt-rep-role', 'prt-phone', 'prt-scope'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  };

  window.submitGrievance = async function() {
    const type = document.getElementById('grievance-type')?.value || 'تظلم';
    const fullName = (document.getElementById('grievance-name')?.value || '').trim();
    const phone = (document.getElementById('grievance-phone')?.value || '').trim();
    const details = (document.getElementById('grievance-details')?.value || '').trim();

    if (!fullName || !window.isValidEgyptPhone(phone) || !details) {
      return alert('⚠️ يرجى إدخال الاسم كاملاً، رقم هاتف مصري صحيح (11 رقماً يبدأ بـ 010 أو 011 أو 012 أو 015)، وتفاصيل الرسالة.');
    }

    const code = 'GRV-' + new Date().getFullYear() + '-' + Math.floor(10000 + Math.random() * 90000);
    if (hasDbClient()) {
      const { error } = await window.supabaseClient.from('grievances').insert([{
        tracking_code: code, grievance_type: type, full_name: fullName,
        address_details: 'إهناسيا - بني سويف', phone, message_body: details, status: 'pending'
      }]);
      if (error) return alert('❌ خطأ أثناء الإرسال: ' + error.message);
    }

    window.triggerInstantWhatsApp(phone, `مؤسسة الحافظ للتنمية والخدمات\nتم استلام رسالتكم بنجاح.\nرقم المتابعة: ${code}`);
    alert(`✅ تم إرسال رسالتكم بسرية تامة!\nرقم المتابعة: ${code}`);
    ['grievance-name', 'grievance-phone', 'grievance-details'].forEach(id => {
      const el = document.getElementById(id); if (el) el.value = '';
    });
  };

  window.trackApplication = async function() {
    const q = (document.getElementById('track-input')?.value || '').trim().toUpperCase();
    const resBox = document.getElementById('track-result');
    if (!q || !resBox) return;

    if (!q.startsWith('HF-') && !q.startsWith('GRV-') && !q.startsWith('DON-') && !q.startsWith('INK-')) {
      resBox.innerHTML = '<div style="color:#b91c1c; font-weight:700;">⚠️ يُسمح بالاستعلام برقم الطلب أو التبرع المرسل على الواتساب فقط (HF- أو DON- أو INK- أو GRV-).</div>';
      return;
    }

    resBox.innerHTML = '<p style="font-size:13px;">⏳ جارٍ البحث في السجلات الموثقة...</p>';
    if (!hasDbClient() || typeof window.supabaseClient.rpc !== 'function') return;

    const { data, error } = await window.supabaseClient.rpc('public_track_record', { p_code: q });
    if (error || !data || !data.found) {
      resBox.innerHTML = `<div style="color:#b91c1c; font-weight:700;">❌ لم يتم العثور على سجل مطابق للكود (${window.escapeHtml(q)}).</div>`;
      return;
    }

    const statusMap = {
      approved: '✅ معتمد / مقبول للصرف',
      rejected: '❌ مرفوض',
      not_eligible: '❌ غير مستحق',
      pending: '🔍 قيد المراجعة والتدقيق',
      resolved: '✅ تم الرد والبت في الرسالة'
    };
    const statusLabel = statusMap[data.status] || '🔍 قيد المراجعة';
    const extraInfo = data.doc_number
      ? `<br><strong>رقم الإيصال / الإذن الرسمي:</strong> ${window.escapeHtml(data.doc_number)}`
      : (data.notes ? `<br><strong>ملاحظات الإدارة:</strong> ${window.escapeHtml(data.notes)}` : '');

    resBox.innerHTML = `
      <div style="background:#ecfdf5; border:1px solid #a7f3d0; padding:16px; border-radius:12px;">
        <strong>الكود:</strong> ${window.escapeHtml(data.code)}<br>
        <strong>البيان:</strong> ${window.escapeHtml(data.title || '')}<br>
        <strong>الحالة:</strong> ${statusLabel}${extraInfo}
      </div>`;
  };
  
  window.openForgotPasswordFlow = async function() {
    const prefill = (document.getElementById('login-email')?.value || '').trim();
    const identifier = prompt('🔑 استعادة كلمة المرور\nأدخل البريد الإلكتروني أو الكود الوظيفي المسجل لإرسال رمز دخول مؤقت إلى بريدك الإلكتروني فقط:', prefill);
    if (identifier === null) return;
    const cleanId = identifier.trim();
    if (!cleanId) return alert('⚠️ يرجى إدخال البريد الإلكتروني أو الكود الوظيفي.');
    if (!hasDbClient() || typeof window.supabaseClient.rpc !== 'function') return alert('❌ تعذر الاتصال بقاعدة البيانات.');

    const { data, error } = await window.supabaseClient.rpc('request_password_reset_temp_code', { p_identifier: cleanId });
    if (error || !data || !data.ok) {
      return alert('❌ ' + (data?.msg || error?.message || 'تعذر إرسال الرمز المؤقت.'));
    }

    const subj = 'رمز الدخول المؤقت لاستعادة كلمة المرور - مؤسسة الحافظ';
    const body =
      `مؤسسة الحافظ للتنمية والخدمات\n` +
      `مرحباً أ/ ${data.name || 'عضو المنظومة'}\n\n` +
      `رمز الدخول المؤقت الخاص بك هو: ${data.temp_code}\n\n` +
      `يرجى العودة لصفحة الدخول وكتابة هذا الرمز في خانة كلمة المرور، وسيفتح لك النظام شاشة تعيين كلمة مرور جديدة فوراً.`;

    // إرسال الرمز إلى البريد الإلكتروني المسجل فقط (تلقائياً عبر الخادم أو عبر تطبيق البريد)
    if (typeof window.sendSystemEmail === 'function') {
      try {
        await window.sendSystemEmail({ to: data.email, subject: subj, text: body });
      } catch (_) {}
    } else {
      window.open(`mailto:${encodeURIComponent(data.email)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`, '_blank', 'noopener,noreferrer');
    }

    const emailInp = document.getElementById('login-email');
    if (emailInp) emailInp.value = data.email;
    alert(`✅ تم إرسال رمز الدخول المؤقت إلى بريدك الإلكتروني المسجل فقط:\n${data.email}\n\nاكتب الرمز في خانة كلمة المرور لتسجيل الدخول وتعيين كلمة سر جديدة.`);
  };

  window.loginUser = async function() {
    const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
    const pass = (document.getElementById('login-pass')?.value || '').trim();
    if (!email || !pass) return alert('⚠️ يرجى إدخال الكود الوظيفي أو البريد الإلكتروني وكلمة المرور.');
    if (!hasDbClient() || typeof window.supabaseClient.rpc !== 'function') return alert('❌ تعذر الاتصال بقاعدة البيانات.');

    const { data, error } = await window.supabaseClient.rpc('verify_staff_credentials', { p_email: email, p_pass: pass });
    if (error || !data || !data.ok) {
      return alert('❌ ' + (data?.msg || error?.message || 'بيانات الدخول غير صحيحة أو الحساب غير مفعل.'));
    }

    pending2FAUser = data.user;
    if (document.getElementById('login-remember-email')?.checked) {
      localStorage.setItem('hf_remembered_login_id', email);
    } else {
      localStorage.removeItem('hf_remembered_login_id');
    }
    pending2FACode = data.otp;
    pending2FAExpires = Date.now() + 5 * 60 * 1000;

    const otpBox = document.getElementById('login-2fa-box');
    const otpHint = document.getElementById('login-2fa-hint');
    if (otpBox) {
      otpBox.classList.remove('hidden');
      if (otpHint) otpHint.innerHTML = `🔐 تم توليد رمز التحقق (6 أرقام) على الخادم لحسابك (<strong>${window.escapeHtml(pending2FAUser.email)}</strong>). اختر وسيلة استلام الرمز الآن:`;
    }
  };

  window.send2FACodeToWhatsApp = function() {
    if (!pending2FAUser || !pending2FACode) return;
    window.triggerInstantWhatsApp(pending2FAUser.phone, `مؤسسة الحافظ للتنمية والخدمات\n🔐 رمز تأكيد الدخول (OTP) الخاص بك هو: ${pending2FACode}\nصالح لمدة 5 دقائق.`);
  };

  window.send2FACodeToEmail = function() {
    if (!pending2FAUser || !pending2FACode) return;
    const subj = 'رمز تأكيد الدخول (OTP) - مؤسسة الحافظ للتنمية والخدمات';
    const body = `مرحباً أ/ ${pending2FAUser.name}\nرمز تأكيد الدخول الخاص بك هو: ${pending2FACode}\nصالح لمدة 5 دقائق.`;
    window.open(`mailto:${encodeURIComponent(pending2FAUser.email)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`, '_blank', 'noopener,noreferrer');
  };

  window.complete2FALogin = async function() {
    const codeInput = (document.getElementById('login-otp-input')?.value || '').trim();
    if (!pending2FAUser || !codeInput) return alert('⚠️ يرجى إدخال البريد الإلكتروني وكلمة المرور ثم كتابة رمز التأكيد.');
    if (!hasDbClient() || typeof window.supabaseClient.rpc !== 'function') return alert('❌ تعذر الاتصال بقاعدة البيانات.');

    const { data, error } = await window.supabaseClient.rpc('verify_staff_otp', { p_email: pending2FAUser.email, p_otp: codeInput });
    if (error || !data || !data.ok) {
      return alert('❌ ' + (data?.msg || error?.message || 'رمز التحقق غير صحيح أو منتهي الصلاحية.'));
    }

    window.currentUser = pending2FAUser;
    pending2FAUser = null;
    pending2FACode = '';
    document.getElementById('login-2fa-box')?.classList.add('hidden');
    sessionStorage.setItem('hf_current_user', JSON.stringify(window.currentUser));
    if (typeof window.routeLoggedInUser === 'function') window.routeLoggedInUser(window.currentUser);
  };
      // إذا دخل المستخدم بالرمز المؤقت، افتح له مربع تغيير كلمة المرور فوراً وبشكل مستقل
    if (window.currentUser && window.currentUser.must_change_password) {
      setTimeout(() => {
        const admBox = document.getElementById('admin-password-change-box');
        if (admBox) {
          admBox.classList.remove('hidden');
          admBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          document.getElementById('adm-cur-pass')?.focus();
        } else {
          document.getElementById('mem-temp-or-old')?.focus();
        }
        alert('🔐 لقد سجلت الدخول باستخدام الرمز المؤقت.\nيرجى تعيين كلمة مرور جديدة خاصة بك الآن.');
      }, 350);
    }

  window.logoutUser = function() {
    window.currentUser = null;
    sessionStorage.removeItem('hf_current_user');
    document.getElementById('dashboard-area')?.classList.add('hidden');
    document.getElementById('login-box')?.classList.remove('hidden');
  };

  // نافذة السياسات والحوكمة المؤسسية
  window.openPolicyModal = function(tabKey = 'governance') {
    const modal = document.getElementById('policy-modal');
    const body = document.getElementById('policy-modal-body');
    if (!modal || !body) return;

    const policies = {
      governance: `
        <h4 style="color:#064e3b; margin-bottom:8px;">🏛️ إطار الحوكمة المؤسسية والرقابة</h4>
        <p>تعمل <strong>مؤسسة الحافظ للتنمية والخدمات</strong> (مشهرة برقم 2202 لسنة 2025 بوزارة التضامن الاجتماعي) وفق نظام حوكمة رقمي يضمن الفصل بين لجان البحث الميداني، ولجان الاعتماد، وأمانة الصندوق، مع منع ازدواجية الصرف بين الجمعيات القاعدية في مركز إهناسيا ومحافظة بني سويف.</p>`,
      donations: `
        <h4 style="color:#064e3b; margin-bottom:8px;">💚 سياسة قبول التبرعات والشفافية المالية</h4>
        <p>حرصاً على أعلى معايير النزاهة المالية، تستقبل المؤسسة التبرعات المالية عبر <strong>التحويل البنكي الرسمي فقط</strong> على حساب المؤسسة بالبنك الزراعي المصري (فرع منهرة)، مع الفصل التام بين أموال الزكاة، الصدقات، المشروعات، وبند دعم المصاريف الإدارية، وإصدار إيصالات رسمية مختومة لكل متبرع.</p>`,
      conflict: `
        <h4 style="color:#064e3b; margin-bottom:8px;">⚖️ سياسة منع تضارب المصالح</h4>
        <p>يُحظر على أعضاء مجلس الأمناء والباحثين الميدانيين صرف أي مساعدات أو قروض حسنة لأنفسهم أو لأقاربهم حتى الدرجة الثانية، وتُخضع جميع الملفات للمراجعة المستقلة والتوثيق الرقمي.</p>`,
      privacy: `
        <h4 style="color:#064e3b; margin-bottom:8px;">🔒 سياسة الخصوصية وحماية بيانات المستفيدين والمتبرعين</h4>
        <p>تلتزم المؤسسة بالحفاظ على سرية كافة البيانات الشخصية والمستندات الطبية والاجتماعية للمستفيدين والمتبرعين وعدم مشاركتها مع أي طرف خارجي إلا في حدود التنسيق الخيري المعتمد لمنع الازدواجية.</p>`
    };

    body.innerHTML = `
      <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">
        <button type="button" onclick="openPolicyModal('governance')" class="nav-btn ${tabKey==='governance'?'btn-primary':''}">الحوكمة</button>
        <button type="button" onclick="openPolicyModal('donations')" class="nav-btn ${tabKey==='donations'?'btn-primary':''}">قبول التبرعات</button>
        <button type="button" onclick="openPolicyModal('conflict')" class="nav-btn ${tabKey==='conflict'?'btn-primary':''}">منع تضارب المصالح</button>
        <button type="button" onclick="openPolicyModal('privacy')" class="nav-btn ${tabKey==='privacy'?'btn-primary':''}">الخصوصية</button>
      </div>
      ${policies[tabKey] || policies.governance}
    `;
    modal.classList.remove('hidden');
  };

  window.closePolicyModal = function() {
    document.getElementById('policy-modal')?.classList.add('hidden');
  };

  // ضغط الصورة ومعاينتها مصغرة فوراً بجوار زر الرفع + رفعها لـ Supabase Storage و Google Drive
  window.previewAndCompressImage = function(fileInput, previewImgId) {
    const file = fileInput?.files?.item(0);
    const imgEl = document.getElementById(previewImgId);
    if (!file || !imgEl) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      imgEl.src = e.target.result;
      imgEl.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  };

  window.uploadPublicDisplayImage = async function(file, folderName = 'public_media') {
    if (!file) return '';
    const compressedBlob = await new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, 900 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob((b) => resolve(b || file), 'image/jpeg', 0.82);
      };
      img.onerror = () => resolve(file);
      img.src = url;
    });

    const compressedFile = new File([compressedBlob], (file.name || 'img').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });

    if (typeof window.uploadFileToDriveOrStorage === 'function') {
      window.uploadFileToDriveOrStorage(compressedFile, {
        year: new Date().getFullYear().toString(), village: folderName,
        submissionType: folderName, trackingCode: 'MED-' + Date.now(), prefix: 'Media'
      }).catch(() => {});
    }

    if (window.supabaseClient && window.supabaseClient.storage) {
      const path = `public_gallery/${folderName}/${Date.now()}_${Math.floor(Math.random()*1000)}.jpg`;
      const { error } = await window.supabaseClient.storage.from('foundation-docs').upload(path, compressedFile, { upsert: true, contentType: 'image/jpeg' });
      if (!error) {
        const { data: pub } = window.supabaseClient.storage.from('foundation-docs').getPublicUrl(path);
        if (pub && pub.publicUrl) return pub.publicUrl;
      }
    }

    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result || '');
      r.readAsDataURL(compressedFile);
    });
  };

  // توجيه ذكي للمتقدم للتواصل مع الباحث المسند لحالته أو الإدارة (أو كليهما)
  window.contactResearcherOrAdminSupport = async function() {
    const cfg = window.SITE_CONFIG_CACHE || {};
    const adminWa = String(cfg.phone_whatsapp || '01000880156').replace(/\D/g, '');
    const codeInput = prompt('إذا كان لديك رقم طلب مسجل (مثال: HF-2026-10001) أدخله هنا لتوجيهك للباحث المسند لحالتك، أو اتركه فارغاً للتواصل مع الإدارة مباشرة:', '') || '';
    const cleanCode = codeInput.trim().toUpperCase();

    let researcherPhone = '';
    let researcherName = '';
    if (cleanCode && hasDbClient()) {
      try {
        const { data: fam } = await window.supabaseClient.from('families')
          .select('assigned_to_email, assigned_to_name').or(`tracking_code.eq.${cleanCode},initial_tracking_code.eq.${cleanCode}`).maybeSingle();
        if (fam && fam.assigned_to_email) {
          researcherName = fam.assigned_to_name || 'الباحث الميداني';
          const { data: prof } = await window.supabaseClient.from('users_profiles')
            .select('phone').ilike('email', fam.assigned_to_email).maybeSingle();
          if (prof && prof.phone) researcherPhone = String(prof.phone).replace(/\D/g, '');
        }
      } catch (_) {}
    }

    const msg = cleanCode
      ? `مرحباً مؤسسة الحافظ، أحتاج مساعدة في استكمال إجراءات طلبي رقم (${cleanCode}).`
      : 'مرحباً مؤسسة الحافظ للتنمية والخدمات، أواجه استفساراً أثناء تقديم طلب مساعدة وأحتاج للتوجيه.';

    const buildWaLink = (rawNum, extraText = '') => {
      const intl = rawNum.startsWith('20') ? rawNum : ('20' + rawNum.replace(/^0/, ''));
      const u = new URL('https://wa.me');
      u.pathname = intl;
      u.searchParams.set('text', msg + extraText);
      return u.toString();
    };

    const adminUrl = buildWaLink(adminWa);
    const resUrl = (researcherPhone && researcherPhone !== adminWa)
      ? buildWaLink(researcherPhone, ` (موجه إلى أ/ ${researcherName})`)
      : '';

    const modal = document.getElementById('policy-modal');
    const body = document.getElementById('policy-modal-body');
    if (modal && body) {
      body.innerHTML = `
        <h4 style="color:#064e3b; margin-bottom:8px;">💬 اختر جهة التواصل الفوري عبر الواتساب:</h4>
        <p style="font-size:13px; color:#334155; margin-bottom:12px;">اضغط على الزر أدناه لفتح محادثة الواتساب مباشرة دون حظر من المتصفح:</p>
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${resUrl ? `<a href="${resUrl}" target="_blank" rel="noopener noreferrer" class="action-btn" style="text-align:center; background:#0284c7;">👤 مراسلة الباحث الميداني المسند (${window.escapeHtml(researcherName)})</a>` : ''}
          <a href="${adminUrl}" target="_blank" rel="noopener noreferrer" class="action-btn" style="text-align:center; background:#16a34a;">🏛️ مراسلة إدارة مؤسسة الحافظ مباشرة</a>
        </div>`;
      modal.classList.remove('hidden');
    }
  };

  window.IMPACT_CATEGORIES_LIST = [
    { key: 'food', label: 'حقائب وكراتين غذائية', aidMatch: 'غذائ', icon: '🧺', defPrev: '+450', defBase: 0 },
    { key: 'orphans', label: 'كفالة أيتام وأرامل', aidMatch: 'كفال', icon: '🤝', defPrev: '+85', defBase: 0 },
    { key: 'loans', label: 'مشروعات وقرض حسن', aidMatch: 'مشروع', icon: '💼', defPrev: '+32', defBase: 0 },
    { key: 'medical', label: 'قوافل وعلاج وعمليات', aidMatch: 'علاج', icon: '🏥', defPrev: '+120', defBase: 0 },
    { key: 'water_roof', label: 'وصلات مياه وتسقيف منازل', aidMatch: 'مياه', icon: '🏠', defPrev: '+28', defBase: 0 },
    { key: 'brides', label: 'تجهيز عرائس', aidMatch: 'عرائس', icon: '💍', defPrev: '+19', defBase: 0 },
    { key: 'education', label: 'دعم تعليم وطلاب', aidMatch: 'تعليم', icon: '📚', defPrev: '+140', defBase: 0 },
    { key: 'blankets_cash', label: 'دعم نقدي وبطاطين شتاء', aidMatch: 'نقد', icon: '💚', defPrev: '+212', defBase: 0 }
  ];

  window.renderHomeImpactBoards = async function(cfg) {
    const host = document.getElementById('dynamic-impact-boards');
    if (!host) return;
    try {
      const saved = (cfg && cfg.impact_stats_json && typeof cfg.impact_stats_json === 'object') ? cfg.impact_stats_json : {};
      const prevSaved = saved.prev_2025_2026 || {};
      const currBase = saved.curr_base || {};

      let liveCounts = {};
      if (hasDbClient()) {
        const { data } = await window.supabaseClient.from('families').select('intervention_type, status').eq('status', 'approved');
        (data || []).forEach(row => {
          const t = String(row.intervention_type || '');
          window.IMPACT_CATEGORIES_LIST.forEach(cat => {
            if (t.includes(cat.aidMatch)) liveCounts[cat.key] = (liveCounts[cat.key] || 0) + 1;
          });
        });
      }

      const toEnDigits = (v) => String(v ?? '').replace(/[٠-٩]/g, d => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)]);

      const prevCards = window.IMPACT_CATEGORIES_LIST.map(c => {
        const val = prevSaved[c.key] !== undefined && prevSaved[c.key] !== '' ? prevSaved[c.key] : c.defPrev;
        return `<div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:10px; text-align:center;">
          <div style="font-size:20px;">${c.icon}</div>
          <div style="font-size:19px; font-weight:800; color:#064e3b; direction:ltr;">${window.escapeHtml(toEnDigits(val))}</div>
          <div style="font-size:12px; color:#334155; font-weight:700;">${c.label}</div>
        </div>`;
      }).join('');

      const currYear = new Date().getFullYear();
      const currCards = window.IMPACT_CATEGORIES_LIST.map(c => {
        const baseNum = Number(currBase[c.key] || 0);
        const liveNum = Number(liveCounts[c.key] || 0);
        const total = baseNum + liveNum;
        return `<div style="background:#ecfdf5; border:1px solid #6ee7b7; border-radius:10px; padding:10px; text-align:center;">
          <div style="font-size:20px;">${c.icon}</div>
          <div style="font-size:20px; font-weight:800; color:#047857; direction:ltr;">+${total.toLocaleString('en-US')}</div>
          <div style="font-size:12px; color:#064e3b; font-weight:700;">${c.label}</div>
        </div>`;
      }).join('');

      host.innerHTML = `
        <div class="card" style="background:var(--bg-color); border-top:4px solid #064e3b;">
          <h3 class="section-title" style="margin-top:0;">📊 أثرنا الميداني وإنجازاتنا الموثقة لعام 2025/2026</h3>
          <div class="grid-4" style="gap:10px;">${prevCards}</div>
        </div>
        <div class="card" style="background:#f0fdf4; border:1.5px solid #10b981; margin-top:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
            <h3 class="section-title" style="margin:0; color:#065f46;">🚀 أثرنا الميداني وإنجازاتنا للعام الحالي (${currYear}) — تحديث مباشر</h3>
            <span style="background:#065f46; color:#fff; padding:2px 10px; border-radius:14px; font-size:11px; font-weight:700;">مربوط تلقائياً بالحالات المعتمدة</span>
          </div>
          <div class="grid-4" style="gap:10px;">${currCards}</div>
        </div>`;
    } catch (_) {}
  };

  window.addEventListener('DOMContentLoaded', () => {
    applyDynamicSiteSettings();
    window.renderPublicAnnouncements();
    window.renderPublicAchievements();
    window.renderPublicPartners();
    if (window.currentUser && typeof window.routeLoggedInUser === 'function') window.routeLoggedInUser(window.currentUser);

    const initialHash = (window.location.hash || '').replace('#', '').trim();
    if (initialHash && initialHash !== 'login' && document.getElementById('section-' + initialHash)) {
      setTimeout(() => window.showSection(initialHash, true), 50);
    }

    setTimeout(() => {
      if (window.SITE_CONFIG_CACHE) window.renderHomeImpactBoards(window.SITE_CONFIG_CACHE);
      else if (typeof window.getFoundationSettings === 'function') window.getFoundationSettings().then(c => window.renderHomeImpactBoards(c));
    }, 400);
  });
})();
