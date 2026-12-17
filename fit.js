/* fit.js — include in <head> BEFORE support.js on every app screen:
     <script src="fit.js"></script>
   When the page is opened on its own (top-level) it redirects to stage.html, which shows the page
   inside an iframe of exactly W×H scaled to fit the window. Embedded use (viewer, Product Flow)
   and ?nofit=1 are left alone. */
(function () {
  if (window.top !== window) return;
  if (/[?&]nofit=1/.test(location.search)) return;
  /* every screen opens on the same canvas the viewer previews it on (Desktop 1920x1080), so a page
     opened from a link looks exactly as it does in the viewer. data-w / data-h are no longer used. */
  var w = 1920, h = 1080;
  var page = decodeURIComponent(location.pathname.split('/').pop()) + location.search + location.hash;
  location.replace('stage.html?w=' + w + '&h=' + h + '&p=' + encodeURIComponent(page));
})();
