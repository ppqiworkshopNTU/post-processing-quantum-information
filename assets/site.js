/* Shared code for every page of the workshop website.
   You normally don't need to edit this file: the settings are in assets/config.js.
   To add or rename a page in the menu, edit PAGES below. */
(function () {
  "use strict";
  const CONFIG = window.CONFIG || {};
  const DAYS = CONFIG.days || [];
  const $ = id => document.getElementById(id);
  const clean = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim();

  /* Organisers' list, used only if participants.csv can't be read
     (for example when the pages are opened straight from your computer). Keep it in step with participants.csv. */
  const BUILT_IN_LIST = [
    { name: "Marek Gluza", affiliation: "NQS Group, SPMS, NTU Singapore", status: "Organiser" },
    { name: "Yuki Ito", affiliation: "Osaka", status: "Confirmed" },
    { name: "Michał Oszmaniec", affiliation: "", status: "Confirmed" },
    { name: "Nathan McMahon", affiliation: "", status: "Confirmed" }
  ];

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

  /* ---------------- Room-slot board (rooms.html) ---------------- */
  const ROOMS = ["Room 1 (main hub)", "Room 2 (breakout)", "Room 3 (quiet focus)"];
  const BLOCKS = ["10:15–12:30", "14:00–17:30", "17:30–19:00"];
  let boardDay = 0;
  const slotKey = (d, b, r) => "ppqi-slot|" + DAYS[d] + "|" + BLOCKS[b] + "|" + r;
  function getMark(k) { try { return window.localStorage.getItem(k) === "1"; } catch (e) { return false; } }
  function setMark(k, on) { try { on ? window.localStorage.setItem(k, "1") : window.localStorage.removeItem(k); } catch (e) {} }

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
    BLOCKS.forEach((blk, bi) => {
      const tr = document.createElement("tr");
      const label = document.createElement("td"); label.textContent = blk; tr.appendChild(label);
      ROOMS.forEach((room, ri) => {
        const td = document.createElement("td");
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "slot";
        const k = slotKey(boardDay, bi, ri); const mine = getMark(k);
        btn.setAttribute("aria-pressed", String(mine));
        btn.textContent = mine ? "● Marked by you (click to unmark)" : "○ Open · click to claim";
        btn.addEventListener("click", async () => {
          const on = !getMark(k); setMark(k, on);
          if (on) {
            const msg = "Claiming " + room + " · " + DAYS[boardDay] + " · " + blk + " · topic: ";
            toast((await copyText(msg)) ? "Claim message copied. Paste it in the workshop chat." : "Copy this into the workshop chat: " + msg);
          }
          renderBoard();
        });
        td.appendChild(btn); tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }
  function initBoard() {
    if (!$("boardBody")) return;
    const reset = $("resetMarks");
    if (reset) reset.addEventListener("click", () => {
      DAYS.forEach((_, d) => BLOCKS.forEach((_, b) => ROOMS.forEach((_, r) => setMark(slotKey(d, b, r), false))));
      renderBoard(); toast("Your marks are cleared.");
    });
    renderBoard();
  }

  /* ---------------- Participant list (participants.html, and the count on the home page) ---------------- */
  function parseCSV(text) {
    const rows = []; let row = [], field = "", inQuotes = false;
    text = text.replace(/^﻿/, "");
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
    return rows;
  }
  function rowsToObjects(rows) {
    if (!rows.length) return [];
    const head = rows[0].map(h => clean(h).toLowerCase());
    const find = w => head.findIndex(h => h.includes(w));
    const col = { name: find("name"), affiliation: find("affil"), days: find("day"), interests: find("interest"), status: find("status") };
    const get = (r, i) => (i >= 0 && r[i] != null ? r[i] : "");
    return rows.slice(1).map(r => ({ name: get(r, col.name), affiliation: get(r, col.affiliation), days: get(r, col.days), interests: get(r, col.interests), status: get(r, col.status) }));
  }
  function normalise(p) {
    const s = clean(p.status);
    return {
      name: clean(p.name), affiliation: clean(p.affiliation), days: clean(p.days), interests: clean(p.interests),
      status: /organi[sz]er/i.test(s) ? "Organiser" : /confirm/i.test(s) ? "Confirmed" : "Registered"
    };
  }
  function parseFeed(text) {
    const t = String(text || "").trim();
    if (!t) return [];
    let list;
    if (t[0] === "[" || t[0] === "{") { const d = JSON.parse(t); list = Array.isArray(d) ? d : (d.participants || []); }
    else list = rowsToObjects(parseCSV(t));
    return list.map(normalise).filter(p => p.name);
  }
  const RANK = { Organiser: 0, Confirmed: 1, Registered: 2 };
  function nameKey(n) {
    return clean(n).toLowerCase().replace(/ł/g, "l").replace(/ø/g, "o").replace(/ß/g, "ss")
      .normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }
  /* Combine the organisers' list with the registrations; anyone who appears twice is shown once. */
  function mergeLists(...lists) {
    const byName = new Map();
    lists.flat().forEach(p => {
      const k = nameKey(p.name); if (!k) return;
      const old = byName.get(k);
      if (!old) { byName.set(k, Object.assign({}, p)); return; }
      ["affiliation", "days", "interests"].forEach(f => { if (p[f]) old[f] = p[f]; });
      if (RANK[p.status] < RANK[old.status]) old.status = p.status;
    });
    return [...byName.values()].sort((a, b) => RANK[a.status] - RANK[b.status]);
  }
  const splitDays = s => clean(s).split(/\s*[,;]\s*/).filter(Boolean);
  const hasDay = (p, label) => splitDays(p.days).some(d => d.slice(0, 3).toLowerCase() === label.slice(0, 3).toLowerCase());

  async function fetchText(url) {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.text();
  }
  async function loadPeople() {
    let core;
    try { core = parseFeed(await fetchText("participants.csv")); }
    catch (e) { core = BUILT_IN_LIST.map(normalise); }
    let registered = [], feedFailed = false;
    if (CONFIG.participantsFeedUrl) {
      try { registered = parseFeed(await fetchText(CONFIG.participantsFeedUrl)); }
      catch (e) { feedFailed = true; }
    }
    return { people: mergeLists(core, registered), feedFailed };
  }

  let PEOPLE = [], statusFilter = "all", feedFailed = false;
  function cell(text, cls) { const td = document.createElement("td"); td.textContent = text; if (cls) td.className = cls; return td; }
  function renderPeople() {
    const counts = $("dayCounts"); counts.replaceChildren();
    DAYS.forEach(d => {
      const s = document.createElement("span"); const b = document.createElement("b");
      b.textContent = String(PEOPLE.filter(p => hasDay(p, d)).length);
      s.append(d + ": ", b); counts.appendChild(s);
    });
    const q = nameKey($("q").value);
    const shown = PEOPLE.filter(p =>
      (statusFilter === "all" || (statusFilter === "confirmed" ? p.status !== "Registered" : p.status === "Registered")) &&
      (!q || nameKey([p.name, p.affiliation, p.interests].join(" ")).includes(q)));
    const body = $("plist"); body.replaceChildren();
    if (!shown.length) {
      const tr = document.createElement("tr"); const td = cell("No participants match this filter.", "muted");
      td.colSpan = 6; tr.appendChild(td); body.appendChild(tr);
    }
    shown.forEach((p, i) => {
      const tr = document.createElement("tr");
      const days = document.createElement("td");
      const ds = DAYS.filter(d => hasDay(p, d));
      if (ds.length) ds.forEach(d => { const c = document.createElement("span"); c.className = "chip"; c.textContent = d.slice(0, 3); days.appendChild(c); });
      else { days.textContent = "–"; days.className = "muted"; }
      const interests = document.createElement("td"); interests.className = "hide-sm";
      const iv = document.createElement("div"); iv.className = "interests"; iv.textContent = p.interests; iv.title = p.interests;
      interests.appendChild(iv);
      const st = document.createElement("td"); const badge = document.createElement("span");
      badge.className = "badge b-" + p.status.toLowerCase(); badge.textContent = p.status; st.appendChild(badge);
      tr.append(cell(String(i + 1)), cell(p.name, "pname"), cell(p.affiliation || "TBC", p.affiliation ? "" : "muted"), days, interests, st);
      body.appendChild(tr);
    });
    const n = PEOPLE.length;
    $("pnote").textContent = feedFailed
      ? "The live registration list couldn't be loaded just now, so only the organisers' list is shown. Please try again later."
      : n + (n === 1 ? " participant" : " participants") + " listed. New registrations appear here when the page is reloaded.";
  }
  async function initParticipants() {
    if (!$("plist")) return;
    $("q").addEventListener("input", renderPeople);
    $("statusFilter").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
      statusFilter = b.dataset.s;
      $("statusFilter").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      renderPeople();
    }));
    const res = await loadPeople();
    PEOPLE = res.people; feedFailed = res.feedFailed;
    renderPeople();
  }
  async function initHomeCount() {
    const el = $("homeCount"); if (!el) return;
    const { people } = await loadPeople();
    const n = people.length;
    el.textContent = n + (n === 1 ? " person" : " people") + " on the list so far, and the days they'll be here.";
  }

  renderChrome();
  wireLinks();
  initBoard();
  initParticipants();
  initHomeCount();
})();
