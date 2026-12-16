/* Byjus.AI beta: the beta rail.
   Home (beta) is the beta's landing screen, so the mark and the first button go
   Home, and the second opens Chapter Journey. The student avatar lives in the
   header, beside the light/dark switch.
   Geometry matches nav-rail.js: rail 72px, logo 40px at top 24px, 52px buttons.
   Links name the light builds; beta-theme.js sends each to the theme in use. */
(function () {
  if (customElements.get('byjus-rail-beta')) return;

  var ITEMS = [
    ['home', 'smart-home', 'Home - Beta.dc.html', 'Home'],
    ['chapters', 'map-2', 'Chapter Journey - Beta.dc.html', 'Chapters']
  ];

  class ByjusRailBeta extends HTMLElement {
    static get observedAttributes() { return ['theme', 'current']; }
    connectedCallback() { this.render(); }
    attributeChangedCallback() { if (this.isConnected) this.render(); }

    render() {
      var dark = (window.byjusTheme === 'dark') ||
                 (document.documentElement.getAttribute('data-theme') === 'dark');
      var T = dark ? { def: '#261f37', ink: '#b9b3d1', hov: 'rgba(77,163,240,.16)', hovInk: '#4da3f0', line: 'rgba(205,199,222,.16)' }
                   : { def: '#e9e2fe', ink: '#5c5f8a', hov: '#e7f5ff', hovInk: '#1c7ed6', line: 'rgba(112,72,232,.18)' };
      var file = '';
      try { file = decodeURIComponent(location.pathname.split('/').pop() || ''); } catch (e) {}
      var cur = this.getAttribute('current') || (/^Chapter Journey - Beta/.test(file) ? 'chapters' : (/^Home - Beta/.test(file) ? 'home' : 'none'));

      this.style.cssText = 'position:fixed;left:0;top:0;width:72px;z-index:60;display:block;pointer-events:none;';
      this.innerHTML = [
'<nav aria-label="Main" data-tour="rail" style="display:flex;flex-direction:column;align-items:center;">',
  '<a href="Home - Beta.dc.html" title="Byjus.AI: Home" style="pointer-events:auto;margin-top:24px;width:40px;height:40px;flex:none;border-radius:8px;overflow:hidden;display:grid;place-items:center;">',
    '<img src="logo.png" alt="Byjus.AI" style="width:100%;height:100%;object-fit:contain;">',
  '</a>',
  '<span aria-hidden="true" style="display:block;margin-top:16px;width:28px;height:1px;flex:none;background:' + T.line + ';border-radius:1px;"></span>',
  '<div style="pointer-events:auto;margin-top:16px;display:flex;flex-direction:column;gap:8px;align-items:center;">',
  ITEMS.map(function (it) {
    var on = it[0] === cur;
    var st = on ? 'background:#228be6;color:#ffffff;box-shadow:0 6px 14px -6px rgba(34,139,230,.55);'
                : 'background:' + T.def + ';color:' + T.ink + ';';
    return '<a href="' + it[2] + '" title="' + it[3] + '" aria-label="' + it[3] + '"' + (on ? ' aria-current="page"' : '') +
      ' data-tour="rail-' + it[0] + '" data-on="' + (on ? 1 : 0) + '" style="width:52px;height:52px;flex:none;border-radius:14px;display:grid;place-items:center;text-decoration:none;transition:background .15s ease,color .15s ease;' + st + '"><i class="ti ti-' + it[1] + '" style="font-size:24px;"></i></a>';
  }).join(''),
  '</div>',
'</nav>'].join('');
      this.querySelectorAll('a[data-on="0"]').forEach(function (a) {
        a.addEventListener('mouseenter', function () { a.style.background = T.hov; a.style.color = T.hovInk; });
        a.addEventListener('mouseleave', function () { a.style.background = T.def; a.style.color = T.ink; });
      });
    }
  }

  customElements.define('byjus-rail-beta', ByjusRailBeta);
})();
