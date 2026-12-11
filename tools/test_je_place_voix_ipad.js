const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const voice = fs.readFileSync(require("node:path").join(__dirname, "../calcul/voice.js"), "utf8");
const old = "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15";
const recent = old.replace("12_5_7", "18_5");
function run(ua, standalone, path, active) {
  const calls = [];
  const window = {
    navigator: { userAgent: ua, standalone },
    document: { body: { getAttribute: () => path, classList: { contains: () => active } } },
    SpeechSynthesisUtterance: function () {},
    speechSynthesis: { speaking: true, getVoices: () => [], cancel: () => calls.push("cancel"), speak: () => calls.push("speak") },
    setTimeout: fn => fn()
  };
  vm.runInNewContext(voice, { window });
  window.CalcVoice.speak("Consigne");
  window.CalcVoice.stop();
  return calls;
}
assert.deepEqual(run(old, true, "place", true), []);
for (const args of [[old, false, "place", true], [recent, true, "place", true],
  [old, true, "resous", true], [old, true, "nombres", true], [old, true, "place", false]]) {
  assert.deepEqual(run(...args), ["cancel","speak","cancel"], JSON.stringify(args));
}
console.log("OK : la voix est neutralisée uniquement dans Je place en plein écran sur iPad iOS 12.");
