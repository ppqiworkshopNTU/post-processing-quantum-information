/* Shared code for every page of the workshop website.
   You normally don't need to edit this file: the settings are in assets/config.js.
   To add or rename a page in the menu, edit PAGES below. */
(function () {
  "use strict";
  const CONFIG = window.CONFIG || {};
  const DAYS = CONFIG.days || [];
  const TUTORIAL_DAYS = CONFIG.tutorialDays || [];
  const $ = id => document.getElementById(id);
  const clean = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim();

  /* ---------------- Menu and footer, shared by all pages ---------------- */
  const PAGES = [
    ["index.html", "Home"],
    ["format.html", "Format"],
    ["rooms.html", "Rooms"],
    ["participants.html", "Participants"],
    ["venue.html", "Venue"]
  ];
  function currentPage() {
    const last = decodeURIComponent(location.pathname.split("/").pop() || "");
    if (!last) return "index.html";
    return /\.html?$/.test(last) ? last : last + ".html";
  }
  function renderChrome() {
    const here = currentPage();
    const cur = href => (href === here ? ' aria-current="page"' : "");
    const header = $("site-header");
    if (header) {
      header.innerHTML =
        '<nav aria-label="Main"><div class="wrap">' +
        '<a class="brand" href="index.html" aria-label="PPQI 2027 home">PPQI <span>2027</span></a>' +
        '<div class="links">' + PAGES.map(([href, label]) => '<a href="' + href + '"' + cur(href) + ">" + label + "</a>").join("") + "</div>" +
        '<a class="cta" href="register.html"' + cur("register.html") + ">Register</a>" +
        "</div></nav>";
    }
    const footer = $("site-footer");
    if (footer) {
      footer.innerHTML =
        '<footer><div class="wrap">Post-processing quantum information · NQS Group, SPMS, NTU Singapore · ' +
        'Contact: <a data-email href="#"></a><br>Format inspired by the <em>Centro de Ciencias de Benasque Pedro Pascual</em>.</div></footer>';
    }
  }

  /* ---------------- Pop-up message and copying ---------------- */
  let toastTimer;
  function toast(msg) {
    const t = $("toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 4000);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch (e) { return false; }
  }

  /* ---------------- Email addresses and the registration button ---------------- */
  function wireLinks() {
    document.querySelectorAll("[data-email]").forEach(a => { a.href = "mailto:" + CONFIG.contactEmail; a.textContent = CONFIG.contactEmail; });
    document.querySelectorAll("[data-invite-email]").forEach(a => {
      const addr = CONFIG.invitationEmail || CONFIG.contactEmail;
      a.href = "mailto:" + addr + "?subject=" + encodeURIComponent("PPQI 2027 invitation letter request"); a.textContent = addr;
    });
    /* Calendar link: once the site is online, put the website's address in the calendar entry's details */
    const cal = $("calLink");
    if (cal && /^https?:$/.test(location.protocol)) {
      const site = location.origin + location.pathname.replace(/[^/]*$/, "");
      cal.href = cal.href.replace(/([?&]details=)([^&]*)/, (m, key, val) =>
        key + encodeURIComponent(decodeURIComponent(val) + "\n\nWebsite: " + site));
    }
    /* "Register for Free" buttons go straight to the form once it exists, otherwise to register.html */
    if (CONFIG.registrationUrl) document.querySelectorAll("[data-form-link]").forEach(a => {
      a.href = CONFIG.registrationUrl; a.target = "_blank"; a.rel = "noopener";
    });
    const btn = $("registerBtn");
    if (!btn) return;
    if (CONFIG.registrationUrl) {
      btn.href = CONFIG.registrationUrl; btn.target = "_blank"; btn.rel = "noopener";
    } else {
      btn.classList.add("disabled"); btn.textContent = "Registration Opens Soon";
      btn.removeAttribute("href"); btn.setAttribute("aria-disabled", "true");
      const note = $("regNote");
      if (note) note.textContent = "The form isn't open yet. To hear when it opens, email the address below.";
    }
  }

  /* ---------------- Room request helper (rooms.html) ----------------
     Not a booking system: it only copies a ready-made request to paste in the workshop chat. */
  const ROOMS = ["SPMS-TR+10 (Breakout)", "SPMS-TR+9 (Quiet Focus)"];
  const BLOCKS = ["10:00–12:30", "14:00–16:00", "16:00–18:00"];
  const WORK_DAYS = DAYS.filter(d => TUTORIAL_DAYS.indexOf(d) < 0);
  let boardDay = 0;

  function renderBoard() {
    const tabs = $("dayTabs"); tabs.replaceChildren();
    WORK_DAYS.forEach((d, i) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = d;
      b.setAttribute("aria-pressed", String(i === boardDay));
      b.addEventListener("click", () => { boardDay = i; renderBoard(); });
      tabs.appendChild(b);
    });
    const body = $("boardBody"); body.replaceChildren();
    const first = document.createElement("tr"); first.className = "tag-row";
    const t0 = document.createElement("td"); t0.textContent = "09:30–10:00";
    const t1 = document.createElement("td"); t1.colSpan = ROOMS.length; t1.textContent = "Lecture Theatre · everyone · decide together what to work on and form groups";
    first.append(t0, t1); body.appendChild(first);
    BLOCKS.forEach(blk => {
      const tr = document.createElement("tr");
      const label = document.createElement("td"); label.textContent = blk; tr.appendChild(label);
      ROOMS.forEach(room => {
        const td = document.createElement("td");
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "slot";
        btn.textContent = "Copy Room Request";
        btn.setAttribute("aria-label", "Copy a request for " + room + ", " + WORK_DAYS[boardDay] + ", " + blk);
        btn.addEventListener("click", async () => {
          const msg = "Room request: " + room + " · " + WORK_DAYS[boardDay] + " · " + blk + " · group: … · topic: …";
          toast((await copyText(msg))
            ? "Request copied. Post it in the workshop chat."
            : "Copy this into the workshop chat: " + msg);
        });
        td.appendChild(btn); tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }
  function initBoard() { if ($("boardBody")) renderBoard(); }

  /* ---------------- Participant list behind Google reCAPTCHA (participants.html) ----------------
     The feed (Apps Script) always gives the numbers. Names come only after the visitor ticks reCAPTCHA and the
     script confirms it with Google; it then hands out a pass that is kept for this browser tab (3 hours). */
  const RANK = { Organiser: 0, Confirmed: 1, Registered: 2 };
  const FEED_TIMEOUT_MS = 12000;
  const PASS_KEY = "ppqi-pass";

  function statusOf(v) {
    const s = clean(v).toLowerCase();
    if (s === "organiser" || s === "organizer") return "Organiser";
    if (s === "confirmed") return "Confirmed";
    return "Registered";
  }
  function normalise(p) {
    return { name: clean(p.name), affiliation: clean(p.affiliation), days: clean(p.days),
             interests: clean(p.interests), status: statusOf(p.status) };
  }
  /* For searching: keeps letters and digits of every script (Chinese, Japanese, Cyrillic…), ignores accents and case. */
  function searchKey(v) {
    return clean(v).toLowerCase().replace(/ł/g, "l").replace(/ø/g, "o").replace(/ß/g, "ss")
      .normalize("NFKD").replace(/\p{M}+/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }
  const splitDays = s => clean(s).split(/\s*[,;]\s*/).filter(Boolean);
  const hasDay = (p, label) => splitDays(p.days).some(d => d.slice(0, 3).toLowerCase() === label.slice(0, 3).toLowerCase());
  const getPass = () => { try { return sessionStorage.getItem(PASS_KEY) || ""; } catch (e) { return ""; } };
  const setPass = v => { try { v ? sessionStorage.setItem(PASS_KEY, v) : sessionStorage.removeItem(PASS_KEY); } catch (e) {} };

  async function feed(params) {
    if (!CONFIG.participantsFeedUrl) throw new Error("not-configured");
    const url = CONFIG.participantsFeedUrl + (params ? (CONFIG.participantsFeedUrl.indexOf("?") < 0 ? "?" : "&") + new URLSearchParams(params) : "");
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), FEED_TIMEOUT_MS) : null;
    try {
      const r = await fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const d = JSON.parse((await r.text()) || "{}");
      return d;
    } finally { if (timer) clearTimeout(timer); }
  }
  async function feedPost(params) {   // the reCAPTCHA token is long, so it goes in the request body
    if (!CONFIG.participantsFeedUrl) throw new Error("not-configured");
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), FEED_TIMEOUT_MS) : null;
    try {
      const r = await fetch(CONFIG.participantsFeedUrl, { method: "POST", body: new URLSearchParams(params), cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return JSON.parse((await r.text()) || "{}");
    } finally { if (timer) clearTimeout(timer); }
  }

  const state = { counts: null, people: null, filter: "all", loadedAt: null, error: false };

  function cell(text, cls) { const td = document.createElement("td"); td.textContent = text; if (cls) td.className = cls; return td; }
  function interestsBlock(text, extraClass) {
    const wrap = document.createElement("div"); wrap.className = "interests" + (extraClass ? " " + extraClass : "");
    const span = document.createElement("span"); span.textContent = text; wrap.appendChild(span);
    if (text.length > 120) {
      wrap.classList.add("clamped");
      const more = document.createElement("button"); more.type = "button"; more.className = "more"; more.textContent = "Show more";
      more.setAttribute("aria-expanded", "false");
      more.addEventListener("click", () => {
        const open = wrap.classList.toggle("clamped") === false;
        more.textContent = open ? "Show less" : "Show more"; more.setAttribute("aria-expanded", String(open));
      });
      wrap.appendChild(more);
    }
    return wrap;
  }
  function renderCounts() {
    const counts = $("dayCounts"); if (!counts) return; counts.replaceChildren();
    const c = state.counts;
    DAYS.forEach(d => {
      const s = document.createElement("span"); const b = document.createElement("b");
      const n = c && c.dayCounts ? Object.keys(c.dayCounts).filter(k => k.slice(0, 3).toLowerCase() === d.slice(0, 3).toLowerCase()).reduce((t, k) => t + (+c.dayCounts[k] || 0), 0) : null;
      b.textContent = n == null ? "–" : String(n);
      s.append(d + ": ", b); counts.appendChild(s);
    });
    const note = $("daysNote");
    if (note) note.textContent = !c || typeof c.total !== "number" ? (state.error ? "The numbers couldn't be loaded just now. Press Refresh to try again." : "") :
      c.total + (c.total === 1 ? " participant" : " participants") + " so far, counting confirmed participants and approved registrations" +
      (c.hidden ? " (" + c.hidden + " not listed by name at their request)" : "") + ".";
  }
  /* ---- Google reCAPTCHA v2 checkbox, checked by the Apps Script ---- */
  let captchaWidget = null, captchaLoading = false;
  function loadCaptcha() {
    const fb = $("captchaFeedback");
    if (!CONFIG.recaptchaSiteKey) { if (fb) fb.textContent = "The participant list will open here soon."; return; }
    if (captchaWidget !== null || captchaLoading) return;
    captchaLoading = true;
    window.ppqiCaptchaReady = renderCaptcha;
    const s = document.createElement("script");
    s.src = "https://www.google.com/recaptcha/api.js?onload=ppqiCaptchaReady&render=explicit";
    s.async = true; s.defer = true;
    s.onerror = () => { captchaLoading = false; if (fb) fb.textContent = "The check couldn't be loaded. Please reload the page."; };
    document.head.appendChild(s);
  }
  function renderCaptcha() {
    const box = $("captchaBox"); if (!box || captchaWidget !== null || !window.grecaptcha) return;
    captchaWidget = window.grecaptcha.render(box, {
      sitekey: CONFIG.recaptchaSiteKey,
      size: box.clientWidth < 304 ? "compact" : "normal",
      callback: verifyCaptcha,
      "expired-callback": () => { $("captchaFeedback").textContent = "The check expired. Please tick the box again."; },
      "error-callback": () => { $("captchaFeedback").textContent = "The check couldn't connect. Please try again."; }
    });
  }
  function resetCaptcha() { try { if (captchaWidget !== null) window.grecaptcha.reset(captchaWidget); } catch (e) {} }
  async function verifyCaptcha(token) {
    const fb = $("captchaFeedback"); fb.textContent = "Checking…";
    try {
      const d = await feedPost({ captcha: token });
      absorb(d); state.loadedAt = new Date();
      fb.textContent = d.ok ? "" : "That check didn't go through. Please tick the box again.";
      if (!d.ok) resetCaptcha();
    } catch (e) { fb.textContent = "That didn't go through. Please tick the box again."; resetCaptcha(); }
    renderCounts(); renderCheck(); renderPeople(); stamp();
  }
  function renderCheck() {
    const box = $("qcheck"), list = $("listBox"); if (!box) return;
    const unlocked = !!state.people;
    box.hidden = unlocked; if (list) list.hidden = !unlocked;
    if (!unlocked) loadCaptcha();
  }
  function renderPeople() {
    const body = $("plist"); if (!body || !state.people) return;
    const q = searchKey($("q").value);
    const all = state.people;
    const shown = all.filter(p =>
      (state.filter === "all" || (state.filter === "confirmed" ? p.status !== "Registered" : p.status === "Registered")) &&
      (!q || searchKey([p.name, p.affiliation, p.interests].join(" ")).includes(q)));
    body.replaceChildren();
    const message = t => { const tr = document.createElement("tr"); const td = cell(t, "muted"); td.colSpan = 6; tr.appendChild(td); body.appendChild(tr); };
    if (!all.length) message("No one is listed by name yet.");
    else if (!shown.length) message("No participants match this filter.");
    shown.forEach((p, i) => {
      const tr = document.createElement("tr");
      const nameTd = cell(p.name, "pname");
      if (p.interests) nameTd.appendChild(interestsBlock(p.interests, "show-sm"));
      const days = document.createElement("td");
      const ds = DAYS.filter(d => hasDay(p, d));
      if (ds.length) ds.forEach(d => { const c = document.createElement("span"); c.className = "chip"; c.textContent = d.slice(0, 3); days.appendChild(c); });
      else { days.textContent = "–"; days.className = "muted"; }
      const interests = document.createElement("td"); interests.className = "hide-sm";
      if (p.interests) interests.appendChild(interestsBlock(p.interests));
      const st = document.createElement("td"); const badge = document.createElement("span");
      badge.className = "badge b-" + p.status.toLowerCase(); badge.textContent = p.status; st.appendChild(badge);
      tr.append(cell(String(i + 1), "hide-sm"), nameTd, cell(p.affiliation || "–", p.affiliation ? "" : "muted"), days, interests, st);
      body.appendChild(tr);
    });
    $("pnote").textContent = all.length ? "Showing " + shown.length + " of " + all.length + " participants listed by name." : "";
  }
  function absorb(d) {
    state.counts = { total: d.total, dayCounts: d.dayCounts, hidden: d.hidden };
    if (d.ok && Array.isArray(d.participants)) {
      state.people = d.participants.map(normalise).filter(p => p.name).map((p, i) => Object.assign(p, { order: i }))
        .sort((a, b) => RANK[a.status] - RANK[b.status] || a.order - b.order);
      if (d.pass) setPass(d.pass);
    }
  }
  function stamp() {
    const when = $("loadedAt");
    if (when) when.textContent = state.loadedAt ? "Last loaded at " + state.loadedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
  }
  async function loadParticipants() {
    const btn = $("refreshBtn"); if (btn) btn.disabled = true;
    state.error = false;
    try {
      const pass = getPass();
      const d = await feed(pass ? { pass: pass } : null);
      if (pass && !d.ok) { setPass(""); state.people = null; resetCaptcha(); }
      absorb(d); state.loadedAt = new Date();
    } catch (e) { state.error = true; }
    if (btn) btn.disabled = false;
    renderCounts(); renderCheck(); renderPeople(); stamp();
  }
  function initParticipants() {
    if (!$("plist")) return;
    $("q").addEventListener("input", renderPeople);
    $("statusFilter").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
      state.filter = b.dataset.s;
      $("statusFilter").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      renderPeople();
    }));
    const btn = $("refreshBtn"); if (btn) btn.addEventListener("click", loadParticipants);
    renderCounts(); renderCheck();
    loadParticipants();
  }
  async function initHomeCount() {
    const el = $("homeCount"); if (!el) return;
    try {
      const d = await feed(null);   // numbers only
      if (typeof d.total !== "number") return;
      el.textContent = d.total ? d.total + (d.total === 1 ? " participant" : " participants") + " so far, and the days they'll be here."
                               : "See who's coming. Be among the first to register.";
    } catch (e) { /* keep the default text */ }
  }

  renderChrome();
  wireLinks();
  initBoard();
  initParticipants();
  initHomeCount();
})();
