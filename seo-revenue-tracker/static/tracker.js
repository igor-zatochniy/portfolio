"use strict";
// Every page works without this file: it adds numbers under the pointer and movement.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const smooth = "cubic-bezier(.2,.8,.2,1)", even = "cubic-bezier(.65,0,.35,1)";
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];

  // The same numbers are in the tables and in the names of links.
  const tips = box => {
    const tip = document.createElement("div");
    tip.className = "tip";
    tip.setAttribute("aria-hidden", "true");
    box.append(tip);
    const show = mark => {
      const strong = document.createElement("strong");
      strong.textContent = mark.dataset.text;
      tip.replaceChildren(strong, ...[mark.dataset.name, ...mark.dataset.lines.split("|")].filter(Boolean).map(text => {
        const line = document.createElement("div");
        line.textContent = text;
        return line;
      }));
      const frame = box.getBoundingClientRect(), bar = (mark.querySelector(".bar") ?? mark.querySelector("svg") ?? mark).getBoundingClientRect();
      const left = Math.max(8, Math.min(bar.left + bar.width / 2 - frame.left - tip.offsetWidth / 2, frame.width - tip.offsetWidth - 8));
      tip.style.transform = `translate(${left}px,${bar.top - frame.top - tip.offsetHeight - 10}px)`;
      tip.classList.add("on");
    };
    const hide = () => tip.classList.remove("on");
    for (const mark of all("[data-name]", box)) {
      mark.addEventListener("pointerenter", () => show(mark));
      mark.addEventListener("pointerleave", hide);
      mark.addEventListener("focus", () => { if (mark.matches(":focus-visible")) show(mark); });
      mark.addEventListener("blur", hide);
    }
  };

  // Movement. Everything stands in its place already; an element only starts
  // from somewhere else, and only when it comes into view. What the screen shows
  // from the beginning, down to its last line, does not wait.
  const waiting = new Map(), first = new Map();
  const onScreen = place => {
    if (!first.has(place)) {
      const { top, bottom } = place.getBoundingClientRect();
      first.set(place, top < innerHeight && bottom > 0);
    }
    return first.get(place);
  };
  const seen = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      for (const play of waiting.get(target) ?? []) play();
      waiting.delete(target);
    }
  }, { rootMargin: "0px 0px -12% 0px" });
  const when = (place, play) => {
    if (onScreen(place)) return play();
    if (!waiting.has(place)) waiting.set(place, []);
    waiting.get(place).push(play);
    seen.observe(place);
  };
  const move = (place, element, frames, options) => {
    if (!element) return;
    const animation = element.animate(frames, { fill: "backwards", easing: smooth, duration: 700, ...options });
    animation.pause();
    when(place, () => animation.play());
  };

  // A number that runs to its value. It is written as the page writes it.
  const run = (place, value, from, to, duration, delay = 0) => {
    const last = value.textContent, commas = document.documentElement.lang === "en";
    if (/[.,]\d{1,2}$/.test(last) && !commas || !(to > 0) || from === to) return;
    const write = n => {
      const digits = String(Math.round(n));
      return !commas && digits.length < 5 ? digits : digits.replace(/\B(?=(\d{3})+$)/g, commas ? "," : "\u00a0");
    };
    if (write(to) !== last) return; // decimals or another form: leave it alone
    value.textContent = write(from);
    const stop = () => { value.textContent = last; };
    addEventListener("beforeprint", stop);
    addEventListener("pagehide", stop);
    when(place, () => {
      const start = performance.now() + delay;
      const step = now => {
        const part = Math.min(1, Math.max(0, (now - start) / duration));
        const eased = part < .5 ? 4 * part ** 3 : 1 - (2 - 2 * part) ** 3 / 2;
        value.textContent = part === 1 ? last : write(from + (to - from) * eased);
        if (part < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };

  const drain = (place, gauge, slow, delay = 0) => {
    const there = gauge.querySelector(".there"), gone = gauge.querySelector(".gone");
    const width = parseFloat(there.getAttribute("width")) || 1;
    const more = gauge.classList.contains("more");
    there.style.transformOrigin = "left";
    move(place, there, [{ transform: `scaleX(${more ? 0 : 100 / width})` }, { transform: "none" }], { duration: 1500 * slow, easing: even, delay });
    move(place, gone, [{ clipPath: more ? "inset(-1px 100% -1px 0)" : "inset(-1px -1px -1px 100%)" }, { clipPath: "inset(-1px)" }], { duration: 1500 * slow, easing: even, delay });
  };

  const animate = () => {
    if (calm.matches) return;
    // The whole story is told once; after that the pages are quick.
    let slow = 1;
    const hero = document.querySelector("[data-intro]");
    if (hero) {
      try {
        const key = "seen " + hero.dataset.intro;
        if (sessionStorage.getItem(key)) slow = .45;
        sessionStorage.setItem(key, "1");
      } catch {} // storage is off: tell it again
    }

    for (const value of all(".hero-value[data-to]")) {
      const digits = value.querySelector(".digits");
      if (digits) run(hero, digits, Number(value.dataset.from ?? 0), Number(value.dataset.to), 1500 * slow);
    }
    for (const gauge of all(".hero .gauge")) drain(hero, gauge, slow);
    all(".hero-words>*,.gauge-text,.hero .tiles>div,.facts>*").forEach((element, i) => {
      if (hero?.contains(element)) move(hero, element, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { delay: (500 + 90 * i) * slow });
    });

    // The spectrum lights up. Then the pages that lost their visitors go out.
    for (const beams of all(".beams")) {
      const lying = beams.classList.contains("rows");
      const from = lying ? "scaleX(0)" : "scaleY(0)";
      all(".beam", beams).forEach((beam, i) => {
        const delay = (lying ? 90 : 16) * i * slow, up = 1000 * slow;
        const light = beam.querySelector(".light"), was = beam.querySelector(".was"), words = beam.querySelector(".words");
        move(beams, light, [{ transform: from }, { transform: "none" }], { delay, duration: up });
        const out = 1050 * slow + delay;
        if (was) {
          const height = Math.max(.001, parseFloat(light.getAttribute("height")) / 340);
          was.style.transformOrigin = "0 340px";
          move(beams, was, [
            { opacity: 1, transform: "scaleY(0)", easing: smooth },
            { opacity: 1, transform: "scaleY(1)", offset: .45, easing: "linear" },
            { opacity: 1, transform: "scaleY(1)", offset: .58, easing: "cubic-bezier(.6,0,.9,.4)" },
            { opacity: 1, transform: `scaleY(${height})` }], { delay, duration: 2200 * slow, easing: "linear" });
        }
        const edge = beam.querySelector(".edge");
        if (edge && !lying) move(beams, edge, [{ strokeDasharray: "1 1", strokeDashoffset: 1 }, { strokeDasharray: "1 1", strokeDashoffset: 0 }], { delay: out + 100 * slow, duration: 1300 * slow, easing: even });
        move(beams, beam.querySelector(".hatched"), [{ opacity: 0 }, { opacity: 1 }], { delay: out + 900 * slow });
        move(beams, words, [{ opacity: 0 }, { opacity: 1 }], { delay: was ? out + 700 * slow : delay + 450 * slow });
      });
      move(beams, beams.querySelector(".tail"), [{ opacity: 0 }, { opacity: 1 }], { delay: 700 * slow, duration: 1000 * slow });
    }

    for (const plot of all(".plot")) {
      const columns = all(".column", plot);
      columns.forEach((column, i) => {
        const delay = 420 * i / columns.length;
        move(plot, column.querySelector(".bar"), [{ transform: "scaleY(0)" }, { transform: "none" }], { delay, duration: 800 });
        move(plot, column.querySelector(".figure"), [{ opacity: 0 }, { opacity: 1 }], { delay: delay + 600, duration: 400 });
      });
    }
    for (const box of all(".curve-box")) {
      move(box, box.querySelector("svg"), [{ clipPath: "inset(-10px 100% -10px 0)" }, { clipPath: "inset(-10px -10px -10px 0)" }], { duration: 1400, easing: even });
      move(box, box.querySelector(".last"), [{ opacity: 0 }, { opacity: 1 }], { delay: 1250, duration: 400 });
    }

    // One page: the loss comes in as a wave.
    for (const band of all(".band")) {
      move(band, band, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], { duration: 900 * slow, easing: even });
      move(band, band.querySelector(".change path"), [{ clipPath: "inset(-4px 100% -4px 0)" }, { clipPath: "inset(-4px)" }], { delay: 550 * slow, duration: 600 * slow, easing: even });
      move(band, band.querySelector(".to"), [{ opacity: 0, transform: "translateX(-.12em)" }, { opacity: 1, transform: "none" }], { delay: 900 * slow });
      drain(band, band.querySelector(".gauge"), slow, 700 * slow);
    }
    for (const equation of all(".equation")) {
      [...equation.children].forEach((element, i) => move(equation, element, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { delay: 130 * i }));
    }
    for (const strip of all(".strip,.parts")) {
      const place = strip.closest(".bench") ?? strip; // both strips and the ribbon are one picture
      all(":scope>a,:scope>svg", strip).forEach((piece, i) => {
        move(place, piece.querySelector("rect"), [{ transform: "scaleY(0)", transformOrigin: "0 100%", transformBox: "fill-box" }, { transform: "none", transformOrigin: "0 100%", transformBox: "fill-box" }], { delay: 60 * i, duration: 900 });
        move(place, piece.querySelector("text")?.parentNode, [{ opacity: 0 }, { opacity: 1 }], { delay: 60 * i + 450 });
      });
    }
    for (const ribbons of all(".ribbons")) move(ribbons.closest(".bench") ?? ribbons, ribbons, [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0)" }], { delay: 500, duration: 900, easing: even });
    for (const fill of all(".share .fill")) {
      fill.style.transformOrigin = "left";
      move(fill.closest("table"), fill, [{ transform: "scaleX(0)" }, { transform: "none" }], { delay: 200, duration: 900 });
    }
  };
  addEventListener("beforeprint", () => { for (const animation of document.getAnimations()) animation.finish(); });

  const wire = root => {
    for (const box of all(".tips", root)) tips(box);
    for (const button of all("[data-copy]", root)) {
      button.addEventListener("click", async () => {
        const source = document.querySelector(button.dataset.copy), name = button.textContent;
        try {
          await navigator.clipboard.writeText(source.value);
          button.textContent = button.dataset.copied;
          setTimeout(() => { button.textContent = name; }, 2000);
        } catch { // no permission: show the list to copy by hand
          source.hidden = false;
          source.select();
        }
      });
    }
    for (const button of all("[data-print]", root)) button.addEventListener("click", () => print());
    for (const select of all("[data-submit]", root)) select.addEventListener("change", () => select.form.requestSubmit());

    for (const link of all("[data-swap] a", root)) {
      link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        swap(link.href, true);
      });
    }
    fixes(root);
    for (const box of all(".scroll", root)) watch(box);
  };

  // A wide table moves sideways. Then it can be reached and moved with the
  // keyboard, has a name, and shows that it goes on.
  const fit = box => {
    const wide = box.scrollWidth > box.clientWidth + 1;
    box.classList.toggle("before", wide && box.scrollLeft > 2);
    box.classList.toggle("after", wide && box.scrollLeft < box.scrollWidth - box.clientWidth - 2);
    if (wide === box.hasAttribute("tabindex")) return;
    if (wide) {
      box.tabIndex = 0;
      box.setAttribute("role", "region");
      const title = box.closest("section,details,main").querySelector("h2,summary,h1");
      box.setAttribute("aria-label", box.dataset.label ?? title?.textContent.trim() ?? document.title);
    } else for (const name of ["tabindex", "role", "aria-label"]) box.removeAttribute(name);
  };
  const sizes = new ResizeObserver(entries => { for (const { target } of entries) fit(target.closest(".scroll")); });
  const watch = box => {
    sizes.observe(box);
    if (box.firstElementChild) sizes.observe(box.firstElementChild);
    box.addEventListener("scroll", () => fit(box), { passive: true });
  };

  // One fix is chosen: the top of the screen tells about it, the list has it
  // open, and its code is in the address, so that Back and a link find it.
  const beside = matchMedia("(min-width: 1180px)");
  const row = code => document.getElementById(code || " ")?.closest(".fix[id]") ?? null;
  const inAddress = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; } };
  const choose = code => {
    const chosen = row(code);
    if (!chosen) return;
    for (const element of all("[data-pick]")) element.hidden = element.dataset.pick !== code;
    for (const element of all("[data-piece]")) element.classList.toggle("on", element.dataset.piece === code);
    const ribbon = document.querySelector(".ribbons .on");
    ribbon?.parentNode.append(ribbon); // over the others
    chosen.open = true;
    for (const link of all("[data-swap] a")) link.hash = code;
  };
  const pick = code => {
    choose(code);
    if (inAddress() !== code) history.pushState(null, "", "#" + encodeURIComponent(code));
  };
  const room = () => { // the open fix stands beside the list, so the list is at least as high
    const list = document.querySelector(".fixes"), sheet = list?.querySelector(".fix[open] .sheet");
    if (list) list.style.minHeight = beside.matches && sheet ? sheet.offsetHeight + "px" : "";
  };
  const fixes = root => {
    const list = root.querySelector(".fixes");
    if (!list) return;
    for (const summary of all(".fix>summary", list)) {
      const fix = summary.parentNode;
      summary.addEventListener("click", event => {
        event.preventDefault();
        if (!fix.open) pick(fix.id); else if (!beside.matches) fix.open = false;
      });
      fix.addEventListener("toggle", room);
    }
    for (const piece of all("a[data-piece]", root)) {
      piece.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        pick(piece.dataset.piece);
      });
    }
    const missing = root.querySelector("[data-missing]"), code = inAddress();
    if (missing) missing.hidden = !code || Boolean(document.getElementById(code));
    choose(row(code) ? code : list.querySelector(".fix[open]")?.id);
    room();
  };
  beside.addEventListener("change", room);

  // Another order of the same list: the strips change places, every row goes to
  // its new one, and the chosen fix stays chosen.
  const screen = address => address.pathname + address.search;
  let shown = screen(location);
  const swap = async (address, forward) => {
    const name = on => {
      for (const element of all(".fix,.places,.strip,.ribbons,.bench-foot,.list>.split")) {
        element.style.viewTransitionName = !on ? "" : element.id ? "fix-" + element.id.replace(/[^\w-]/g, "-") : "order-" + element.classList[element.classList.length - 1];
      }
      // Beside the list, the open fix stays where it is.
      const sheet = beside.matches && document.querySelector(".fix[open] .sheet");
      if (sheet) sheet.style.viewTransitionName = on ? "order-sheet" : "";
      document.documentElement.classList.toggle("reorder", on);
    };
    try {
      const answer = await fetch(address);
      if (!answer.ok) throw new Error(answer.statusText);
      const next = new DOMParser().parseFromString(await answer.text(), "text/html").querySelector("main");
      if (!next) throw new Error("no page");
      const focused = forward && document.activeElement?.closest("[data-swap]");
      const put = () => {
        document.querySelector("main").replaceWith(document.adoptNode(next));
        if (forward) history.pushState(null, "", address);
        shown = screen(location);
        for (const field of all("input[name=here]")) field.value = shown;
        wire(next);
        if (focused) next.querySelector("[data-swap] [aria-current]")?.focus({ preventScroll: true });
      };
      if (!document.startViewTransition || calm.matches) return put();
      name(true);
      await document.startViewTransition(() => { put(); name(true); }).finished;
      name(false);
    } catch {
      location.assign(address);
    }
  };
  addEventListener("popstate", () => {
    if (screen(location) !== shown) return swap(location.href, false);
    const list = document.querySelector(".fixes");
    if (list) choose(row(inAddress()) ? inAddress() : all("[data-pick]")[0]?.dataset.pick);
  });

  // The address that was pressed grows into the title of the next page.
  let pressed;
  addEventListener("click", event => { pressed = event.target.closest?.("a[href]"); }, true);
  addEventListener("pageswap", event => {
    if (event.viewTransition && pressed && !pressed.closest("svg,.top") && /\/pages\/\d+\.html$/.test(pressed.pathname)) pressed.style.viewTransitionName = "address";
  });
  addEventListener("pagereveal", event => {
    if (!event.viewTransition) return;
    const title = document.querySelector("h1.address");
    if (title) title.style.viewTransitionName = "address";
    event.viewTransition.finished.then(() => { if (title) title.style.viewTransitionName = ""; });
  });

  document.querySelector(".screens [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });

  // The list of sites closes like a menu.
  const sites = document.querySelector(".sites");
  addEventListener("pointerdown", event => { if (sites?.open && !sites.contains(event.target)) sites.open = false; });
  addEventListener("keydown", event => {
    if (event.key !== "Escape" || !sites?.open) return;
    sites.open = false;
    sites.querySelector("summary").focus();
  });

  wire(document);
  animate();

  const progress = document.querySelector("[data-progress]");
  if (progress?.dataset.busy === "true") {
    const bar = progress.querySelector("progress"), text = progress.querySelector("span");
    const ask = async () => {
      try {
        const answer = await (await fetch(progress.dataset.progress)).json();
        if (!answer.busy) return location.reload();
        text.textContent = answer.text;
        if (answer.share > 0) bar.value = answer.share; else bar.removeAttribute("value");
      } catch {} // the program may be starting again
      setTimeout(ask, 2000);
    };
    ask();
  }
})();
