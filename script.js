"use strict";

const byId = id => document.getElementById(id);
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
let toastTimer;

function notify(message) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2200);
}

function setupNavigation() {
  const header = document.querySelector(".header");
  const nav = byId("navigation");
  const menu = byId("menu");
  const links = [...nav.querySelectorAll("a")];
  const sections = links.map(link => document.querySelector(link.hash));
  const player = byId("playerBody");
  const playerToggle = byId("playerToggleBtn");

  function setMenu(open) {
    menu.setAttribute("aria-expanded", open);
    nav.classList.toggle("open", open);
  }

  function setPlayer(open) {
    player.hidden = !open;
    playerToggle.setAttribute("aria-expanded", open);
  }

  menu.addEventListener("click", () => {
    setPlayer(false);
    setMenu(!nav.classList.contains("open"));
    if (nav.classList.contains("open")) links[0].focus();
  });
  playerToggle.addEventListener("click", () => {
    setMenu(false);
    setPlayer(player.hidden);
  });

  function dismiss() {
    if (!player.hidden) playerToggle.focus();
    if (nav.classList.contains("open")) menu.focus();
    dismissPanels();
  }

  byId("playerClose").addEventListener("click", dismiss);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") dismiss();
  });
  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) setMenu(false);
    if (!event.target.closest(".music-player")) setPlayer(false);
  });
  document.addEventListener("focusin", event => {
    if (!header.contains(event.target)) dismissPanels();
  });
  function dismissPanels() {
    setPlayer(false);
    setMenu(false);
  }

  const directory = byId("directory");
  document.querySelector('a[href="#directory"]').addEventListener("click", () => {
    directory.open = true;
  });
  if (location.hash === "#directory") directory.open = true;

  let current;
  function updateHeader() {
    header.classList.toggle("scrolled", scrollY > 32);
    const index = sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight * .3);
    if (current === index) return;
    links[current]?.removeAttribute("aria-current");
    links[index]?.setAttribute("aria-current", "location");
    current = index;
  }

  updateHeader();
  window.addEventListener("resize", updateHeader);
  window.addEventListener("scroll", updateHeader, { passive: true });
}

