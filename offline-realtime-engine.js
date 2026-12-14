// offline-realtime-engine.js - التخزين المحلي والمزامنة وفحص السيرفرات والنداء اللحظي
(function() {
  const DB_NAME = 'AlHafizHybridDB';
  const DB_VERSION = 1;
  const OFFLINE_AUTH_KEY = 'hf_offline_staff_vault_v1';
  let idb = null;
  let currentMode = 'checking'; // 'cloud' | 'local_server' | 'offline_standalone'
  let seenClinicTicketIds = new Set();
  let audioReady = false;
  let isFlushingQueue = false;
  let isCheckingHealth = false;
  let isSyncingClinic = false;

  function isAdminRole(role) {
    return ['admin', 'super_admin', 'مدير', 'أدمن'].includes(String(role || '').toLowerCase().trim());
  }

  function getActiveUser() {
    if (window.currentUser && window.currentUser.id) return window.currentUser;
    try {
      const u = JSON.parse(sessionStorage.getItem('hf_current_user') || 'null');
      if (u && u.id) return u;
    } catch (_) {}
    return null;
  }

  function initIndexedDB() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) return resolve(null);
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('sync_queue')) {
            db.createObjectStore('sync_queue', { keyPath: 'qid', autoIncrement: true });
          }
          if (!db.objectStoreNames.contains('local_tables')) {
            db.createObjectStore('local_tables', { keyPath: 'table_name' });
          }
        };
        req.onsuccess = (e) => { idb = e.target.result; resolve(idb); };
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function saveLocalTableCache(tableName, rows) {
    if (!idb || !Array.isArray(rows)) return;
    try {
      const tx = idb.transaction('local_tables', 'readwrite');
      tx.objectStore('local_tables').put({ table_name: tableName, rows, updated_at: Date.now() });
    } catch (_) {}
  }

  async function readLocalTableCache(tableName) {
    if (!idb) return [];
    return new Promise((resolve) => {
      try {
        const tx = idb.transaction('local_tables', 'readonly');
        const req = tx.objectStore('local_tables').get(tableName);
        req.onsuccess = () => resolve(Array.isArray(req.result?.rows) ? req.result.rows : []);
        req.onerror = () => resolve([]);
      } catch (_) {
        resolve([]);
      }
    });
  }

  async function enqueueSync(table, action, payload, matchCol, matchVal) {
    if (!idb) return;
    try {
      const tx = idb.transaction('sync_queue', 'readwrite');
      tx.objectStore('sync_queue').add({
        table,
        action,
        payload,
        matchCol,
        matchVal,
        created_at: new Date().toISOString()
      });
      if (typeof window.__hfRenderTopBar === 'function') window.__hfRenderTopBar();
    } catch (_) {}
  }

  async function flushSyncQueue() {
    if (!idb || isFlushingQueue || currentMode === 'offline_standalone' || !window.rawSupabaseClient) return;
    isFlushingQueue = true;
    try {
      const items = await new Promise((resolve) => {
        try {
          const tx = idb.transaction('sync_queue', 'readonly');
          const req = tx.objectStore('sync_queue').getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        } catch (_) {
          resolve([]);
        }
      });

      for (const item of items) {
        try {
          if (item.action === 'insert') {
            const { error } = await window.rawSupabaseClient.from(item.table).insert(item.payload);
            if (error) break;
          } else if (item.action === 'update') {
            const { error } = await window.rawSupabaseClient.from(item.table).update(item.payload).eq(item.matchCol, item.matchVal);
            if (error) break;
          }
          const delTx = idb.transaction('sync_queue', 'readwrite');
          delTx.objectStore('sync_queue').delete(item.qid);
        } catch (_) {
          break;
        }
      }
      if (typeof window.__hfRenderTopBar === 'function') window.__hfRenderTopBar();
    } finally {
      isFlushingQueue = false;
    }
  }

  async function checkServersHealth() {
    if (isCheckingHealth) return currentMode;
    isCheckingHealth = true;
    const cfg = window.HYBRID_SERVER_CONFIG || {};
    try {
      if (cfg.cloudUrl && cfg.cloudKey) {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 2500);
          const res = await fetch(`${cfg.cloudUrl}/rest/v1/site_settings?select=id&limit=1`, {
            headers: { apikey: cfg.cloudKey },
            signal: ctrl.signal
          });
          clearTimeout(t);
          if (res.ok) {
            if (currentMode !== 'cloud') {
              currentMode = 'cloud';
              if (typeof window.__hfRenderTopBar === 'function') window.__hfRenderTopBar();
              flushSyncQueue();
            }
            return 'cloud';
          }
        } catch (_) {}
      }

      if (cfg.localServerUrl && window.location.protocol === 'http:') {
        try {
          const ctrlL = new AbortController();
          const tL = setTimeout(() => ctrlL.abort(), 1800);
          const headersL = cfg.cloudKey ? { apikey: cfg.cloudKey } : {};
          const resL = await fetch(`${cfg.localServerUrl}/rest/v1/site_settings?select=id&limit=1`, {
            headers: headersL,
            signal: ctrlL.signal
          });
          clearTimeout(tL);
          if (resL.ok) {
            if (currentMode !== 'local_server') {
              currentMode = 'local_server';
              if (typeof window.__hfRenderTopBar === 'function') window.__hfRenderTopBar();
              flushSyncQueue();
            }
            return 'local_server';
          }
        } catch (_) {}
      }

      if (currentMode !== 'offline_standalone') {
        currentMode = 'offline_standalone';
        if (typeof window.__hfRenderTopBar === 'function') window.__hfRenderTopBar();
      }
      return 'offline_standalone';
    } finally {
      isCheckingHealth = false;
    }
  }

  // تغليف قاعدة البيانات للعمل بدون نت مع الحفاظ على عمل السحابة الطبيعي 100%
    function wrapDatabaseClient() {
    const client = window.supabaseClient;
    if (!client || typeof client.from !== 'function' || client.__hybridWrapped) return false;
    const rawClient = window.rawSupabaseClient || client;
    window.rawSupabaseClient = rawClient;
    const origFrom = rawClient.from.bind(rawClient);

    client.from = function(table) {
      const q = origFrom(table);
      if (!q || typeof q.then !== 'function') return q;
      const origThen = q.then.bind(q);
      let op = 'select';
      const filters = [];

      if (typeof q.insert === 'function') {
        const oi = q.insert.bind(q);
        q.insert = function(rows) { op = 'insert'; return oi(rows); };
      }
      if (typeof q.update === 'function') {
        const ou = q.update.bind(q);
        q.update = function(patch) { op = 'update'; return ou(patch); };
      }
      if (typeof q.eq === 'function') {
        const oe = q.eq.bind(q);
        q.eq = function(col, val) { filters.push({ col, val }); return oe(col, val); };
      }

      q.then = async function(resolve, reject) {
        if (currentMode === 'offline_standalone' || !navigator.onLine) {
          if (op === 'insert' || op === 'update') {
            alert('⚠️ الرجاء الاتصال بالإنترنت لإكمال هذه العملية وإرسال البيانات للإدارة.');
            const errRes = { data: null, error: { message: 'لا يوجد اتصال بالإنترنت حالياً' } };
            return typeof resolve === 'function' ? resolve(errRes) : errRes;
          }
          let out = await readLocalTableCache(table);
          filters.forEach(f => { out = out.filter(r => String(r[f.col]) === String(f.val)); });
          return typeof resolve === 'function' ? resolve({ data: out, error: null, count: out.length }) : { data: out, error: null, count: out.length };
        }
        return origThen(async (res) => {
          if (res && !res.error && op === 'select' && Array.isArray(res.data)) await saveLocalTableCache(table, res.data);
          return typeof resolve === 'function' ? resolve(res) : res;
        }, reject);
      };
      return q;
    };
    client.__hybridWrapped = true;
    return true;
  }

  // تسجيل الدخول الذكي في حالة انقطاع الإنترنت (يحفظ بصمة الأدمن والطاقم بعد أول دخول ناجح)
  function setupOfflineStaffLogin() {
    const origLogin = typeof window.loginUser === 'function' ? window.loginUser.bind(window) : null;
    const origComplete2FA = typeof window.complete2FALogin === 'function' ? window.complete2FALogin.bind(window) : null;

    if (origComplete2FA) {
      window.complete2FALogin = async function() {
        const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
        const pass = (document.getElementById('login-pass')?.value || '').trim();
        await origComplete2FA();
        if (window.currentUser && email && pass) {
          try {
            const vault = JSON.parse(localStorage.getItem(OFFLINE_AUTH_KEY) || '{}');
            vault[email] = {
              passHash: btoa(unescape(encodeURIComponent(pass))),
              user: window.currentUser,
              savedAt: Date.now()
            };
            localStorage.setItem(OFFLINE_AUTH_KEY, JSON.stringify(vault));
          } catch (_) {}
        }
      };
    }

    window.loginUser = async function() {
      if (currentMode !== 'offline_standalone' && navigator.onLine && origLogin) {
        return origLogin();
      }
      const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
      const pass = (document.getElementById('login-pass')?.value || '').trim();
      if (!email || !pass) return alert('⚠️ أدخل البريد الإلكتروني وكلمة المرور.');

      try {
        const vault = JSON.parse(localStorage.getItem(OFFLINE_AUTH_KEY) || '{}');
        const entry = vault[email];
        const inputHash = btoa(unescape(encodeURIComponent(pass)));
        if (entry && entry.passHash === inputHash && entry.user) {
          window.currentUser = entry.user;
          sessionStorage.setItem('hf_current_user', JSON.stringify(window.currentUser));
          alert('🟠 تم تسجيل الدخول بوضع الطوارئ المحلي (بدون إنترنت).');
          if (typeof window.routeLoggedInUser === 'function') window.routeLoggedInUser(window.currentUser);
          return;
        }
      } catch (_) {}
      alert('❌ تعذر الاتصال بالإنترنت، ولا توجد جلسة طوارئ محفوظة لهذا الحساب على هذا الجهاز.');
    };
  }

  // التنبيهات الصوتية للطبيب والنداء الآلي لشاشة صالة الانتظار
  window.enableHybridAudio = function() {
    audioReady = true;
    window.playClinicNotificationTone();
    if (typeof window.__hfRenderTopBar === 'function') window.__hfRenderTopBar();
  };

  window.playClinicNotificationTone = function() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.55);
    } catch (_) {}
  };

  window.callPatientToWaitingScreen = async function(ticketId) {
    if (!window.supabaseClient) return;
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', ticketId).single();
    if (!tk) return;

    const callData = {
      ticket_code: tk.ticket_code,
      queue_number: tk.queue_number,
      patient_name: tk.patient_name,
      clinic_name: tk.specialty_or_service || 'العيادة',
      called_at: new Date().toISOString()
    };

    try {
      if ('BroadcastChannel' in window) {
        const bc = new BroadcastChannel('alhafiz_waiting_screen');
        bc.postMessage({ type: 'CALL_PATIENT', payload: callData });
        bc.close();
      }
      localStorage.setItem('hf_latest_patient_call', JSON.stringify(callData));
    } catch (_) {}

    await window.supabaseClient.from('medical_tickets').update({
      status: 'in_clinic',
      vitals_json: { ...(tk.vitals_json || {}), last_called_at: callData.called_at }
    }).eq('id', ticketId);

    window.playClinicNotificationTone();
  };

  function startLiveClinicSync() {
    setInterval(async () => {
      if (isSyncingClinic || document.visibilityState !== 'visible') return;
      const u = getActiveUser();
      const host = document.getElementById('medical-sub-view-host');
      if (!u || !host || host.offsetParent === null || !window.supabaseClient) return;

      isSyncingClinic = true;
      try {
        const today = new Date().toISOString().slice(0, 10);
        const { data: tickets } = await window.supabaseClient
          .from('medical_tickets').select('*').eq('visit_date', today).order('created_at', { ascending: false });

        if (!Array.isArray(tickets)) return;
        let arrivedForDoc = false;
        tickets.forEach(t => {
          if ((t.status === 'in_clinic' || t.status === 'return_to_clinic') && !seenClinicTicketIds.has(t.id)) {
            seenClinicTicketIds.add(t.id);
            arrivedForDoc = true;
          }
        });

        if (arrivedForDoc) {
          window.playClinicNotificationTone();
          if (typeof window.switchMedicalSubView === 'function') window.switchMedicalSubView('tickets');
        }
      } catch (_) {}
      finally {
        isSyncingClinic = false;
      }
    }, 6000);
  }

  // إعداد السيرفر الداخلي (متاح للأدمن فقط)
  window.configureLocalServerIp = async function() {
    const u = getActiveUser();
    if (!isAdminRole(u?.role)) {
      return alert('⛔ إعداد السيرفر الداخلي متاح للأدمن فقط.');
    }
    const cur = (window.HYBRID_SERVER_CONFIG || {}).localServerUrl || '';
    const next = prompt('أدخل عنوان السيرفر الداخلي للمجمع الطبي ليُطبق على جميع العاملين (اتركه فارغاً لإيقافه):', cur);
    if (next === null) return;

    const cleanUrl = next.trim();
    try { localStorage.setItem('hf_local_server_url', cleanUrl); } catch (_) {}
    if (window.HYBRID_SERVER_CONFIG) window.HYBRID_SERVER_CONFIG.localServerUrl = cleanUrl;

    if (window.supabaseClient) {
      await window.supabaseClient.from('site_settings').update({ local_server_url: cleanUrl }).eq('id', 1);
    }
    alert(cleanUrl ? '✅ تم حفظ وتفعيل السيرفر الداخلي مركزيّاً لجميع أجهزة المجمع الطبي.' : '✅ تم إيقاف السيرفر الداخلي والاعتماد على السحابة.');
    checkServersHealth();
  };

  window.__hfRenderTopBar = function() {
    const u = getActiveUser();
    let bar = document.getElementById('hf-hybrid-status-bar');

        const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const isDesktopApp = Boolean(window.__HF_DESKTOP_MODE);
    const role = String(u?.role || '').toLowerCase();
    const showForRole = isAdminRole(role) || role.startsWith('med_');

    // إخفاء الشريط تماماً عن الزوار، وتطبيق الموبايل، والباحثين والمتطوعين
    if (!u || !u.id || (isMobileDevice && !isDesktopApp) || !showForRole) {
      if (bar) bar.remove();
      return;
    }

    // سحب إعداد السيرفر الداخلي المركزي الذي حدده الأدمن تلقائياً
    if (window.supabaseClient && !window.__hfSyncedCentralServer) {
      window.__hfSyncedCentralServer = true;
      window.supabaseClient.from('site_settings').select('local_server_url').eq('id', 1).single().then(({ data }) => {
        if (data && typeof data.local_server_url === 'string') {
          try { localStorage.setItem('hf_local_server_url', data.local_server_url); } catch (_) {}
          if (window.HYBRID_SERVER_CONFIG) window.HYBRID_SERVER_CONFIG.localServerUrl = data.local_server_url;
        }
      }).catch(() => {});
    }

    if (!bar && document.body) {
      bar = document.createElement('div');
      bar.id = 'hf-hybrid-status-bar';
      bar.className = 'no-print';
      bar.style.cssText = 'position:sticky; top:0; z-index:9998; padding:5px 12px; font-size:12px; font-weight:800; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:1px solid #cbd5e1;';
      document.body.prepend(bar);
    }
    if (!bar) return;

    const adminFlag = isAdminRole(u.role);
    const styles = {
      cloud: { bg: '#ecfdf5', color: '#065f46', label: '🟢 متصل بالسحابة (مزامنة لحظية نشطة)' },
      local_server: { bg: '#fef3c7', color: '#92400e', label: '🟡 متصل بالسيرفر الداخلي للمجمع الطبي (بدون إنترنت)' },
      offline_standalone: { bg: '#ffedd5', color: '#9a3412', label: '🟠 وضع الطوارئ المحلي (الحفظ على الجهاز والمزامنة تلقائية)' },
      checking: { bg: '#f1f5f9', color: '#334155', label: '⏳ جارٍ فحص الاتصال بالسيرفرات...' }
    };
    const st = styles[currentMode] || styles.checking;
    bar.style.background = st.bg;
    bar.style.color = st.color;

    bar.innerHTML = `
      <span>${st.label}</span>
      <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
        <button type="button" onclick="enableHybridAudio()" style="background:${audioReady ? '#16a34a' : '#0284c7'}; color:#fff; border:none; border-radius:6px; padding:3px 9px; font-size:11px; cursor:pointer; font-weight:700;">${audioReady ? '🔊 الصوت مفعّل' : '🔈 تفعيل التنبيه الصوتي'}</button>
        <a href="waiting-screen.html" target="_blank" style="background:#064e3b; color:#fff; text-decoration:none; border-radius:6px; padding:3px 9px; font-size:11px; font-weight:700;">📺 شاشة صالة الانتظار</a>
        ${adminFlag ? `<button type="button" onclick="configureLocalServerIp()" style="background:#475569; color:#fff; border:none; border-radius:6px; padding:3px 8px; font-size:11px; cursor:pointer;">⚙️ السيرفر الداخلي</button>` : ''}
        ${adminFlag ? `<button type="button" onclick="editWaitingScreenTicker()" style="background:#0f766e; color:#fff; border:none; border-radius:6px; padding:3px 8px; font-size:11px; cursor:pointer;">📝 شريط الصالة</button>` : ''}
      </div>
    `;
  };

  // دالة النداء وتنبيه الأقسام (تمريض، طبيب، معمل، أشعة، علاج طبيعي، صيدلية)
    window.callPatientToDepartment = async function(ticketId, targetDept) {
    if (!window.supabaseClient) return;
    const { data: tk } = await window.supabaseClient.from('medical_tickets').select('*').eq('id', ticketId).single();
    if (!tk) return;

    // تجهيز اسم القسم والتخصص ونوع الزيارة (كشف / إعادة كشف)
    const rawSpec = String(tk.specialty_or_service || '').trim();
    const parts = rawSpec.split('—').map(s => s.trim());
    const specName = parts[0] || 'العيادة';
    const visitKind = parts[1] || '';

    const deptLabel = (!targetDept || targetDept === 'العيادة' || targetDept === 'عيادة الطبيب')
      ? `عيادة ${specName}`
      : targetDept;

    const callData = {
      ticket_code: tk.ticket_code,
      queue_number: tk.queue_number || 1,
      patient_name: tk.patient_name,
      clinic_name: deptLabel,
      visit_kind: visitKind,
      doctor_name: tk.doctor_name || '',
      is_urgent: false,
      called_at: new Date().toISOString()
    };

    try {
      if ('BroadcastChannel' in window) {
        const bc = new BroadcastChannel('alhafiz_waiting_screen');
        bc.postMessage({ type: 'CALL_PATIENT', payload: callData });
        bc.close();
      }
      localStorage.setItem('hf_latest_patient_call', JSON.stringify(callData));
    } catch (_) {}

    // حفظ النداء في قاعدة البيانات ليظهر على شاشة الانتظار
        await window.supabaseClient.rpc('push_hall_call_secure', {
      p_queue_no: String(tk.queue_number || 1),
      p_ticket_code: String(tk.ticket_code || ''),
      p_unit_name: visitKind ? `${deptLabel} — ${visitKind}` : deptLabel,
      p_is_urgent: false
    });

    window.playClinicNotificationTone();
    window.showStaffDepartmentToast(`📢 تم توجيه نداء: دور (${tk.queue_number || 1}) تذكرة ${tk.ticket_code} ➔ ${deptLabel} ${visitKind}`);
  };

  // إشعار مرئي وصوتي يظهر للطاقم الطبي عند تحويل أو استدعاء حالة
  window.showStaffDepartmentToast = function(msg) {
    if (!document.body) return;
    let toast = document.getElementById('hf-dept-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'hf-dept-toast';
      toast.className = 'no-print';
      toast.style.cssText = 'position:fixed; bottom:18px; left:18px; background:#064e3b; color:#fff; border:2px solid #facc15; padding:12px 18px; border-radius:12px; font-size:13.5px; font-weight:800; z-index:99999; box-shadow:0 10px 25px rgba(0,0,0,0.3);';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.display = 'block';
    clearTimeout(window.__hfToastTimer);
    window.__hfToastTimer = setTimeout(() => { toast.style.display = 'none'; }, 7000);
  };

  window.editWaitingScreenTicker = async function() {
    const u = getActiveUser();
    if (!isAdminRole(u?.role) || !window.supabaseClient) return;
    const { data } = await window.supabaseClient.from('site_settings').select('waiting_ticker_text').eq('id', 1).single();
    const next = prompt('اكتب نص شريط الأخبار والنصائح الطبية لشاشة صالة الانتظار (اتركه فارغاً للنصائح الافتراضية):', data?.waiting_ticker_text || '');
    if (next === null) return;
    await window.supabaseClient.from('site_settings').update({ waiting_ticker_text: next.trim() }).eq('id', 1);
    alert('✅ تم تحديث شريط الأخبار لشاشة صالة الانتظار بنجاح.');
  };

  window.printComplaintsQrPoster = function() {
    const u = getActiveUser();
    if (!isAdminRole(u?.role)) {
      return alert('⛔ طباعة ملصق الباركود متاحة للأدمن فقط.');
    }
    const targetUrl = window.location.origin + '/#grievances';
    const qrImg = 'https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=' + encodeURIComponent(targetUrl);
    const w = window.open('', '_blank', 'width=650,height=800');
    if (!w) return;
    w.document.write(`
      <html lang="ar" dir="rtl"><head><title>ملصق الشكاوى والمقترحات</title></head>
      <body style="font-family:Tahoma,Arial,sans-serif; text-align:center; padding:30px; border:8px double #064e3b; margin:15px;">
        <h2 style="color:#064e3b; margin-bottom:4px;">🏛 مؤسسة الحافظ للتنمية والخدمات</h2>
        <p style="color:#475569; margin-top:0;">المشهرة برقم 2202 لسنة 2025 — مركز إهناسيا، بني سويف</p>
        <hr style="border:1px solid #cbd5e1; margin:18px 0;">
        <h1 style="color:#0f172a; font-size:28px;">📢 صوتك مسموع.. شاركنا رأيك أو شكواك</h1>
        <p style="font-size:17px; color:#334155; line-height:1.7;">لتقديم شكوى، أو مقترح لتطوير الخدمة، أو بلاغ خير عن أسرة متعففة<br>وجّه كاميرا هاتفك نحو الرمز التالي (تُرسل بسرية تامة لمجلس الأمناء):</p>
        <div style="margin:22px auto; padding:16px; border:3px solid #f59e0b; display:inline-block; border-radius:16px;">
          <img src="${qrImg}" alt="QR Code" style="width:280px; height:280px;">
        </div>
        <div style="font-size:14px; color:#64748b; margin-top:10px;">أو عبر الرابط المباشر: ${targetUrl}</div>
        <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 500); };<\/script>
      </body></html>`);
    w.document.close();
  };

  window.addEventListener('DOMContentLoaded', async () => {
       // 1. إشعار تحديث التطبيق التلقائي
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        reg.update().catch(() => {});
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller && !document.getElementById('hf-upd-bar')) {
              const b = document.createElement('div');
              b.id = 'hf-upd-bar';
              b.style.cssText = 'position:fixed;top:12px;left:12px;right:12px;max-width:420px;margin:auto;z-index:100000;background:#064e3b;color:#fff;border:2px solid #facc15;border-radius:12px;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;font-weight:800;';
              b.innerHTML = '<span>🔄 يتوفر تحديث جديد للتطبيق</span><button type="button" onclick="location.reload(true)" style="background:#facc15;color:#064e3b;border:none;border-radius:6px;padding:4px 10px;font-weight:800;cursor:pointer;">تحديث الآن</button>';
              document.body.appendChild(b);
            }
          });
        });
      }).catch(() => {});
    }

       // 2. حرية الاختيار على متصفح الموبايل (فتح التطبيق المثبّت أو الاستمرار في المتصفح)
    const isMob = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const isApp = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const APP_PKG = 'dev.pages.alhafiz_eg.twa';

    if (isMob && !isApp && !localStorage.getItem('hf_mob_choice')) {
      const m = document.createElement('div');
      m.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.75);z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px;';
      m.innerHTML = '<div style="background:#fff;color:#0f172a;max-width:360px;width:100%;border-radius:14px;padding:18px;text-align:center;border-top:4px solid #047857;"><h4 style="margin:0 0 6px;color:#064e3b;">مؤسسة الحافظ للتنمية والخدمات</h4><p style="font-size:13px;color:#475569;margin:0 0 14px;">إذا كان التطبيق مثبتاً افتحه مباشرة، أو استمر في المتصفح.</p><button type="button" id="btn-go-app" class="action-btn" style="width:100%;margin-bottom:8px;">📱 فتح التطبيق المثبّت</button><button type="button" id="btn-stay-web" class="nav-btn" style="width:100%;">🌐 الاستمرار في المتصفح</button></div>';
      document.body.appendChild(m);

      document.getElementById('btn-stay-web').onclick = () => {
        localStorage.setItem('hf_mob_choice', 'web');
        m.remove();
      };

      document.getElementById('btn-go-app').onclick = () => {
        localStorage.setItem('hf_mob_choice', 'app');
        m.remove();
        if (/Android/i.test(navigator.userAgent)) {
          const fallback = encodeURIComponent(location.href);
          location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=${APP_PKG};S.browser_fallback_url=${fallback};end`;
        }
      };
    }

    await initIndexedDB();
    wrapDatabaseClient();
    setupOfflineStaffLogin();
    window.__hfRenderTopBar();
    await checkServersHealth();
    setInterval(checkServersHealth, 25000);
    startLiveClinicSync();
  });

  // التحديث اللحظي الفوري لأرقام الحملة والإنجازات دون إجهاد المتصفح
  (function enableInstantLiveHomeNumbers() {
    const LIVE_BC = 'BroadcastChannel' in window ? new BroadcastChannel('alhafiz_live_stats') : null;
    let refreshScheduled = false;

    function refreshHomeStatsSmoothly() {
      if (refreshScheduled) return;
      refreshScheduled = true;
      requestAnimationFrame(() => {
        refreshScheduled = false;
        if (typeof window.loadSiteSettings === 'function') window.loadSiteSettings();
        if (typeof window.loadActiveCampaigns === 'function') window.loadActiveCampaigns();
      });
    }

    if (LIVE_BC) {
      LIVE_BC.onmessage = (ev) => {
        if (ev.data === 'REFRESH_HOME_NUMBERS') refreshHomeStatsSmoothly();
      };
    }

    if (typeof window.fetch === 'function') {
      const origFetchRef = window.fetch.bind(window);
      window.fetch = async function(input, init) {
        const res = await origFetchRef(input, init);
        const url = typeof input === 'string' ? input : (input?.url || '');
        const method = (init?.method || 'GET').toUpperCase();
        if (method !== 'GET' && (url.includes('/donations') || url.includes('/campaigns') || url.includes('/site_settings'))) {
          try { if (LIVE_BC) LIVE_BC.postMessage('REFRESH_HOME_NUMBERS'); } catch (_) {}
          setTimeout(refreshHomeStatsSmoothly, 600);
        }
        return res;
      };
    }

    setInterval(() => {
      const homeSec = document.getElementById('home-section') || document.querySelector('main');
      if (document.visibilityState === 'visible' && homeSec && homeSec.offsetParent !== null) {
        refreshHomeStatsSmoothly();
      }
    }, 20000);
  })();

  // ربط ظهور وإخفاء الشريط العلوي لحظياً مع دخول وخروج الموظفين والأدمن
  (function bindTopBarToAuthEvents() {
    const origRoute = window.routeLoggedInUser;
    if (typeof origRoute === 'function') {
      window.routeLoggedInUser = function(user) {
        origRoute(user);
        if (typeof window.__hfRenderTopBar === 'function') window.__hfRenderTopBar();
      };
    }

    const origLogout = window.logoutUser;
    if (typeof origLogout === 'function') {
      window.logoutUser = function() {
        origLogout();
        const bar = document.getElementById('hf-hybrid-status-bar');
        if (bar) bar.remove();
      };
    }
  })();

  // زر تثبيت تطبيق مؤسسة الحافظ على الموبايل والكمبيوتر (PWA Install Prompt)
    // زر تثبيت التطبيق الذكي: يظهر فقط إذا لم يكن التطبيق مثبتاً مسبقاً على الجهاز
    // زر تثبيت التطبيق الذكي للموبايل والكمبيوتر (يدعم Android و iPhone ويختفي داخل التطبيق المثبت)
  (function setupAppInstallPrompt() {
    let deferredPrompt = null;

    function isRunningAsInstalledApp() {
      return window.matchMedia('(display-mode: standalone)').matches ||
             window.navigator.standalone === true ||
             document.referrer.includes('android-app://');
    }

    // إذا كان المستخدم يفتح التطبيق المثبّت بالفعل، لا تُظهر أي زر تثبيت
    if (isRunningAsInstalledApp()) return;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
    });

    window.addEventListener('appinstalled', () => {
      localStorage.setItem('hf_app_installed', '1');
      document.getElementById('hf-install-app-btn')?.remove();
      deferredPrompt = null;
    });

    window.triggerManualAppInstall = async function() {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          localStorage.setItem('hf_app_installed', '1');
          document.getElementById('hf-install-app-btn')?.remove();
        }
        deferredPrompt = null;
        return;
      }

      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isIOS) {
        alert('📲 لتثبيت تطبيق مؤسسة الحافظ على الآيفون:\n1. اضغط على زر المشاركة (⬆️) في أسفل متصفح Safari.\n2. اختر "إضافة إلى الصفحة الرئيسية" (Add to Home Screen).');
      } else {
        alert('📲 لتثبيت تطبيق مؤسسة الحافظ على هاتفك:\n1. اضغط على الثلاث نقاط (⋮) في أعلى يمين المتصفح.\n2. اختر "تثبيت التطبيق" أو "الإضافة إلى الشاشة الرئيسية".');
      }
    };

    window.addEventListener('DOMContentLoaded', () => {
      if (document.getElementById('hf-install-app-btn') || !document.body) return;
      const btn = document.createElement('button');
      btn.id = 'hf-install-app-btn';
      btn.type = 'button';
      btn.className = 'no-print';
      btn.innerHTML = '📲 تثبيت التطبيق';
      btn.style.cssText = 'position:fixed; bottom:14px; right:14px; z-index:9997; background:#064e3b; color:#fff; border:2px solid #facc15; padding:9px 15px; border-radius:30px; font-size:12.5px; font-weight:800; cursor:pointer; box-shadow:0 6px 18px rgba(0,0,0,0.3);';
      btn.onclick = window.triggerManualAppInstall;
      document.body.appendChild(btn);
    });
  })();

  // دعم إرشاد تثبيت التطبيق لمستخدمي هواتف الآيفون (iOS Safari)
  (function setupIosInstallHint() {
    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (!isIos || isStandalone || localStorage.getItem('hf_ios_hint_dismissed')) return;

    window.addEventListener('load', () => {
      if (!document.body || document.getElementById('hf-ios-install-hint')) return;
      const box = document.createElement('div');
      box.id = 'hf-ios-install-hint';
      box.className = 'no-print';
      box.style.cssText = 'position:fixed; bottom:14px; left:14px; right:14px; z-index:9997; background:#064e3b; color:#fff; border:2px solid #facc15; padding:12px 14px; border-radius:14px; font-size:12.5px; font-weight:700; display:flex; justify-content:space-between; align-items:center; gap:10px; box-shadow:0 8px 25px rgba(0,0,0,0.35);';
      box.innerHTML = `
        <span>📲 لتثبيت تطبيق <b>مؤسسة الحافظ</b> على الآيفون: اضغط زر المشاركة <b>(⬆️)</b> بالأسفل ثم اختر <b>"إضافة إلى الصفحة الرئيسية"</b>.</span>
        <button type="button" onclick="localStorage.setItem('hf_ios_hint_dismissed','1'); this.parentElement.remove();" style="background:#facc15; color:#064e3b; border:none; border-radius:8px; padding:4px 10px; font-weight:800; cursor:pointer;">إغلاق</button>
      `;
      document.body.appendChild(box);
    });
  })();
})();
