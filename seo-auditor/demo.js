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
  const plural = (n, one, few, many) => { const last = n % 10, tens = n % 100; return `${n} ${last === 1 && tens !== 11 ? one : last >= 2 && last <= 4 && (tens < 12 || tens > 14) ? few : many}`; };
  const plan = {
    // Десяті видно завжди, інакше правка на +0,1 нічого не міняє на екрані. 100 означає, що виправляти нічого, тому 99,96 до неї не округлюємо.
    tenths: value => (value < 100 ? Math.min(99.9, Math.round(value * 10) / 10) : 100).toLocaleString("uk-UA", {minimumFractionDigits: value < 100 ? 1 : 0}),
    gain: points => !(points > 0) ? "" : points < 0.05 ? "<0,1" : "+" + (Math.round(points * 10) / 10).toLocaleString("uk-UA"),
    pages: n => plural(n, "сторінка", "сторінки", "сторінок"),
  };

  // Приклад на першому екрані: справжня карта сайту й та сама формула оцінки, що й у плані.
  // Бали правки — її важливість, помножена на частку сторінок із проблемою.
  const EXAMPLE = {
    pages: 98, sections: ["blog", "catalog", "guide", "services", "projects", "docs"],
    fixes: [
      {title: "Полагодити 8 сторінок з помилкою сервера", problem: "Помилка сервера", tone: 0, weight: 100, kind: "high", own: [39, 45, 50, 54, 57, 65, 72, 75],
        who: "розробнику", now: "HTTP 500", want: "HTTP 200", act: "Знайдіть помилку в журналі сервера й поверніть сторінку.", check: "Програма відкриє ці 8 сторінок ще раз і чекатиме відповіді 200."},
      {title: "Відкрити для Google 6 сторінок", problem: "Закрито від Google", tone: 1, weight: 50, kind: "high", own: [24, 27, 30, 38, 40, 41],
        who: "розробнику", now: "meta robots: noindex", want: "без noindex", act: "Якщо сторінка має бути в пошуку, приберіть noindex. Якщо її закрито свідомо, нічого не змінюйте.", check: "Програма прочитає meta robots і X-Robots-Tag на цих 6 сторінках."},
      {title: "Додати опис 7 сторінкам", problem: "Немає опису для Google", tone: 2, weight: 5, kind: "medium", own: [15, 16, 61, 67, 84, 88, 95],
        who: "контент-менеджеру", now: "meta description немає", want: "суть сторінки, до 920 px", act: "Напишіть, що людина знайде на сторінці й навіщо її відкрити.", check: "Програма знайде опис на цих 7 сторінках і виміряє його ширину."},
      {title: "Підписати картинки на 5 сторінках", problem: "Картинки без підпису", tone: 3, weight: 2, kind: "low", own: [3, 26, 68, 78, 85],
        who: "контент-менеджеру", now: "<img> без alt", want: 'alt="що на картинці"', act: "Опишіть картинки, які несуть зміст. Декоративним залиште порожній alt.", check: "Програма перевірить alt у картинок на цих 5 сторінках."},
    ],
    links: [[52, 69], [37, 94], [22, 74], [31, 91], [13, 86], [32, 90], [43, 80], [47, 53], [73, 81], [77, 29], [12, 79], [93, 23], [51, 71], [25, 46], [59, 89], [36, 96], [70, 21], [82, 64]],
  };
  const CLEAN = 9, MARKS = {high: "M7 7l10 10M7 17 17 7", medium: "M12 5.5v8M12 18v.1", low: "M7 12h10", done: "M6 12.5l4 4 8-9"};
  function demo(box) {
    const {pages, sections, fixes, links} = EXAMPLE, done = new Set(), calm = matchMedia("(prefers-reduced-motion: reduce)");
    const sum = (list, of) => list.reduce((all, fix) => all + of(fix), 0), points = fix => fix.weight * fix.own.length / pages;
    const chosen = () => fixes.filter(fix => done.has(fix)), total = () => 100 - sum(fixes.filter(fix => !done.has(fix)), points);
    const world = h("div", {class: "demo-map", "aria-hidden": "true"}), field = window.seoCubes?.mount(world, {continuous: true, ambient: true, onpick: page => { const fix = fixes.find(item => item.own.includes(page)); if (!fix) return; show(fix, page); task.open = true; }});
    const value = h("strong", {class: "score"}), gained = h("b", {class: "demo-gained"}), spoken = h("span", {class: "visually-hidden", role: "status"});
    const title = h("h2"), stands = h("small"), count = h("p", {class: "demo-count"}), reset = h("button", {type: "button", class: "demo-reset", onclick: clear}, "Скинути");
    const heading = h("summary"), body = h("div", {class: "demo-task-body"}), task = h("details", {class: "demo-task"}, heading, body);
    // Шкала під оцінкою: скільки вже є і які правки додадуть решту. Кольори ті самі, що в кубиків.
    const parts = fixes.map(fix => h("i", {class: fix.kind, style: {"flex-grow": points(fix)}}));
    const scale = h("div", {class: "demo-scale"}, h("i", {style: {"flex-grow": total()}}), parts);
    let shown = 0, frame = 0, finale = 0, phase = 0;

    const path = page => page ? `/${sections[page % sections.length]}/${page}` : "/";
    const problem = page => fixes.find(fix => !done.has(fix) && fix.own.includes(page));
    const labels = () => Array.from({length: pages}, (_, page) => `${path(page)}\n${problem(page)?.problem || "Без помилок"}`);
    // Число доганяє нову оцінку разом із кубиками, а не стрибає.
    function run(to) {
      const from = shown, start = performance.now(), step = now => {
        const part = calm.matches || document.hidden ? 1 : Math.min(1, (now - start) / 700);
        shown = from + (to - from) * (1 - (1 - part) ** 3);
        const [whole, tenth] = plan.tenths(part < 1 ? Math.min(shown, 99.9) : to).split(",");
        value.replaceChildren(whole, ...(tenth ? [h("i", null, "," + tenth)] : []));
        if (part < 1) frame = requestAnimationFrame(step);
      };
      cancelAnimationFrame(frame);
      step(start);
    }
    function draw() {
      const now = total(), list = chosen(), all = list.length === fixes.length, score = plan.tenths(now), touched = plan.pages(sum(list, fix => fix.own.length)), rise = plan.gain(sum(list, points));
      clearTimeout(finale);
      box.classList.remove("perfect");
      title.textContent = all ? "Результат симуляції" : "Оберіть правку й\u00a0подивіться прогноз";
      stands.textContent = list.length ? "прогноз, зі 100" : "зараз, зі 100";
      count.replaceChildren(...(list.length ? [h("b", null, `Обрано ${list.length} з ${fixes.length}`), ` · ${touched}`, h("i", null, " · "), h("b", null, `${rise} бала`)] : [`Нічого не обрано · оцінка ${score}`]));
      reset.classList.toggle("idle", !list.length);
      field?.update({total: pages, tiles: Array.from({length: pages}, (_, page) => problem(page)?.tone ?? CLEAN), labels: labels(), phase, progress: phase / 2});
      parts.forEach((part, i) => part.classList.toggle("done", done.has(fixes[i])));
      const words = !list.length ? `Нічого не обрано. Оцінка зараз ${score} зі 100` : `${all ? "Результат симуляції" : "Прогноз"} ${score} зі 100. Обрано ${list.length} з ${fixes.length}, ${touched}, ${rise.replace("+", "плюс ")} бала`;
      if (spoken.textContent !== words) spoken.textContent = words;
      run(now);
      // Коли виправлено все, кубики складаються в оцінку, як наприкінці справжнього аудиту.
      if (all && field) finale = setTimeout(() => { box.classList.add("perfect"); field.finish(100); }, calm.matches ? 0 : 1100);
    }
    // Готове завдання: одна сторінка, що на ній бачить перевірка і як дізнатися, що виправлено.
    function show(fix, page = fix.own[0]) {
      const rest = fix.own.length - 1, done = h("span", {role: "status"});
      const copy = h("button", {type: "button", class: "demo-copy", onclick: async () => {
        const text = [`${fix.title}, приклад з example.com`, "", `Сторінка: ${path(page)}`, `Зараз: ${fix.now}`, `Має бути: ${fix.want}`, `Що зробити: ${fix.act}`, `Як перевірити: ${fix.check}`, "", "Усі адреси:", ...fix.own.map(one => "- " + path(one))].join("\n");
        try { await navigator.clipboard.writeText(text); done.textContent = "Завдання скопійовано"; } catch { done.textContent = "Браузер не дав скопіювати"; }
      }}, "Скопіювати завдання");
      heading.replaceChildren(h("span", null, `Завдання ${fix.who}`), h("code", null, path(page)));
      body.replaceChildren(h("dl", null, h("dt", null, "Зараз"), h("dd", {class: "now"}, fix.now), h("dt", null, "Має бути"), h("dd", null, fix.want)),
        h("p", null, fix.act, " Те саме ще на ", plural(rest, "сторінці", "сторінках", "сторінках"), "."), h("p", null, h("b", null, "Як перевіримо. "), fix.check),
        h("div", {class: "demo-task-actions"}, copy, h("a", {href: "https://t.me/seoauditor_ua_bot?start=demo", target: "_blank", rel: "noopener noreferrer"}, "Перевірити це на моєму сайті"), done));
    }
    const light = fix => field?.highlight(fix ? page => fix.own.includes(page) : null);
    function toggle(fix, on) {
      box.classList.add("tried");
      on ? done.add(fix) : done.delete(fix);
      light(null);
      show(fix);
      draw();
      if (!on || calm.matches) return;
      gained.textContent = plan.gain(points(fix));
      gained.animate([{opacity: 0, transform: "translateY(18px)"}, {opacity: 1, transform: "none", offset: .3}, {opacity: 1, transform: "translateY(-4px)", offset: .6}, {opacity: 0, transform: "translateY(-22px)"}], {duration: 1200, easing: "ease-out"});
    }
    function clear() {
      done.clear();
      for (const input of inputs) input.checked = false;
      // Кнопка зникає, тож фокус повертаємо до списку.
      inputs[0].focus({preventScroll: true});
      light(null);
      show(fixes[0]);
      draw();
    }
    const inputs = [], rows = fixes.map(fix => {
      const input = h("input", {type: "checkbox", role: "switch", onchange: () => toggle(fix, input.checked), onfocus: () => { if (input.matches(":focus-visible")) light(fix); }, onblur: () => light(null)});
      inputs.push(input);
      return h("label", {class: "demo-fix " + fix.kind, onpointerenter: event => { if (event.pointerType !== "touch") light(fix); }, onpointerleave: () => light(null)}, input,
        h("i", {class: "demo-cube", "aria-hidden": "true"}, h("svg", {viewBox: "0 0 24 24"}, h("path", {class: "todo", d: MARKS[fix.kind]}), h("path", {class: "done", d: MARKS.done}))),
        h("span", null, fix.title), h("b", null, plan.gain(points(fix))));
    });
    box.replaceChildren(h("div", {class: "demo-stage"}, world, h("div", {class: "demo-head"}, title, h("div", {class: "demo-score", "aria-hidden": "true"}, gained, value, scale, stands)), spoken),
      h("div", {class: "demo-tray"}, rows, h("div", {class: "demo-foot"}, count, reset), task));
    show(fixes[0]);
    draw();
    // Спершу кубики стають на місця, а тоді між сторінками починають літати посилання.
    setTimeout(() => { phase = 1; if (!box.classList.contains("perfect")) draw(); field?.setLinks(links); }, 1700);
    document.fonts?.load('600 480px "IBM Plex Sans"', "100").then(() => (window.requestIdleCallback || setTimeout)(() => window.seoCubes?.prepare(100))).catch(() => {});
  }

  demo(document.getElementById("demo"));
})();
