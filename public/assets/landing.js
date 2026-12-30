// The editor on the landing page. It works like the app: tap a part, get its tool, see the change at once.
(() => {
  "use strict";
  const WHITE = "#FFFFFF", INK = "#1C1C1E";
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const press = (buttons, pressed) => buttons.forEach(button => button.setAttribute("aria-pressed", button === pressed));

  // Contrast, as in the app: a new background changes the text to white or black when the ratio is below 3:1.
  const luminance = color => {
    const channels = color.match(/#[0-9A-F]{6}/gi).map(hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255));
    const [r, g, b] = [0, 1, 2].map(i => channels.reduce((sum, c) => sum + c[i], 0) / channels.length)
      .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  };
  const contrast = (a, b) => {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + .05) / (low + .05);
  };
  const readable = (text, background) => contrast(text, background) >= 3 ? text
    : contrast(WHITE, background) > contrast(INK, background) ? WHITE : INK;

  // Text parts: words, font, size, color, and the background in the hero.
  all(document, "[data-editor]").forEach(editor => {
    const text = editor.querySelector("[data-text]"), mirror = editor.querySelector("[data-mirror]");
    const panels = all(editor, "[data-panel]"), rows = all(editor, "button.panel-row"), resets = all(editor, "[data-reset]");
    const fonts = all(editor, "[data-font]"), colors = all(editor, "[data-color]"), backgrounds = all(editor, "[data-background]");
    const size = editor.querySelector("[data-size]"), value = name => editor.querySelector(`[data-value="${name}"]`);
    const singleLine = text.hasAttribute("data-single-line"), limit = singleLine ? 24 : 80;
    const start = {
      text: text.textContent, font: "Rounded", size: size.value,
      color: colors.find(button => button.getAttribute("aria-pressed") === "true").dataset.color,
      background: backgrounds.find(button => button.getAttribute("aria-pressed") === "true")?.dataset.background
    };
    let state = { ...start };

    // The largest size, up to the chosen one, at which the words stay inside the widget.
    const fit = () => {
      const unit = parseFloat(getComputedStyle(text).maxWidth) / 206;
      const fits = () => text.scrollWidth <= text.clientWidth + 1 && (singleLine || text.offsetHeight <= 130 * unit);
      let scale = 1;
      editor.style.setProperty("--text-fit", scale);
      while (scale > .2 && !fits()) editor.style.setProperty("--text-fit", scale = Math.round((scale - .04) * 100) / 100);
    };
    const render = () => {
      const font = fonts.find(button => button.dataset.font === state.font);
      editor.style.setProperty("--text-font", getComputedStyle(font).fontFamily);
      editor.style.setProperty("--text-size", state.size / 100);
      editor.style.setProperty("--text-color", state.color);
      if (state.background) editor.style.setProperty("--back", state.background);
      if (mirror) mirror.textContent = state.text;
      press(fonts, font);
      press(colors, colors.find(button => button.dataset.color === state.color));
      press(backgrounds, backgrounds.find(button => button.dataset.background === state.background));
      value("font").textContent = state.font;
      value("size").textContent = `${state.size}%`;
      value("color").style.setProperty("--dot", state.color);
      size.value = state.size;
      const changed = Object.keys(start).some(key => state[key] !== start[key]);
      resets.forEach(button => { button.hidden = !changed; });
      fit();
    };
    const set = change => { state = { ...state, ...change }; render(); };
    const select = part => {
      if (!panels.some(panel => panel.dataset.panel === part)) return;
      editor.dataset.selected = part;
      panels.forEach(panel => { panel.hidden = panel.dataset.panel !== part; });
    };

    const words = () => text.innerText.replace(/\u00A0/g, " ").replace(/\n$/, "");
    text.addEventListener("focus", () => select("text"));
    text.addEventListener("input", () => set({ text: words() }));
    text.addEventListener("blur", () => { if (!words().trim()) { text.textContent = start.text; set({ text: start.text }); } });
    text.addEventListener("keydown", event => {
      if (event.key === "Escape" || (singleLine && event.key === "Enter")) { event.preventDefault(); text.blur(); }
    });
    // Plain text only, and not more than the widget can show.
    const insert = added => {
      const room = limit - words().length + String(getSelection()).length;
      const clean = (singleLine ? added.replace(/\s+/g, " ") : added.replace(/\r/g, "")).slice(0, Math.max(0, room));
      if (clean) document.execCommand("insertText", false, clean);
    };
    text.addEventListener("paste", event => { event.preventDefault(); insert(event.clipboardData.getData("text/plain")); });
    text.addEventListener("drop", event => event.preventDefault());
    text.addEventListener("beforeinput", event => {
      if (event.inputType.startsWith("format")) event.preventDefault();
      if (event.inputType === "insertText" && !event.isComposing && getSelection().isCollapsed && words().length >= limit) event.preventDefault();
    });

    rows.forEach(row => row.addEventListener("click", () => {
      // On a phone the hero's rows are tabs, so one of them stays open.
      const tabs = getComputedStyle(row.parentElement).display === "grid";
      const open = tabs || row.getAttribute("aria-expanded") !== "true";
      rows.forEach(other => {
        const isOpen = other === row && open;
        other.setAttribute("aria-expanded", isOpen);
        document.getElementById(other.getAttribute("aria-controls")).hidden = !isOpen;
      });
    }));
    fonts.forEach(button => button.addEventListener("click", async () => {
      set({ font: button.dataset.font });
      await document.fonts.ready;
      fit();
    }));
    size.addEventListener("input", () => set({ size: size.value }));
    colors.forEach(button => button.addEventListener("click", () => set({ color: button.dataset.color })));
    backgrounds.forEach(button => button.addEventListener("click", () =>
      set({ background: button.dataset.background, color: readable(state.color, button.dataset.background) })));
    all(editor, "[data-select]").forEach(button => button.addEventListener("click", () => {
      select(button.dataset.select);
      if (button.closest("[data-panel]")) rows[0].focus();
    }));
    resets.forEach(button => button.addEventListener("click", () => { text.textContent = start.text; set(start); }));
    addEventListener("resize", fit);
    document.fonts.ready.then(fit);
  });

  // The ruler: one tick is one day. "Today" in the examples is June 9, 2027.
  all(document, "[data-days]").forEach(step => {
    const ruler = step.querySelector("[data-ruler]"), input = ruler.querySelector("input");
    const show = () => {
      const days = Number(input.value), date = new Date(2027, 5, 9 + days);
      const label = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      ruler.style.setProperty("--day", days);
      step.querySelector("[data-days-number]").textContent = days;
      step.querySelector("[data-days-unit]").textContent = days === 1 ? "day to go" : "days to go";
      step.querySelector("[data-days-date]").textContent = label;
      input.setAttribute("aria-valuetext", `${days}, ${label}`);
    };
    let from = null;
    ruler.addEventListener("pointerdown", event => { from = { x: event.clientX, days: Number(input.value) }; ruler.setPointerCapture(event.pointerId); });
    ruler.addEventListener("pointermove", event => { if (from) { input.value = from.days + Math.round((from.x - event.clientX) / 14); show(); } });
    ["pointerup", "pointercancel"].forEach(name => ruler.addEventListener(name, () => { from = null; }));
    input.addEventListener("input", show);
    show();
  });

  // Colors: a tap changes the background, a drag changes the part under the finger.
  all(document, "[data-drop]").forEach(step => {
    const widget = step.querySelector(".widget"), parts = all(step, "[data-drop-part]"), dots = all(step, "[data-background]");
    let textColors = new Map(parts.filter(part => part !== widget).map(part => [part, "#3A1D00"]));
    const paint = (part, color) => {
      if (part === widget) {
        widget.style.setProperty("--w-bg", color);
        press(dots, dots.find(dot => dot.dataset.background === color));
        textColors.forEach((current, text) => paint(text, readable(current, color)));
      } else {
        textColors.set(part, color);
        const gradient = color.startsWith("linear");
        part.style.background = gradient ? color : "";
        part.style.backgroundClip = part.style.webkitBackgroundClip = gradient ? "text" : "";
        part.style.color = gradient ? "transparent" : color;
        part.style.opacity = 1;
      }
    };
    dots.forEach(dot => {
      let drag = null, dropped = false;
      const partAt = event => document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-drop-part]");
      const target = part => parts.forEach(other => other.classList.toggle("is-target", other === part));
      dot.addEventListener("pointerdown", event => { drag = { x: event.clientX, y: event.clientY }; dropped = false; dot.setPointerCapture(event.pointerId); });
      dot.addEventListener("pointermove", event => {
        if (!drag) return;
        if (!drag.ghost && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6) {
          drag.ghost = document.body.appendChild(Object.assign(document.createElement("div"), { className: "dragged-color" }));
          drag.ghost.style.background = dot.dataset.background;
        }
        if (!drag.ghost) return;
        Object.assign(drag.ghost.style, { left: `${event.clientX}px`, top: `${event.clientY}px` });
        target(partAt(event));
      });
      const end = event => {
        if (drag?.ghost) {
          drag.ghost.remove();
          dropped = true;
          const part = event.type === "pointerup" && partAt(event);
          if (part) paint(part, dot.dataset.background);
          target(null);
        }
        drag = null;
      };
      dot.addEventListener("pointerup", end);
      dot.addEventListener("pointercancel", end);
      dot.addEventListener("click", () => { if (!dropped) paint(widget, dot.dataset.background); dropped = false; });
    });
  });
})();
