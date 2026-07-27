// ============================================================================
//  app.js  —  Wires content (data.js) to the DOM and drives the 3D scene
//  (scene.js) from scroll position. Handles HUD, trail-map nav, loader,
//  reduced-motion and no-WebGL fallbacks.
// ============================================================================

import { profile, waypoints } from "./data.js";

// WebGL capability check kept local so this module has NO static dependency
// on the 3D code (and therefore on three.js). Content renders immediately;
// three.js is only pulled in via the dynamic import() in boot() below.
function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
  } catch (e) {
    return false;
  }
}

const SUMMIT_METERS = 4810; // shown on the altitude gauge at the summit
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------------------
//  1. Render content sections
// ---------------------------------------------------------------------------
const trailEl = document.getElementById("trail");
trailEl.innerHTML = waypoints.map(renderWaypoint).join("");

document.getElementById("hudName").textContent = profile.name;

function renderWaypoint(wp, i) {
  const inner = ({
    intro: renderIntro,
    text: renderText,
    timeline: renderTimeline,
    projects: renderProjects,
    skills: renderSkills,
    highlights: renderHighlights,
    contact: renderContact,
  }[wp.kind] || renderText)(wp);

  const side = i % 2 === 0 ? "left" : "right";
  return `
    <section class="wp wp--${side}" id="${wp.id}" data-index="${i}">
      <div class="wp__card">
        <span class="wp__marker">${escape(wp.marker)}</span>
        ${inner}
      </div>
    </section>`;
}

function renderIntro() {
  const socials = profile.socials
    .map((s) => `<a href="${attr(s.url)}" target="_blank" rel="noopener">${escape(s.label)}</a>`)
    .join("");
  const loc = profile.location
    ? `<p class="wp__loc"><span aria-hidden="true">◍</span> ${escape(profile.location)}</p>`
    : "";
  return `
    <p class="wp__eyebrow">The journey of</p>
    <h1 class="wp__name">${escape(profile.name)}</h1>
    <p class="wp__role">${escape(profile.title)}</p>
    <p class="wp__tagline">${escape(profile.tagline)}</p>
    ${loc}
    <div class="wp__socials">${socials}</div>`;
}

function renderText(wp) {
  return `
    ${title(wp.title)}
    <div class="wp__body">${paragraphs(wp.body)}</div>`;
}

function renderTimeline(wp) {
  const rows = wp.items
    .map(
      (it) => `
      <li class="tl__row">
        <span class="tl__dot"></span>
        <div class="tl__content">
          <span class="tl__when">${escape(it.when)}</span>
          <h3 class="tl__role">${escape(it.role)} <span class="tl__org">· ${escape(it.org)}</span></h3>
          <p class="tl__detail">${escape(it.detail)}</p>
        </div>
      </li>`
    )
    .join("");
  return `${title(wp.title)}<ul class="tl">${rows}</ul>`;
}

function renderProjects(wp) {
  const cards = wp.items
    .map((p) => {
      const body = `
        <h3 class="proj__name">${escape(p.name)}</h3>
        <p class="proj__blurb">${escape(p.blurb)}</p>
        <div class="proj__tags">${(p.tags || []).map((t) => `<span>${escape(t)}</span>`).join("")}</div>`;
      // Only make it a link when there's a real destination.
      const linked = p.url && p.url !== "#";
      return linked
        ? `<a class="proj" href="${attr(p.url)}" target="_blank" rel="noopener">${body}</a>`
        : `<div class="proj proj--static">${body}</div>`;
    })
    .join("");
  return `${title(wp.title)}<div class="projs">${cards}</div>`;
}

function renderHighlights(wp) {
  const rows = wp.items
    .map(
      (it) => `
      <li class="hl">
        <span class="hl__peak" aria-hidden="true">▲</span>
        <div class="hl__content">
          <h3 class="hl__title">${escape(it.title)}</h3>
          <p class="hl__detail">${escape(it.detail)}</p>
        </div>
      </li>`
    )
    .join("");
  return `${title(wp.title)}<ul class="hls">${rows}</ul>`;
}

