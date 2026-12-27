"use strict";

// WC-idő követő — önálló PWA. Minden adat a készüléken, localStorage-ban.
// entries: [{id, cat: 'work'|'away', start: ISO, end: ISO, minutes: number}]
// running: {cat, start: ISO} | null
// settings: {salary: number, hours: number}

const LS_ENTRIES = "wc-entries-v1";
const LS_RUNNING = "wc-running-v1";
const LS_SETTINGS = "wc-settings-v1";

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

let entries = loadJSON(LS_ENTRIES, []);
let running = loadJSON(LS_RUNNING, null);
let settings = Object.assign({ salary: 0, hours: 168 }, loadJSON(LS_SETTINGS, {}));
let period = "today";
let tickHandle = null;

const $ = (id) => document.getElementById(id);

function fmtDuration(totalMinutes) {
  const m = Math.round(totalMinutes);
  if (m < 60) return m + " p";
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h < 24) return h + " ó " + rest + " p";
  const d = Math.floor(h / 24);
  return d + " nap " + (h % 24) + " ó";
}
function fmtClock(ms) {
  const s = Math.floor(ms / 1000);
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (n) => String(n).padStart(2, "0");
  return hh > 0 ? p(hh) + ":" + p(mm) + ":" + p(ss) : p(mm) + ":" + p(ss);
}
function fmtFt(n) {
  return Math.round(n).toLocaleString("hu-HU") + " Ft";
}
function hourlyRate() {
  if (!settings.salary || !settings.hours) return 0;
  return settings.salary / settings.hours;
}

function periodRange(name) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (name === "today") return [start, new Date(start.getTime() + 86400000)];
  if (name === "week") {
    const dow = (start.getDay() + 6) % 7; // Monday = 0
    const monday = new Date(start.getTime() - dow * 86400000);
    return [monday, new Date(monday.getTime() + 7 * 86400000)];
  }
  if (name === "month") {
    return [new Date(now.getFullYear(), now.getMonth(), 1),
            new Date(now.getFullYear(), now.getMonth() + 1, 1)];
  }
  return [new Date(now.getFullYear(), 0, 1), new Date(now.getFullYear() + 1, 0, 1)];
}

function renderStats() {
  const [from, to] = periodRange(period);
  const sums = { work: { min: 0, n: 0 }, away: { min: 0, n: 0 } };
  for (const e of entries) {
    const t = new Date(e.start);
    if (t >= from && t < to) {
      sums[e.cat].min += e.minutes;
      sums[e.cat].n += 1;
    }
  }
  $("statWorkTime").textContent = fmtDuration(sums.work.min);
  $("statAwayTime").textContent = fmtDuration(sums.away.min);
  $("statTotalTime").textContent = fmtDuration(sums.work.min + sums.away.min);
  $("statWorkCount").textContent = sums.work.n;
  $("statAwayCount").textContent = sums.away.n;
  $("statTotalCount").textContent = sums.work.n + sums.away.n;
  $("statWorkFt").textContent = fmtFt((sums.work.min / 60) * hourlyRate());
  $("hourlyRate").textContent = hourlyRate() ? fmtFt(hourlyRate()) + "/óra" : "– (add meg a fizetésed a Beállításokban)";
}

function renderEntries() {
  const list = $("entryList");
  list.innerHTML = "";
  const sorted = entries.slice().sort((a, b) => new Date(b.start) - new Date(a.start));
  $("noEntries").hidden = sorted.length > 0;
  for (const e of sorted.slice(0, 30)) {
    const li = document.createElement("li");
    const d = new Date(e.start);
    const when = d.toLocaleDateString("hu-HU") + " " + d.toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });
    const cat = e.cat === "work" ? "Munkahely" : "Máshol";
    li.innerHTML = "<span>" + when + " · " + cat + " · <strong>" + fmtDuration(e.minutes) + "</strong></span>";
    const del = document.createElement("button");
    del.textContent = "🗑";
    del.className = "del-btn";
    del.title = "Törlés";
    del.addEventListener("click", () => {
      if (confirm("Törlöd ezt a bejegyzést?")) {
        entries = entries.filter((x) => x.id !== e.id);
        saveJSON(LS_ENTRIES, entries);
        renderAll();
      }
    });
    li.appendChild(del);
    list.appendChild(li);
  }
}

