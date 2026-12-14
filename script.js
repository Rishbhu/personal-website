(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Theme toggle ---------- */
  $("#theme").addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
  });

  // The rails bleed to the viewport edges; compensate for the scrollbar width.
  const setScrollbar = () => root.style.setProperty("--sb", window.innerWidth - root.clientWidth + "px");
  setScrollbar();
  window.addEventListener("resize", setScrollbar);

  /* ---------- Split big headings into letters ---------- */
  $$("[data-split]").forEach((el, n) => {
    const text = el.textContent;
    const base = (el.parentElement.classList.contains("name") ? n : 0) * 6;
    el.textContent = "";
    el.setAttribute("aria-hidden", "true");
    [...text].forEach((c, i) => {
      const s = document.createElement("span");
      s.className = "ch";
      s.style.setProperty("--i", i + base);
      s.textContent = c;
      el.appendChild(s);
    });
  });

  /* ---------- Header state, progress ball, scroll-linked effects ---------- */
  const header = $(".top");
  const hero = $(".hero");
  const fill = $(".fill", header);
  const pball = $(".pball", header);
  let ticking = false, lastY = window.scrollY, scrollDelta = 0;

  function onScroll() {
    ticking = false;
    const y = window.scrollY;
    scrollDelta += y - lastY;
    lastY = y;

    header.classList.toggle("solid", y > hero.offsetHeight - 80);
    header.classList.toggle("stuck", y > 8);

    const max = root.scrollHeight - window.innerHeight;
    const p = max > 0 ? clamp(y / max, 0, 1) : 0;
    fill.style.transform = "scaleX(" + p + ")";
    pball.style.left = "calc(" + p * 100 + "% - " + p * 11 + "px)";
    pball.style.transform = "rotate(" + p * 1440 + "deg)";
  }
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------- Reveal on scroll ---------- */
  $$(".pcard").forEach((c) => c.classList.add("rv"));
  const revealEls = $$(".rv, .rv-left, .cta");
  if (reduce || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("in"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        let i = 0;
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          if (!e.target.classList.contains("cta")) e.target.style.setProperty("--d", i++ * 90 + "ms");
          e.target.classList.add("in");
          io.unobserve(e.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- Experience: timing-tower rows expand ---------- */
  $$(".row").forEach((row) => {
    const t = $(".toggle", row);
    if (!t) return;
    t.addEventListener("click", () => {
      const open = row.classList.toggle("open");
      t.setAttribute("aria-expanded", String(open));
    });
  });

  /* ---------- Highlight the current section in the nav ---------- */
  const navLinks = $$("nav a");
  if ("IntersectionObserver" in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
        });
      },
      { rootMargin: "-35% 0px -60% 0px" }
    );
    $$("main section[id]").forEach((s) => spy.observe(s));
  }

  /* ---------- Hero: court parallax follows the mouse ---------- */
  if (!reduce && matchMedia("(hover: hover)").matches) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty("--mx", ((e.clientX - r.left) / r.width - 0.5) * 2);
      hero.style.setProperty("--my", ((e.clientY - r.top) / r.height - 0.5) * 2);
    });
    hero.addEventListener("pointerleave", () => {
      hero.style.setProperty("--mx", 0);
      hero.style.setProperty("--my", 0);
    });
  }

  /* ---------- Hero entrance ---------- */
  let settleTimer = 0;
  function setReady() {
    root.classList.add("ready");
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => root.classList.add("settled"), 2200);
  }

  /* ---------- Intro: a tennis ball bounces across the court line ---------- */
  const overlay = $("#intro");
  const canvas = $("canvas", overlay);
  const ctx = canvas.getContext("2d");
  let playing = false;

  function playIntro(onFade) {
    playing = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const lineColor = getComputedStyle(root).getPropertyValue("--cream").trim() || "#f5f2e9";

    const r = Math.max(11, Math.min(16, w * 0.02));
    const groundY = h * 0.56;
    const lineY = groundY + r;
    const g = h * 3.2;
    const restitution = 0.6;
    const x0 = w * 0.1;
    const vx = (w * 0.95) / 2.3;

    let x = x0, y = -r * 2, vy = 0;
    let rolling = false, impactT = -1, finished = false;
    let last = performance.now(), t = 0;

    function drawBall(sq) {
      ctx.save();
      ctx.translate(x, y + r);
      ctx.scale(1 + 0.18 * sq, 1 - 0.18 * sq);
      ctx.translate(0, -r);
      ctx.rotate((x - x0) / r);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = "#d7e339";
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = r * 0.14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(-r * 1.15, 0, r * 0.95, -0.95, 0.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 1.15, 0, r * 0.95, Math.PI - 0.95, Math.PI + 0.95);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }

    function frame(now) {
      if (finished) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      x += vx * dt;
      if (!rolling) {
        vy += g * dt;
        y += vy * dt;
        if (y >= groundY) {
          y = groundY;
          if (vy > h * 0.35) { vy = -vy * restitution; impactT = t; }
          else { vy = 0; rolling = true; }
        }
      }

      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = lineColor;
      ctx.globalAlpha = 0.45 * Math.min(1, t / 0.35);
      ctx.fillRect(0, lineY, w, 2);

      const height = Math.max(0, Math.min(1, (lineY - (y + r)) / (h * 0.5)));
      ctx.fillStyle = "#000";
      ctx.globalAlpha = 0.28 * (1 - height * 0.85);
      ctx.beginPath();
      ctx.ellipse(x, lineY + 7, r * (1.1 - height * 0.5), r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      const sq = impactT >= 0 ? Math.max(0, 1 - (t - impactT) / 0.14) : 0;
      drawBall(sq);

      if (x - r > w || t > 4) return finish();
      requestAnimationFrame(frame);
    }

    function finish() {
      if (finished) return;
      finished = true;
      window.removeEventListener("keydown", finish);
      overlay.removeEventListener("click", finish);
      overlay.classList.add("out");
      onFade && onFade();
      setTimeout(() => {
        root.classList.remove("intro");
        ctx.clearRect(0, 0, w, h);
        playing = false;
      }, 620);
    }

    overlay.classList.remove("out");
    window.addEventListener("keydown", finish);
    overlay.addEventListener("click", finish);
    requestAnimationFrame((n) => { last = n; requestAnimationFrame(frame); });
  }

  /* ---------- Boot ---------- */
  if (root.classList.contains("intro")) {
    playIntro(setReady);
  } else {
    requestAnimationFrame(() => requestAnimationFrame(setReady));
  }

  // Clicking the name/ball replays the intro
  $(".mark").addEventListener("click", (e) => {
    e.preventDefault();
    if (playing) return;
    if (reduce) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    window.scrollTo(0, 0);
    root.classList.remove("ready", "settled");
    root.classList.add("intro");
    overlay.classList.add("out");
    void overlay.offsetWidth;
    playIntro(setReady);
  });
})();