function renderSkills(wp) {
  const groups = wp.groups
    .map(
      (g) => `
      <div class="gear">
        <h3 class="gear__label">${escape(g.label)}</h3>
        <div class="gear__items">${g.items.map((s) => `<span>${escape(s)}</span>`).join("")}</div>
      </div>`
    )
    .join("");
  return `${title(wp.title)}<div class="gears">${groups}</div>`;
}

function renderContact(wp) {
  const socials = profile.socials
    .map((s) => `<a href="${attr(s.url)}" target="_blank" rel="noopener">${escape(s.label)}</a>`)
    .join("");
  return `
    ${title(wp.title)}
    <div class="wp__body">${paragraphs(wp.body)}</div>
    <a class="contact__mail" href="mailto:${attr(profile.email)}">${escape(profile.email)}</a>
    <div class="wp__socials">${socials}</div>`;
}

// ---------------------------------------------------------------------------
//  2. Trail-map navigation (right-edge dots)
// ---------------------------------------------------------------------------
const trailmap = document.getElementById("trailmap");
trailmap.innerHTML = waypoints
  .map(
    (wp, i) => `
    <button class="tm__dot" data-target="${wp.id}" title="${attr(wp.marker)}" aria-label="${attr(wp.marker)}">
      <span class="tm__label">${escape(wp.marker)}</span>
    </button>`
  )
  .join("");

trailmap.addEventListener("click", (e) => {
  const btn = e.target.closest(".tm__dot");
  if (!btn) return;
  document.getElementById(btn.dataset.target)?.scrollIntoView({
    behavior: reducedMotion ? "auto" : "smooth",
  });
});

const dots = [...trailmap.querySelectorAll(".tm__dot")];

// ---------------------------------------------------------------------------
//  3. Reveal cards as they enter view
// ---------------------------------------------------------------------------
const sections = [...document.querySelectorAll(".wp")];
if ("IntersectionObserver" in window && !reducedMotion) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) en.target.classList.add("is-in");
      });
    },
    { threshold: 0.25 }
  );
  sections.forEach((s) => io.observe(s));
} else {
  sections.forEach((s) => s.classList.add("is-in"));
}

// ---------------------------------------------------------------------------
//  4. Boot the 3D scene (or fall back gracefully)
// ---------------------------------------------------------------------------
const canvas = document.getElementById("scene");
const altFill = document.getElementById("altFill");
const altValue = document.getElementById("altValue");
const scrollHint = document.getElementById("scrollHint");
const loader = document.getElementById("loader");
const toastEl = document.getElementById("toast");
const toastName = document.getElementById("toastName");
const toastAlt = document.getElementById("toastAlt");
let lastActive = 0;
let toastTimer = 0;
let hintDismissed = false;

// Always begin the climb from the trailhead on load/reload — never restore a
// previous scroll position (which would drop you mid-mountain and skip the intro).
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

