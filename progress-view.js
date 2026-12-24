// Settings-only transfer between browser/TWA and the bundled Android app.
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const rules = window.NeonProgress;
  const sheet = $("progressSheet");
  const code = $("progressCode");
  const file = $("progressFile");
  const apply = $("applyProgress");
  const status = $("progressStatus");
  const native = window.Capacitor?.isNativePlatform?.() === true;
  let confirmed = null;
  const say = (message) => { status.textContent = message; };
  const reset = () => {
    confirmed = null;
    apply.textContent = "Restore progress";
  };
  $("openProgress").onclick = () => {
    $("settingsSheet").close();
    reset();
    code.value = "";
    file.value = "";
    say("");
    sheet.showModal();
  };
  sheet.addEventListener("close", () => {
    reset();
    code.value = "";
    file.value = "";
    say("");
  });
  code.addEventListener("input", () => { reset(); say(""); });
  $("copyProgress").onclick = async () => {
    reset();
    try {
      code.value = rules.exportSave(localStorage);
      code.focus();
      code.select();
      try {
        await navigator.clipboard.writeText(code.value);
        say("Backup copied. Paste it into Restore progress in the other app.");
      } catch {
        say("Backup selected. Hold to copy the text, then paste it in the other app.");
      }
    } catch (error) { say(error.message || "Couldn't read saved progress."); }
  };
  $("saveProgress").textContent = native ? "Share backup file" : "Download backup file";
  $("saveProgress").onclick = async () => {
    reset();
    try {
      const text = rules.exportSave(localStorage);
      const backup = new File([text], "neon-rail-progress.json", { type: "application/json" });
      if (native) {
        await navigator.share({ files: [backup] });
        say("Keep your backup somewhere safe.");
        return;
      }
      const url = URL.createObjectURL(backup);
      const link = document.createElement("a");
      link.href = url;
      link.download = backup.name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      say("Backup prepared for download. Keep it somewhere safe.");
    } catch (error) {
      if (error.name !== "AbortError") say(error.message || "Couldn't save backup.");
    }
  };
  file.addEventListener("change", async () => {
    reset();
    const selected = file.files[0];
    if (!selected) return;
    code.value = "";
    try {
      if (selected.size > rules.maxLength) throw Error("Backup is too large.");
      const text = await selected.text();
      rules.parse(text);
      code.value = text;
      say("Backup loaded. Choose Restore progress to continue.");
    } catch (error) { say(error.message || "Couldn't read backup."); }
    finally { file.value = ""; }
  });
  apply.onclick = () => {
    const text = code.value.trim();
    try {
      rules.parse(text);
      if (confirmed !== text) {
        confirmed = text;
        apply.textContent = "Replace saved progress";
        say("This replaces this copy's saved progress and settings. Keep a backup first. Tap Replace saved progress to confirm.");
        return;
      }
      // The game loads its local profile on startup. Reload rather than
      // leaving the in-memory player model pointing at the old save.
      rules.restore(localStorage, text);
      location.reload();
    } catch (error) {
      reset();
      say(error.message || "Couldn't restore progress.");
    }
  };
})();