function renderTimer() {
  const display = $("timerDisplay");
  const state = $("timerState");
  const stop = $("btnStop");
  if (running) {
    const elapsed = Date.now() - new Date(running.start).getTime();
    display.textContent = fmtClock(elapsed);
    state.textContent = "Fut: " + (running.cat === "work" ? "Munkahely" : "Máshol") +
      " · indítva: " + new Date(running.start).toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });
    stop.hidden = false;
    $("btnWork").hidden = true;
    $("btnAway").hidden = true;
  } else {
    display.textContent = "00:00";
    state.textContent = "Nem fut időmérés";
    stop.hidden = true;
    $("btnWork").hidden = false;
    $("btnAway").hidden = false;
  }
}

function renderAll() {
  renderStats();
  renderEntries();
  renderTimer();
}

function startTimer(cat) {
  running = { cat: cat, start: new Date().toISOString() };
  saveJSON(LS_RUNNING, running);
  renderTimer();
}
function stopTimer() {
  if (!running) return;
  const end = new Date();
  const start = new Date(running.start);
  const minutes = Math.max(1, Math.round((end - start) / 60000));
  entries.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    cat: running.cat,
    start: start.toISOString(),
    end: end.toISOString(),
    minutes: minutes
  });
  saveJSON(LS_ENTRIES, entries);
  running = null;
  saveJSON(LS_RUNNING, null);
  renderAll();
}

document.addEventListener("DOMContentLoaded", () => {
  $("btnWork").addEventListener("click", () => startTimer("work"));
  $("btnAway").addEventListener("click", () => startTimer("away"));
  $("btnStop").addEventListener("click", stopTimer);

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      period = tab.dataset.period;
      renderStats();
    });
  });

  const today = new Date();
  $("manualDate").value = today.toISOString().slice(0, 10);
  $("manualForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const dateVal = $("manualDate").value;
    const mins = parseInt($("manualMinutes").value, 10);
    if (!dateVal || !mins) return;
    const start = new Date(dateVal + "T12:00:00");
    entries.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      cat: $("manualCat").value,
      start: start.toISOString(),
      end: new Date(start.getTime() + mins * 60000).toISOString(),
      minutes: mins
    });
    saveJSON(LS_ENTRIES, entries);
    $("manualMinutes").value = "";
    renderAll();
  });

  $("setSalary").value = settings.salary || "";
  $("setHours").value = settings.hours || 168;
  $("settingsForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    settings.salary = parseInt($("setSalary").value, 10) || 0;
    settings.hours = parseInt($("setHours").value, 10) || 168;
    saveJSON(LS_SETTINGS, settings);
    renderStats();
    alert("Beállítások mentve.");
  });

  $("btnExport").addEventListener("click", () => {
    const payload = JSON.stringify({ entries: entries, settings: settings }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "wc-koveto-mentes-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $("importFile").addEventListener("change", (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data.entries)) throw new Error("bad format");
        if (!confirm("Az import FELÜLÍRJA a jelenlegi adatokat. Folytatod?")) return;
        entries = data.entries;
        if (data.settings) settings = data.settings;
        saveJSON(LS_ENTRIES, entries);
        saveJSON(LS_SETTINGS, settings);
        $("setSalary").value = settings.salary || "";
        $("setHours").value = settings.hours || 168;
        renderAll();
        alert("Import kész.");
      } catch (e) {
        alert("Nem sikerült beolvasni a fájlt.");
      }
    };
    reader.readAsText(file);
    ev.target.value = "";
  });

  $("btnReset").addEventListener("click", () => {
    if (!confirm("MINDEN bejegyzés törlődik. Biztos?")) return;
    if (!confirm("Tényleg nullázol? Ez nem visszavonható (exportálj előtte, ha kell).")) return;
    entries = [];
    running = null;
    saveJSON(LS_ENTRIES, entries);
    saveJSON(LS_RUNNING, null);
    renderAll();
  });

  tickHandle = setInterval(() => { if (running) renderTimer(); }, 500);
  renderAll();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