function setupScenes() {
  const hero = document.querySelector(".hero");
  function newScene(theme, name, source) {
    const image = new Image();
    image.alt = "";
    image.className = "scene";
    image.dataset.theme = theme;
    image.dataset.name = name;
    image.dataset.source = source;
    return image;
  }
  const scenes = [
    hero.querySelector(".scene"),
    newScene("ice", "Лёд", "glacier"),
    newScene("gold", "Золото", "dunes"),
    newScene("space", "Космос", "space")
  ];
  const controls = hero.querySelector(".scene-controls");
  const choose = byId("chooseScene");
  const picker = byId("scenePicker");
  const options = picker.querySelector(".scene-options");
  const sceneName = controls.querySelector(".scene-label span");
  let current = 0, requested = 0;
  let revision = 0;

  function setLink(theme) {
    const url = new URL(location.href);
    if (theme) url.searchParams.set("scene", theme);
    else url.searchParams.delete("scene");
    history.replaceState(history.state, "", url);
  }
  async function showScene(index, manual) {
    requested = index;
    const request = ++revision;
    const target = scenes[index];
    if (index === current) {
      if (manual) setLink(target.dataset.theme);
      return;
    }
    if (!target.src) {
      target.src = `images/${target.dataset.source}.webp`;
      hero.querySelector(".sparks").before(target);
    }
    try {
      await target.decode();
    } catch {
      if (request !== revision) return;
      target.removeAttribute("src");
      requested = current;
      notify("Не удалось загрузить пейзаж");
      return;
    }
    // Only the most recent selection may replace the visible scene.
    if (request !== revision) return;
    scenes[current].classList.remove("active", "incoming");
    current = index;
    target.classList.add("active");
    if (!root.classList.contains("no-effects")) target.classList.add("incoming");
    root.dataset.theme = target.dataset.theme;
    if (manual) setLink(target.dataset.theme);
    sceneName.textContent = target.dataset.name;
    choose.setAttribute("aria-label", "Выбрать пейзаж. Сейчас " + target.dataset.name);
    byId("sceneInfo").textContent = `${target.dataset.name}, ${index + 1} из ${scenes.length}`;
  }

  hero.addEventListener("animationend", event => {
    if (event.animationName === "iris") event.target.classList.remove("incoming");
  });

  // An explicit landscape overrides the calendar until a new holiday is chosen.
  function syncSeason() {
    const desired = {winter:1, nooruz:2, independence:2}[root.dataset.event] || 0;
    if (desired !== requested) showScene(desired, false);
  }
  const season = new MutationObserver(syncSeason);
  function followCalendar() {
    season.observe(root, { attributes: true, attributeFilter: ["data-event"] });
    syncSeason();
  }
  document.addEventListener("tl:preview", () => {
    setLink(null);
    followCalendar();
  });

  function select(index) {
    season.disconnect();
    showScene(index, true);
  }
  function step(direction) {
    select((requested + direction + scenes.length) % scenes.length);
  }
  const shared = new URLSearchParams(location.search).get("scene");
  const initial = scenes.findIndex(scene => scene.dataset.theme === shared);
  if (initial >= 0) select(initial);
  else followCalendar();

  // Load the other three images only on demand.
  choose.addEventListener("click", () => {
    if (!options.childElementCount) scenes.forEach(({dataset}, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.scene = dataset.theme;
      button.textContent = dataset.name;
      button.style.backgroundImage = `url(images/${dataset.source}.webp)`;
      button.addEventListener("click", () => {
        picker.close();
        choose.focus({preventScroll:true});
        select(index);
      });
      options.append(button);
    });
    [...options.children].forEach((button, index) => button.setAttribute("aria-pressed", index === current));
    picker.showModal();
    options.children[current].focus();
  });
  byId("previousScene").addEventListener("click", () => step(-1));
  byId("nextScene").addEventListener("click", () => step(1));
  controls.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  });

  // A horizontal swipe changes the scene. Let the browser handle vertical scrolling.
  let start;
  hero.addEventListener("touchstart", event => {
    start = event.touches.length === 1 && !event.target.closest(".sculpture") ? event.touches[0] : null;
  }, { passive: true });
  hero.addEventListener("touchmove", event => {
    if (!start || !event.cancelable) return;
    const finger = event.touches[0];
    const dx = Math.abs(finger.clientX - start.clientX);
    if (dx > 12 && dx > 2 * Math.abs(finger.clientY - start.clientY)) event.preventDefault();
  }, { passive: false });
  hero.addEventListener("touchend", event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(end.clientY - start.clientY)) {
      step(dx < 0 ? 1 : -1);
    }
    start = null;
  });

  const toggle = byId("effects");
  let disabled = false;
  try { disabled = localStorage.getItem("tl-effects") === "off"; } catch {}
  function syncEffects() {
    const active = !disabled && !reduced.matches;
    root.classList.toggle("no-effects", !active);
    if (!active) hero.querySelector(".incoming")?.classList.remove("incoming");
    toggle.setAttribute("aria-pressed", active);
    toggle.title = active ? "Выключить эффекты" : "Включить эффекты";
    if (reduced.matches) toggle.title = "Эффекты отключены в настройках устройства";
  }
  toggle.addEventListener("click", () => {
    if (reduced.matches) return notify(toggle.title);
    disabled = !disabled;
    try { localStorage.setItem("tl-effects", disabled ? "off" : "on"); } catch {}
    syncEffects();
    notify(disabled ? "Эффекты выключены" : "Эффекты включены");
  });
  reduced.addEventListener("change", syncEffects);
  syncEffects();

  const sparks = hero.querySelector(".sparks");
  for (let i = 0; i < 56; i++) {
    const spark = document.createElement("i");
    spark.style.left = Math.random() * 100 + "%";
    spark.style.top = 35 + Math.random() * 60 + "%";
    spark.style.animationDuration = 6 + Math.random() * 9 + "s";
    spark.style.animationDelay = -Math.random() * 15 + "s";
    sparks.append(spark);
  }
  const onScreen = new IntersectionObserver(([entry]) => {
    hero.classList.toggle("offscreen", !entry.isIntersecting);
  });
  onScreen.observe(hero);
}

function setupClock() {
  const time = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Bishkek", timeStyle: "medium" });
  function tick() {
    byId("clock").textContent = time.format(new Date());
  }
  tick();
  setInterval(tick, 1000);
  if (!window.TL_EVENTS || window.TL_EVENTS.mode === "off") {
    byId("year").textContent = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Bishkek", year: "numeric" }).format(new Date());
  }
}

function setupPlayer() {
  const audio = byId("audioElement");
  const player = document.querySelector(".music-player");
  const play = byId("playBtn");
  const seek = byId("seek");
  const volume = byId("volume");
  const status = byId("audioStatus");
  let index = 0;

  if (typeof playlist === "undefined" || !playlist.length) {
    player.hidden = true;
    return;
  }

  const stamp = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  function updateProgress() {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    seek.disabled = !duration;
    seek.max = duration || 1;
    seek.value = audio.currentTime;
    byId("currentTime").textContent = stamp(audio.currentTime);
    byId("duration").textContent = stamp(duration);
    seek.setAttribute("aria-valuetext", stamp(audio.currentTime));
  }
  function updatePlay() {
    const playing = !audio.paused;
    play.innerHTML = icon(playing ? "pause" : "play");
    play.setAttribute("aria-label", playing ? "Пауза" : "Воспроизвести");
    player.classList.toggle("playing", playing);
  }
  async function start() {
    status.textContent = "";
    try {
      await audio.play();
    } catch (error) {
      if (error.name !== "AbortError") status.textContent = "Не удалось включить трек. Попробуйте следующий.";
    }
  }
  function load(offset, autoplay = false) {
    index = (index + offset + playlist.length) % playlist.length;
    const track = playlist[index];
    byId("songTitle").textContent = track.title;
    audio.src = track.url;
    status.textContent = "";
    updateProgress();
    if (autoplay) start();
  }

  play.addEventListener("click", () => audio.paused ? start() : audio.pause());
  byId("prevBtn").addEventListener("click", () => load(-1, !audio.paused));
  byId("nextBtn").addEventListener("click", () => load(1, !audio.paused));
  audio.addEventListener("ended", () => load(1, true));
  audio.addEventListener("play", updatePlay);
  audio.addEventListener("pause", updatePlay);
  audio.addEventListener("durationchange", updateProgress);
  audio.addEventListener("timeupdate", updateProgress);
  seek.addEventListener("input", () => { audio.currentTime = Number(seek.value); });
  volume.addEventListener("input", () => { audio.volume = Number(volume.value); });
  audio.volume = Number(volume.value);
  load(0);
}

