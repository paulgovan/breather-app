/* Draws every line on the page from the app's own breathing patterns and easing curve. */
{
  const PATTERNS = {
    Calm: [["In", 4], ["Hold", 4], ["Out", 6]],
    Balance: [["In", 4], ["Hold", 4], ["Out", 4], ["Hold", 4]],
    Sleep: [["In", 4], ["Hold", 7], ["Out", 8]],
    Resonate: [["In", 5], ["Out", 5]],
    Tune: [["In", 4], ["Hum", 8]],
    Energize: [["In", 6], ["Out", 2]],
    Power: [["In", 2], ["Out", 2]],
  };
  const CUES = { In: "Breathe in", Hold: "Hold", Out: "Let it go", Hum: "Hum" };
  const CLIPS = { In: ["breathe-in", "in"], Hold: ["hold", "hold"], Out: ["let-it-go", "out"], Hum: ["hum", "hum"] };
  const BLUE = "#3b82f6", PURPLE = "#8b5cf6", SOFT = "#b4bdd6", NAVY = "#050a15";
  const FONT = '"Avenir Next", Avenir, "Nunito Sans", "Segoe UI", Roboto, system-ui, sans-serif';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const total = (phases) => phases.reduce((sum, [, d]) => sum + d, 0);

  // The app's easeInOut: cubic bezier (.42, 0, .58, 1), sampled once.
  const EASE = [];
  for (let i = 0; i <= 200; i++) {
    let lo = 0, hi = 1;
    for (let k = 0; k < 30; k++) {
      const m = (lo + hi) / 2, n = 1 - m;
      if (3 * n * n * m * 0.42 + 3 * n * m * m * 0.58 + m * m * m < i / 200) lo = m; else hi = m;
    }
    EASE.push(3 * (1 - lo) * lo * lo + lo * lo * lo);
  }
  const ease = (t) => {
    const x = Math.min(1, Math.max(0, t)) * 200, i = Math.min(199, Math.floor(x));
    return EASE[i] + (EASE[i + 1] - EASE[i]) * (x - i);
  };

  // Where a pattern is at time t. level: 0 is empty, 1 is full.
  function at(phases, t) {
    let level = 0;
    for (let i = 0; i < phases.length; i++) {
      const [name, d] = phases[i], goal = name === "In" ? 1 : name === "Hold" ? level : 0;
      if (t < d || i === phases.length - 1) return { i, name, left: d - t, level: level + (goal - level) * ease(t / d) };
      t -= d;
      level = goal;
    }
  }

  const points = (phases, width, height, pad, x0 = 0) => {
    const T = total(phases), n = Math.ceil(Math.max(60, width / 2.5)), out = [];
    for (let k = 0; k <= n; k++) {
      const y = height - pad - (height - 2 * pad) * at(phases, (k / n) * T).level;
      out.push(`${(x0 + (k / n) * width).toFixed(1)},${y.toFixed(1)}`);
    }
    return out.join(" ");
  };
  let ids = 0;
  const line = (pts, width, stops, w) => {
    const id = `g${ids++}`;
    return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${width}" y2="0">${stops
      .map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`)
      .join("")}</linearGradient></defs><polyline fill="none" stroke="url(#${id})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>`;
  };

  /* Rows: one breath of each pattern on a shared clock, and every breath of each session */
  function drawRows() {
    for (const svg of $$("[data-pattern]")) {
      const W = svg.clientWidth, H = svg.clientHeight, phases = PATTERNS[svg.dataset.pattern], w = (W * total(phases)) / 19;
      svg.innerHTML = line(points(phases, w - 8, H, 5, 4), W, [BLUE, PURPLE], 6);
    }
    for (const svg of $$("[data-session]")) {
      const W = svg.clientWidth, H = svg.clientHeight, pts = [];
      const steps = svg.dataset.session.split(",").map((s) => s.split(":"));
      const T = steps.reduce((sum, [p, n]) => sum + total(PATTERNS[p]) * n, 0);
      let t = 0;
      for (const [p, n] of steps) {
        const one = PATTERNS[p], d = total(one), w = (d / T) * (W - 4);
        for (let k = 0; k < +n; k++, t += d) pts.push(points(one, w, H, 3, 2 + (t / T) * (W - 4)));
      }
      svg.innerHTML = line(pts.join(" "), W, [BLUE, PURPLE], W < 500 ? 2 : 3);
    }
  }

  /* The strip: one line across every panel */
  const STRIP = [
    PATTERNS.Balance,
    PATTERNS.Sleep,
    [...PATTERNS.Balance, ["In", 6], ["Out", 2], ["In", 2], ["Out", 2], ["In", 2], ["Out", 2]],
    PATTERNS.Tune,
    Array(12).fill(PATTERNS.Power).flat(),
  ];
  const DOTS = [9.3, 14.4, null, 7.2, null];
  function drawStrip() {
    const strip = $(".strip"), svg = $(":scope > svg", strip), items = $$("li", strip), H = 130;
    const left = items[0].offsetLeft, w = items[0].offsetWidth, W = left + w * items.length + parseFloat(getComputedStyle(strip).paddingLeft);
    const Y = (level) => H - 42 - (H - 54) * level;
    let pts = `-10,${Y(0)} ${left},${Y(0)} `, extra = "";
    STRIP.forEach((phases, i) => {
      const x0 = left + i * w, T = total(phases), n = 400;
      for (let k = 0; k <= n; k++) pts += `${(x0 + (k / n) * w).toFixed(1)},${Y(at(phases, (k / n) * T).level).toFixed(1)} `;
      if (DOTS[i] === null) return;
      let t = 0;
      for (const [name, d] of phases) {
        extra += `<text x="${x0 + ((t + d / 2) / T) * w}" y="${H - 8}" text-anchor="middle" fill="${SOFT}" font-size="14" font-weight="600">${name} ${d}</text>`;
        t += d;
      }
      extra += `<circle cx="${x0 + (DOTS[i] / T) * w}" cy="${Y(at(phases, DOTS[i]).level)}" r="11" fill="#fff"/>`;
    });
    pts += `${W},${Y(0)}`;
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    svg.innerHTML = line(pts, W, [BLUE, PURPLE, BLUE, PURPLE, BLUE, PURPLE], 7) + extra;
  }

  /* The hero: a breath to follow */
  const canvas = $(".breath canvas"), ctx = canvas.getContext("2d"), cue = $(".cue"), count = $(".count");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const GLOW = 90, RISE = 60; // room under and over the line for the glow to fade out
  let pattern = "Calm", voice = "", clock = 0, last = 0, playing = !still.matches, visible = true, said = "", sound = null, W = 0, H = 0;

  function say(state, round) {
    const key = `${round}-${state.i}`;
    if (key === said) return;
    said = key;
    cue.textContent = CUES[state.name];
    count.textContent = round === 0
      ? "Follow along. Pick another pattern whenever you like."
      : round === 1 ? "That's one breath." : `That's ${round} breaths. Stay as long as you like.`;
    if (!voice || !playing) return;
    sound?.pause();
    sound = new Audio(`./assets/voice/${voice}-${CLIPS[state.name][round ? 1 : 0]}.mp3`);
    sound.play().catch(() => {});
  }

  function draw() {
    const phases = PATTERNS[pattern], T = total(phases), state = at(phases, clock % T);
    say(state, Math.floor(clock / T));
    if (!visible) return;
    const calm = still.matches, small = W < 600, speed = calm ? Math.min(W * 0.8, 760) / T : small ? 46 : 84;
    const top = 92 + RISE, rest = H - 62 - GLOW, Y = (l) => rest - (rest - top) * l, mid = W / 2;
    // With reduced motion the line stands still and shows one whole breath.
    const now = calm ? T / 2 : clock;
    ctx.clearRect(0, 0, W, H);
    const color = ctx.createLinearGradient(0, 0, W, 0);
    color.addColorStop(0, BLUE);
    color.addColorStop(1, PURPLE);
    ctx.strokeStyle = color;
    ctx.lineWidth = small ? 6 : 8;
    ctx.lineJoin = ctx.lineCap = "round";
    const stroke = (a, b, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let x = a; x <= b; x += 3) {
        const t = now + (x - mid) / speed;
        ctx.lineTo(x, Y(at(phases, ((t % T) + T) % T).level));
      }
      ctx.stroke();
    };
    if (calm) stroke(mid - (T * speed) / 2, mid + (T * speed) / 2, 1);
    else { stroke(-10, mid, 1); stroke(mid, W + 10, 0.5); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = SOFT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 15px ${FONT}`;
    const first = calm ? 0 : Math.floor((now - mid / speed) / T) - 1, end = calm ? 0 : Math.ceil((now + mid / speed) / T);
    for (let r = first; r <= end; r++) {
      let t = r * T;
      for (const [name, d] of phases) {
        ctx.fillText(`${name} ${d}`, mid + (t + d / 2 - now) * speed, rest + 42);
        t += d;
      }
    }
    const x = calm ? mid + ((clock % T) - T / 2) * speed : mid, y = Y(state.level), r = calm ? 22 : 18 + 26 * state.level;
    const glow = ctx.createRadialGradient(mid, y, 0, mid, y, 150);
    glow.addColorStop(0, "rgba(139,92,246,.34)");
    glow.addColorStop(1, "rgba(139,92,246,0)");
    if (!calm) { ctx.globalCompositeOperation = "destination-over"; ctx.fillStyle = glow; ctx.fillRect(mid - 150, 0, 300, H); ctx.globalCompositeOperation = "source-over"; }
    for (const [grow, c] of [[12, "rgba(255,255,255,.16)"], [6, "rgba(255,255,255,.3)"], [0, "#fff"]]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x, y, r + grow, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = NAVY;
    ctx.font = `700 ${Math.round(17 + r * 0.34)}px ${FONT}`;
    ctx.fillText(Math.max(1, Math.ceil(state.left)), x, y + 1.5);
  }

  function frame(now) {
    if (!playing) return;
    // Reduced motion moves once a second, with the count.
    clock += Math.min(0.25, (now - last) / 1000);
    last = now;
    const keep = clock;
    if (still.matches) clock = Math.floor(clock);
    draw();
    clock = keep;
    requestAnimationFrame(frame);
  }
  function play(on) {
    playing = on;
    const b = $("#play");
    b.textContent = on ? "Pause" : "Start";
    if (!on) sound?.pause();
    else { last = performance.now(); requestAnimationFrame(frame); }
  }
  function restart() {
    clock = 0;
    said = "";
    if (!playing) play(true);
  }
  const press = (set, on) => $$("button", set).forEach((b) => b.setAttribute("aria-pressed", b === on));

  $("#patterns").addEventListener("click", ({ target }) => {
    if (!target.dataset.p) return;
    pattern = target.dataset.p;
    press($("#patterns"), target);
    restart();
  });
  $("#voices").addEventListener("click", ({ target }) => {
    if (target.dataset.v === undefined) return;
    voice = target.dataset.v;
    press($("#voices"), target);
    sound?.pause();
    if (voice) restart();
  });
  $("#play").addEventListener("click", () => play(!playing));
  for (const b of $$("[data-try]")) b.addEventListener("click", () => {
    $(`[data-p="${b.dataset.try}"]`).click();
    $(".breath").scrollIntoView({ block: "center" });
  });
  const strip = $(".strip");
  $$(".arrows button").forEach((b, i) => b.addEventListener("click", () =>
    strip.scrollBy({ left: (i ? 1 : -1) * $("li", strip).offsetWidth, behavior: still.matches ? "auto" : "smooth" })));

  function size() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRows();
    drawStrip();
    draw();
  }
  let width = 0;
  addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; size(); } });
  width = innerWidth;
  size();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  play(playing);
}
