(() => {
  const C = window.RADIO_CONFIG || {};
  const $ = id => document.getElementById(id);
  const base = (C.server || "").replace(/\/$/, "");
  const streamUrl = base ? `${base}/${C.mount || "radio"}` : "";
  const audio = $("audio");
  let playing = false, ctx, analyser;

  // כותרת
  document.title = C.name || "רדיו להכל";
  const words = (C.name || "רדיו להכל").split(" ");
  $("name").innerHTML = words.length > 1
    ? `${words[0]} <span class="accent">${words.slice(1).join(" ")}</span>` : words[0];
  $("tagline").textContent = C.tagline || "";

  // נגן
  audio.volume = +$("volume").value;
  $("volume").oninput = e => audio.volume = +e.target.value;
  $("play").onclick = () => {
    if (!streamUrl) return setStatus("התחנה עוד לא מחוברת לשרת (ערוך את config.js)");
    if (playing) {
      audio.pause(); audio.removeAttribute("src"); audio.load();
      return setPlaying(false);
    }
    audio.src = streamUrl + "?t=" + Date.now(); // תמיד מהרגע החי
    audio.play().then(() => { setPlaying(true); initViz(); })
      .catch(() => setStatus("לא הצלחנו להתחבר לשידור"));
  };
  audio.onerror = () => { if (playing) { setPlaying(false); setStatus("השידור נקטע, נסה שוב"); } };
  function setPlaying(p) {
    playing = p; $("ico-play").hidden = p; $("ico-stop").hidden = !p;
    $("play").setAttribute("aria-label", p ? "עצור" : "נגן");
  }
  function setStatus(t, ok) { $("status").textContent = t; $("status").className = "status" + (ok ? " ok" : ""); }

  // מה מתנגן + מאזינים (Icecast status-json)
  const history = JSON.parse(localStorage.getItem("history") || "[]");
  async function poll() {
    if (!base) { setStatus("מצב תצוגה - השרת עוד לא הוגדר"); return; }
    try {
      const r = await fetch(`${base}/status-json.xsl`, { cache: "no-store" });
      const j = await r.json();
      let src = j.icestats.source || [];
      if (!Array.isArray(src)) src = [src];
      const s = src.find(x => (x.listenurl || "").endsWith("/" + (C.mount || "radio"))) || src[0];
      if (!s) throw 0;
      const title = s.title || s.server_name || "משדרים";
      $("title").textContent = title;
      $("listeners").textContent = s.listeners ?? 0;
      $("onair").classList.add("live"); setStatus("בשידור", true);
      if (history[0]?.title !== title) {
        history.unshift({ title, at: new Date().toTimeString().slice(0, 5) });
        history.length = Math.min(history.length, 8);
        localStorage.setItem("history", JSON.stringify(history));
      }
    } catch {
      $("onair").classList.remove("live"); setStatus("התחנה לא משדרת כרגע");
    }
    renderHistory();
  }
  function renderHistory() {
    $("history").innerHTML = history.length
      ? history.map(h => `<li><span>${esc(h.title)}</span><span class="time">${h.at}</span></li>`).join("")
      : `<li class="empty">עוד לא התנגן כלום</li>`;
  }
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // לוח שידורים
  function renderSchedule() {
    const now = new Date(), day = now.getDay(), hm = now.toTimeString().slice(0, 5);
    const dn = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
    const items = C.schedule || [];
    $("schedule").innerHTML = items.length ? items.map(s => {
      const cur = s.days.includes(day) && hm >= s.from && hm < s.to;
      const days = s.days.map(d => dn[d]).join(", ");
      return `<li class="${cur ? "current" : ""}"><span>${cur ? "● " : ""}${esc(s.title)} <small class="time">${days}</small></span><span class="time">${s.from}-${s.to}</span></li>`;
    }).join("") : `<li class="empty">אין תוכניות קבועות</li>`;
  }

  // ויזואלייזר
  const cv = $("viz"), g = cv.getContext("2d");
  function initViz() {
    if (ctx) { ctx.resume(); return; }
    try {
      ctx = new AudioContext();
      analyser = ctx.createAnalyser(); analyser.fftSize = 128;
      ctx.createMediaElementSource(audio).connect(analyser);
      analyser.connect(ctx.destination);
    } catch { analyser = null; }
  }
  const data = new Uint8Array(64);
  (function draw(t) {
    const w = cv.width = cv.clientWidth * devicePixelRatio, h = cv.height = cv.clientHeight * devicePixelRatio;
    g.clearRect(0, 0, w, h);
    const n = 40, bw = w / n;
    if (analyser && playing) analyser.getByteFrequencyData(data);
    for (let i = 0; i < n; i++) {
      let v = analyser && playing ? data[i] / 255
        : playing ? 0.3 + 0.25 * Math.sin(t / 300 + i * 0.6) : 0.05 + 0.03 * Math.sin(t / 900 + i);
      const bh = Math.max(4, v * h * 0.9);
      g.fillStyle = i % 3 === 0 ? "#f0508c" : i % 3 === 1 ? "#7b7bf0" : "#3ecf8e";
      g.beginPath(); g.roundRect(i * bw + bw * 0.2, h - bh, bw * 0.6, bh, 4); g.fill();
    }
    requestAnimationFrame(draw);
  })(0);

  renderSchedule(); renderHistory(); poll();
  setInterval(poll, 10000); setInterval(renderSchedule, 60000);
})();
