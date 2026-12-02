"use client";

export function speak(text: string, lang: "en" | "sw", volume = 0.8) {
  try {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "sw" ? "sw-TZ" : "en-US";
    u.volume = Math.min(1, Math.max(0, volume));
    u.rate = 0.95;
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang === "sw" ? "sw" : "en"));
    if (match) u.voice = match;
    window.speechSynthesis.speak(u);
  } catch { /* noop */ }
}

export function announceCheckIn(name: string, lang: "en" | "sw", volume = 0.8) {
  speak(lang === "sw" ? `Karibu, Mwalimu ${name}. Mahudhurio yako yamerekodiwa.` : `Welcome, ${name}. Your check-in has been recorded.`, lang, volume);
}
export function announceCheckOut(name: string, lang: "en" | "sw", volume = 0.8) {
  speak(lang === "sw" ? `Kwaheri, Mwalimu ${name}. Kutoka kwako kumerekodiwa.` : `Goodbye, ${name}. Your check-out has been recorded.`, lang, volume);
}
export function announceError(lang: "en" | "sw", volume = 0.8) {
  speak(lang === "sw" ? "Samahani, utambulisho haukuthibitishwa. Tafadhali jaribu tena." : "Sorry, identity could not be verified. Please try again.", lang, volume);
}

export function beep(success: boolean) {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value = success ? 880 : 220;
    g.gain.value = 0.15;
    o.start();
    o.stop(ctx.currentTime + (success ? 0.25 : 0.4));
  } catch { /* noop */ }
}
