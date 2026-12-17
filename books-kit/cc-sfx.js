/* The Books sound switch over Content Canvas's sounds. The sounds themselves are Content Canvas's own (ContentCanvas.sfx in
   canvas.js, linked from the classrootsedu repo through the content-canvas/ submodule; nothing is copied here). Every page
   that loads this file loads site/content-canvas/canvas.js first. A change to a sound is a change to Content Canvas, made
   there (KIT.71, DL.17). Without canvas.js the switch still works and every sound is silent. */
(function (global) {
'use strict';
if (global.CCSfx) return;
const silent = Object.freeze({ play() { }, names: [], set() { }, get on() { return false; } });
global.CCSfx = (global.ContentCanvas && global.ContentCanvas.sfx) || silent;
const S = global.CCSfx;

/* The Books sound switch (Hithesh, 6 and 11 Nov: "we should be using the audio"). One switch for every page that plays a
   question or a model: ON unless the learner turned it off (remembered in this browser as pb-sound), silent under the host's
   mute (window.__MAX_MUTED__, which the palette checks on every call). Reduced motion keeps sounds: they are feedback, not
   motion; a model's moves play only their end sound then (moves.js, IR03). A sound never stops the page. */
const KEY = 'pb-sound';
let ON = true; try { ON = localStorage.getItem(KEY) !== '0'; } catch (e) { /* no storage: on */ }
const subs = new Set();
try { if (S.set) S.set(ON); } catch (e) { }   /* Relay's components play through ContentCanvas.sfx itself: one switch for both */
global.BookSound = {
  on: () => ON,
  set(v) { ON = !!v; try { S.set && S.set(ON); } catch (e) { } try { localStorage.setItem(KEY, ON ? '1' : '0'); } catch (e) { /* not remembered */ } subs.forEach(f => { try { f(ON); } catch (e) { } }); return ON; },
  onChange(f) { subs.add(f); return () => subs.delete(f); },
  names: S.names,
  /* play(name, arg, {force}): force plays while the switch is off (a sound list's own "hear it" buttons) */
  play(name, arg, o) { if (!(ON || (o && o.force))) return; var off = !ON; try { if (off && S.set) S.set(true); S.play(name, arg); } catch (e) { /* an unknown name or no audio: silent */ } finally { if (off && S.set) S.set(false); } },
  /* a small Sound on/off button, for any page's chrome */
  button(cls) {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls || 'bs-btn';
    const paint = v => { b.setAttribute('aria-pressed', String(v)); b.textContent = v ? '🔊 Sound' : '🔇 Sound'; b.title = v ? 'Sound on: press to mute' : 'Sound off: press to turn on'; };
    paint(ON); b.onclick = () => { const v = global.BookSound.set(!ON); if (v) S.play('toggle-on'); }; subs.add(paint);
    return b;
  }
};
})(window);
