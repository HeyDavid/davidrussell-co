/* The signature inks itself in along its pen strokes.
   [data-sig="header"]: once per visit, on the first page (a tiny inline script marks it .pre before paint).
   [data-sig="view"]: when it first scrolls into view, if it started below the fold.
   The drawn signature stays as the final state (no swap back to the still image, so nothing flickers at the end).
   The ink takes the colour of --sig, so it follows the page's palette. */
(function () {
  var d = document.documentElement;
  var sigs = [].slice.call(document.querySelectorAll("[data-sig]"));
  if (!sigs.length) return;
  var ok = d.classList.contains("motion") && window.fetch && window.Promise && "animate" in Element.prototype && "IntersectionObserver" in window;
  function settle(el) { el.classList.remove("pre"); el.classList.add("done"); }
  if (!ok) { sigs.forEach(settle); return; }

  var data = null;
  function load() {
    if (data) return data;
    data = fetch("/assets/signature-ink.json").then(function (r) { return r.json(); }).then(function (j) {
      return Promise.all(j.strokes.map(function (s) { var i = new Image(); i.src = s.src; return i.decode ? i.decode().catch(function () {}) : null; })).then(function () { return j; });
    });
    return data;
  }
  var n = 0;
  function ink(el, total) {
    var bail = setTimeout(function () { settle(el); }, 3000);
    load().then(function (j) {
      clearTimeout(bail);
      if (el.classList.contains("done")) return;
      var S = j.strokes, vb = j.vb, id = "dr" + (n++), ns = "http://www.w3.org/2000/svg", m = "", g = "";
      var x0 = vb[0] - 60, y0 = vb[1] - 60, w0 = vb[2] + 120, h0 = vb[3] + 120;
      S.forEach(function (s, i) {
        m += '<mask id="' + id + "m" + i + '" maskUnits="userSpaceOnUse" x="' + x0 + '" y="' + y0 + '" width="' + w0 + '" height="' + h0 + '"><path d="' + s.d + '" fill="none" stroke="#fff" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/></mask>';
        g += '<image href="' + s.src + '" x="' + s.x + '" y="' + s.y + '" width="' + s.w + '" height="' + s.h + '" preserveAspectRatio="none" mask="url(#' + id + "m" + i + ')"/>';
      });
      var f = '<filter id="' + id + 't" filterUnits="userSpaceOnUse" x="' + x0 + '" y="' + y0 + '" width="' + w0 + '" height="' + h0 + '" color-interpolation-filters="sRGB"><feFlood class="sig-flood"/><feComposite in2="SourceGraphic" operator="in"/></filter>';
      var svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", vb.join(" "));
      svg.setAttribute("class", "sig-ink");
      svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = "<defs>" + f + m + '</defs><g filter="url(#' + id + 't)">' + g + "</g>";
      el.appendChild(svg);
      var gap = 45, sum = 0; S.forEach(function (s) { sum += s.l; });
      var k = (total - S.length * 60 - (S.length - 1) * gap) / sum, t = 120;
      svg.querySelectorAll("mask path").forEach(function (p, i) {
        var s = S[i], L = s.l + 2;
        if (i) { var a = S[i - 1].e; t += gap + Math.sqrt(Math.pow(a[0] - s.s[0], 2) + Math.pow(a[1] - s.s[1], 2)) * 0.02; }
        var dur = s.dot ? 110 : 60 + s.l * k;
        p.style.strokeDasharray = L + " " + (L + 400);
        p.animate([{ strokeDashoffset: L + 90 }, { strokeDashoffset: 0 }], { delay: t, duration: dur, easing: "cubic-bezier(.42,.08,.36,1)", fill: "both" });
        t += dur;
      });
      el.classList.add("inking");
      setTimeout(function () {
        /* finished: drop the masks so the whole signature shows exactly, with no crossfade */
        svg.querySelectorAll("image").forEach(function (im) { im.removeAttribute("mask"); });
        el.classList.remove("inking");
        settle(el);
      }, t + 40);
    }).catch(function () { clearTimeout(bail); settle(el); });
  }

  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); ink(e.target, 2300); } });
  }, { threshold: 0.6 });

  sigs.forEach(function (el) {
    if (el.dataset.sig === "header") {
      if (el.classList.contains("pre")) ink(el, 2500); else settle(el);
    } else if (el.getBoundingClientRect().top > innerHeight) {
      el.classList.add("pre"); io.observe(el);
    } else settle(el);
  });
})();
