/* The books' drawing kit, copied unchanged into books-kit/ (release 4b5a1df8b9d9). Its scripts fetch their data files by the
   books site's paths (model-catalogue.json, api/kit/see-layouts.json, widget-studio/widget/cc/CBFDW08.json, ...); here those
   fetches are answered from books-kit/. Nothing else the page fetches is touched. */
(function () {
  var KIT = ["api/kit/design-file.json", "api/kit/frame-layouts.json", "api/kit/model-catalogue.json", "api/kit/see-layouts.json", "model-catalogue.json", "see-layouts.json", "widget-studio/widget/cc/CBFDW08.derives.json", "widget-studio/widget/cc/CBFDW08.json", "widget-studio/widget/cc/CBFDW09.derives.json", "widget-studio/widget/cc/CBFDW09.json", "widget-studio/widget/cc/CBFDW10.derives.json", "widget-studio/widget/cc/CBFDW10.json", "widget-studio/widget/cc/CBFDW11.derives.json", "widget-studio/widget/cc/CBFDW11.json", "widget-studio/widget/cc/CBFDW12.derives.json", "widget-studio/widget/cc/CBFDW12.json", "widget-studio/widget/cc/CBFDW13.derives.json", "widget-studio/widget/cc/CBFDW13.json", "widget-studio/widget/cc/CBFDW14.derives.json", "widget-studio/widget/cc/CBFDW14.json", "wx/kit-q.json"], base = (document.currentScript && document.currentScript.src || '').replace(/kit-shim\.js.*$/, '');
  var real = window.fetch;
  window.fetch = function (u, o) {
    try {
      var s = typeof u === 'string' ? u : (u && u.url) || '';
      var url = new URL(s, location.href);
      if (url.origin === location.origin) {
        var p = url.pathname.replace(/^\/+/, '');
        var hit = KIT.indexOf(p) >= 0 ? p : KIT.filter(function (k) { return p.slice(-k.length - 1) === '/' + k; })[0];
        if (hit) return real.call(this, base + hit, o);
      }
    } catch (e) {}
    return real.apply(this, arguments);
  };
})();
