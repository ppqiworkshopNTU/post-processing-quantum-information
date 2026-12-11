/* Shared code for every page of the workshop website.
   You normally don't need to edit this file: the settings are in assets/config.js.
   To add or rename a page in the menu, edit PAGES below. */
(function () {
  "use strict";
  const CONFIG = window.CONFIG || {};
  const DAYS = CONFIG.days || [];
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

  /* ---------------- Contact email and the registration button ---------------- */
  function wireLinks() {
    document.querySelectorAll("[data-email]").forEach(a => { a.href = "mailto:" + CONFIG.contactEmail; a.textContent = CONFIG.contactEmail; });
    /* "Register for free" buttons on the home page go straight to the form once it exists, otherwise to register.html */
    if (CONFIG.registrationUrl) document.querySelectorAll("[data-form-link]").forEach(a => {
      a.href = CONFIG.registrationUrl; a.target = "_blank"; a.rel = "noopener";
    });
    /* Calendar link: once the site is online, put the website's address in the calendar entry's details */
    const cal = $("calLink");
    if (cal && /^https?:$/.test(location.protocol)) {
      const site = location.origin + location.pathname.replace(/[^/]*$/, "");
      cal.href = cal.href.replace(/([?&]details=)([^&]*)/, (m, key, val) =>
        key + encodeURIComponent(decodeURIComponent(val) + "\n\nWebsite: " + site));
    }
    const btn = $("registerBtn");
    if (!btn) return;
    if (CONFIG.registrationUrl) {
      btn.href = CONFIG.registrationUrl; btn.target = "_blank"; btn.rel = "noopener";
    } else {
      btn.classList.add("disabled"); btn.textContent = "Registration opens soon";
      btn.removeAttribute("href"); btn.setAttribute("aria-disabled", "true");
      const note = $("regNote");
      if (note) note.textContent = "The form isn't open yet. To hear when it opens, email the address below.";
    }
  }

  /* ---------------- Room request helper (rooms.html) ----------------
     Not a booking system: it only copies a ready-made request to paste in the workshop chat.
     The grid on the Room 1 whiteboard is the official record of who has which room. */
  const ROOMS = ["Room 1 (main hub)", "Room 2 (breakout)", "Room 3 (quiet focus)"];
  const BLOCKS = ["10:15–12:30", "14:00–17:30", "17:30–19:00"];
  let boardDay = 0;

  function renderBoard() {
    const tabs = $("dayTabs"); tabs.replaceChildren();
    DAYS.forEach((d, i) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = d;
      b.setAttribute("aria-pressed", String(i === boardDay));
      b.addEventListener("click", () => { boardDay = i; renderBoard(); });
      tabs.appendChild(b);
    });
    const body = $("boardBody"); body.replaceChildren();
    const first = document.createElement("tr"); first.className = "all-row";
    const t0 = document.createElement("td"); t0.textContent = "09:45–10:15";
    const t1 = document.createElement("td"); t1.colSpan = 3; t1.textContent = "Room 1 · everyone · coffee and forming groups for the day";
    first.append(t0, t1); body.appendChild(first);
    BLOCKS.forEach(blk => {
      const tr = document.createElement("tr");
      const label = document.createElement("td"); label.textContent = blk; tr.appendChild(label);
      ROOMS.forEach(room => {
        const td = document.createElement("td");
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "slot";
        btn.textContent = "Copy room request";
        btn.setAttribute("aria-label", "Copy a request for " + room + ", " + DAYS[boardDay] + ", " + blk);
        btn.addEventListener("click", async () => {
          const msg = "Room request: " + room + " · " + DAYS[boardDay] + " · " + blk + " · group: … · topic: …";
          toast((await copyText(msg))
            ? "Request copied. Post it in the workshop chat; the Room 1 whiteboard is the official record."
            : "Copy this into the workshop chat: " + msg);
        });
        td.appendChild(btn); tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }
  function initBoard() { if ($("boardBody")) renderBoard(); }

  /* ---------------- Participant list (participants.html, and the count on the home page) ----------------
     Two sources, never merged field by field:
     1. participants.csv: people the organisers confirmed personally (edited by hand on GitHub). Always shown as written.
     2. The live feed from the Google Sheet (Apps Script): registrations that agreed to be listed and that an organiser
        ticked "Approved". Email addresses are never published.
     A registration with the same name as someone in participants.csv is not shown, so it can never change their entry. */
  const RANK = { Organiser: 0, Confirmed: 1, Registered: 2 };
  const FEED_TIMEOUT_MS = 12000;

  /* Status must match exactly; anything else (e.g. "Unconfirmed") counts as Registered. */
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
  /* Keeps letters and digits of every script (Chinese, Japanese, Cyrillic…), ignores accents and case. */
  function searchKey(v) {
    return clean(v).toLowerCase().replace(/ł/g, "l").replace(/ø/g, "o").replace(/ß/g, "ss")
      .normalize("NFKD").replace(/\p{M}+/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }
  const personKey = name => searchKey(name) || clean(name).toLowerCase();   // never empty for a real name

  function parseCSV(text) {
    const rows = []; let row = [], field = "", inQuotes = false;
    text = String(text || "").replace(/^﻿/, "");
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
        else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else if (c !== "\r") field += c;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    if (!rows.length) return [];
    const head = rows[0].map(h => clean(h).toLowerCase());
    const col = w => head.findIndex(h => h.includes(w));
    const c = { name: col("name"), affiliation: col("affil"), days: col("day"), interests: col("interest"), status: col("status") };
    const get = (r, i) => (i >= 0 && r[i] != null ? r[i] : "");
    return rows.slice(1).map(r => ({ name: get(r, c.name), affiliation: get(r, c.affiliation), days: get(r, c.days),
                                     interests: get(r, c.interests), status: get(r, c.status) }));
  }
  /* Feed: { participants: [publicly listed], total: all approved incl. private, dayCounts: {day: n} } (an array also works) */
  function parseFeed(text) {
    const t = String(text || "").trim();
    if (!t) return { list: [], total: null, dayCounts: null };
    const d = JSON.parse(t);
    if (Array.isArray(d)) return { list: d, total: null, dayCounts: null };
    return { list: (d && d.participants) || [], total: d && typeof d.total === "number" ? d.total : null, dayCounts: (d && d.dayCounts) || null };
  }
  const splitDays = s => clean(s).split(/\s*[,;]\s*/).filter(Boolean);
  const hasDay = (p, label) => splitDays(p.days).some(d => d.slice(0, 3).toLowerCase() === label.slice(0, 3).toLowerCase());

  async function fetchWithTimeout(url) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), FEED_TIMEOUT_MS) : null;
    try {
      const r = await fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.text();
    } finally { if (timer) clearTimeout(timer); }
  }
  async function loadConfirmedList() {   // participants.csv
    try { return parseCSV(await fetchWithTimeout("participants.csv")).map(normalise).filter(p => p.name); }
    catch (e) { return null; }
  }
  async function loadRegistrations() {   // live feed
    if (!CONFIG.participantsFeedUrl) return { list: [], total: 0, dayCounts: null, state: "off" };
    try {
      const f = parseFeed(await fetchWithTimeout(CONFIG.participantsFeedUrl));
      const list = f.list.map(normalise).filter(p => p.name);
      return { list: list, total: f.total == null ? list.length : f.total, dayCounts: f.dayCounts, state: "ok" };
    } catch (e) { return { list: [], total: 0, dayCounts: null, state: "error" }; }
  }
  /* Totals count everyone: the confirmed list plus all approved registrations, including people who asked
     not to be named. A registration with the same name as someone on the confirmed list is counted once. */
  function totals(confirmed, reg) {
    const keys = new Set(confirmed.map(p => personKey(p.name)));
    const overlap = reg.list.filter(p => keys.has(personKey(p.name)));
    const day = {};
    DAYS.forEach(d => {
      const fromReg = reg.dayCounts && typeof reg.dayCounts[d] === "number" ? reg.dayCounts[d] : reg.list.filter(p => hasDay(p, d)).length;
      day[d] = confirmed.filter(p => hasDay(p, d)).length + fromReg - overlap.filter(p => hasDay(p, d)).length;
    });
    return { total: confirmed.length + reg.total - overlap.length, day: day,
             hidden: Math.max(0, reg.total - reg.list.length),
             noDays: confirmed.filter(p => !splitDays(p.days).length).length };
  }
  function combine(confirmed, registered) {
    const taken = new Set(confirmed.map(p => personKey(p.name)));
    const all = confirmed.concat(registered.filter(p => !taken.has(personKey(p.name))));
    return all.map((p, i) => Object.assign(p, { order: i }))
              .sort((a, b) => RANK[a.status] - RANK[b.status] || a.order - b.order);
  }

  let PEOPLE = [], TOTALS = null, statusFilter = "all", loadState = "loading", regState = "ok", loadedAt = null;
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
  function message(text, cls) {
    const body = $("plist"); body.replaceChildren();
    const tr = document.createElement("tr"); const td = cell(text, cls || "muted"); td.colSpan = 6; tr.appendChild(td); body.appendChild(tr);
  }
  function renderPeople() {
    const counts = $("dayCounts"); counts.replaceChildren();
    DAYS.forEach(d => {
      const s = document.createElement("span"); const b = document.createElement("b");
      b.textContent = TOTALS ? String(TOTALS.day[d]) : "–";
      s.append(d + ": ", b); counts.appendChild(s);
    });
    $("daysNote").textContent = loadState !== "ok" || !TOTALS ? "" :
      TOTALS.total + (TOTALS.total === 1 ? " participant" : " participants") + " so far" +
      (TOTALS.hidden ? ", including " + TOTALS.hidden + " not listed by name at their request" : "") + "." +
      (TOTALS.noDays ? " " + TOTALS.noDays + (TOTALS.noDays === 1 ? " hasn't" : " haven't") + " given their days yet." : "") +
      (regState === "error" ? " New registrations couldn't be loaded, so these numbers may be too low." : "");

    if (loadState === "loading") return message("Loading the participant list…");
    if (loadState === "error") { $("pnote").textContent = ""; return message("The participant list couldn't be loaded just now. Press Refresh to try again."); }

    const q = searchKey($("q").value);
    const shown = PEOPLE.filter(p =>
      (statusFilter === "all" || (statusFilter === "confirmed" ? p.status !== "Registered" : p.status === "Registered")) &&
      (!q || searchKey([p.name, p.affiliation, p.interests].join(" ")).includes(q)));
    const body = $("plist"); body.replaceChildren();
    if (!PEOPLE.length) message("No one is listed yet.");
    else if (!shown.length) message("No participants match this filter.");
    shown.forEach((p, i) => {
      const tr = document.createElement("tr");
      const nameTd = cell(p.name, "pname");
      if (p.interests) nameTd.appendChild(interestsBlock(p.interests, "show-sm"));   // phones: interests under the name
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
    $("pnote").textContent =
      (PEOPLE.length ? "Showing " + shown.length + " of " + PEOPLE.length + " listed " + (PEOPLE.length === 1 ? "participant" : "participants") + "." : "") +
      (regState === "error" ? " New registrations couldn't be loaded just now, so only confirmed participants are shown. Press Refresh to try again." : "");
  }
  async function loadParticipants() {
    const btn = $("refreshBtn"), when = $("loadedAt");
    loadState = "loading"; if (btn) btn.disabled = true; renderPeople();
    const [confirmed, reg] = await Promise.all([loadConfirmedList(), loadRegistrations()]);
    regState = reg.state;
    if (confirmed === null && reg.state === "error") loadState = "error";
    else { PEOPLE = combine(confirmed || [], reg.list); TOTALS = totals(confirmed || [], reg); loadState = "ok"; loadedAt = new Date(); }
    if (btn) btn.disabled = false;
    if (when) when.textContent = loadedAt ? "Last loaded at " + loadedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
    renderPeople();
  }
  function initParticipants() {
    if (!$("plist")) return;
    $("q").addEventListener("input", renderPeople);
    $("statusFilter").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
      statusFilter = b.dataset.s;
      $("statusFilter").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      renderPeople();
    }));
    const btn = $("refreshBtn"); if (btn) btn.addEventListener("click", loadParticipants);
    loadParticipants();
  }
  async function initHomeCount() {
    const el = $("homeCount"); if (!el) return;
    const [confirmed, reg] = await Promise.all([loadConfirmedList(), loadRegistrations()]);
    if (confirmed === null || reg.state === "error") return;   // only count a complete list; otherwise keep the default text
    const n = totals(confirmed, reg).total;
    el.textContent = n ? n + (n === 1 ? " participant" : " participants") + " so far, and the days they'll be here."
                       : "See who's coming. Be among the first to register.";
  }

  renderChrome();
  wireLinks();
  initBoard();
  initParticipants();
  initHomeCount();
})();