function setupProfiles() {
  byId("tlAccountsOpen").addEventListener("click", () => byId("tlAccounts").showModal());
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  });

  if (typeof teamMembers === "undefined") return;
  const grid = byId("teamGrid");
  const modal = byId("profileModal");
  const content = byId("modalBody");
  for (const member of teamMembers) {
    if (!member.name?.trim() || !member.avatar) continue;
    const card = document.createElement("button");
    card.className = "team-card";
    card.setAttribute("aria-haspopup", "dialog");
    card.innerHTML = `<span class="portrait"><img class="team-avatar" alt="" loading="lazy"></span>
      <span><b></b><small></small></span>${icon("right")}`;
    card.querySelector("img").src = member.avatar;
    card.querySelector("b").textContent = member.name;
    card.querySelector("small").textContent = member.relationship;
    grid.append(card);

    card.addEventListener("click", () => {
      content.innerHTML = `<span class="portrait"><img class="profile-avatar" alt=""></span>
        <span class="profile-meta"></span><h3 id="profileName"></h3>
        <p></p><div class="profile-links"></div>`;
      content.querySelector("img").src = member.avatar;
      content.querySelector(".profile-meta").textContent = member.relationship;
      byId("profileName").textContent = member.name;
      content.querySelector("p").textContent = member.description;
      for (const [network, url] of Object.entries(member.socials || {})) {
        if (!/^(https?|tg):\/\//i.test(url) || url === "https://t.me/") continue;
        const label = network === "telegram" ? "Telegram" : network;
        const link = externalLink(url, label);
        link.className = "pill glass";
        link.insertAdjacentHTML("beforeend", icon("external"));
        content.querySelector(".profile-links").append(link);
      }
      modal.showModal();
    });
  }
}

function externalLink(url, label) {
  const link = document.createElement("a");
  link.href = url;
  link.textContent = label;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function setupNotes() {
  const notes = byId("notes");
  const container = byId("postsContainer");
  const retry = byId("retryPosts");

  function renderBlock(block) {
    const item = document.createElement("div");
    item.className = "post-item";
    const links = document.createElement("div");
    links.className = "link-list";
    const seen = new Set();
    for (const raw of block.split("\n")) {
      const line = raw.trim();
      if (/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(?:[/?#]\S*)?$/i.test(line)) {
        const url = /^https?:/i.test(line) ? line : "https://" + line;
        if (!seen.has(url)) {
          const link = externalLink(url, line);
          link.style.setProperty("--order", Math.min(seen.size, 6));
          links.append(link);
        }
        seen.add(url);
      } else {
        const p = document.createElement("p");
        p.textContent = line;
        item.append(p);
      }
    }
    if (links.children.length) item.append(links);
    return item;
  }

  async function load() {
    container.textContent = "Загружаем записи…";
    retry.hidden = true;
    try {
      const response = await fetch("posts.txt", { cache: "no-cache" });
      if (!response.ok) throw new Error("Не удалось получить записи");
      const text = await response.text();
      const blocks = text.trim().split(/\n\s*\n/).filter(Boolean);
      container.replaceChildren(...blocks.map(renderBlock));
      if (!blocks.length) container.textContent = "Пока нет заметок.";
    } catch {
      container.textContent = "Не удалось загрузить записи.";
      retry.hidden = false;
    }
  }
  notes.addEventListener("toggle", load, { once: true });
  retry.addEventListener("click", load);
}

async function copyText(text, confirmation) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.className = "sr-only";
    const focused = document.activeElement;
    document.body.append(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch {}
    field.remove();
    focused.focus({ preventScroll: true });
    if (!copied) return notify("Не удалось скопировать. Выделите текст вручную.");
  }
  notify(confirmation);
  return true;
}

byId("copyHandle").addEventListener("click", async () => {
  if (await copyText("@Toolgool", "Ник скопирован")) {
    document.dispatchEvent(new Event("tl:copied"));
  }
});
document.addEventListener("contextmenu", event => {
  const link = event.target.closest("a[href^='http']");
  if (event.shiftKey && link) {
    event.preventDefault();
    copyText(link.href, "Ссылка скопирована");
  }
});

setupNavigation();
setupClock();
setupScenes();
setupPlayer();
setupNotes();
setupProfiles();
