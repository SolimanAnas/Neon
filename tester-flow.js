// Self-reported onboarding only; Google Play eligibility cannot be read here.
(function (root) {
  "use strict";
  const key = "neonrail-tester-flow-v1";
  const blank = () => ({ group: false, opted: false, installed: false, runs: 0, reminded: false });
  let fallback = blank();
  let storageFailed = false;
  function read() {
    if (storageFailed) return { ...fallback };
    try {
      const raw = JSON.parse(root.localStorage.getItem(key) || "null");
      if (!raw || typeof raw !== "object") return blank();
      const group = raw.group === true;
      const opted = group && raw.opted === true;
      const installed = opted && raw.installed === true;
      return {
        group, opted, installed,
        runs: opted && Number.isInteger(raw.runs) ? Math.min(3, Math.max(0, raw.runs)) : 0,
        reminded: opted && raw.reminded === true,
      };
    } catch { return { ...fallback }; }
  }
  function save(value) {
    fallback = { ...value };
    try { root.localStorage.setItem(key, JSON.stringify(value)); } catch { storageFailed = true; }
    return value;
  }
  function confirm(step, checked) {
    const s = read();
    if (step === "group") {
      s.group = checked;
      if (!checked) s.opted = s.installed = false;
    } else if (step === "opted") {
      s.opted = checked;
      if (checked) s.group = true;
      else s.installed = false;
    } else if (step === "installed") {
      s.installed = checked;
      if (checked) s.group = s.opted = true;
    } else return s;
    if (!s.opted) { s.runs = 0; s.reminded = false; }
    return save(s);
  }
  let counted = false;
  function beginRun() { counted = false; }
  function afterRun(browserOnly) {
    if (!browserOnly || counted) return false;
    counted = true;
    const s = read();
    if (!s.opted || s.installed || s.reminded) return false;
    s.runs = Math.min(3, s.runs + 1);
    if (s.runs === 3) s.reminded = true;
    save(s);
    return s.reminded;
  }
  function mount(doc) {
    const fields = [...doc.querySelectorAll("[data-tester-confirm]")];
    if (!fields.length) return;
    const status = doc.querySelector("[data-tester-status]");
    const install = doc.querySelector("[data-tester-install]");
    function render() {
      const s = read();
      fields.forEach(field => { field.checked = s[field.dataset.testerConfirm]; });
      if (status) {
        status.textContent = s.installed ? status.dataset.installed :
          s.opted ? status.dataset.opted : s.group ? status.dataset.group : status.dataset.start;
      }
      if (install) install.textContent = s.opted && !s.installed ? install.dataset.retry : install.dataset.open;
    }
    fields.forEach(field => {
      field.closest("label").hidden = false;
      field.addEventListener("change", () => { confirm(field.dataset.testerConfirm, field.checked); render(); });
    });
    if (status) status.hidden = false;
    root.addEventListener("pageshow", render);
    root.addEventListener("storage", event => { if (event.key === key || event.key === null) render(); });
    render();
  }
  const api = { read, confirm, beginRun, afterRun, mount };
  if (typeof module === "object" && module.exports) module.exports = api;
  else {
    root.NeonTesterFlow = api;
    if (root.document.querySelector("[data-tester-confirm]")) mount(root.document);
  }
})(typeof window === "undefined" ? globalThis : window);
