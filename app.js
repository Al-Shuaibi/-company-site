(function () {
  "use strict";
  var S = window.SITE;
  var root = document.documentElement;
  var LANG = root.lang === "en" ? "en" : "ar";
  var T = S.i18n[LANG];
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(sel, scope) { return (scope || document).querySelector(sel); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }
  function L(o) { return o == null ? "" : (typeof o === "string" ? o : (o[LANG] != null ? o[LANG] : o.ar)); }
  function t(k) { return T[k] != null ? T[k] : ""; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function waLink(text) { return "https://wa.me/" + S.contact.whatsapp + (text ? "?text=" + encodeURIComponent(text) : ""); }
  // Paths in content.js are relative to the site root; pages live at / and /en/
  function asset(p) { return /^(https?:)?\//.test(p) ? p : "/" + p; }
  var PRE = !!window.__PRERENDER;  // pre-rendering the static HTML: draw the content only, bind nothing
  var HOME = LANG === "en" ? "/en/" : "/";
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // ---------- Text ----------
  function applyText() {
    var brand = L(S.brand.name);
    document.title = t("title").replace("{brand}", brand);
    $$("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    $$("[data-i18n-aria]").forEach(function (el) { el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria"))); });
    $$("[data-i18n-ph]").forEach(function (el) { el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph"))); });
    $$(".js-brand").forEach(function (el) { el.textContent = brand; });
    $$(".js-brand-short").forEach(function (el) { el.textContent = L(S.brand.short || S.brand.name); });
    $$(".js-tagline").forEach(function (el) { el.textContent = L(S.brand.tagline); });
    $(".brand").setAttribute("aria-label", brand);
    $(".nav").setAttribute("aria-label", t("menu"));
    $(".founder-photo").alt = t("founder_name");

    // Each language has its own page (/ and /en/), so search engines can read both
    $$("#lang-btn, #foot-lang").forEach(function (a) { a.href = LANG === "en" ? "/" : "/en/"; a.setAttribute("lang", LANG === "en" ? "ar" : "en"); a.setAttribute("hreflang", LANG === "en" ? "ar" : "en"); });
    $$(".js-privacy").forEach(function (a) { a.href = LANG === "en" ? "/en/privacy.html" : "/privacy.html"; });
    setMeta('meta[name="description"]', t("meta_desc"));
    setMeta('meta[property="og:description"]', t("og_desc"));
    setMeta('meta[property="og:title"]', document.title);
    setMeta('meta[property="og:site_name"]', brand);
    setMeta('meta[property="og:image:alt"]', brand + ": " + L(S.brand.tagline));
    setMeta('meta[property="og:locale"]', LANG === "en" ? "en_US" : "ar_SA");
    setMeta('meta[property="og:locale:alternate"]', LANG === "en" ? "ar_SA" : "en_US");
    setMeta('meta[property="og:url"]', S.site + HOME);
    var canon = $('link[rel="canonical"]'); if (canon) canon.href = S.site + HOME;

    var c = S.contact;
    $$(".js-wa").forEach(function (a) { a.href = waLink(a.getAttribute("data-wa") ? t(a.getAttribute("data-wa")) : t("wa_hello")); });
    $$(".js-phone").forEach(function (a) { a.textContent = c.phoneDisplay; });
    $$(".js-city").forEach(function (el) { el.textContent = L(c.city); });
    $$(".js-address").forEach(function (el) { el.textContent = L(c.address); });
    if (c.bookingUrl) $("#booking-url").href = c.bookingUrl;
    // Copyright years: from the start year in content.js to the current year
    var now = new Date().getFullYear(), since = +S.since || now;
    $("#year").textContent = since < now ? since + "\u2013" + now : String(now);
    var legal = c.legal ? L(c.legal) : "";
    $("#foot-legal").hidden = !legal; $("#foot-legal").textContent = legal;
  }

  function setMeta(sel, val) { var m = $(sel); if (m && val) m.setAttribute("content", val); }

  // ---------- Structured data for search engines and AI assistants ----------
  function renderLd() {
    var c = S.contact, url = S.site + HOME, brand = L(S.brand.name);
    var org = {
      "@type": ["Organization", "ProfessionalService"], "@id": S.site + "/#org", name: brand,
      alternateName: [S.brand.name.ar, S.brand.name.en].filter(function (x) { return x !== brand; }),
      url: url, logo: S.site + "/apple-touch-icon.png", image: S.site + "/assets/og.jpg",
      description: t("meta_desc"), slogan: L(S.brand.tagline),
      telephone: c.phoneDisplay.replace(/\s/g, ""),
      address: { "@type": "PostalAddress", streetAddress: L(c.district), addressLocality: L(c.city), addressRegion: LANG === "en" ? "Riyadh Province" : "منطقة الرياض", addressCountry: "SA" },
      areaServed: { "@type": "Country", name: LANG === "en" ? "Saudi Arabia" : "المملكة العربية السعودية" },
      knowsLanguage: ["ar", "en"], foundingDate: String(S.since),
      contactPoint: { "@type": "ContactPoint", telephone: c.phoneDisplay.replace(/\s/g, ""), contactType: "customer service", availableLanguage: ["Arabic", "English"] },
      hasOfferCatalog: { "@type": "OfferCatalog", name: t("svc_title"), itemListElement: S.services.map(function (s) {
        return { "@type": "Offer", itemOffered: { "@type": "Service", name: L(s.title), description: L(s.desc) } };
      }) }
    };
    var site = { "@type": "WebSite", "@id": S.site + "/#site", url: url, name: brand, inLanguage: LANG, publisher: { "@id": S.site + "/#org" } };
    var faq = { "@type": "FAQPage", "@id": url + "#faq", inLanguage: LANG, mainEntity: S.faq.map(function (f) {
      return { "@type": "Question", name: L(f.q), acceptedAnswer: { "@type": "Answer", text: L(f.a) } };
    }) };
    var work = { "@type": "ItemList", "@id": url + "#work", name: t("work_title"), itemListElement: S.work.map(function (w, i) {
      return { "@type": "ListItem", position: i + 1, item: { "@type": "CreativeWork", name: L(w.title), description: L(w.text), creator: { "@id": S.site + "/#org" } } };
    }) };
    var el = $("#ld-json");
    if (el) el.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": [org, site, faq, work] });
  }

  // ---------- Sections ----------
  function renderProof() {
    $("#proof").innerHTML = S.proof.map(function (p) {
      return "<div><dt>" + esc(L(p.value)) + "</dt><dd>" + esc(L(p.text)) + "</dd></div>";
    }).join("");
  }

  function renderSituations() {
    var head = '<div class="sit-row sit-head" role="row"><span role="columnheader">' + esc(t("sit_now")) + '</span><span role="columnheader">' + esc(t("sit_after")) + "</span></div>";
    $("#sit").innerHTML = head + S.situations.map(function (s) {
      return '<div class="sit-row" role="row">' +
        '<p class="sit-now" role="cell"><span class="sit-label">' + esc(t("sit_now")) + "</span>" + esc(L(s.now)) + "</p>" +
        '<p class="sit-after" role="cell"><span class="sit-label">' + esc(t("sit_after")) + "</span>" + esc(L(s.after)) + "</p></div>";
    }).join("");
  }

  var SVC_ICONS = {
    system: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9h17M9 9v11"/>',
    dash: '<path d="M4 19.5h16"/><path d="M7 16v-4M11.5 16V7.5M16 16v-6"/>',
    agent: '<rect x="5" y="7.5" width="14" height="11" rx="3.5"/><path d="M12 4v3.5M9.5 12.5h.01M14.5 12.5h.01M9.5 15.5h5"/>',
    flow: '<circle cx="6" cy="7" r="2.5"/><circle cx="18" cy="7" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8.3 8.2 10.8 16M15.7 8.2 13.2 16M8.5 7h7"/>',
    study: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M14.5 3.5V8h4M9 12h6.5M9 16h4"/>'
  };
  var I_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  // A redacted study outline: generic part names only, the content is never published.
  function studySheet() {
    var v = ((S.visuals && S.visuals[LANG]) || {}).study;
    if (!v) return "";
    var widths = [82, 64, 91, 57, 73, 88, 69, 49, 78, 86, 60, 71];
    return '<div class="sheet"><p class="sheet-top"><b>' + esc(v.title) + '</b><span class="sheet-stamp">' + esc(v.stamp) + "</span></p>" +
      '<ol class="sheet-rows">' + v.rows.map(function (r, i) {
        return '<li><span class="sheet-n" aria-hidden="true">' + (i < 9 ? "0" : "") + (i + 1) + "</span><span>" + esc(r) + '</span><i aria-hidden="true" style="width:' + widths[i % widths.length] + '%"></i></li>';
      }).join("") + "</ol>" +
      '<dl class="sheet-foot">' + v.foot.map(function (f) { return '<div><dt>' + esc(f[1]) + '</dt><dd dir="ltr">' + esc(f[0]) + "</dd></div>"; }).join("") + "</dl>" +
      '<p class="sheet-hidden">' + esc(v.hidden) + "</p></div>";
  }
  function renderServices() {
    $("#svc").innerHTML = S.services.map(function (s, i) {
      return '<article class="svc-card" id="svc-' + s.id + '"><div class="svc-top"><span class="svc-ico" aria-hidden="true"><svg viewBox="0 0 24 24">' + (SVC_ICONS[s.visual] || "") + '</svg></span><span class="svc-n" aria-hidden="true">0' + (i + 1) + "</span></div>" +
        "<h3>" + esc(L(s.title)) + '</h3><p class="svc-desc">' + esc(L(s.desc)) + "</p>" +
        '<ul class="svc-list" aria-label="' + esc(t("svc_deliver")) + '">' + L(s.deliver).map(function (d) { return "<li>" + I_CHECK + "<span>" + esc(d) + "</span></li>"; }).join("") + "</ul>" +
        '<div class="svc-foot">' + (s.quote ? '<p class="svc-quote">' + esc(L(s.quote)) + "</p>" : "") +
        (s.visual ? '<button class="svc-more" type="button" data-visual="' + s.visual + '" data-title="' + esc(L(s.title)) + '"><span>' + esc(t("svc_more")) + '</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h13M12 6l6 6-6 6"/></svg></button>' : "") +
        "</div></article>";
    }).join("");
  }
  // One dialog shows the illustration of whichever service was opened
  function bindServices() {
    var dlg = document.createElement("dialog");
    dlg.className = "svc-dlg";
    dlg.innerHTML = '<div class="svc-dlg-in"><button type="button" class="lb-btn svc-dlg-x" aria-label="' + esc(t("gal_close")) + '">' + I_CLOSE + '</button><h3 class="svc-dlg-t"></h3><div class="svc-dlg-body"></div></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener("click", function (e) { if (e.target === dlg || e.target.closest(".svc-dlg-x")) dlg.close(); });
    dlg.addEventListener("close", function () { root.classList.remove("lb-on"); });
    $("#svc").addEventListener("click", function (e) {
      var b = e.target.closest(".svc-more"); if (!b) return;
      dlg.querySelector(".svc-dlg-t").textContent = b.getAttribute("data-title");
      dlg.querySelector(".svc-dlg-body").innerHTML = svcVisual(b.getAttribute("data-visual"), b.getAttribute("data-title"));
      dlg.showModal(); root.classList.add("lb-on");
    });
  }

  // ---------- Service illustrations ----------
  // Small, theme-aware mock screens that show what each service looks like in use. Labels come from S.visuals.
  function svcVisual(kind, title) {
    var V = (S.visuals && S.visuals[LANG]) || {}, v = V[kind] || {}, body = "";
    function li(arr, fn) { return (arr || []).map(fn).join(""); }
    if (kind === "study") return studySheet();
    if (kind === "system") {
      body = '<div class="mk-sys"><ul class="mk-side">' + li(v.menu, function (m, i) { return '<li class="' + (i === 2 ? "on" : "") + '">' + esc(m) + "</li>"; }) + "</ul>" +
        '<div class="mk-main"><p class="mk-h">' + esc(v.head) + '</p><div class="mk-table"><div class="mk-tr mk-th">' + li(v.cols, function (c) { return "<span>" + esc(c) + "</span>"; }) + "</div>" +
        li(v.rows, function (r) { return '<div class="mk-tr"><span class="mk-num">' + esc(r[0]) + "</span><span>" + esc(r[1]) + '</span><span><i class="mk-st mk-st-' + r[2] + '">' + esc((v.st || {})[r[2]]) + "</i></span></div>"; }) +
        '</div><p class="mk-role">' + esc(v.role) + "</p></div></div>";
    } else if (kind === "dash") {
      var hs = [38, 52, 46, 68, 60, 84];
      body = '<div class="mk-dash"><div class="mk-kpis">' + li(v.kpis, function (k, i) {
          return '<div class="mk-kpi' + (i === 2 ? " warn" : "") + '"><span>' + esc(k[0]) + "</span><b>" + esc(k[1]) + "</b>" + (k[2] ? "<em>" + esc(k[2]) + "</em>" : (i === 1 ? '<i class="mk-meter"><i style="width:72%"></i></i>' : "")) + "</div>";
        }) + '</div><div class="mk-chart"><p class="mk-h">' + esc(v.chart) + '</p><div class="mk-bars">' + li(v.months, function (m, i) {
          return '<div class="mk-col"><i style="height:' + hs[i] + '%"' + (i === hs.length - 1 ? ' class="last"' : "") + "></i><span>" + esc(m) + "</span></div>";
        }) + '</div></div><p class="mk-alert">' + esc(v.alert) + "</p></div>";
    } else if (kind === "agent") {
      body = '<div class="mk-agent"><div class="mk-file"><b>PDF</b><span><strong dir="auto">' + esc(v.input) + "</strong><small>" + esc(v.inSub) + "</small></span></div>" +
        '<div class="mk-step"><i></i><span class="mk-bot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l1.6 3.9 3.9 1.6-3.9 1.6L8 12.5 6.4 8.6 2.5 7l3.9-1.6z"/></svg>' + esc(v.agent) + "</span><i></i></div>" +
        '<div class="mk-out"><dl>' + li(v.fields, function (f) { return "<div><dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd></div>"; }) + "</dl>" +
        '<div class="mk-review"><span>' + esc(v.review) + '</span><b class="mk-btn">' + esc(v.approve) + '</b><b class="mk-btn mk-btn-line">' + esc(v.edit) + "</b></div></div></div>";
    } else if (kind === "flow") {
      var tl = v.tools || [];
      function tool(x, i) { return '<span class="mk-tool mk-tool-' + i + '">' + esc(x) + "</span>"; }
      body = '<div class="mk-flow"><div class="mk-net"><div class="mk-tools">' + tool(tl[0] || "", 0) + tool(tl[1] || "", 1) + "</div>" +
        '<span class="mk-hub"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h8.5l-2-2M13 10.5H4.5l2 2"/></svg>' + esc(v.hub) + "</span>" +
        '<div class="mk-tools">' + tool(tl[2] || "", 2) + tool(tl[3] || "", 3) + '</div></div><ul class="mk-log">' + li(v.log, function (l) {
          return '<li><i aria-hidden="true"></i><span><b>' + esc(l[0]) + "</b> " + (LANG === "en" ? "\u2192" : "\u2190") + " " + esc(l[1]) + '</span><time>' + esc(l[2]) + "</time></li>";
        }) + "</ul></div>";
    }
    var bar = '<div class="mk-bar"><i></i><i></i><i></i><span>' + esc(v.title || title) + "</span>" + (v.live ? '<em class="mk-live">' + esc(v.live) + "</em>" : "") + "</div>";
    return '<figure class="svc-visual" role="img" aria-label="' + esc(title + ": " + t("svc_vis_note")) + '"><div class="mk mk-' + kind + '-wrap" aria-hidden="true">' + bar + body + "</div>" +
      '<figcaption aria-hidden="true">' + esc(t("svc_vis_note")) + "</figcaption></figure>";
  }

  var I_PLAY = '<svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var I_PAUSE = '<svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
  var TRACKS = {};
  function playersHTML(w) {
    return '<div class="players">' + w.audio.map(function (tr, i) {
      var key = w.id + ":" + i; TRACKS[key] = { src: asset(tr.src), title: tr.title };
      return '<div class="player" data-track="' + key + '"><button class="p-btn" type="button">' + I_PLAY + I_PAUSE +
        '</button><div class="p-info"><span class="p-title">' + esc(L(tr.title)) + '</span><span class="p-bar"><b></b></span></div><span class="p-time">0:00</span></div>';
    }).join("") + "</div>";
  }

  // ---------- Project galleries ----------
  // shots: [{src, w, h, alt}]. The first is the main image; each has a small copy named "-t.webp" for the thumbnail row.
  var GAL = {};
  function shotsOf(item) {
    var list = item.shots || (item.img ? [{ src: item.img, alt: item.alt, w: 1400, h: 760 }] : []);
    return list.map(function (x) { return { src: asset(x.src), w: x.w, h: x.h, fit: x.fit, alt: x.alt }; });
  }
  function thumbSrc(x) { return x.src.replace(/\.webp$/, "-t.webp"); }
  // full = caption and thumbnails under the image (featured panels); otherwise a small count badge on the image.
  var I_ZOOM = '<svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  var I_PICS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="14" height="13" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h11"/></svg>';
  function galleryHTML(item, cls, full) {
    var shots = shotsOf(item);
    if (!shots.length) return "";
    GAL[item.id] = shots;
    var first = shots[0], many = shots.length > 1;
    var size = first.w ? ' width="' + first.w + '" height="' + first.h + '"' : "";
    var badge = many && !full ? '<span class="gal-count" aria-hidden="true">' + I_PICS + shots.length + "</span>" : "";
    var html = '<figure class="gal ' + cls + '" data-gal="' + esc(item.id) + '" data-i="0">' +
      '<button class="gal-main" type="button" aria-label="' + esc(t("gal_open") + ": " + L(first.alt) + (badge ? " (1 / " + shots.length + ")" : "")) + '"><img src="' + esc(first.src) + '" alt="' + esc(L(first.alt)) + '"' + (first.fit === "contain" ? ' class="fit-contain"' : "") + ' loading="lazy" decoding="async"' + size + ">" + badge + '<span class="gal-zoom" aria-hidden="true">' + I_ZOOM + "</span></button>";
    if (many && full) {
      html += '<figcaption class="gal-cap"><span>' + esc(L(first.alt)) + "</span><small>1 / " + shots.length + "</small></figcaption>" +
        '<div class="gal-thumbs" role="group" aria-label="' + esc(t("gal_pick")) + '">' + shots.map(function (x, i) {
          return '<button type="button" class="gal-thumb" data-i="' + i + '" aria-pressed="' + (i === 0) + '" aria-label="' + esc(L(x.alt)) + '"><img src="' + esc(thumbSrc(x)) + '" alt="" loading="lazy" decoding="async"></button>';
        }).join("") + "</div>";
    }
    return html + "</figure>";
  }
  function galSelect(fig, i) {
    var shots = GAL[fig.getAttribute("data-gal")], x = shots[i];
    if (!x) return;
    fig.setAttribute("data-i", i);
    var img = fig.querySelector(".gal-main img");
    img.src = x.src; img.alt = L(x.alt);
    img.classList.toggle("fit-contain", x.fit === "contain");
    if (x.w) { img.width = x.w; img.height = x.h; }
    fig.querySelector(".gal-main").setAttribute("aria-label", t("gal_open") + ": " + L(x.alt));
    var cap = fig.querySelector(".gal-cap");
    if (cap) { cap.querySelector("span").textContent = L(x.alt); cap.querySelector("small").textContent = (i + 1) + " / " + shots.length; }
    $$(".gal-thumb", fig).forEach(function (b, j) { b.setAttribute("aria-pressed", String(j === i)); });
  }

  // Full-size viewer: one dialog for every gallery. Arrow keys follow the reading direction.
  var lb, lbShots = [], lbI = 0;
  var I_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var I_CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  function lbShow(i) {
    lbI = (i + lbShots.length) % lbShots.length;
    var x = lbShots[lbI], img = lb.querySelector(".lb-img");
    img.src = x.src; img.alt = L(x.alt);
    lb.querySelector(".lb-cap span").textContent = L(x.alt);
    lb.querySelector(".lb-cap small").textContent = lbShots.length > 1 ? (lbI + 1) + " / " + lbShots.length : "";
  }
  function lbOpen(id, i) {
    lbShots = GAL[id] || [];
    if (!lbShots.length) return;
    lb.classList.toggle("lb-single", lbShots.length < 2);
    lbShow(i);
    if (lb.showModal) lb.showModal(); else lb.setAttribute("open", "");
    root.classList.add("lb-on");
  }
  function lbClose() { if (lb.close) lb.close(); else lb.removeAttribute("open"); }
  function bindGalleries() {
    lb = document.createElement("dialog");
    lb.className = "lb";
    lb.setAttribute("aria-label", t("gal_open"));
    lb.innerHTML = '<figure class="lb-fig"><img class="lb-img" alt=""><figcaption class="lb-cap"><span></span><small></small></figcaption></figure>' +
      '<button type="button" class="lb-btn lb-close" aria-label="' + esc(t("gal_close")) + '">' + I_CLOSE + "</button>" +
      '<button type="button" class="lb-btn lb-prev" aria-label="' + esc(t("gal_prev")) + '">' + I_CHEV + "</button>" +
      '<button type="button" class="lb-btn lb-next" aria-label="' + esc(t("gal_next")) + '">' + I_CHEV + "</button>";
    document.body.appendChild(lb);
    lb.addEventListener("close", function () { root.classList.remove("lb-on"); });
    lb.addEventListener("click", function (e) {
      if (e.target === lb || e.target.closest(".lb-close")) lbClose();
      else if (e.target.closest(".lb-prev")) lbShow(lbI - 1);
      else if (e.target.closest(".lb-next")) lbShow(lbI + 1);
    });
    lb.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      var forward = (e.key === "ArrowLeft") === (LANG === "ar");
      lbShow(lbI + (forward ? 1 : -1)); e.preventDefault();
    });
    document.addEventListener("click", function (e) {
      var th = e.target.closest(".gal-thumb");
      if (th) { galSelect(th.closest(".gal"), +th.getAttribute("data-i")); return; }
      var main = e.target.closest(".gal-main");
      if (main) { var fig = main.closest(".gal"); lbOpen(fig.getAttribute("data-gal"), +fig.getAttribute("data-i")); }
    });
  }

  function caseHead(w) {
    return '<p class="case-client">' + esc(L(w.client)) + "</p>" + (w.about ? '<p class="case-about">' + esc(L(w.about)) + "</p>" : "") +
      "<h3>" + esc(L(w.title)) + '</h3><p class="case-result">' + esc(L(w.result)) + "</p>";
  }
  function pointsHTML(o) {
    var pts = L(o.points) || [];
    return pts.length ? '<ul class="build-points">' + pts.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "";
  }
  function privateNote(o) { return o.private ? '<p class="case-private">' + esc(t("work_private")) + "</p>" : ""; }

  function renderWork() {
    $("#work-list").innerHTML = S.work.map(function (w) {
      var out = w.link && w.link.href.charAt(0) !== "#" ? ' target="_blank" rel="noopener"' : "";
      var link = w.link ? '<a class="case-link" href="' + esc(w.link.href) + '"' + out + ">" + esc(t(w.link.label)) + "</a>" : "";
      if (w.audio) {
        return '<article class="case case-audio" id="case-' + w.id + '"><div class="case-listen"><p class="case-listen-h">' + esc(t("work_listen")) + "</p>" + playersHTML(w) + "</div>" +
          '<div class="case-copy">' + caseHead(w) + '<p class="case-text">' + esc(L(w.text)) + "</p>" + link + "</div></article>";
      }
      if (w.sheet) {
        return '<article class="case case-feature" id="case-' + w.id + '">' + studySheet() +
          '<div class="case-copy">' + caseHead(w) + '<p class="case-text">' + esc(L(w.text)) + "</p>" + pointsHTML(w) +
          '<p class="case-private">' + esc(L(w.note)) + "</p>" + link + "</div></article>";
      }
      if (w.feature) {
        return '<article class="case case-feature" id="case-' + w.id + '">' + galleryHTML(w, "case-gal", true) +
          '<div class="case-copy">' + caseHead(w) + '<p class="case-text">' + esc(L(w.text)) + "</p>" + pointsHTML(w) + privateNote(w) + link + "</div></article>";
      }
      if (!shotsOf(w).length) {
        return '<article class="case case-wide" id="case-' + w.id + '"><div class="case-head">' + caseHead(w) +
          '</div><div class="case-body"><p class="case-text">' + esc(L(w.text)) + "</p>" + link + "</div></article>";
      }
      return '<article class="case" id="case-' + w.id + '">' + galleryHTML(w, "case-gal") + caseHead(w) +
        '<p class="case-text">' + esc(L(w.text)) + "</p>" + privateNote(w) + link + "</article>";
    }).join("");
  }

  // In development: projects with a screenshot get a featured panel; early-stage ones get compact cards in a row
  function renderBuilding() {
    var list = S.building || [];
    $(".building").hidden = !list.length;
    function isFuture(b) { return b.status === "future" || b.status === "study"; }
    function tag(b) { return '<span class="pill' + (isFuture(b) ? " pill-study" : "") + '">' + esc(t(isFuture(b) ? "build_tag_study" : "build_tag")) + "</span>"; }
    function steps(b) {
      return '<ol class="build-steps">' + (L(b.steps) || []).map(function (x, i) {
        return '<li class="' + (i === 0 ? "is-now" : "") + '"><b>' + esc(t(i === 0 ? "build_now" : "build_next")) + "</b><span>" + esc(x) + "</span></li>";
      }).join("") + "</ol>";
    }
    function link(b) { return b.link ? '<a class="case-link" href="' + esc(b.link.href) + '" target="_blank" rel="noopener">' + esc(t(b.link.label)) + "</a>" : ""; }
    function hasShots(b) { return shotsOf(b).length > 0; }
    function progress(b) {
      if (b.progress == null) return "";
      return '<div class="build-prog"><p><span>' + esc(t("build_progress")) + '</span><b dir="ltr">' + b.progress + '%</b></p><span class="build-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + b.progress + '" aria-label="' + esc(t("build_progress")) + '"><i style="width:' + b.progress + '%"></i></span></div>';
    }
    var featured = list.filter(hasShots).map(function (b) {
      return '<article class="build" id="build-' + b.id + '">' + galleryHTML(b, "build-gal", true) +
        '<div class="build-copy"><p class="build-meta">' + tag(b) + "<span>" + esc(L(b.client)) + "</span></p>" +
        "<h4>" + esc(L(b.title)) + '</h4><p class="case-result">' + esc(L(b.result)) + '</p><p class="case-text">' + esc(L(b.text)) + "</p>" +
        pointsHTML(b) + progress(b) + steps(b) + privateNote(b) + link(b) + "</div></article>";
    }).join("");
    var compact = list.filter(function (b) { return !hasShots(b); }).map(function (b) {
      var tags = L(b.tags) || [];
      return '<article class="build-mini" id="build-' + b.id + '"><p class="build-meta">' + tag(b) + "<span>" + esc(L(b.client)) + "</span></p>" +
        "<h4>" + esc(L(b.title)) + '</h4><p class="case-text">' + esc(L(b.text)) + "</p>" +
        (tags.length ? '<ul class="build-tags">' + tags.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") +
        steps(b) + link(b) + "</article>";
    }).join("");
    $("#build-list").innerHTML = featured + (compact ? '<div class="build-future"><p class="build-future-h"><b>' + esc(t("build_future")) + "</b><span>" + esc(t("build_future_lead")) + '</span></p><div class="build-row">' + compact + "</div></div>" : "");
  }


  // ---------- Journey map (how we work) ----------
  // Desktop: phases on top, a numbered track with sign-off gates, then one row per lane (what we do / your part / what you receive).
  // Narrow screens: the same stages as a vertical timeline.
  var I_CYCLE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 6.2A5.2 5.2 0 0 0 3.6 4.6M3 9.8a5.2 5.2 0 0 0 9.4 1.6"/><path d="M3.3 2.2v2.6h2.6M12.7 13.8v-2.6h-2.6"/></svg>';
  function phaseName(i) { return t("j_phase") + " " + (t("j_phase_n")[i] || (i + 1)); }

  function renderJourney() {
    var J = S.journey, P = S.phases;
    var phases = '<div class="j-phases" aria-hidden="true">' + P.map(function (p, i) {
      var span = J.filter(function (s) { return s.phase === i; }).length;
      return '<div class="j-phase" style="grid-column: span ' + span + '"><b>' + esc(L(p)) + "</b><small>" + esc(phaseName(i)) + "</small></div>";
    }).join("") + "</div>";
    var lanes = '<div class="j-lanehead" aria-hidden="true"><span></span><span></span><span>' + esc(t("j_we")) + "</span><span>" +
      esc(t("j_you")) + "</span><span>" + esc(t("j_get")) + "</span><span>" + esc(t("j_gate")) + "</span></div>";

    var prev = -1;
    var items = J.map(function (s, i) {
      var first = s.phase !== prev; prev = s.phase;
      var ptag = first ? '<p class="j-ptag"><b>' + esc(L(P[s.phase])) + "</b><span>" + esc(phaseName(s.phase)) + "</span></p>" : "";
      var track = '<div class="j-track" aria-hidden="true"><span class="j-num">' + (i + 1) + "</span>" +
        (s.loop ? '<span class="j-loop"><span>' + esc(t("j_loop")) + "</span></span>" : "") +
        (s.gate ? '<span class="j-diamond j-diamond-track"></span>' : "") +
        (s.ongoing ? '<span class="j-ongoing">' + I_CYCLE + esc(t("j_ongoing")) + "</span>" : "") + "</div>";
      var tag = s.loop ? '<p class="j-mtag j-mtag-loop">' + I_CYCLE + esc(t("j_loop")) + "</p>" :
        s.ongoing ? '<p class="j-mtag">' + I_CYCLE + esc(t("j_ongoing")) + "</p>" : "";
      function cell(cls, key, val) {
        return '<div class="j-cell ' + cls + '"><span class="j-lab">' + esc(t(key)) + "</span><p>" + esc(L(val)) + "</p></div>";
      }
      var gate = s.gate ? '<p class="j-gate"><span class="j-diamond" aria-hidden="true"></span><span><b>' + esc(t("j_gate")) + "</b>" + esc(L(s.gate)) + "</span></p>" :
        '<span class="j-gate j-gate-empty" aria-hidden="true"></span>';
      return '<li class="j-stage' + (first ? " j-first" : "") + '" id="j-stage-' + i + '">' + ptag + track +
        '<h3><span class="sr-only">' + esc(t("j_stage")) + " " + (i + 1) + ": </span>" + esc(L(s.title)) + "</h3>" + tag +
        cell("j-we", "j_we", s.we) + cell("j-you", "j_you", s.you) + cell("j-get", "j_get", s.get) +
        // Phones only: the stage shows what you receive; what we do and your part open on demand
        '<button class="j-more" type="button" aria-expanded="false" aria-controls="j-stage-' + i + '"><span>' + esc(t("j_more")) + '</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>' +
        gate + "</li>";
    }).join("");
    $("#journey").innerHTML = phases + lanes + '<ol class="j-stages">' + items + "</ol>";
    $("#journey").addEventListener("click", function (e) {
      var b = e.target.closest(".j-more"); if (!b) return;
      var li = b.closest(".j-stage"), open = !li.classList.contains("is-open");
      li.classList.toggle("is-open", open); b.setAttribute("aria-expanded", String(open));
    });

    $("#eng").innerHTML = S.engagements.map(function (e) {
      return '<div class="eng-item"><h4>' + esc(L(e.title)) + '</h4><span class="eng-terms">' + esc(L(e.terms)) + "</span><p>" + esc(L(e.text)) + "</p></div>";
    }).join("");
  }

  function renderFaq() {
    $("#faq-list").innerHTML = S.faq.map(function (f) {
      return "<details><summary>" + esc(L(f.q)) + "</summary><p>" + esc(L(f.a)) + "</p></details>";
    }).join("");
    // Ask an AI assistant about us, with the question already written
    var q = encodeURIComponent(t("ask_q"));
    var ai = [["ChatGPT", "https://chatgpt.com/?q=" + q], ["Claude", "https://claude.ai/new?q=" + q], ["Perplexity", "https://www.perplexity.ai/search?q=" + q], ["Google AI", "https://www.google.com/search?udm=50&q=" + q]];
    $("#ask-links").innerHTML = ai.map(function (a) { return '<a class="ask-link" href="' + a[1] + '" target="_blank" rel="noopener">' + a[0] + "</a>"; }).join("");
  }
  function renderFooter() {
    $("#foot-svc").innerHTML = S.services.map(function (s) { return '<li><a href="#svc-' + s.id + '">' + esc(L(s.title)) + "</a></li>"; }).join("") +
      '<li><a href="#try">' + esc(t("need_agent")) + "</a></li>";
  }

  // ---------- System map (hero) ----------
  // Scattered inputs (dashed, tilted) flow into one system (the hub lists what it does), which produces ready outputs.
  var NS = "http://www.w3.org/2000/svg";
  var mapMode = null;
  var ICONS = {
    chat: ["M8 1.9a6.1 6.1 0 0 0-5.3 9.1L1.9 14.1l3.2-.8A6.1 6.1 0 1 0 8 1.9Z"],
    sheet: ["M2.5 2.5h11v11h-11Z", "M2.5 6.2h11", "M2.5 9.8h11", "M6.2 2.5v11"],
    receipt: ["M3.5 1.8h9v12.4l-1.5-1-1.5 1-1.5-1-1.5 1-1.5-1-1.5 1Z", "M6 5.2h4", "M6 7.8h4", "M6 10.4h2.4"],
    mail: ["M2 3.5h12v9H2Z", "M2.4 4 8 8.4 13.6 4"],
    bars: ["M2.5 13.5h11", "M4.8 11V8.2", "M8 11V4.8", "M11.2 11V6.6"],
    doc: ["M4 1.6h5.4l3 3v9.8H4Z", "M9.2 1.8v3h3", "M6 9.6l1.6 1.6 2.8-3"],
    bell: ["M8 2.2a3.9 3.9 0 0 0-3.9 3.9v2.8L2.6 11.4h10.8L11.9 8.9V6.1A3.9 3.9 0 0 0 8 2.2Z", "M6.5 13.4a1.5 1.5 0 0 0 3 0"]
  };
  var ICON_IN = ["chat", "sheet", "receipt", "mail"], ICON_OUT = ["bars", "doc", "bell"];

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function chip(parent, cls, label, icon, s) {
    var g = el("g", { "class": cls }, parent);
    var r = el("rect", { rx: s.r, ry: s.r, height: s.h }, g);
    var ig = el("g", { "class": "m-ico" }, g);
    (ICONS[icon] || []).forEach(function (d) { el("path", { d: d }, ig); });
    if (icon === "bell") el("circle", { cx: 12.4, cy: 3.6, r: 2.3, "class": "m-ico-dot" }, ig);
    var tx = el("text", { "class": "m-text", "font-size": s.f, "text-anchor": "middle", "dominant-baseline": "central" }, g);
    tx.textContent = label;
    var tw = Math.ceil(tx.getComputedTextLength());
    var w = s.pad * 2 + s.ico + s.gap + tw;
    r.setAttribute("width", w);
    return { g: g, r: r, tx: tx, ig: ig, tw: tw, w: w, h: s.h, s: s };
  }
  // The icon sits at the reading start of the chip, the label after it
  function place(c, cx, cy, rtl) {
    var s = c.s, left = cx - c.w / 2, right = cx + c.w / 2;
    c.r.setAttribute("x", left); c.r.setAttribute("y", cy - c.h / 2);
    var ix = rtl ? right - s.pad - s.ico : left + s.pad;
    var tc = rtl ? left + s.pad + c.tw / 2 : right - s.pad - c.tw / 2;
    c.ig.setAttribute("transform", "translate(" + ix + " " + (cy - s.ico / 2) + ") scale(" + (s.ico / 16) + ")");
    c.tx.setAttribute("x", tc); c.tx.setAttribute("y", cy + 1);
    c.cx = cx; c.cy = cy;
  }

  function drawMap() {
    var fig = $("#map"), svg = $("#map-svg");
    var narrow = fig.clientWidth < 440;
    var mode = (narrow ? "n" : "w") + LANG;
    if (mode === mapMode) return;
    mapMode = mode;
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var rtl = root.dir === "rtl";
    svg.setAttribute("direction", rtl ? "rtl" : "ltr");
    var ins = t("map_in"), outs = t("map_out"), core = t("map_core");
    var W = narrow ? 360 : 600;
    var s = narrow ? { h: 34, f: 12.5, pad: 10, ico: 14, gap: 6, r: 1.5 } : { h: 44, f: 16, pad: 15, ico: 18, gap: 9, r: 2 };
    var hs = narrow ? { title: 16, f: 11.5, pad: 14, row: 21, head: 40 } : { title: 21, f: 14.5, pad: 18, row: 27, head: 52 };

    var wires = el("g", {}, svg), dots = el("g", {}, svg), nodes = el("g", {}, svg);

    // Column captions
    var capIn = el("text", { "class": "m-cap", "font-size": narrow ? 12 : 14.5, "dominant-baseline": "central" }, svg);
    capIn.textContent = t("map_cap_in");
    var capOut = el("text", { "class": "m-cap m-cap-out", "font-size": narrow ? 12 : 14.5, "dominant-baseline": "central" }, svg);
    capOut.textContent = t("map_cap_out");

    // Hub: the system, with what it does inside
    var hub = el("g", { "class": "m-hub" }, nodes);
    var ring = el("rect", { "class": "m-hub-ring", rx: 0 }, hub);
    var body = el("rect", { "class": "m-hub-body", rx: 0 }, hub);
    var ht = el("text", { "class": "m-hub-title", "text-anchor": "middle", "dominant-baseline": "central", "font-size": hs.title }, hub);
    ht.textContent = t("map_hub");
    var rule = el("line", { "class": "m-hub-rule" }, hub);
    var rows = core.map(function (label) {
      var ck = el("path", { "class": "m-hub-check", d: "M-3.6 .2-1 2.8 3.8-2.4" }, hub);
      var tx = el("text", { "class": "m-hub-row", "font-size": hs.f, "text-anchor": "start", "dominant-baseline": "central" }, hub);
      tx.textContent = label;
      return { ck: ck, tx: tx, w: tx.getComputedTextLength() };
    });
    var maxRow = Math.max.apply(null, rows.map(function (r) { return r.w; }));
    var hubW = Math.ceil(Math.max(ht.getComputedTextLength() + 48, maxRow + 22 + hs.pad * 2));
    var hubH = hs.head + 8 + core.length * hs.row + 12;

    var inChips = ins.map(function (label, i) { return chip(nodes, "m-chip-in", label, ICON_IN[i], s); });
    var outChips = outs.map(function (label, i) { return chip(nodes, "m-chip-out", label, ICON_OUT[i], s); });

    var paths = [];
    function wire(d, out, delay) {
      var p = el("path", { d: d, "class": "m-wire" + (out ? " m-wire-out" : "") }, wires);
      p.style.setProperty("--delay", delay + "s");
      paths.push({ p: p, out: out });
    }
    // Reading start / end x for a chip hugging the outer edge
    function atStart(c) { return rtl ? W - 6 - c.w / 2 : 6 + c.w / 2; }
    function atEnd(c) { return rtl ? 6 + c.w / 2 : W - 6 - c.w / 2; }
    function innerEdge(c) { return c.cx > W / 2 ? c.cx - c.w / 2 : c.cx + c.w / 2; }

    var hx = W / 2, hy, hubTop, H;

    if (!narrow) {
      // Wide: inputs | hub | outputs, read in the page direction
      // Captions sit just above the first row of chips, so no empty band opens under them
      H = 372;
      hy = 196; hubTop = hy - hubH / 2;
      capIn.setAttribute("x", rtl ? W - 6 : 6); capIn.setAttribute("y", 16); capIn.setAttribute("text-anchor", "start");
      capOut.setAttribute("x", rtl ? 6 : W - 6); capOut.setAttribute("y", 16); capOut.setAttribute("text-anchor", "end");
      inChips.forEach(function (c, i) { place(c, atStart(c), hy + (i - 1.5) * 92, rtl); });
      outChips.forEach(function (c, i) { place(c, atEnd(c), hy + (i - 1) * 108, rtl); });
      inChips.forEach(function (c, i) {
        var sx = innerEdge(c), ex = rtl ? hx + hubW / 2 : hx - hubW / 2, ey = hubTop + 18 + (hubH - 36) * i / (ins.length - 1), mx = (sx + ex) / 2;
        wire("M" + sx + " " + c.cy + " C" + mx + " " + c.cy + " " + mx + " " + ey + " " + ex + " " + ey, false, i * .12);
      });
      outChips.forEach(function (c, i) {
        var sx = rtl ? hx - hubW / 2 : hx + hubW / 2, sy = hubTop + 24 + (hubH - 48) * i / (outs.length - 1), ex = innerEdge(c), mx = (sx + ex) / 2;
        wire("M" + sx + " " + sy + " C" + mx + " " + sy + " " + mx + " " + c.cy + " " + ex + " " + c.cy, true, 1.05 + i * .12);
      });
    } else {
      // Narrow: inputs in two columns on top, the hub in the middle, outputs below
      capIn.setAttribute("x", hx); capIn.setAttribute("y", 12); capIn.setAttribute("text-anchor", "middle");
      inChips.forEach(function (c, i) {
        var row = Math.floor(i / 2);
        place(c, i % 2 === 0 ? atStart(c) : atEnd(c), 48 + row * 50, rtl);
      });
      var rowsBottom = 48 + 50 + s.h / 2;
      hubTop = rowsBottom + 66; hy = hubTop + hubH / 2;
      // Wires leave each chip's inner side into the gap between the columns, run down, then fan into the hub.
      // Upper chips take the lanes nearer the middle so no wire passes behind a chip.
      var rightIn = Math.min.apply(null, inChips.filter(function (c) { return c.cx > hx; }).map(innerEdge));
      var leftIn = Math.max.apply(null, inChips.filter(function (c) { return c.cx < hx; }).map(innerEdge));
      var gx = (leftIn + rightIn) / 2, gw = rightIn - leftIn;
      inChips.forEach(function (c, i) {
        var right = c.cx > hx, row = Math.floor(i / 2), sgn = right ? 1 : -1;
        var lane = gx + sgn * gw * (row === 0 ? .12 : .32);
        var entry = hx + sgn * hubW * (row === 0 ? .1 : .3);
        var sx = innerEdge(c), rr = 8, down = rowsBottom + 14;
        var d = "M" + sx + " " + c.cy + " H" + (lane + sgn * rr) + " Q" + lane + " " + c.cy + " " + lane + " " + (c.cy + rr) +
          " V" + down + " C" + lane + " " + (down + 30) + " " + entry + " " + (hubTop - 30) + " " + entry + " " + hubTop;
        wire(d, false, i * .12);
      });
      var hubBottom = hubTop + hubH, gap = 8;
      var total = outChips.reduce(function (a, c) { return a + c.w; }, 0) + gap * 2;
      var oy = hubBottom + 66, lastY;
      if (total <= W - 12) {
        place(outChips[0], atStart(outChips[0]), oy, rtl);
        place(outChips[1], hx, oy, rtl);
        place(outChips[2], atEnd(outChips[2]), oy, rtl);
        lastY = oy;
      } else {
        place(outChips[0], atStart(outChips[0]), oy, rtl);
        place(outChips[1], atEnd(outChips[1]), oy, rtl);
        place(outChips[2], hx, oy + 50, rtl);
        lastY = oy + 50;
      }
      outChips.forEach(function (c, i) {
        var sx = c.cx === hx ? hx : hx + (c.cx > hx ? 1 : -1) * hubW * .3;
        var top = c.cy - c.h / 2;
        var d = c.cx === hx ? "M" + sx + " " + hubBottom + " V" + top :
          "M" + sx + " " + hubBottom + " C" + sx + " " + (hubBottom + 34) + " " + c.cx + " " + (top - 30) + " " + c.cx + " " + top;
        wire(d, true, 1.05 + i * .12);
      });
      capOut.setAttribute("x", hx); capOut.setAttribute("y", lastY + s.h / 2 + 22); capOut.setAttribute("text-anchor", "middle");
      H = lastY + s.h / 2 + 38;
    }

    // Lay out the hub now that its centre is known
    var hl = hx - hubW / 2, hr = hx + hubW / 2;
    hubTop = hy - hubH / 2;
    ring.setAttribute("x", hl - 7); ring.setAttribute("y", hubTop - 7); ring.setAttribute("width", hubW + 14); ring.setAttribute("height", hubH + 14);
    body.setAttribute("x", hl); body.setAttribute("y", hubTop); body.setAttribute("width", hubW); body.setAttribute("height", hubH);
    ht.setAttribute("x", hx); ht.setAttribute("y", hubTop + hs.head / 2 + 1);
    rule.setAttribute("x1", hl + hs.pad); rule.setAttribute("x2", hr - hs.pad);
    rule.setAttribute("y1", hubTop + hs.head); rule.setAttribute("y2", hubTop + hs.head);
    rows.forEach(function (r, i) {
      var y = hubTop + hs.head + 8 + hs.row * (i + .5);
      var cx = rtl ? hr - hs.pad - 6 : hl + hs.pad + 6;
      r.ck.setAttribute("transform", "translate(" + cx + " " + y + ")");
      r.tx.setAttribute("x", rtl ? hr - hs.pad - 20 : hl + hs.pad + 20); r.tx.setAttribute("y", y + 1);
    });

    // Gentle disorder on the inputs, order on the outputs
    inChips.forEach(function (c, i) {
      var tilt = [-2.2, 1.6, -1.2, 2][i % 4];
      c.g.setAttribute("transform", "rotate(" + tilt + " " + c.cx + " " + c.cy + ")");
    });
    outChips.forEach(function (c, i) { c.g.style.setProperty("--delay", (1.45 + i * .12) + "s"); });
    hub.style.setProperty("--delay", ".75s");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);

    paths.forEach(function (o) { o.p.style.setProperty("--len", Math.ceil(o.p.getTotalLength())); });

    if (!reduceMotion) {
      fig.classList.remove("drawing"); void fig.offsetWidth; fig.classList.add("drawing");
      // Signal dots: inputs travel into the hub, then results travel out
      paths.forEach(function (o, i) {
        if (!o.p.id) o.p.id = "w" + i + mode;
        var dot = el("circle", { r: narrow ? 3.4 : 3.8, "class": "m-dot", opacity: 0 }, dots);
        var dur = (o.out ? 2.4 : 2.8) + (i % 3) * .35;
        var begin = (o.out ? 2.2 : 1.6) + i * .45;
        var am = el("animateMotion", { dur: dur + "s", begin: begin + "s", repeatCount: "indefinite", rotate: "auto" }, dot);
        el("mpath", { href: "#" + o.p.id }, am);
        el("set", { attributeName: "opacity", to: 1, begin: begin + "s" }, dot);
      });
    }
  }

  // ---------- Booking: two short steps ----------
  function fmtTime(hm) {
    var p = hm.split(":"), h = +p[0], m = p[1];
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return LANG === "en" ? h12 + ":" + m + (h < 12 ? " AM" : " PM") : h12 + ":" + m + (h < 12 ? " ص" : " م");
  }
  function chips(name, type, items) {
    return items.map(function (o, i) {
      return '<label class="choice"><input type="' + type + '" name="' + name + '" id="' + name + "-" + i + '" value="' + esc(o.v) + '" data-label="' + esc(o.label) + '"><span><b>' + esc(o.label) + "</b>" + (o.sub ? "<small>" + esc(o.sub) + "</small>" : "") + "</span></label>";
    }).join("");
  }
  function renderBooking() {
    $("#book-points").innerHTML = t("book_points").map(function (p) {
      return '<li><span class="bp-ico" aria-hidden="true">' + I_CHECK + "</span><div><b>" + esc(p[0]) + "</b><small>" + esc(p[1]) + "</small></div></li>";
    }).join("");
    $("#book-steps").innerHTML = t("book_steps").map(function (x, i) { return '<li class="' + (i === 0 ? "is-on" : "") + '"><span>' + (i + 1) + "</span>" + esc(x) + "</li>"; }).join("");
    var needs = S.services.map(function (s) { return { v: s.id, label: L(s.title) }; })
      .concat([{ v: "digital-employee", label: t("need_agent") }, { v: "unsure", label: t("need_unsure") }]);
    $("#need").innerHTML = chips("need", "checkbox", needs);
    $("#size").innerHTML = chips("size", "radio", t("sizes").map(function (x) { return { v: x, label: x }; }));
    $("#start").innerHTML = chips("start", "radio", t("starts").map(function (x) { return { v: x, label: x }; }));
    var locale = LANG === "en" ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn";
    var wd = new Intl.DateTimeFormat(locale, { weekday: "long" });
    var dm = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
    var days = [], d = new Date();
    d.setHours(12, 0, 0, 0);
    while (days.length < S.daysAhead) {
      d.setDate(d.getDate() + 1);
      if (S.workDays.indexOf(d.getDay()) !== -1) days.push(new Date(d));
    }
    $("#days").innerHTML = days.map(function (x, i) {
      var iso = x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
      return '<label class="choice"><input type="radio" name="day" id="day-' + i + '" value="' + iso + '" data-label="' + esc(wd.format(x) + " " + dm.format(x)) + '"><span><b>' + esc(wd.format(x)) + "</b><small>" + esc(dm.format(x)) + "</small></span></label>";
    }).join("");
    $("#times").innerHTML = S.slots.map(function (s, i) {
      return '<label class="choice"><input type="radio" name="time" id="time-' + i + '" value="' + s + '" data-label="' + esc(fmtTime(s)) + '"><span><b>' + esc(fmtTime(s)) + "</b></span></label>";
    }).join("");
    $("#send-note").textContent = S.contact.formKey ? t("send_note") : t("send_note_mail");
  }

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function cleanPhone(v) {
    return String(v || "").replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[\s\-().]/g, "");
  }
  function phoneOk(v) { var p = cleanPhone(v); return /^0?5\d{8}$/.test(p) || /^\+?\d{9,15}$/.test(p); }
  function checked(name) { return $$("input[name=" + name + "]:checked", $("#book-form")); }
  function labels(list) { return list.map(function (x) { return x.getAttribute("data-label"); }).join(LANG === "en" ? ", " : "، "); }

  function goStep(n, focus) {
    $("#bstep-1").hidden = n !== 1; $("#bstep-2").hidden = n !== 2;
    $$("#book-steps li").forEach(function (li, i) { li.classList.toggle("is-on", i === n - 1); li.classList.toggle("is-done", i < n - 1); });
    if (focus) {
      var card = $(".book-card"), r = card.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight * .6) card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      var first = n === 1 ? $("#need input") : $("#f-name");
      if (first) first.focus({ preventScroll: true });
    }
  }
  function stepOneOk() {
    var ok = checked("need").length > 0;
    $("#err-need").hidden = ok;
    if (!ok) $("#need input").focus();
    return ok;
  }
  // strict = the main (form) path; WhatsApp only needs what was filled in
  function collect(strict) {
    var visit = $("#type-visit").checked;
    var day = checked("day")[0], time = checked("time")[0];
    var name = $("#f-name").value.trim(), phone = $("#f-phone").value.trim(), email = $("#f-email").value.trim();
    var emailBad = email !== "" && !EMAIL_RE.test(email), phoneBad = !phoneOk(phone);
    if (strict) {
      $("#err-name").hidden = !!name; $("#f-name").classList.toggle("invalid", !name);
      $("#err-phone").hidden = !phoneBad; $("#f-phone").classList.toggle("invalid", phoneBad);
      $("#err-email").hidden = !emailBad; $("#f-email").classList.toggle("invalid", emailBad);
      $("#err-day").hidden = !visit || !!day; $("#err-time").hidden = !visit || !!time;
      if (!name || phoneBad || emailBad || (visit && (!day || !time))) {
        var first = !name ? $("#f-name") : phoneBad ? $("#f-phone") : emailBad ? $("#f-email") : !day ? $("#days input") : $("#times input");
        first.focus();
        return null;
      }
    }
    var typeLabel = visit ? t("f_type_visit") + " (" + t("f_type_visit_sub") + ")" : t("f_type_remote") + " (" + t("f_type_remote_sub") + ")";
    var lines = [t("msg_head"), ""], sep = LANG === "en" ? ", " : "، ";
    if (name) lines.push(t("msg_name") + ": " + name);
    if (phone) lines.push(t("msg_phone") + ": " + cleanPhone(phone));
    if (email) lines.push(t("msg_email") + ": " + email);
    var company = $("#f-company").value.trim(), topic = $("#f-topic").value.trim();
    if (company) lines.push(t("msg_company") + ": " + company);
    if (checked("need").length) lines.push(t("msg_need") + ": " + labels(checked("need")));
    if (checked("size").length) lines.push(t("msg_size") + ": " + labels(checked("size")));
    if (checked("start").length) lines.push(t("msg_start") + ": " + labels(checked("start")));
    lines.push(t("msg_type") + ": " + typeLabel);
    if (visit && day && time) lines.push(t("msg_when") + ": " + day.getAttribute("data-label") + sep + time.getAttribute("data-label"));
    if (topic) lines.push(t("msg_topic") + ": " + topic);
    lines.push(t("msg_mkt") + ": " + t($("#f-mkt").checked ? "msg_yes" : "msg_no"));
    var src = sourceLine(); if (src) lines.push(t("msg_source") + ": " + src);
    return { text: lines.join("\n"), name: name, email: email, visit: visit };
  }

  function showSent(data) {
    $("#book-form").hidden = true; $(".book-alt").hidden = true; $("#book-steps").hidden = true;
    $("#sent-summary").textContent = data.text;
    $("#sent-cal").hidden = data.visit || !S.contact.bookingUrl;
    var box = $("#sent"); box.hidden = false; box.focus();
    track("lead");
  }

  function sendForm(data) {
    var btn = $("#send-main"), label = $("#send-main-label"), status = $("#form-status");
    btn.disabled = true; btn.setAttribute("aria-busy", "true"); label.textContent = t("sending"); status.hidden = true;
    var body = { access_key: S.contact.formKey, subject: t("mail_subject") + ": " + data.name, from_name: L(S.brand.name), name: data.name, message: data.text };
    if (data.email) { body.email = data.email; body.replyto = data.email; }
    fetch("https://api.web3forms.com/submit", {
      method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.success) throw new Error(j.message || String(r.status)); });
    }).then(function () {
      showSent(data);
    }).catch(function () {
      status.textContent = t("send_fail"); status.hidden = false;
    }).then(function () {
      btn.disabled = false; btn.removeAttribute("aria-busy"); label.textContent = t("send_main");
    });
  }

  function openWa(text) {
    var url = waLink(text);
    // "noopener" would make window.open return null and trigger the fallback too
    var w = window.open(url, "_blank");
    if (w) { try { w.opener = null; } catch (err) {} } else location.href = url;
    track("contact");
  }

  function bindBooking() {
    var f = $("#book-form");
    $("#to-step-2").addEventListener("click", function () { if (stepOneOk()) goStep(2, true); });
    $("#to-step-1").addEventListener("click", function () { goStep(1, true); });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if ($("#f-botcheck").checked) return;
      if (!$("#bstep-1").hidden) { if (stepOneOk()) goStep(2, true); return; }
      var data = collect(true); if (!data) return;
      if (S.contact.formKey) { sendForm(data); return; }
      // No form service configured yet: hand the ready message to the visitor's email app
      location.href = "mailto:" + S.contact.email + "?subject=" + encodeURIComponent(t("mail_subject")) + "&body=" + encodeURIComponent(data.text);
    });
    $("#send-wa").addEventListener("click", function () {
      var data = collect(false);
      openWa(data && (checked("need").length || data.name) ? data.text : t("wa_hello"));
    });
    $("#sent-again").addEventListener("click", function () {
      f.reset();
      $("#sent").hidden = true; f.hidden = false; $(".book-alt").hidden = false; $("#book-steps").hidden = false;
      syncType(); goStep(1, true);
    });
    function syncType() { $("#visit-fields").hidden = !$("#type-visit").checked; }
    $$("input[name=type]", f).forEach(function (r) { r.addEventListener("change", syncType); });
    syncType();
    f.addEventListener("change", function (e) {
      if (e.target.name === "need") $("#err-need").hidden = true;
      if (e.target.name === "day") $("#err-day").hidden = true;
      if (e.target.name === "time") $("#err-time").hidden = true;
    });
    $("#f-name").addEventListener("input", function () { if (this.value.trim()) { $("#err-name").hidden = true; this.classList.remove("invalid"); } });
    $("#f-phone").addEventListener("input", function () { if (phoneOk(this.value)) { $("#err-phone").hidden = true; this.classList.remove("invalid"); } });
    $("#f-email").addEventListener("input", function () { var v = this.value.trim(); if (!v || EMAIL_RE.test(v)) { $("#err-email").hidden = true; this.classList.remove("invalid"); } });
  }
  // The demo hands its context to the booking form
  function prefillBooking(bizName) {
    var agentBox = $('#need input[value="digital-employee"]'); if (agentBox) agentBox.checked = true;
    var topic = $("#f-topic"); if (!topic.value.trim()) topic.value = t("try_cta_topic").replace("{biz}", bizName);
    $("#err-need").hidden = true;
  }

  // ---------- Try the digital employee ----------
  var AG = window.NuzmAgent, tryBiz = "restaurant", tryMode = "chat", sess = null, hist = [], aiOff = false, busy = false, leadDone = false;
  var BIZ_ICONS = {
    food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-1.7 1.3-2.5 3.3-2.5 6v4H16v8"/>',
    tooth: '<path d="M8.5 4C6 4 4.5 5.8 4.5 8.3c0 2.4 1 3.8 1.6 6.1.6 2.3.9 5.6 2.4 5.6 1.6 0 1.4-4.5 3.5-4.5s1.9 4.5 3.5 4.5c1.5 0 1.8-3.3 2.4-5.6.6-2.3 1.6-3.7 1.6-6.1C19.5 5.8 18 4 15.5 4c-1.6 0-2.4.9-3.5.9S10.1 4 8.5 4Z"/>',
    building: '<path d="M4.5 20.5h15M6.5 20.5V4.5h8v16M14.5 9.5h3v11"/><path d="M9 8h3M9 11.5h3M9 15h3"/>',
    bag: '<path d="M5.5 8h13l-1 12.5h-11Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'
  };
  function bizIcon(p) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (BIZ_ICONS[p.icon] || "") + "</svg>"; }
  function renderTry() {
    if (!AG) { $("#try").hidden = true; return; }
    $("#try-biz").innerHTML = AG.order.map(function (id) {
      var p = AG.profiles[id];
      return '<button type="button" role="radio" aria-checked="' + (id === tryBiz) + '" data-biz="' + id + '"><span class="tb-ico">' + bizIcon(p) + '</span><span class="tb-t"><b>' + esc(L(p.name)) + "</b><small>" + esc(L(p.kind)) + "</small></span></button>";
    }).join("");
    $("#flow").innerHTML = t("try_steps").map(function (x, i) {
      return '<li data-step="' + i + '"><span class="fl-n">' + (i + 1) + "</span><div><b>" + esc(x[0]) + "</b><small>" + esc(x[1]) + "</small></div></li>";
    }).join("");
    $("#try-how").innerHTML = t("try_how").map(function (x) { return "<li><b>" + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></li>"; }).join("");
    startSession();
  }
  function startSession() {
    var p = AG.profiles[tryBiz];
    sess = new AG.Session(tryBiz, LANG); hist = [];
    $("#ph-name").textContent = L(p.name);
    $$("#ph-av, #call-av").forEach(function (a) { a.innerHTML = bizIcon(p); });
    $("#sys-title").textContent = t("try_sys").replace("{biz}", L(p.name));
    $("#ph-body").innerHTML = "";
    var g = sess.greet();
    addMsg("agent", g.reply); setChips(g.chips);
    renderRecords(); resetFlow();
  }
  function addMsg(who, text) {
    var body = $("#ph-body"), b = document.createElement("p");
    b.className = "msg msg-" + who; b.textContent = text;
    body.appendChild(b);
    body.scrollTop = body.scrollHeight;
    if (who !== "typing") hist.push({ role: who === "user" ? "user" : "agent", text: text });
    return b;
  }
  function setChips(list) {
    $("#ph-chips").innerHTML = (list || []).map(function (c) { return '<button type="button" class="chip">' + esc(c) + "</button>"; }).join("");
  }
  function renderRecords() {
    var recs = sess ? sess.records : [], p = AG.profiles[tryBiz];
    if (!recs.length) {
      $("#sys-records").innerHTML = '<div class="sys-empty"><p>' + esc(t("try_empty")) + "</p><ul>" + L(p.examples).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>";
      return;
    }
    $("#sys-records").innerHTML = recs.slice(0, 3).map(function (r, i) {
      return '<article class="rec rec-' + r.status + (i === 0 ? " rec-new" : "") + '"><header><b>' + esc(r.title) + '</b><span class="rec-st">' + esc(t(r.status === "done" ? "try_done" : "try_open")) + "</span></header><dl>" +
        r.fields.map(function (f) { return '<div><dt>' + esc(f[0]) + "</dt><dd" + (f[1] ? "" : ' class="rec-wait"') + ">" + esc(f[1] || "…") + "</dd></div>"; }).join("") + "</dl></article>";
    }).join("");
  }
  var flowTimers = [];
  function resetFlow() { flowTimers.forEach(clearTimeout); flowTimers = []; $$("#flow li").forEach(function (li) { li.classList.remove("is-on", "is-done"); }); }
  function lightStep(i, delay) {
    flowTimers.push(setTimeout(function () {
      var li = $('#flow li[data-step="' + i + '"]'); if (!li) return;
      $$("#flow li.is-on").forEach(function (x) { x.classList.remove("is-on"); x.classList.add("is-done"); });
      li.classList.remove("is-done"); li.classList.add("is-on");
    }, delay || 0));
  }
  function playEvents(events) {
    var d = 0, recorded = false;
    events.forEach(function (e) {
      if (e.type === "understood") lightStep(1, d += 150);
      if (e.type === "record" && !recorded) { recorded = true; lightStep(2, d += 250); }
      if (e.type === "confirmed") { lightStep(3, d += 450); lightStep(4, d += 450); }
    });
    flowTimers.push(setTimeout(renderRecords, 180));
  }
  // Optional AI endpoint first; the built-in engine answers whenever it is not available
  function getReply(text) {
    var ep = S.agent && S.agent.endpoint;
    if (!ep || aiOff || location.protocol === "file:") return Promise.resolve(sess.reply(text));
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    return fetch(ep, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl ? ctl.signal : undefined,
      body: JSON.stringify({ biz: tryBiz, lang: LANG, history: hist.slice(-12), state: { intent: sess.intent, slots: sess.slots } })
    }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        clearTimeout(timer);
        if (!j || typeof j.reply !== "string" || !j.reply) throw new Error("bad");
        $("#phone").classList.add("is-ai");
        return sess.applyAI(j);
      })
      .catch(function () { clearTimeout(timer); aiOff = true; return sess.reply(text); });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var demoTracked = false;
  function ask(text) {
    text = String(text || "").trim().slice(0, 300);
    if (!text || busy) return Promise.resolve(null);
    busy = true;
    if (!demoTracked) { demoTracked = true; track("demo"); }
    addMsg("user", text); setChips([]);
    resetFlow(); lightStep(0);
    var dots = tryMode === "chat" ? addMsg("typing", t("try_typing")) : null;
    var t0 = Date.now();
    return getReply(text).then(function (res) {
      return wait(Math.max(0, 650 - (Date.now() - t0))).then(function () {
        if (dots) dots.remove();
        addMsg("agent", res.reply);
        if (res.chips) setChips(res.chips);
        playEvents(res.events || []);
        busy = false;
        return res;
      });
    });
  }

  // Voice call: the browser listens and speaks; the same engine decides what to say
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, synth = window.speechSynthesis;
  var call = { on: false, rec: null, timer: null, t0: 0, misses: 0 };
  function voiceFor() {
    if (!synth) return null;
    var vs = synth.getVoices(), want = LANG === "en" ? "en" : "ar";
    return vs.filter(function (v) { return /^ar-SA/i.test(v.lang) && want === "ar"; })[0] ||
      vs.filter(function (v) { return v.lang.toLowerCase().indexOf(want) === 0; })[0] || null;
  }
  function callState(key) { $("#call-state").textContent = t(key); $("#call-ring").setAttribute("data-state", key); }
  function speak(text, then) {
    $("#call-cap").textContent = text;
    var v = voiceFor();
    if (!synth || !v) { $("#call-cap").setAttribute("data-novoice", t("call_novoice")); setTimeout(then, 1400); return; }
    var u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.rate = 1.03;
    var done = false; function fin() { if (!done) { done = true; then(); } }
    u.onend = fin; u.onerror = fin;
    callState("call_speaking");
    synth.cancel(); synth.speak(u);
    setTimeout(fin, 4000 + text.length * 90); // some browsers never fire onend
  }
  function listen() {
    if (!call.on) return;
    var rec = new SR(), final = "";
    call.rec = rec;
    rec.lang = LANG === "en" ? "en-US" : "ar-SA"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onresult = function (e) {
      var interim = "";
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript; else interim += e.results[i][0].transcript;
      }
      $("#call-cap").textContent = final || interim;
    };
    rec.onerror = function (e) {
      if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "audio-capture") { endCall("call_mic"); }
    };
    rec.onend = function () {
      if (!call.on) return;
      if (final.trim()) {
        call.misses = 0; callState("call_thinking");
        ask(final.trim()).then(function (res) { if (res && call.on) speak(res.reply, listen); });
      } else if (++call.misses <= 3) listen();
      else { call.misses = 0; speak(LANG === "en" ? "Are you still there?" : "معي؟ تفضّل، أسمعك.", listen); }
    };
    callState("call_listening");
    try { rec.start(); } catch (err) { endCall("call_mic"); }
  }
  function tick() {
    var s = Math.floor((Date.now() - call.t0) / 1000);
    $("#call-timer").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    if (s >= ((S.agent && S.agent.callSeconds) || 180)) endCall("call_ended");
  }
  function startCall() {
    if (!SR || !synth) { callState("call_unsupported"); $("#call-go").hidden = true; return; }
    call.on = true; call.t0 = Date.now(); call.misses = 0;
    $("#call-go").hidden = true; $("#call-end").hidden = false; $("#call-cap").removeAttribute("data-novoice");
    callState("call_connecting");
    call.timer = setInterval(tick, 500);
    if (!demoTracked) { demoTracked = true; track("demo"); }
    setTimeout(function () {
      if (!call.on) return;
      var g = $(".msg-agent", $("#ph-body"));
      speak(g ? g.textContent : sess.greet().reply, listen);
    }, 900);
  }
  function endCall(reason) {
    var was = call.on;
    call.on = false; clearInterval(call.timer);
    if (call.rec) { try { call.rec.abort(); } catch (e) {} call.rec = null; }
    if (synth) synth.cancel();
    if (!$("#ph-call")) return;
    $("#call-end").hidden = true; $("#call-go").hidden = false;
    $("#call-go span").textContent = t(was || reason === "call_mic" ? "call_again" : "call_start");
    if (reason) callState(reason);
  }
  function showCallUI() {
    var needLead = S.agent && S.agent.voiceLead && S.contact.formKey && !leadDone;
    $("#ph-lead").hidden = !needLead;
    $("#ph-call").hidden = !!needLead;
    if (!needLead) {
      $("#call-cap").textContent = ""; $("#call-timer").textContent = "0:00";
      $("#call-go span").textContent = t("call_start");
      if (!SR || !synth) { callState("call_unsupported"); $("#call-go").hidden = true; }
      else { $("#call-go").hidden = false; $("#call-state").textContent = ""; $("#call-ring").removeAttribute("data-state"); }
    }
  }
  function setMode(m) {
    tryMode = m;
    $$(".try-mode button").forEach(function (b) { b.setAttribute("aria-checked", String(b.getAttribute("data-mode") === m)); });
    $("#phone").classList.toggle("is-call", m === "call");
    if (m === "call") showCallUI();
    else { endCall(); $("#ph-call").hidden = true; $("#ph-lead").hidden = true; }
  }
  function sendLead(name, phone, mkt) {
    if (!S.contact.formKey) return;
    var p = AG.profiles[tryBiz];
    var text = [t("call_lead_t") + " (" + t("try_call") + ")", t("msg_name") + ": " + name, t("msg_phone") + ": " + cleanPhone(phone), t("msg_mkt") + ": " + t(mkt ? "msg_yes" : "msg_no"), "", L(p.name) + " · " + L(p.kind)];
    var src = sourceLine(); if (src) text.push(t("msg_source") + ": " + src);
    fetch("https://api.web3forms.com/submit", {
      method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ access_key: S.contact.formKey, subject: t("try_call") + ": " + name, from_name: L(S.brand.name), name: name, message: text.join("\n") })
    }).catch(function () {});
    track("lead");
  }
  function bindTry() {
    if (!AG) return;
    $("#try-biz").addEventListener("click", function (e) {
      var b = e.target.closest("[data-biz]"); if (!b || busy) return;
      endCall(); tryBiz = b.getAttribute("data-biz");
      $$("#try-biz [data-biz]").forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); });
      startSession(); if (tryMode === "call") showCallUI();
    });
    $(".try-mode").addEventListener("click", function (e) { var b = e.target.closest("[data-mode]"); if (b) setMode(b.getAttribute("data-mode")); });
    $("#ph-chips").addEventListener("click", function (e) { var c = e.target.closest(".chip"); if (c) ask(c.textContent); });
    $("#ph-form").addEventListener("submit", function (e) { e.preventDefault(); var i = $("#ph-text"); var v = i.value; if (v.trim() && !busy) { i.value = ""; ask(v); } });
    $("#try-reset").addEventListener("click", function () { if (busy) return; endCall(); startSession(); if (tryMode === "call") showCallUI(); });
    $("#call-go").addEventListener("click", startCall);
    $("#call-end").addEventListener("click", function () { endCall("call_ended"); });
    $("#ph-lead").addEventListener("submit", function (e) {
      e.preventDefault();
      var n = $("#lead-name").value.trim(), ph = $("#lead-phone").value.trim(), err = $("#lead-err");
      if (!n) { err.textContent = t("err_name"); err.hidden = false; $("#lead-name").focus(); return; }
      if (!phoneOk(ph)) { err.textContent = t("err_phone"); err.hidden = false; $("#lead-phone").focus(); return; }
      err.hidden = true; leadDone = true;
      sendLead(n, ph, $("#lead-mkt").checked);
      if ($("#lead-mkt").checked) $("#f-mkt").checked = true;
      if (!$("#f-name").value) $("#f-name").value = n;
      if (!$("#f-phone").value) $("#f-phone").value = cleanPhone(ph);
      showCallUI(); startCall();
    });
    $("#try-book").addEventListener("click", function () { endCall(); prefillBooking(L(AG.profiles[tryBiz].name)); });
    if (synth && synth.onvoiceschanged !== undefined) synth.onvoiceschanged = function () {};
    window.addEventListener("pagehide", function () { endCall(); });
  }

  // ---------- Cookies: consent first, then attribution and retargeting tags ----------
  function getCookie(n) { var m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : null; }
  function setCookie(n, v, days) { document.cookie = n + "=" + encodeURIComponent(v) + "; Max-Age=" + Math.round(days * 86400) + "; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : ""); }
  var tracking = false;
  // Where a consenting visitor came from (ad campaign or referring site), sent along with their booking
  function sourceLine() {
    if (getCookie("nuzm_consent") !== "all") return "";
    try { var o = JSON.parse(getCookie("nuzm_src") || "null"); if (!o) return ""; return [o.s, o.m, o.c].filter(Boolean).join(" / ") + (o.r ? " (" + o.r + ")" : ""); } catch (e) { return ""; }
  }
  function loadScript(src) { var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); }
  function startTracking() {
    if (tracking) return; tracking = true;
    var q = new URLSearchParams(location.search), ref = document.referrer ? new URL(document.referrer).hostname : "";
    if (q.get("utm_source") || (!getCookie("nuzm_src") && ref && ref !== location.hostname)) {
      setCookie("nuzm_src", JSON.stringify({ s: q.get("utm_source") || ref, m: q.get("utm_medium") || "", c: q.get("utm_campaign") || "", r: ref && q.get("utm_source") ? ref : "" }), 90);
    }
    var T = S.tracking || {};
    if (T.ga4 || T.googleAds) {
      loadScript("https://www.googletagmanager.com/gtag/js?id=" + (T.ga4 || T.googleAds));
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      if (T.ga4) window.gtag("config", T.ga4);
      if (T.googleAds) window.gtag("config", T.googleAds);
    }
    if (T.metaPixel) {
      (function (f, b, e, v) {
        if (f.fbq) return; var n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = []; loadScript(v);
      })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", T.metaPixel); window.fbq("track", "PageView");
    }
    if (T.snapPixel) {
      (function (e) { if (e.snaptr) return; var a = e.snaptr = function () { a.handleRequest ? a.handleRequest.apply(a, arguments) : a.queue.push(arguments); }; a.queue = []; loadScript("https://sc-static.net/scevent.min.js"); })(window);
      window.snaptr("init", T.snapPixel, {}); window.snaptr("track", "PAGE_VIEW");
    }
    if (T.tiktokPixel) {
      (function (w, t) {
        w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || [];
        ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"];
        ttq.setAndDefer = function (o, m) { o[m] = function () { o.push([m].concat(Array.prototype.slice.call(arguments, 0))); }; };
        for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
        ttq.load = function (id) { loadScript("https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=" + id + "&lib=" + t); };
      })(window, "ttq");
      window.ttq.load(T.tiktokPixel); window.ttq.page();
    }
    if (T.clarity) {
      (function (c, l, a, r, i) {
        c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
        var s = l.createElement(r); s.async = 1; s.src = "https://www.clarity.ms/tag/" + i; l.head.appendChild(s);
      })(window, document, "clarity", "script", T.clarity);
      window.clarity("consent");
    }
  }
  // lead = booking or call request sent; contact = WhatsApp opened; demo = the digital employee was tried
  function track(ev) {
    if (!tracking) return;
    try {
      if (window.gtag) window.gtag("event", ev === "lead" ? "generate_lead" : ev === "contact" ? "contact" : "try_demo");
      if (window.fbq) { if (ev === "lead") window.fbq("track", "Lead"); else if (ev === "contact") window.fbq("track", "Contact"); else window.fbq("trackCustom", "TryDemo"); }
      if (window.snaptr) window.snaptr("track", ev === "lead" ? "SIGN_UP" : ev === "contact" ? "CUSTOM_EVENT_1" : "CUSTOM_EVENT_2");
      if (window.ttq) window.ttq.track(ev === "lead" ? "SubmitForm" : ev === "contact" ? "Contact" : "ClickButton");
      if (window.clarity) window.clarity("event", ev === "lead" ? "lead" : ev === "contact" ? "whatsapp" : "try_demo");
    } catch (e) {}
  }
  function bindConsent() {
    var ck = $("#ck"), choice = getCookie("nuzm_consent");
    if (choice === "all") startTracking();
    if (!choice || location.hash === "#cookies") ck.hidden = false;
    $("#ck-yes").addEventListener("click", function () { setCookie("nuzm_consent", "all", 180); ck.hidden = true; startTracking(); });
    $("#ck-no").addEventListener("click", function () {
      setCookie("nuzm_consent", "none", 180); setCookie("nuzm_src", "", 0); ck.hidden = true;
      if (tracking) location.reload(); // tags already running stop on the next page load
    });
    $("#ck-open").addEventListener("click", function () { ck.hidden = false; $("#ck-yes").focus(); });
    // WhatsApp clicks anywhere count as contact
    document.addEventListener("click", function (e) { if (e.target.closest(".js-wa")) track("contact"); });
  }

  // ---------- Chrome ----------
  function bindChrome() {
    var btn = $("#menu-btn"), menu = $("#menu");
    function setMenu(open) {
      menu.hidden = !open; btn.setAttribute("aria-expanded", String(open)); root.classList.toggle("menu-open", open);
    }
    btn.addEventListener("click", function () { setMenu(menu.hidden); });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { setMenu(false); btn.focus(); } });

    $("#theme-btn").addEventListener("click", function () {
      var cur = root.getAttribute("data-theme");
      if (!cur) cur = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      var next = cur === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next); storeSet("theme", next);
    });

    // Floating WhatsApp: shown after the hero, hidden over the booking panel
    var fab = $("#wa-float");
    if ("IntersectionObserver" in window) {
      var heroIn = true, bookIn = false;
      var update = function () { fab.hidden = heroIn || bookIn; };
      new IntersectionObserver(function (en) { heroIn = en[0].isIntersecting; update(); }).observe($(".hero"));
      new IntersectionObserver(function (en) { bookIn = en[0].isIntersecting; update(); }, { rootMargin: "0px 0px -30% 0px" }).observe($("#book"));
    }

    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(drawMap, 150); });
  }

  // ---------- Audio samples ----------
  var audio = new Audio(); audio.preload = "none";
  var curKey = null, durations = {};
  function fmtDur(x) { if (!isFinite(x) || x < 0) return "0:00"; var m = Math.floor(x / 60), r = Math.floor(x % 60); return m + ":" + (r < 10 ? "0" : "") + r; }
  function loadDuration(key) {
    if (durations[key] !== undefined) return;
    durations[key] = NaN;
    var a = new Audio(); a.preload = "metadata";
    a.addEventListener("loadedmetadata", function () { durations[key] = a.duration; syncPlayers(); });
    a.src = TRACKS[key].src;
  }
  function syncPlayer(pl) {
    var key = pl.getAttribute("data-track"), active = key === curKey, playing = active && !audio.paused;
    pl.classList.toggle("playing", playing);
    pl.querySelector(".p-btn").setAttribute("aria-label", t(playing ? "pause" : "play") + ": " + L(TRACKS[key].title));
    var dur = active && isFinite(audio.duration) ? audio.duration : durations[key];
    var pct = active && isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration * 100 : 0;
    pl.querySelector(".p-bar b").style.width = pct + "%";
    pl.querySelector(".p-time").textContent = active && audio.currentTime > 0 ? fmtDur(audio.currentTime) + " / " + fmtDur(dur) : fmtDur(dur);
  }
  function syncPlayers() { $$(".player").forEach(syncPlayer); }
  function toggleTrack(key) {
    if (curKey === key && !audio.paused) { audio.pause(); return; }
    if (curKey !== key) { audio.src = TRACKS[key].src; curKey = key; }
    var pr = audio.play(); if (pr && pr.catch) pr.catch(function () {});
  }
  ["play", "pause", "ended", "timeupdate", "loadedmetadata"].forEach(function (ev) { audio.addEventListener(ev, syncPlayers); });
  function bindPlayers() {
    $$(".player").forEach(function (pl) {
      var key = pl.getAttribute("data-track");
      loadDuration(key);
      pl.querySelector(".p-btn").addEventListener("click", function () { toggleTrack(key); });
      syncPlayer(pl);
    });
  }

  // ---------- Boot ----------
  applyText();
  renderLd();
  renderProof();
  renderSituations();
  renderServices();
  renderTry();
  renderWork();
  renderBuilding();
  renderJourney();
  renderFaq();
  renderFooter();
  renderBooking();
  if (!PRE) {
    bindPlayers();
    bindGalleries();
    bindServices();
    bindTry();
    bindBooking();
    bindChrome();
    bindConsent();
    drawMap();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { mapMode = null; drawMap(); });
  }
})();
