"use strict";

(() => {
  const DAY = 86400000;
  const pad = value => String(value).padStart(2, "0");

  // В календаре разрешаем 29 февраля. В обычном году после 28-го сразу идёт март.
  function validDate(value) {
    if (typeof value !== "string" || !/^\d{2}-\d{2}$/.test(value)) return false;
    const [month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(2000, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }

  function calendar(config, now, preview, showTimer = true) {
    const offset = Number.isFinite(config.utcOffsetHours) ? config.utcOffsetHours : 6;
    const local = new Date(now + offset * 3600000);
    const year = local.getUTCFullYear();
    const today = pad(local.getUTCMonth() + 1) + "-" + pad(local.getUTCDate());
    const entries = Object.entries(config.events || {}).filter(([, event]) =>
      event?.enabled === true && ["newyear", "winter", "halloween", "custom"].includes(event.theme)
    );
    const mode = preview && entries.some(([key]) => key === preview) ? preview : config.mode;
    const match = entries.find(([key, { from, to }]) => {
      if (mode !== "auto") return key === mode;
      if (!validDate(from) || !validDate(to)) return false;
      return from <= to ? from <= today && today <= to : today >= from || today <= to;
    });
    const event = config.mode === "off" || preview === "off" ? null : match?.[1];
    const greeting = event?.theme === "newyear" &&
      (local.getUTCMonth() === 0 || (event.from > event.to && today <= event.to));
    const countdown = event?.theme === "newyear" && !greeting;
    return {
      event, year, greeting,
      seconds: countdown ? Math.ceil((Date.UTC(year + 1, 0, 1) - local.getTime()) / 1000) : 0,
      // Пересчёт от реальных часов предотвращает накопление ошибки таймера.
      delay: countdown && showTimer ? 1000 - local.getUTCMilliseconds() : DAY - local.getTime() % DAY,
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = calendar;
    return;
  }

  const config = window.TL_EVENTS;
  if (!config || config.mode === "off") return;
  const preview = new URLSearchParams(location.search).get("event");
  const root = document.documentElement;
  const panel = document.getElementById("tlEvent");
  const yearLabel = document.getElementById("year");
  const timer = panel?.querySelector("[role=timer]");
  const digits = timer?.querySelectorAll("b");
  let lastEvent, lastYear, lastGreeting, timeout;

  function update() {
    clearTimeout(timeout);
    if (document.hidden) return;
    const { event, year, greeting, seconds, delay } = calendar(config, Date.now(), preview, Boolean(timer));
    if (lastEvent !== event || lastYear !== year || lastGreeting !== greeting) {
      if (event) root.dataset.event = event.theme;
      else delete root.dataset.event;
      if (event?.color && CSS.supports("color", event.color)) {
        root.style.setProperty("--tl-acid", event.color);
      } else {
        root.style.removeProperty("--tl-acid");
      }
      if (yearLabel) yearLabel.textContent = year;
      if (panel) {
        panel.hidden = !event;
        timer.hidden = !seconds;
        if (event) {
          const title = greeting ? "С Новым " + year + " годом!" : "До " + (year + 1) + " года";
          panel.querySelector(".tl-event-title").textContent = event.theme === "newyear" ? title : event.title;
          panel.querySelector(".tl-event-city").textContent = config.city;
          if (greeting && lastYear === year - 1 && lastEvent === event) {
            document.dispatchEvent(new Event("tl:midnight"));
          }
        }
      }
      lastEvent = event;
      lastYear = year;
      lastGreeting = greeting;
    }
    if (timer && seconds) {
      const units = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
        Math.floor(seconds / 60) % 60, seconds % 60];
      digits.forEach((digit, index) => {
        const value = pad(units[index]);
        if (digit.textContent !== value) digit.textContent = value;
      });
    }
    timeout = setTimeout(update, delay);
  }

  document.addEventListener("visibilitychange", update);
  window.addEventListener("pageshow", update);
  update();
})();