function announceCheckpoint(index, meters) {
  const wp = waypoints[index];
  if (!wp) return;
  toastName.textContent = wp.marker;
  toastAlt.textContent = `  ·  ${meters.toLocaleString()} m`;
  toastEl.classList.add("is-show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("is-show"), 2400);
}

let scene = null;

async function boot() {
  // Safety net: if the scene is slow to load, reveal the page anyway after a
  // short beat so a sluggish CDN can't trap the visitor behind the loader.
  const revealTimer = setTimeout(finishLoading, 2500);

  if (!hasWebGL()) {
    clearTimeout(revealTimer);
    document.body.classList.add("no-webgl");
    finishLoading();
    return;
  }
  try {
    const { createScene } = await import("./scene.js");
    scene = createScene(canvas, { waypointCount: waypoints.length, reducedMotion });
    scene.start();
    // Push the current scroll progress into the freshly-built scene.
    updateProgress();
  } catch (err) {
    console.error("3D scene unavailable, showing flat fallback:", err);
    document.body.classList.add("no-webgl");
  } finally {
    clearTimeout(revealTimer);
    finishLoading();
  }
}

let revealed = false;
function finishLoading() {
  if (revealed) return;
  revealed = true;
  requestAnimationFrame(() => {
    loader.classList.add("is-gone");
    document.body.classList.add("is-ready");
    setTimeout(() => { loader.remove(); playIntro(); }, 700);
  });
}

// The site opens on the portfolio shown on a computer screen. Clicking the
// screen zooms into it (CSS) and drops you onto the 3D trail with a short
// camera push-in. Skipped when deep-linked or when there's no 3D behind it.
function playIntro() {
  const boot = document.getElementById("boot");
  if (!boot) return;

  // Deep links (?p= / #section) jump straight in — no "click to enter" screen.
  const params = new URLSearchParams(location.search);
  const deepLinked = !Number.isNaN(parseFloat(params.get("p"))) || !!location.hash;
  if (deepLinked || !scene || document.body.classList.contains("no-webgl")) {
    boot.remove();
    return;
  }

  document.body.classList.add("booting");  // hold the page UI back behind the monitor
  const screen = document.getElementById("bootScreen");

  let entered = false;
  const enter = () => {
    if (entered) return;
    entered = true;
    boot.classList.add("is-entering");       // zoom into the screen + fade it out
    document.body.classList.remove("booting"); // fade the page UI in
    scene.playIntro(null, null);             // a short push-in as we drop into the world
    setTimeout(() => boot.remove(), 1100);
  };

  boot.addEventListener("click", enter);
  screen?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enter(); }
  });
  screen?.focus?.({ preventScroll: true });
}

// ---------------------------------------------------------------------------
//  5. Scroll → progress (drives camera, HUD, active nav dot)
// ---------------------------------------------------------------------------
let scrollTicking = false;

function updateProgress() {
  scrollTicking = false;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const t = max > 0 ? clamp01(window.scrollY / max) : 0;

  if (scene) scene.setProgress(t);

  // Altitude gauge
  const meters = Math.round(t * SUMMIT_METERS);
  altValue.textContent = meters.toLocaleString();
  altFill.style.height = (t * 100).toFixed(1) + "%";

  // Active trail-map dot = nearest section to viewport centre
  const mid = window.scrollY + window.innerHeight / 2;
  let active = 0;
  sections.forEach((s, i) => {
    if (s.offsetTop <= mid) active = i;
  });
  dots.forEach((d, i) => d.classList.toggle("is-active", i === active));

  // Announce each new checkpoint with a toast + a pulse on its nav dot.
  if (active !== lastActive) {
    lastActive = active;
    announceCheckpoint(active, meters);
    dots[active]?.classList.remove("is-pulse");
    void dots[active]?.offsetWidth; // restart the CSS animation
    dots[active]?.classList.add("is-pulse");
  }

  // Hide the scroll hint the first time we move — and keep it hidden.
  if (!hintDismissed && window.scrollY > 40) {
    hintDismissed = true;
    scrollHint.classList.add("is-gone");
  }
}

function onScroll() {
  if (!scrollTicking) {
    scrollTicking = true;
    requestAnimationFrame(updateProgress);
  }
}

function startScrollTracking() {
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", updateProgress);

  // Deep-link support: if the URL points at a waypoint (#summit) or a raw
  // progress (?p=0.5), land there before the first paint.
  const params = new URLSearchParams(location.search);
  const p = parseFloat(params.get("p"));
  if (!Number.isNaN(p)) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: clamp01(p) * max, behavior: "auto" });
  } else if (location.hash) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "auto" });
  } else {
    window.scrollTo(0, 0); // fresh load → start at the trailhead
  }
  updateProgress();
}

// ---------------------------------------------------------------------------
//  Kick everything off. Content is already in the DOM, so we track scroll and
//  reveal immediately; the 3D scene loads independently and pops in when ready.
// ---------------------------------------------------------------------------
startScrollTracking();
boot();

// ---------------------------------------------------------------------------
//  Helpers
// ---------------------------------------------------------------------------
function title(t) { return t ? `<h2 class="wp__title">${escape(t)}</h2>` : ""; }
function paragraphs(text) {
  return (text || "")
    .split("\n\n")
    .map((p) => `<p>${escape(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function escape(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}
function attr(s) { return escape(s); }
