/* Kalyan Setu — UI interactions (no framework, no build step) */
(function () {
  "use strict";

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var html = document.documentElement;

  /* ---------- Splash screen ---------- */
  var splash = document.getElementById("splash");
  var skipBtn = document.getElementById("skip");
  function closeSplash() {
    if (!splash) return;
    splash.classList.add("out");
    document.body.classList.remove("lock");
    window.setTimeout(function () { splash.style.display = "none"; }, 950);
    startHero();
  }
  if (splash) {
    var seen = false;
    try { seen = sessionStorage.getItem("ks_splash_seen") === "1"; } catch (e) {}
    if (seen || reduced) {
      splash.style.display = "none";
      startHero();
    } else {
      document.body.classList.add("lock");
      window.setTimeout(closeSplash, 4200);
      if (skipBtn) skipBtn.addEventListener("click", closeSplash);
      try { sessionStorage.setItem("ks_splash_seen", "1"); } catch (e) {}
    }
  } else {
    startHero();
  }

  /* ---------- Top progress bar ---------- */
  var bar = document.getElementById("bar");
  function updateBar() {
    var h = document.documentElement;
    var scrolled = h.scrollTop;
    var max = h.scrollHeight - h.clientHeight;
    var pct = max > 0 ? scrolled / max : 0;
    if (bar) bar.style.transform = "scaleX(" + pct + ")";
  }
  document.addEventListener("scroll", updateBar, { passive: true });
  updateBar();

  /* ---------- Nav: solid on scroll, mobile toggle, active link ---------- */
  var nav = document.getElementById("nav");
  function navScroll() {
    if (!nav) return;
    if (window.scrollY > 40) nav.classList.add("solid");
    else nav.classList.remove("solid");
  }
  document.addEventListener("scroll", navScroll, { passive: true });
  navScroll();

  var toggle = document.getElementById("navToggle");
  var menu = document.getElementById("menu");
  if (toggle && menu) {
    toggle.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.classList.toggle("lock", open);
    });
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        menu.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        document.body.classList.remove("lock");
      });
    });
  }

  var sections = Array.prototype.slice.call(document.querySelectorAll("main section[id]"));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".menu a[href^='#']"));
  if (sections.length && navLinks.length && "IntersectionObserver" in window) {
    var navObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.id;
        navLinks.forEach(function (a) {
          a.classList.toggle("active", a.getAttribute("href") === "#" + id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (s) { navObs.observe(s); });
  }

  /* ---------- Hero: split headline into animated characters ---------- */
  function startHero() {
    var title = document.querySelector(".hero__title");
    if (title && !title.dataset.split) {
      var text = title.textContent;
      title.textContent = "";
      title.dataset.split = "1";
      text.split("").forEach(function (ch, i) {
        var span = document.createElement("span");
        span.className = "ch";
        span.style.setProperty("--i", i);
        span.textContent = ch === " " ? "\u00A0" : ch;
        title.appendChild(span);
      });
    }
    document.body.classList.add("is-ready");
    buildHangers();
  }

  /* ---------- Hero bridge: procedural suspension hangers ---------- */
  function buildHangers() {
    var g = document.getElementById("hangers");
    if (!g || g.dataset.built) return;
    g.dataset.built = "1";
    var ns = "http://www.w3.org/2000/svg";
    for (var i = 1; i < 10; i++) {
      var t = i / 10;
      var x = 120 + t * 280;
      var yTop = 40 + Math.sin(Math.PI * t) * -0 + (40 + (1 - Math.sin(Math.PI * t)) * 90) * 0; // placeholder, replaced below
      var deckY = 130;
      var cableY = 40 + (1 - Math.pow(2 * t - 1, 2)) * -0; // unused
      // approximate cable curve: quadratic from (120,40) via (260,150) to (400,40)
      var qx = 260, qy = 150;
      var cy = Math.pow(1 - t, 2) * 40 + 2 * (1 - t) * t * qy + Math.pow(t, 2) * 40;
      var line = document.createElementNS(ns, "path");
      line.setAttribute("class", "draw hang");
      line.setAttribute("pathLength", "1");
      line.style.setProperty("--d", (1.1 + i * 0.05) + "s");
      line.setAttribute("d", "M" + x + " " + cy + "L" + x + " " + deckY);
      g.appendChild(line);
    }
  }

  /* ---------- Scroll reveal ---------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  var staggerGroups = Array.prototype.slice.call(document.querySelectorAll("[data-stagger]"));
  staggerGroups.forEach(function (group) {
    Array.prototype.forEach.call(group.children, function (child, i) {
      child.setAttribute("data-reveal", "");
      child.style.setProperty("--d", i * 90 + "ms");
      revealEls.push(child);
    });
  });

  if ("IntersectionObserver" in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- Flow / rail line-draw triggers (need .in class on parent) ---------- */
  ["#how .flow", "#progress .rail"].forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (el) {
      if (!("IntersectionObserver" in window) || reduced) { el.classList.add("in"); return; }
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { entry.target.classList.add("in"); obs.unobserve(entry.target); }
        });
      }, { threshold: 0.3 });
      obs.observe(el);
    });
  });

  /* ---------- Mountain parallax (hero) ---------- */
  var mtns = document.querySelectorAll(".hero__mtns svg[data-speed]");
  if (mtns.length && !reduced) {
    var ticking = false;
    function parallax() {
      var y = window.scrollY;
      mtns.forEach(function (svg) {
        var speed = parseFloat(svg.getAttribute("data-speed")) || 0;
        svg.style.transform = "translateY(" + (y * speed * -0.4) + "px)";
      });
      ticking = false;
    }
    document.addEventListener("scroll", function () {
      if (!ticking) { window.requestAnimationFrame(parallax); ticking = true; }
    }, { passive: true });
  }

  /* ---------- Drifting leaves in hero ---------- */
  var leavesHost = document.getElementById("leaves");
  if (leavesHost && !reduced) {
    var count = window.innerWidth < 700 ? 6 : 12;
    for (var i = 0; i < count; i++) {
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.classList.add("leaf");
      var size = 14 + Math.random() * 18;
      var left = Math.random() * 100;
      var dur = 14 + Math.random() * 14;
      var delay = Math.random() * -dur;
      var drift = (Math.random() * 160 - 80).toFixed(0);
      svg.style.setProperty("--s", size + "px");
      svg.style.setProperty("--t", dur + "s");
      svg.style.setProperty("--dl", delay + "s");
      svg.style.setProperty("--x", drift + "px");
      svg.style.left = left + "%";
      var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#i-leaf");
      svg.appendChild(use);
      leavesHost.appendChild(svg);
    }
  }

  /* ---------- Count-up numbers (progress meter) ---------- */
  function countUp(el, to, duration) {
    if (reduced) { el.textContent = to; return; }
    var from = 0, start = null;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * eased);
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }
  window.ksCountUp = countUp;

  /* ---------- Get involved: tab switcher ---------- */
  var involveTabs = document.querySelectorAll(".involve__tab");
  if (involveTabs.length) {
    involveTabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        involveTabs.forEach(function (t) {
          t.classList.remove("active");
          t.setAttribute("aria-selected", "false");
        });
        tab.classList.add("active");
        tab.setAttribute("aria-selected", "true");
        document.querySelectorAll(".involve__panel").forEach(function (panel) {
          panel.hidden = panel.id !== tab.dataset.target;
        });
      });
    });
  }

  /* ---------- Year in footer ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* expose a couple of helpers for app.js */
  window.ksUI = { revealNow: function (el) { el.classList.add("in"); } };
})();
