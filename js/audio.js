/* Synthesized sound effects — no audio assets needed. */
var BYB = window.BYB || (window.BYB = {});

BYB.SFX = (function () {
  var ctx = null;

  function ac() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function noiseBuffer(dur) {
    var c = ac(), len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function play(fn) {
    try { var c = ac(); if (c) fn(c); } catch (e) { /* audio is optional */ }
  }

  return {
    // Browser text-to-speech announcer booth (toggled from the menu).
    // Two personas: Skip (0) calls the action low and steady; Scooter (1)
    // does the color commentary fast and squeaky. Important calls (homers,
    // strikeouts, walk-ups) interrupt; chatter never stomps a line mid-call.
    tts: true,
    speak: function (text, persona, important) {
      if (!this.tts) return;
      try {
        var synth = window.speechSynthesis;
        if (!synth) return;
        if (synth.speaking && !important) return;
        synth.cancel();
        var u = new SpeechSynthesisUtterance(text.replace(/[{}★⭐🏆]/g, ""));
        var voices = synth.getVoices().filter(function (v) {
          return v.lang && v.lang.indexOf("en") === 0;
        });
        if (voices.length) u.voice = voices[(persona || 0) % voices.length];
        if (persona === 1) {
          u.rate = 1.18 + Math.random() * 0.1;
          u.pitch = 1.5 + Math.random() * 0.2;
        } else {
          u.rate = 1.0 + Math.random() * 0.08;
          u.pitch = 0.85 + Math.random() * 0.15;
        }
        u.volume = 0.95;
        synth.speak(u);
      } catch (e) { /* announcer is optional */ }
    },
    // Sharp crack of the bat; brighter + louder for harder contact (q 0..1).
    crack: function (q) {
      play(function (c) {
        var t = c.currentTime;
        var src = c.createBufferSource(); src.buffer = noiseBuffer(0.12);
        var bp = c.createBiquadFilter(); bp.type = "bandpass";
        bp.frequency.value = 1400 + 2200 * q; bp.Q.value = 0.8;
        var g = c.createGain();
        g.gain.setValueAtTime(0.55 + 0.4 * q, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        src.connect(bp).connect(g).connect(c.destination);
        src.start(t);
      });
    },
    // Ball thumping into the catcher's mitt.
    pop: function () {
      play(function (c) {
        var t = c.currentTime;
        var o = c.createOscillator(); o.type = "sine";
        o.frequency.setValueAtTime(160, t);
        o.frequency.exponentialRampToValueAtTime(50, t + 0.08);
        var g = c.createGain();
        g.gain.setValueAtTime(0.5, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        o.connect(g).connect(c.destination);
        o.start(t); o.stop(t + 0.12);
        var src = c.createBufferSource(); src.buffer = noiseBuffer(0.05);
        var g2 = c.createGain();
        g2.gain.setValueAtTime(0.25, t);
        g2.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        src.connect(g2).connect(c.destination);
        src.start(t);
      });
    },
    // Whoosh of a missed swing.
    whiff: function () {
      play(function (c) {
        var t = c.currentTime;
        var src = c.createBufferSource(); src.buffer = noiseBuffer(0.25);
        var bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.5;
        bp.frequency.setValueAtTime(400, t);
        bp.frequency.exponentialRampToValueAtTime(2400, t + 0.18);
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.3, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        src.connect(bp).connect(g).connect(c.destination);
        src.start(t);
      });
    },
    // Kids cheering: swell of filtered noise + a few whistle tones.
    cheer: function (big) {
      play(function (c) {
        var t = c.currentTime, dur = big ? 1.8 : 0.9;
        var src = c.createBufferSource(); src.buffer = noiseBuffer(dur);
        var bp = c.createBiquadFilter(); bp.type = "bandpass";
        bp.frequency.value = 1100; bp.Q.value = 0.4;
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(big ? 0.5 : 0.28, t + 0.15);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(bp).connect(g).connect(c.destination);
        src.start(t);
        if (big) for (var i = 0; i < 3; i++) {
          var o = c.createOscillator(); o.type = "sine";
          var f0 = 1800 + i * 300;
          o.frequency.setValueAtTime(f0, t + 0.2 + i * 0.25);
          o.frequency.linearRampToValueAtTime(f0 + 700, t + 0.45 + i * 0.25);
          var og = c.createGain();
          og.gain.setValueAtTime(0.0001, t + 0.2 + i * 0.25);
          og.gain.exponentialRampToValueAtTime(0.08, t + 0.28 + i * 0.25);
          og.gain.exponentialRampToValueAtTime(0.001, t + 0.55 + i * 0.25);
          o.connect(og).connect(c.destination);
          o.start(t + 0.2 + i * 0.25); o.stop(t + 0.6 + i * 0.25);
        }
      });
    },
    // Sad trombone-ish groan for outs against you.
    groan: function () {
      play(function (c) {
        var t = c.currentTime;
        var o = c.createOscillator(); o.type = "sawtooth";
        o.frequency.setValueAtTime(220, t);
        o.frequency.linearRampToValueAtTime(150, t + 0.5);
        var g = c.createGain();
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        o.connect(g).connect(c.destination);
        o.start(t); o.stop(t + 0.6);
      });
    },
    // Each kid gets their own 5-note walk-up riff, derived from their name.
    jingle: function (seed) {
      play(function (c) {
        var h = 0;
        for (var i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
        var scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3];  // C major pentatonic
        var t = c.currentTime;
        for (var n = 0; n < 5; n++) {
          var f = scale[(h >> (n * 3)) % scale.length] * (n === 4 ? 2 : 1);
          var o = c.createOscillator();
          o.type = (h % 2) ? "square" : "triangle";
          o.frequency.value = f;
          var g = c.createGain();
          var t0 = t + n * 0.13;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
          o.connect(g).connect(c.destination);
          o.start(t0); o.stop(t0 + 0.16);
        }
      });
    },
    // Ball smacking the wooden fence.
    thud: function () {
      play(function (c) {
        var t = c.currentTime;
        var o = c.createOscillator(); o.type = "square";
        o.frequency.setValueAtTime(95, t);
        o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        var g = c.createGain();
        g.gain.setValueAtTime(0.35, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g).connect(c.destination);
        o.start(t); o.stop(t + 0.18);
        var src = c.createBufferSource(); src.buffer = noiseBuffer(0.08);
        var lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 500;
        var g2 = c.createGain();
        g2.gain.setValueAtTime(0.3, t);
        g2.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        src.connect(lp).connect(g2).connect(c.destination);
        src.start(t);
      });
    },
    // Umpire-ish "ding" for UI events.
    ding: function () {
      play(function (c) {
        var t = c.currentTime;
        var o = c.createOscillator(); o.type = "triangle";
        o.frequency.value = 880;
        var g = c.createGain();
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.connect(g).connect(c.destination);
        o.start(t); o.stop(t + 0.32);
      });
    },
  };
})();
