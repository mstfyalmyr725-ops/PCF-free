/* =====================================================================
   PCF — منطق الموقع
   - الدخول والكريدتس عن طريق Supabase (نفس الطريقة القديمة بالضبط).
   - خصم الكريدت يصير على السيرفر داخل دالة generate، مو بالمتصفح.
   ===================================================================== */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  // إعدادات Supabase العامة تُقرأ من pcf-config.js. لا تضع service_role key هنا أبداً.
  const CONFIG = window.PCF_CONFIG || {};
  const SB = String(CONFIG.SUPABASE_URL || 'https://wlsvbziqtcztchbicazp.supabase.co').replace(/\/$/, '');
  const KEY = String(CONFIG.SUPABASE_ANON_KEY || '').trim();
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cdn = (url) => '.' + url;

  // ---------- التنقل بين الأقسام ----------
  const TABS = { home: ['الرئيسية', '🏠'], img: ['الصور', '🎨'], motion: ['موشن', '🎬'], ai: ['المساعد', '🤖'], crs: ['كورسات', '🎓'], prof: ['حسابي', '👤'], about: ['نحن', 'ℹ️'] };
  const DESK = ['home', 'img', 'motion', 'ai', 'crs', 'about'], MOBILE = ['home', 'img', 'motion', 'ai', 'prof'];
  $('deskNav').innerHTML = DESK.map((t) => `<button data-go="${t}" data-t="${t}">${TABS[t][0]}</button>`).join('');
  $('tabbar').innerHTML = MOBILE.map((t) => `<button data-go="${t}" data-t="${t}"><i>${TABS[t][1]}</i>${TABS[t][0]}</button>`).join('');
  let PAGE = 'home';
  function go(t) {
    if (!TABS[t]) t = 'home';
    PAGE = t;
    document.querySelectorAll('.page').forEach((s) => s.classList.toggle('on', s.id === t));
    document.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
    if (location.hash !== '#' + t) {
      if (location.protocol === 'file:') location.hash = t;
      else history.replaceState(null, '', '#' + t);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (t === 'prof') ui();
    thumbsTick();
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-go]');
    if (!el) return;
    e.preventDefault();
    go(el.dataset.go);
  });
  window.addEventListener('hashchange', () => go(location.hash.slice(1)));

  // ظهور ناعم للعناصر عند النزول
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: 0.12 })
    : null;
  document.querySelectorAll('.reveal').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));

  let toastT;
  function toast(m) {
    const t = $('toast'); t.textContent = m; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3000);
  }
  function lock(on) { document.body.style.overflow = on ? 'hidden' : ''; }

  // ---------- صور الإلهام والشريط المتحرك ----------
  const INSPO = [
    ['cat-astronaut', 'قطة رائدة فضاء على المريخ', 'A cute cat wearing a detailed astronaut suit standing on Mars red dunes, cinematic lighting, ultra detailed'],
    ['neon-city', 'مدينة نيون في الليل', 'A futuristic city at night with glowing neon signs, lime and violet lights reflected on wet streets, cinematic wide shot'],
    ['robot', 'روبوت فنان ثلاثي الأبعاد', 'A cute small 3D robot character with big glowing eyes holding a paintbrush, soft studio lighting, pastel purple background'],
    ['falcon', 'صقر فوق الصحراء (أنمي)', 'A majestic falcon flying over golden desert dunes at sunset, anime illustration style, vivid colors, dramatic sky'],
    ['sneaker', 'حذاء طائر بإضاءة', 'A futuristic sneaker floating in mid-air with lime green motion light trails, dark studio background, product photography'],
    ['dragon', 'تنين كريستال خيالي', 'A glowing crystal dragon flying above misty mountains, fantasy digital painting, violet and teal palette, epic scale'],
  ];
  const mq = INSPO.map(([f]) => `<img src="${cdn('/img/' + f + '.png', 380)}" alt="" loading="lazy" width="190" height="254">`).join('');
  $('marquee').innerHTML = mq + mq;
  $('inspo').innerHTML = INSPO.map(([f, ar], i) => `<button class="ins reveal" data-i="${i}" type="button"><img src="${cdn('/img/' + f + '.png', 420)}" alt="${esc(ar)}" loading="lazy"><span>${esc(ar)}</span></button>`).join('');
  $('inspo').querySelectorAll('.reveal').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));
  $('inspo').addEventListener('click', (e) => {
    const b = e.target.closest('.ins'); if (!b) return;
    $('pr').value = INSPO[b.dataset.i][2]; count();
    $('pr').scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('حطّينا الوصف، اضغط ولّد ✨');
  });

  // ---------- استوديو الصور: النماذج والأنماط ----------
  const MODELS = [
    { v: 'flux', n: 'Flux', d: 'الأفضل جودة' },
    { v: 'turbo', n: 'Turbo', d: 'الأسرع' },
    { v: 'gptimage', n: 'GPT Image', d: 'يفهم التفاصيل' },
    { v: 'zimage', n: 'Z-Image', d: 'حاد وواضح', tag: 'جديد' },
    { v: 'sana', n: 'Sana', d: 'فني وخفيف', tag: 'جديد' },
  ];
  const STYLES = [
    ['none', 'بدون', '⚪', ''],
    ['cine', 'سينمائي', '🎬', ', cinematic lighting, dramatic, film still, highly detailed'],
    ['anime', 'أنمي', '🌸', ', anime illustration style, vibrant colors, clean lineart'],
    ['3d', 'ثلاثي الأبعاد', '🧸', ', cute 3D render, soft lighting, high detail'],
    ['photo', 'واقعي', '📷', ', ultra realistic photograph, sharp focus, natural light'],
    ['neon', 'نيون', '💜', ', neon cyberpunk, glowing lights, night'],
    ['paint', 'رسم زيتي', '🖌️', ', oil painting, textured brush strokes, fine art'],
    ['pixel', 'بكسل', '👾', ', pixel art, 16-bit retro game style'],
    ['logo', 'شعار', '✳️', ', minimal flat vector logo, simple shapes, plain background'],
    ['sketch', 'رسم قلم', '✏️', ', pencil sketch, black and white, detailed linework'],
  ];
  let MODEL = 'flux', STYLE = 'none', SIZE = '1024x1024';
  $('models').innerHTML = MODELS.map((m) => `<button class="model${m.v === MODEL ? ' on' : ''}" data-v="${m.v}" type="button">${m.tag ? `<em class="tag">${m.tag}</em>` : ''}<b>${m.n}</b><span>${m.d}</span></button>`).join('');
  $('styles').innerHTML = STYLES.map(([id, n, i]) => `<button class="style${id === STYLE ? ' on' : ''}" data-v="${id}" type="button"><i>${i}</i>${n}</button>`).join('');
  function picker(box, sel, set) {
    $(box).addEventListener('click', (e) => {
      const b = e.target.closest(sel); if (!b) return;
      $(box).querySelectorAll(sel).forEach((x) => x.classList.toggle('on', x === b));
      set(b.dataset.v);
    });
  }
  picker('models', '.model', (v) => (MODEL = v));
  picker('styles', '.style', (v) => (STYLE = v));
  picker('sizes', '.size', (v) => (SIZE = v));
  const count = () => ($('count').textContent = $('pr').value.length + '/450');
  $('pr').addEventListener('input', count);

  const IDEAS = [
    'بيت صغير داخل فطر عملاق في غابة سحرية مضيئة',
    'أسد يلبس نظارة شمسية على شاطئ وقت الغروب',
    'مدينة عربية قديمة طائرة فوق الغيوم',
    'رائد فضاء يصيد سمك من بحيرة على القمر',
    'غرفة ألعاب مريحة بأسلوب البكسل والإضاءة الدافئة',
    'سيارة رياضية من الكريستال في صحراء ليلية',
    'باندا طباخ في مطبخ ياباني ملوّن',
    'قلعة على ظهر حوت في المحيط',
  ];
  $('dice').addEventListener('click', () => { $('pr').value = IDEAS[Math.floor(Math.random() * IDEAS.length)]; count(); });

  // المساعد المجاني (نفس الخدمة اللي كان يستخدمها الموقع)
  async function llm(prompt) {
    const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt));
    if (!r.ok) throw new Error('llm');
    return (await r.text()).trim();
  }
  $('enhance').addEventListener('click', async (e) => {
    const p = $('pr').value.trim(), b = e.currentTarget;
    if (!p) return toast('اكتب فكرتك أول، وأنا أحسّنها 🪄');
    b.classList.add('loading'); b.disabled = true;
    try {
      const out = await llm('Rewrite this image idea as ONE detailed English prompt for an AI image generator, max 60 words, describe subject, style, lighting and colors. Reply with the prompt only, no quotes. Idea: ' + p);
      $('pr').value = out.replace(/^["'\s]+|["'\s]+$/g, '').slice(0, 450); count();
      toast('حسّنا وصفك ✨');
    } catch (_) { toast('المساعد مشغول، جرّب بعد شوي'); }
    b.classList.remove('loading'); b.disabled = false;
  });

  // ---------- الحساب والكريدتس (Supabase) ----------
  const L = KEY ? window.localStorage : null;
  let SES = null, BAL = 0;
  try { SES = L ? JSON.parse(L.getItem('pcfs') || 'null') : null; } catch (_) { SES = null; }
  const saveS = (s) => {
    SES = s;
    if (!L) return;
    try { if (s) L.setItem('pcfs', JSON.stringify(s)); else L.removeItem('pcfs'); } catch (_) { toast('تعذّر حفظ جلسة الدخول على هذا الجهاز'); }
  };

  // ---------- تسجيل الدخول عبر GitHub (Supabase OAuth) ----------
  async function finishOAuth() {
    const params = new URLSearchParams(location.hash.slice(1));
    const access = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!access) return;
    try {
      const r = await fetch(SB + '/auth/v1/user', {
        headers: { apikey: KEY, Authorization: 'Bearer ' + access }
      });
      if (!r.ok) throw new Error('oauth_user');
      const u = await r.json();
      const email = u.email || u.user_metadata?.email || (u.user_metadata?.user_name ? u.user_metadata.user_name + '@github.local' : 'github-user@pcf.local');
      saveS({ access_token: access, refresh_token: refreshToken || '', email });
      history.replaceState(null, '', location.pathname + location.search);
      toast('تم تسجيل الدخول باستخدام GitHub');
    } catch (_) {
      history.replaceState(null, '', location.pathname + location.search);
      toast('تعذّر إكمال دخول GitHub. تأكد من إعداد Supabase.');
    }
  }
  function signInGithub() {
    if (!KEY) return toast('إعداد Supabase غير مكتمل');
    const redirect = location.origin + location.pathname;
    location.href = SB + '/auth/v1/authorize?provider=github&flow_type=implicit&redirect_to=' + encodeURIComponent(redirect);
  }
  $('githubBtn').onclick = signInGithub;
  finishOAuth();
  async function api(p, o = {}, auth = true) {
    if (!KEY) throw new Error('supabase_not_configured');
    const h = { apikey: KEY, 'Content-Type': 'application/json', ...(o.headers || {}) };
    if (auth && SES) h.Authorization = 'Bearer ' + SES.access_token;
    let r = await fetch(SB + p, { ...o, headers: h });
    if (r.status === 401 && SES && auth) { if (await refresh()) { h.Authorization = 'Bearer ' + SES.access_token; r = await fetch(SB + p, { ...o, headers: h }); } }
    return r;
  }
  async function refresh() {
    try {
      const r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: SES.refresh_token }) });
      if (!r.ok) { saveS(null); ui(); return false; }
      const d = await r.json();
      saveS({ access_token: d.access_token, refresh_token: d.refresh_token, email: SES.email });
      return true;
    } catch (e) { return false; }
  }
  async function bal() {
    if (!SES || !KEY) return;
    const r = await api('/rest/v1/rpc/get_balance', { method: 'POST', body: '{}' });
    if (r.ok) { const n = await r.json(); setBal(typeof n === 'number' ? n : 0); }
    ui(); loadMine();
  }
  async function loadMine() {
    const box = $('mine'); if (!box || !SES) return;
    try {
      const r = await api('/rest/v1/generations?select=prompt,path&order=created_at.desc&limit=12');
      if (!r.ok) return; const rows = await r.json();
      if (!rows.length) { box.innerHTML = '<p class="mu">لسا ما ولّدت صور. جرّب أول صورة! 🎨</p>'; return; }
      const s = await api('/storage/v1/object/sign/gen', { method: 'POST', body: JSON.stringify({ expiresIn: 3600, paths: rows.map((x) => x.path) }) });
      if (!s.ok) return; const urls = await s.json(); const m = {};
      urls.forEach((u) => { if (u.signedURL) m[u.path] = SB + '/storage/v1' + u.signedURL; });
      box.innerHTML = '';
      rows.forEach((x) => { if (!m[x.path]) return; const im = new Image(); im.src = m[x.path]; im.alt = x.prompt; im.title = x.prompt; im.loading = 'lazy'; im.onclick = () => openLb(m[x.path]); box.append(im); });
    } catch (e) { /* ignore */ }
  }
  function setBal(n) {
    if (n !== BAL) { const c = document.querySelector('.chip.credit'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
    BAL = n;
  }
  function ui() {
    $('crd').textContent = SES ? BAL : 0;
    $('who').textContent = SES ? SES.email.split('@')[0] : 'دخول';
    $('who').classList.toggle('in', !!SES);
    $('pbox').innerHTML = SES
      ? `<div class="avatar">${esc(SES.email[0].toUpperCase())}</div><b>أهلاً فيك 👋</b><span class="em">${esc(SES.email)}</span>
         <div class="big-bal">⚡ ${BAL} <small>كريدت</small></div><button class="btn ghost" id="outBtn" type="button">تسجيل خروج</button>`
      : `<div class="avatar">?</div><b>أنت غير مسجّل</b><p class="mu">${KEY ? 'سجّل بإيميلك وخذ ١٠ كريدتس هدية 🎁' : 'الحساب والكريدتس متاحان على الموقع المنشور.'}</p><button class="btn" id="inBtn" type="button">تسجيل الدخول</button>`;
    const ob = $('outBtn'), ib = $('inBtn');
    if (ob) ob.onclick = out;
    if (ib) ib.onclick = openLg;
  }
  function openLg() {
    $('st1').style.display = KEY ? '' : 'none';
    $('onlineOnly').hidden = Boolean(KEY);
    $('lg').classList.add('on'); lock(true);
    if (KEY) setTimeout(() => $('em').focus(), 300);
    else $('onlineOnly').querySelector('a').focus();
  }
  function closeLg() { $('lg').classList.remove('on'); lock(false); }
  $('closeLg').onclick = closeLg;
  $('lg').addEventListener('click', (e) => { if (e.target.id === 'lg') closeLg(); });
  async function busy(btn, fn) { btn.classList.add('loading'); btn.disabled = true; try { await fn(); } finally { btn.classList.remove('loading'); btn.disabled = false; } }

  async function authGo(path, email, password, newAcc) {
    const r = await api(path, { method: 'POST', body: JSON.stringify({ email, password }) }, false);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = (d.msg || d.error_description || '').toLowerCase();
      if (m.includes('invalid login') || m.includes('invalid_credentials')) return toast('الإيميل أو كلمة السر غلط');
      if (m.includes('already')) return toast('الحساب موجود، اضغط دخول');
      if (m.includes('password')) return toast('كلمة السر ٦ حروف على الأقل');
      if (r.status === 429) return toast('كثرة محاولات، انتظر شوي');
      return toast('تعذّر، حاول مرة ثانية');
    }
    if (!d.access_token) return toast('تم إنشاء الحساب. إذا كان تأكيد البريد مفعّلاً، افتح رسالة التأكيد ثم سجّل الدخول.');
    saveS({ access_token: d.access_token, refresh_token: d.refresh_token, email });
    closeLg(); await bal(); toast(newAcc ? 'تم إنشاء الحساب بنجاح' : 'تم تسجيل الدخول بنجاح');
  }
  function creds() {
    const email = $('em').value.trim().toLowerCase(), password = $('otp').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast('اكتب إيميل صحيح'); return null; }
    if (password.length < 6) { toast('كلمة السر ٦ حروف على الأقل'); return null; }
    return [email, password];
  }
  async function signIn() { const c = creds(); if (c) await authGo('/auth/v1/token?grant_type=password', c[0], c[1], false); }
  async function signUp() { const c = creds(); if (c) await authGo('/auth/v1/signup', c[0], c[1], true); }
  function out() { saveS(null); BAL = 0; ui(); toast('سجّلت خروج'); }
  $('sendBtn').onclick = (e) => busy(e.currentTarget, signIn);
  $('verifyBtn').onclick = (e) => busy(e.currentTarget, signUp);
  $('em').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('sendBtn').click(); });
  $('otp').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('verifyBtn').click(); });

  // ---------- توليد صورة (الخصم على السيرفر) ----------
  async function gen() {
    const base = $('pr').value.trim();
    if (!base) return toast('اكتب وصف الصورة');
    if (!SES) return openLg();
    const suffix = (STYLES.find((s) => s[0] === STYLE) || STYLES[0])[3];
    const p = (base + suffix).slice(0, 500);
    const o = $('out'), box = document.createElement('div');
    const [w, h] = SIZE.split('x');
    box.className = 'sk'; box.style.aspectRatio = w + '/' + h; box.textContent = 'جاري الرسم... 🎨';
    o.prepend(box); $('resHead').hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    try {
      const r = await api('/functions/v1/generate', { method: 'POST', body: JSON.stringify({ prompt: p, model: MODEL, size: SIZE }) });
      const d = await r.json();
      if (d.balance != null) { setBal(d.balance); ui(); }
      if (!r.ok) {
        box.remove();
        if (r.status === 402) { toast('خلصت الكريدتس! خذ مجانية من حسابي'); go('prof'); }
        else if (d.error === 'bad_options') toast('هذا النموذج يحتاج تحديث بسيط بالسيرفر — جرّب Flux الحين');
        else if (r.status === 401) { toast('سجّل دخول مرة ثانية'); openLg(); }
        else toast(d.error === 'gen_failed' ? 'فشل التوليد، رجعنا لك الكريدت' : 'خطأ، حاول مرة ثانية');
        return;
      }
      const card = document.createElement('div'); card.className = 'res';
      const img = new Image(); img.alt = base;
      img.onload = () => { card.append(img, bar(d.image)); box.replaceWith(card); toast('صورتك جاهزة ✨'); loadMine(); };
      img.onclick = () => openLb(d.image);
      img.src = d.image;
    } catch (e) { box.remove(); toast('خطأ بالاتصال'); }
  }
  function bar(src) {
    const b = document.createElement('div'); b.className = 'bar';
    const a = document.createElement('a'); a.href = src; a.download = 'PCF-' + Date.now() + '.jpg'; a.textContent = '⬇️ تنزيل';
    const z = document.createElement('button'); z.type = 'button'; z.textContent = '🔍 تكبير'; z.onclick = () => openLb(src);
    b.append(a, z); return b;
  }
  function openLb(src) { $('lbImg').src = src; $('lbDl').href = src; $('lbDl').download = 'PCF-' + Date.now() + '.jpg'; $('lightbox').classList.add('on'); lock(true); }
  const closeLb = () => { $('lightbox').classList.remove('on'); lock(false); };
  $('lbClose').onclick = closeLb;
  $('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLb(); });
  $('genBtn').onclick = (e) => busy(e.currentTarget, gen);

  // ---------- المساعد ----------
  const QUICK = ['💡 اقترح ٣ أفكار لصور', '✍️ كيف أكتب وصف قوي؟', '🎬 وش هو الموشن جرافيك؟', '⚡ كيف أكسب كريدتس؟'];
  $('quick').innerHTML = QUICK.map((q) => `<button class="mini" type="button">${q}</button>`).join('');
  $('quick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ask(b.textContent.replace(/^\S+\s/, '')); });
  function bubble(cls, text) { const m = document.createElement('div'); m.className = 'm ' + cls; m.textContent = text; $('chat').append(m); $('chat').scrollTop = 1e9; return m; }
  async function ask(q) {
    q = (q || '').trim(); if (!q) return;
    bubble('u', q);
    const r = bubble('bot typing', '');
    try {
      const a = await llm('أنت "مساعد PCF" داخل موقع PCF العربي المجاني. الموقع فيه: توليد صور بالذكاء الاصطناعي (كل صورة ١ كريدت، نماذج Flux وTurbo وGPT Image وZ-Image وSana، و١٠ أنماط)، قوالب فيديو موشن جرافيك مجانية مع موسيقى، كورسات مجانية وأكواد كريدتس، و١٠ كريدتس هدية عند التسجيل، وكل ١٠٠٠ مشاهدة لفيديو عن PCF = ٥٠ كريدت. أجب بالعربية باختصار وبأسلوب ودود وبسيط. السؤال: ' + q);
      r.classList.remove('typing'); r.textContent = a;
    } catch (e) { r.classList.remove('typing'); r.textContent = 'تعذّر الاتصال، جرّب مرة ثانية 🙏'; }
    $('chat').scrollTop = 1e9;
  }
  $('askForm').addEventListener('submit', (e) => { e.preventDefault(); const q = $('q').value; $('q').value = ''; ask(q); });

  // ---------- إرسال فيديو وتفعيل كود ----------
  async function vid() {
    if (!SES) return openLg();
    const url = $('vl').value.trim();
    if (!/^https?:\/\//.test(url)) return toast('ضع رابط صحيح');
    const r = await api('/rest/v1/video_submissions', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ url, views: Math.max(0, +$('vv').value || 0) }) });
    toast(r.ok ? 'تم الإرسال للمراجعة ✅' : 'تعذّر الإرسال');
    if (r.ok) { $('vl').value = ''; $('vv').value = ''; }
  }
  async function redeem() {
    if (!SES) return openLg();
    const c = $('code').value.trim(); if (!c) return toast('اكتب الكود');
    const r = await api('/rest/v1/rpc/redeem_code', { method: 'POST', body: JSON.stringify({ c }) });
    if (!r.ok) return toast('كود غير صحيح أو مستخدم');
    setBal(await r.json()); ui(); $('code').value = ''; toast('تمت إضافة الكريدتس 🎉');
  }
  $('vidBtn').onclick = (e) => busy(e.currentTarget, vid);
  $('redeemBtn').onclick = (e) => busy(e.currentTarget, redeem);

  // =====================================================================
  //  قوالب الموشن جرافيك
  // =====================================================================
  const M = window.PCFMotion, TPL = M.templates;
  const CATS = [['all', 'الكل'], ['intro', 'مقدمات'], ['text', 'نصوص'], ['ads', 'إعلانات'], ['event', 'مناسبات'], ['social', 'سوشال'], ['youtube', 'يوتيوب']];
  const IMGS = {};
  function loadImg(src) {
    if (IMGS[src]) return IMGS[src];
    return (IMGS[src] = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
  }
  const defImg = (tpl) => (tpl.defImg ? loadImg(window.PCFLocalArtwork[tpl.defImg] || cdn(tpl.defImg)) : Promise.resolve(null));
  const thumbs = [];
  let CAT = 'all';
  $('tplFilters').innerHTML = CATS.map(([v, n]) => `<button data-v="${v}" class="${v === CAT ? 'on' : ''}" type="button">${n}</button>`).join('');
  $('tplFilters').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    CAT = b.dataset.v;
    $('tplFilters').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    thumbs.forEach((th) => (th.el.hidden = CAT !== 'all' && th.tpl.cat !== CAT));
  });
  const thumbIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((x) => { const th = thumbs.find((t) => t.el === x.target); if (th) th.vis = x.isIntersecting; })) : null;
  TPL.forEach((tpl, i) => {
    const el = document.createElement('button'); el.className = 'tpl'; el.type = 'button'; el.style.animationDelay = i * 0.05 + 's';
    const cv = document.createElement('canvas'); cv.width = 216; cv.height = 384;
    const info = document.createElement('div'); info.innerHTML = `<b>${esc(tpl.name)}</b><span>${esc(tpl.desc)}</span>`;
    el.append(cv, info); $('tplGrid').append(el);
    const th = { tpl, el, ctx: cv.getContext('2d'), vis: !thumbIO, o: { title: tpl.title, sub: tpl.sub, c1: tpl.pal[0], c2: tpl.pal[1], bg: tpl.pal[2], img: null, D: 8 }, off: i * 0.9 };
    defImg(tpl).then((im) => (th.o.img = im));
    thumbs.push(th);
    if (thumbIO) thumbIO.observe(el);
    el.onclick = () => openEditor(tpl);
  });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let thumbRAF = 0, lastThumb = 0, EDOPEN = false;
  function thumbsTick() {
    cancelAnimationFrame(thumbRAF);
    if (PAGE !== 'motion' || EDOPEN) return;
    const loop = (now) => {
      if (now - lastThumb > 45) {
        lastThumb = now;
        thumbs.forEach((th) => {
          if (!th.vis || th.el.hidden) return;
          const t = reduce ? 4 : ((now / 1000 + th.off) % 8);
          M.render(th.ctx, th.tpl, t, 216, 384, th.o);
        });
      }
      if (!reduce) thumbRAF = requestAnimationFrame(loop);
    };
    thumbRAF = requestAnimationFrame(loop);
  }

  // ---------- محرر القالب ----------
  const PALS = [['#d4ff3a', '#8b6cff', '#07070c'], ['#ff5ca8', '#ffd23f', '#1a0820'], ['#00f0ff', '#ff2d55', '#050508'], ['#7cf0b4', '#2f80ff', '#04121c'], ['#ff8a00', '#ff2d55', '#140a04'], ['#0a0a12', '#8b6cff', '#f6f3ea']];
  const RATIOS = { '9:16': [720, 1280], '1:1': [1080, 1080], '16:9': [1280, 720] };
  const stage = $('stage'), sctx = stage.getContext('2d');
  const ED = { tpl: null, o: null, ratio: '9:16', playing: true, t: 0, t0: 0, raf: 0, last: 0, audio: false, master: null, exporting: false };
  let ACTX = null;
  const actx = () => (ACTX = ACTX || new (window.AudioContext || window.webkitAudioContext)());

  function setRatio(r) {
    ED.ratio = r; const [w, h] = RATIOS[r]; stage.width = w; stage.height = h;
    stage.style.aspectRatio = w + '/' + h;
  }
  function seg(id, v) { $(id).querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(v))); }
  function syncColors() { $('c1').value = ED.o.c1; $('c2').value = ED.o.c2; $('c3').value = ED.o.bg; }
  function palettes() {
    const list = [ED.tpl.pal, ...PALS.filter((p) => p.join() !== ED.tpl.pal.join())];
    $('palettes').innerHTML = list.map((p, i) => `<button class="pal${i === 0 ? ' on' : ''}" data-i="${i}" type="button" aria-label="ألوان ${i + 1}">${p.map((c) => `<i style="background:${c}"></i>`).join('')}</button>`).join('');
    $('palettes').onclick = (e) => {
      const b = e.target.closest('.pal'); if (!b) return;
      const p = list[b.dataset.i]; ED.o.c1 = p[0]; ED.o.c2 = p[1]; ED.o.bg = p[2]; syncColors();
      $('palettes').querySelectorAll('.pal').forEach((x) => x.classList.toggle('on', x === b)); still();
    };
  }
  async function openEditor(tpl) {
    ED.tpl = tpl;
    ED.o = { title: tpl.title, sub: tpl.sub, c1: tpl.pal[0], c2: tpl.pal[1], bg: tpl.pal[2], img: null, D: 8 };
    $('edTitle').textContent = '🎬 ' + tpl.name;
    $('fTitle').value = tpl.title; $('fSub').value = tpl.sub;
    syncColors(); palettes(); seg('dur', 8); seg('ratio', '9:16'); setRatio('9:16');
    $('imgPick').hidden = !tpl.img; $('imgPick').firstChild.textContent = '🖼️ ' + (tpl.imgLabel || 'صورة') + ' ';
    $('prog').hidden = true; $('exportBtn').disabled = false;
    EDOPEN = true; thumbsTick();
    $('editor').classList.add('on'); lock(true);
    const im = await defImg(tpl);
    if (!EDOPEN || ED.tpl !== tpl) return;
    ED.o.img = im;
    ED.audio = false; play(true);
  }
  function closeEditor() {
    if (ED.exporting) return toast('انتظر لين يخلص التصدير ⏳');
    stopAudio(); cancelAnimationFrame(ED.raf); ED.playing = false;
    $('editor').classList.remove('on'); lock(false); EDOPEN = false; thumbsTick();
  }
  $('edClose').onclick = closeEditor;
  function stopAudio() { if (ED.master) { try { ED.master.disconnect(); } catch (_) {} ED.master = null; } }
  function startAudio() {
    stopAudio();
    if (!ED.audio || !$('music').checked) return;
    const a = actx(); a.resume();
    ED.master = M.music(a, a.destination, ED.o.D, a.currentTime + 0.03, ED.tpl.music);
  }
  function draw(t) {
    M.render(sctx, ED.tpl, t, stage.width, stage.height, ED.o);
    $('seek').value = Math.round((t / ED.o.D) * 1000);
    $('tLabel').textContent = t.toFixed(1) + 's';
  }
  function still() { if (!ED.playing && !ED.exporting) draw(ED.t); }
  function play(fromStart) {
    cancelAnimationFrame(ED.raf);
    ED.playing = true; $('playBtn').textContent = '⏸';
    ED.t0 = performance.now() - (fromStart ? 0 : ED.t * 1000);
    let prevT = fromStart ? -1 : ED.t;
    if (fromStart) startAudio();
    const loop = (now) => {
      if (!ED.playing) return;
      let t = (now - ED.t0) / 1000;
      if (t >= ED.o.D) { ED.t0 = now; t = 0; }
      if (t < prevT) startAudio();
      prevT = t; ED.t = t; draw(t);
      ED.raf = requestAnimationFrame(loop);
    };
    ED.raf = requestAnimationFrame(loop);
  }
  function pause() { ED.playing = false; cancelAnimationFrame(ED.raf); stopAudio(); $('playBtn').textContent = '▶'; }
  $('playBtn').onclick = () => { if (ED.playing) pause(); else { ED.audio = true; play(true); } };
  $('seek').addEventListener('input', () => { pause(); ED.t = ($('seek').value / 1000) * ED.o.D; draw(ED.t); });
  $('fTitle').addEventListener('input', (e) => { ED.o.title = e.target.value || ' '; still(); });
  $('fSub').addEventListener('input', (e) => { ED.o.sub = e.target.value || ' '; still(); });
  [['c1', 'c1'], ['c2', 'c2'], ['c3', 'bg']].forEach(([id, k]) => $(id).addEventListener('input', (e) => { ED.o[k] = e.target.value; $('palettes').querySelectorAll('.pal').forEach((x) => x.classList.remove('on')); still(); }));
  $('ratio').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || ED.exporting) return; seg('ratio', b.dataset.v); setRatio(b.dataset.v); still(); });
  $('dur').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || ED.exporting) return; seg('dur', b.dataset.v); ED.o.D = +b.dataset.v; ED.t = Math.min(ED.t, ED.o.D - 0.01); if (ED.playing) play(true); else still(); });
  $('music').addEventListener('change', () => { if ($('music').checked && ED.playing) { ED.audio = true; play(true); } else stopAudio(); });
  $('fImg').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (!f.type.startsWith('image/')) return toast('اختر ملف صورة');
    const im = await loadImg(URL.createObjectURL(f));
    if (im) { ED.o.img = im; still(); toast('تمت إضافة الصورة 🖼️'); }
  });

  // ---------- تصدير الفيديو ----------
  const MIMES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  $('exportBtn').onclick = async () => {
    if (!window.MediaRecorder || !stage.captureStream) return toast('متصفحك ما يدعم تصدير الفيديو، جرّب Chrome');
    const mime = MIMES.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    pause(); ED.exporting = true;
    const btn = $('exportBtn'); btn.disabled = true; $('prog').hidden = false;
    const D = ED.o.D, stream = stage.captureStream(30);
    let master = null;
    try {
      if ($('music').checked) {
        const a = actx(); await a.resume();
        const dest = a.createMediaStreamDestination();
        master = M.music(a, dest, D, a.currentTime + 0.05, ED.tpl.music);
        dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
      }
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8e6 } : { videoBitsPerSecond: 8e6 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise((r) => (rec.onstop = r));
      draw(0); rec.start(250);
      const start = performance.now() + 50;
      await new Promise((res) => {
        const step = (now) => {
          const t = Math.max(0, (now - start) / 1000);
          if (t >= D) { draw(D - 0.001); setTimeout(() => { rec.stop(); res(); }, 150); return; }
          draw(t);
          $('progBar').style.width = (t / D) * 100 + '%'; $('progTxt').textContent = 'جاري التصدير ' + Math.round((t / D) * 100) + '٪';
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      await done;
      const type = (rec.mimeType || mime || 'video/webm').split(';')[0], ext = type.includes('mp4') ? 'mp4' : 'webm';
      const url = URL.createObjectURL(new Blob(chunks, { type }));
      const a = document.createElement('a'); a.href = url; a.download = `PCF-${ED.tpl.id}-${ED.ratio.replace(':', 'x')}.${ext}`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      $('progBar').style.width = '100%'; $('progTxt').textContent = '✅ تم! الفيديو نزل على جهازك';
      toast(ext === 'mp4' ? 'الفيديو جاهز 🎉' : 'الفيديو جاهز 🎉 (بصيغة WebM)');
    } catch (e) {
      toast('تعذّر التصدير، جرّب مرة ثانية'); $('prog').hidden = true;
    } finally {
      if (master) { try { master.disconnect(); } catch (_) {} }
      stream.getTracks().forEach((tr) => tr.stop());
      ED.exporting = false; btn.disabled = false;
      ED.audio = false; play(true);
    }
  };
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if ($('editor').classList.contains('on')) closeEditor();
    else if ($('lightbox').classList.contains('on')) closeLb();
    else if ($('lg').classList.contains('on')) closeLg();
  });

  // ---------- البداية ----------
  const fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 40px "Readex Pro"', 'ابجد'), document.fonts.load('400 40px "Readex Pro"', 'ابجد'), document.fonts.load('700 40px "Space Grotesk"', 'PCF')]).catch(() => {}) : Promise.resolve();
  fontsReady.then(thumbsTick);
  go(location.hash.slice(1) || 'home');
  ui(); bal();
})();
