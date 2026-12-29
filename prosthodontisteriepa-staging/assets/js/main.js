/* No analytics, no cookies, no browser storage, no network requests. */
(function () {
  "use strict";
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  document.documentElement.classList.add("js");

  /* Desktop menus: open on click or on mouse hover; Escape or an outside click closes */
  var groups = $$("[data-sub]"), head = $(".site-head"), scrim = $(".nav-scrim");
  function setMenu(li, open, pinned) {
    li.classList.toggle("open", open);
    li.pinned = open && !!pinned;
    $(".sub-toggle", li).setAttribute("aria-expanded", String(open));
    var mega = $(".has-mega.open");
    head.classList.toggle("mega-open", !!mega);
    scrim.classList.toggle("show", !!mega);
  }
  function closeSubs(except) {
    groups.forEach(function (li) {
      clearTimeout(li.timer);
      if (li !== except && li.classList.contains("open")) setMenu(li, false);
    });
  }
  groups.forEach(function (li) {
    $(".sub-toggle", li).addEventListener("click", function () {
      var close = li.classList.contains("open") && li.pinned;
      closeSubs(li);
      setMenu(li, !close, true);
    });
    li.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse") return;
      clearTimeout(li.timer);
      li.timer = setTimeout(function () {
        if (!li.classList.contains("open")) { closeSubs(li); setMenu(li, true, false); }
      }, 90);
    });
    li.addEventListener("pointerleave", function (e) {
      if (e.pointerType !== "mouse") return;
      clearTimeout(li.timer);
      if (!li.pinned) li.timer = setTimeout(function () { setMenu(li, false); }, 240);
    });
    li.addEventListener("focusout", function (e) {
      if (e.relatedTarget && !li.contains(e.relatedTarget)) setMenu(li, false);
    });
    $$("a", li).forEach(function (a) { a.addEventListener("click", function () { setMenu(li, false); }); });
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-sub]")) closeSubs();
  });

  /* Phone menu: sheets that rise from the bottom bar */
  var sheets = { services: $("#sheet-services"), about: $("#sheet-about") };
  var sheetScrim = $(".sheet-scrim"), triggers = $$("[data-sheet]");
  var behind = $$(".site-head, main, .site-foot, .tabs");
  var openName = null;
  function setSheet(name, returnFocus) {
    var previous = openName;
    openName = name;
    Object.keys(sheets).forEach(function (key) { sheets[key].hidden = key !== name; });
    sheetScrim.hidden = !name;
    document.body.classList.toggle("locked", !!name);
    behind.forEach(function (el) { el.inert = !!name; });
    triggers.forEach(function (t) { t.setAttribute("aria-expanded", String(t.getAttribute("data-sheet") === name)); });
    if (name) $(".sheet-close", sheets[name]).focus({ preventScroll: true });
    else if (previous && returnFocus) $('[data-sheet="' + previous + '"]').focus({ preventScroll: true });
  }
  triggers.forEach(function (t) {
    /* Without this script these are ordinary links. With it, they open a sheet. */
    t.setAttribute("role", "button");
    t.setAttribute("aria-expanded", "false");
    t.setAttribute("aria-controls", "sheet-" + t.getAttribute("data-sheet"));
    function toggle(e) {
      e.preventDefault();
      var name = t.getAttribute("data-sheet");
      setSheet(openName === name ? null : name, true);
    }
    t.addEventListener("click", toggle);
    t.addEventListener("keydown", function (e) { if (e.key === " ") toggle(e); });
  });
  $$(".sheet-close").forEach(function (b) { b.addEventListener("click", function () { setSheet(null, true); }); });
  sheetScrim.addEventListener("click", function () { setSheet(null, true); });
  $$(".sheet a").forEach(function (a) { a.addEventListener("click", function () { setSheet(null); }); });
  window.matchMedia("(min-width: 960px)").addEventListener("change", function (e) { if (e.matches && openName) setSheet(null); });
  window.addEventListener("pageshow", function () { if (openName) setSheet(null); });

  var segTabs = $$('.seg [role="tab"]');
  function pick(tab) {
    segTabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      $("#" + t.getAttribute("aria-controls")).hidden = !on;
    });
  }
  segTabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { pick(tab); });
    tab.addEventListener("keydown", function (e) {
      var step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      var next = segTabs[(i + step + segTabs.length) % segTabs.length];
      pick(next);
      next.focus();
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (openName) setSheet(null, true);
    var open = $("[data-sub].open");
    if (open) { closeSubs(); $(".sub-toggle", open).focus(); }
  });

  /* Today's hours, in the office's time zone (holidays are not tracked) */
  var HOURS = { Mon: "8:30am-5:00pm", Tue: "8:30am-6:00pm", Wed: "8:00am-3:00pm", Thu: "8:30am-6:00pm", Fri: "8:00am-3:00pm" };
  try {
    var day = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(new Date());
    var text = HOURS[day] ? "Open Today " + HOURS[day] : "Closed Today";
    $$("[data-today]").forEach(function (el) { el.textContent = text; });
    $$("tr[data-day]").forEach(function (tr) {
      if (tr.getAttribute("data-day") === day) tr.classList.add("is-today");
    });
  } catch (err) { /* the written fallback stays */ }

  $$("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  /* While no secure form provider is configured, nothing is ever submitted. */
  $$("form[data-offline]").forEach(function (form) {
    function explain(e) {
      e.preventDefault();
      form.reset();
      $(".form-status", form).textContent = "Nothing was sent. Please call (814) 825-7373 and we will be glad to help.";
    }
    form.addEventListener("submit", explain);
    $("button", form).addEventListener("click", explain);
  });

  /* Looping procedure videos: play unless the visitor prefers reduced motion */
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $$("video[data-autoplay]").forEach(function (v) {
      var p = v.play();
      if (p) p.catch(function () {});
    });
  }
})();

/* Section tabs: mark the section being read and keep its tab in view */
(function () {
  var nav = document.querySelector(".tabs nav");
  if (!nav) return;
  var links = Array.prototype.slice.call(nav.querySelectorAll("a"));
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var current = -1, queued = false;
  function update() {
    queued = false;
    var line = document.querySelector(".tabs").getBoundingClientRect().bottom + 90;
    var next = -1;
    targets.forEach(function (el, i) { if (el && el.getBoundingClientRect().top <= line) next = i; });
    if (next === current) return;
    current = next;
    links.forEach(function (a, i) {
      if (i === next) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    if (next >= 0) {
      var a = links[next], box = nav.getBoundingClientRect(), r = a.getBoundingClientRect();
      if (r.left < box.left || r.right > box.right) nav.scrollLeft += r.left - box.left - 24;
    }
  }
  window.addEventListener("scroll", function () {
    if (!queued) { queued = true; window.requestAnimationFrame(update); }
  }, { passive: true });
  update();
})();
