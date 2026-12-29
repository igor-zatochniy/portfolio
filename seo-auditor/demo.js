"use strict";
// The example from the first screen of SEO Auditor, web/static/home.js, with the few helpers that it needs.
(() => {
  const SVG = new Set(["svg", "path"]);
  function h(tag, props, ...children) {
    const node = SVG.has(tag) ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value == null || value === false) continue;
      if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else if (key === "style") Object.entries(value).forEach(([name, v]) => node.style.setProperty(name, v));
      else node.setAttribute(key, value === true ? "" : value);
    }
    node.append(...children.flat(3).filter(child => child != null && child !== false && child !== ""));
    return node;
  }
  const plan = {
    // Оцінка 100 означає, що виправляти нічого: 99,6 до неї не округлюємо.
    whole: value => value < 100 ? Math.min(99, Math.round(value)) : 100,
    gain: points => !(points > 0) ? "" : points < 0.05 ? "<0,1" : "+" + (Math.round(points * 10) / 10).toLocaleString("uk-UA"),
  };

  // Приклад на першому екрані: справжня карта сайту й та сама формула оцінки, що й у плані.
  // Бали правки — її важливість, помножена на частку сторінок із проблемою.
  const EXAMPLE = {
    pages: 98, sections: ["blog", "catalog", "guide", "services", "projects", "docs"],
    fixes: [
      {title: "Полагодити 8 сторінок з помилкою сервера", problem: "Помилка сервера", tone: 0, weight: 100, kind: "high", own: [39, 45, 50, 54, 57, 65, 72, 75]},
      {title: "Відкрити для Google 6 сторінок", problem: "Закрито від Google", tone: 1, weight: 50, kind: "high", own: [24, 27, 30, 38, 40, 41]},
      {title: "Додати опис 7 сторінкам", problem: "Немає опису для Google", tone: 2, weight: 5, kind: "medium", own: [15, 16, 61, 67, 84, 88, 95]},
      {title: "Підписати картинки на 5 сторінках", problem: "Картинки без підпису", tone: 3, weight: 2, kind: "low", own: [3, 26, 68, 78, 85]},
    ],
    links: [[52, 69], [37, 94], [22, 74], [31, 91], [13, 86], [32, 90], [43, 80], [47, 53], [73, 81], [77, 29], [12, 79], [93, 23], [51, 71], [25, 46], [59, 89], [36, 96], [70, 21], [82, 64]],
  };
  const CLEAN = 9, MARKS = {high: "M7 7l10 10M7 17 17 7", medium: "M12 5.5v8M12 18v.1", low: "M7 12h10", done: "M6 12.5l4 4 8-9"};
  function demo(box) {
    const {pages, sections, fixes, links} = EXAMPLE, done = new Set(), calm = matchMedia("(prefers-reduced-motion: reduce)");
    const points = fix => fix.weight * fix.own.length / pages, total = () => fixes.reduce((sum, fix) => done.has(fix) ? sum : sum - points(fix), 100);
    const world = h("div", {class: "demo-map", "aria-hidden": "true"}), field = window.seoCubes?.mount(world, {continuous: true, ambient: true});
    const value = h("strong", {class: "score"}), gained = h("b", {class: "demo-gained"}), spoken = h("span", {class: "visually-hidden", role: "status"});
    // Шкала під оцінкою: скільки вже є і які правки додадуть решту. Кольори ті самі, що в кубиків.
    const parts = fixes.map(fix => h("i", {class: fix.kind, style: {"flex-grow": points(fix)}}));
    const scale = h("div", {class: "demo-scale"}, h("i", {style: {"flex-grow": total()}}), parts);
    let shown = 0, frame = 0, finale = 0, phase = 0, rippled = 0;

    const problem = page => fixes.find(fix => !done.has(fix) && fix.own.includes(page));
    const labels = () => Array.from({length: pages}, (_, page) => `${page ? `/${sections[page % sections.length]}/${page}` : "/"}\n${problem(page)?.problem || "Без помилок"}`);
    // Число доганяє нову оцінку разом із кубиками, а не стрибає.
    function count(to) {
      const from = shown, start = performance.now(), step = now => {
        const part = calm.matches || document.hidden ? 1 : Math.min(1, (now - start) / 700);
        shown = from + (to - from) * (1 - (1 - part) ** 3);
        value.textContent = plan.whole(part < 1 ? Math.min(shown, 99) : to);
        if (part < 1) frame = requestAnimationFrame(step);
      };
      cancelAnimationFrame(frame);
      step(start);
    }
    function draw() {
      const now = total();
      clearTimeout(finale);
      box.classList.remove("perfect");
      field?.update({total: pages, tiles: Array.from({length: pages}, (_, page) => problem(page)?.tone ?? CLEAN), labels: labels(), phase, progress: phase / 2});
      parts.forEach((part, i) => part.classList.toggle("done", done.has(fixes[i])));
      spoken.textContent = `Оцінка ${plan.whole(now)} зі 100`;
      count(now);
      // Коли виправлено все, кубики складаються в оцінку, як наприкінці справжнього аудиту.
      if (done.size === fixes.length && field) finale = setTimeout(() => { box.classList.add("perfect"); field.finish(100); }, calm.matches ? 0 : 1100);
    }
    const light = fix => field?.highlight(fix ? page => fix.own.includes(page) : null);
    function toggle(fix, on) {
      box.classList.add("tried");
      on ? done.add(fix) : done.delete(fix);
      light(null);
      draw();
      if (!on || calm.matches) return;
      gained.textContent = plan.gain(points(fix));
      gained.animate([{opacity: 0, transform: "translateY(18px)"}, {opacity: 1, transform: "none", offset: .3}, {opacity: 1, transform: "translateY(-4px)", offset: .6}, {opacity: 0, transform: "translateY(-22px)"}], {duration: 1200, easing: "ease-out"});
    }
    const rows = fixes.map(fix => {
      const input = h("input", {type: "checkbox", role: "switch", onchange: () => toggle(fix, input.checked), onfocus: () => { if (input.matches(":focus-visible")) light(fix); }, onblur: () => light(null)});
      return h("label", {class: "demo-fix " + fix.kind, onpointerenter: event => { if (event.pointerType !== "touch") light(fix); }, onpointerleave: () => light(null)}, input,
        h("i", {class: "demo-cube", "aria-hidden": "true"}, h("svg", {viewBox: "0 0 24 24"}, h("path", {class: "todo", d: MARKS[fix.kind]}), h("path", {class: "done", d: MARKS.done}))),
        h("span", null, fix.title), h("b", null, plan.gain(points(fix))));
    });
    box.replaceChildren(h("div", {class: "demo-stage"}, world, h("div", {class: "demo-head"}, h("h2", null, "Спробуйте на\u00a0прикладі"), h("div", {class: "demo-score", "aria-hidden": "true"}, gained, value, scale, h("small", null, "зі 100"))), spoken), h("div", {class: "demo-tray"}, rows));
    draw();
    // Спершу кубики стають на місця, а тоді між сторінками починають літати посилання.
    setTimeout(() => { phase = 1; if (!box.classList.contains("perfect")) draw(); field?.setLinks(links); }, 1700);
    document.fonts?.load('600 480px "IBM Plex Sans"', "100").then(() => (window.requestIdleCallback || setTimeout)(() => window.seoCubes?.prepare(100))).catch(() => {});
    // Кожна літера адреси пускає хвилю по кубиках: форма й карта — одне ціле.
    return () => { if (performance.now() - rippled < 260) return; rippled = performance.now(); field?.ripple(Math.floor(Math.random() * pages)); };
  }

  demo(document.getElementById("demo"));
})();
