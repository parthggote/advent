const cardCopy = [
  { title: "Put up a Christmas tree", message: "No fake trees allowed!" },
  { title: "Peppermint mocha on me", message: "Check your email for a little treat." },
  { title: "It’s movie night", message: "Pick a movie and save me a spot on the couch." },
  { title: "I love you!", message: "A little reminder, whenever you need one." },
  { title: "Winter walk challenge", message: "Take a cozy walk around your neighborhood—even if it’s chilly." },
  { title: "Send a photo to the group chat", message: "Share your favorite holiday memory—wholesome or not-so-wholesome!" },
  { title: "New background, who this?", message: "Change your video-call background. Switch it up!" },
  { title: "Some book recs?", message: "For your next flight :)" },
  { title: "Hot chocolate on me!", message: "Just sent you a little cocoa money." },
  { title: "A gift card for you", message: "Check your email!" },
  { title: "Delete your situationship from your phone", message: "You know who I’m talking about." },
  { title: "Compliment a friend", message: "Send a kind note to someone you love." },
  { title: "What are you grateful for this year?", message: "Share three things in the group chat." },
  { title: "Festive playlist for you", message: "Listen to this on your commute." },
  { title: "Donation day", message: "Donate to an organization you care about." },
  { title: "Trade a Jellycat", message: "Your turn to pick the next one." },
  { title: "Winter confession", message: "My confession: you’re one of my favorite people." },
  { title: "Ugly sweater selfie", message: "Take a selfie and send it to the group chat." },
  { title: "I’ll pick you up for brunch", message: "No plans needed—brunch is on me." },
  { title: "In and Out on me!", message: "A little treat, just because." },
  { title: "Virtual bestie coupon", message: "Redeem this for a phone call, a rant, or a pep talk." },
  { title: "Customized emoji keys", message: "Add these to your iMessage." },
  { title: "Let’s go bar hopping", message: "Pick your favorite spot; I’ll meet you there." },
  { title: "Merry Christmas, I love you so much!", message: "That’s the end of the calendar series!" },
];

// The pre-made Figma layout is a 502 × 1516 group. These are its local door
// positions, including the two compact landscape windows and the tall doors.
const doors = [
  { day: 1, x: 348, y: 960, w: 154, h: 172 },
  { day: 2, x: 174, y: 1286, w: 154, h: 230 },
  { day: 3, x: 348, y: 0, w: 154, h: 172 },
  { day: 4, x: 0, y: 1152, w: 154, h: 172 },
  { day: 5, x: 0, y: 576, w: 154, h: 172 },
  { day: 6, x: 174, y: 192, w: 154, h: 80 },
  { day: 7, x: 348, y: 518, w: 154, h: 110 },
  { day: 8, x: 174, y: 770, w: 154, h: 80 },
  { day: 9, x: 0, y: 192, w: 154, h: 172 },
  { day: 10, x: 348, y: 638, w: 154, h: 110 },
  { day: 11, x: 174, y: 1152, w: 328, h: 116 },
  { day: 12, x: 0, y: 768, w: 154, h: 172 },
  { day: 13, x: 348, y: 768, w: 154, h: 172 },
  { day: 14, x: 0, y: 960, w: 328, h: 172 },
  { day: 15, x: 0, y: 0, w: 328, h: 172 },
  { day: 16, x: 348, y: 1286, w: 154, h: 110 },
  { day: 17, x: 174, y: 520, w: 154, h: 230 },
  { day: 18, x: 0, y: 1344, w: 154, h: 172 },
  { day: 19, x: 174, y: 284, w: 154, h: 80 },
  { day: 20, x: 348, y: 192, w: 154, h: 172 },
  { day: 21, x: 174, y: 860, w: 154, h: 80 },
  { day: 22, x: 348, y: 1406, w: 154, h: 110 },
  { day: 23, x: 174, y: 384, w: 328, h: 116 },
  { day: 24, x: 0, y: 384, w: 154, h: 172 },
];

const STORAGE_KEY = "advent-calendar-state-v2";
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const calendarIdParam = new URLSearchParams(window.location.search).get("id");
const CALENDAR_ID = calendarIdParam && /^[a-zA-Z0-9_-]{1,64}$/.test(calendarIdParam) ? calendarIdParam : "default";
let pendingServerSave = Promise.resolve(false);
let initialServerLoad = Promise.resolve();
const state = {
  recipient: "Anushka (chiu mauu)",
  sender: "Parth",
  cards: cardCopy.map((card) => ({ ...card })),
  customCards: new Set(),
  opened: new Set(),
  activeMusicDay: 14,
  editMode: false,
  sharedView: false,
};

const hotspots = document.querySelector("#door-hotspots");
const stage = document.querySelector("#prototype-stage");
const recipientInput = document.querySelector("#recipient-name");
const senderInput = document.querySelector("#sender-name");
const shareButton = document.querySelector("#share-button");
const progressCopy = document.querySelector("#progress-copy");
const calendarAudio = document.querySelector("#calendar-audio");
const dialog = document.querySelector("#door-dialog");
const dialogTitle = document.querySelector("#dialog-title");
const dialogEyebrow = document.querySelector("#dialog-eyebrow");
const dialogContent = document.querySelector("#dialog-content");
const dialogClose = document.querySelector("#dialog-close");
const toast = document.querySelector("#toast");
let toastTimer;
let lastDoorButton;
let soundCloudWidget = null;
let soundCloudWidgetReady = false;
let soundCloudApiPromise = null;
let soundCloudDuration = 0;
let soundCloudPosition = 0;
let soundCloudPlaying = false;
let soundCloudAppliedStart = false;
let pendingSoundCloudPlay = false;
let audioAppliedStart = false;

function encodeShareData(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeShareData(value) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function normalizeSoundCloudUrl(value) {
  try {
    const url = new URL(value.trim());
    const supportedHosts = new Set(["soundcloud.com", "www.soundcloud.com", "m.soundcloud.com", "on.soundcloud.com"]);
    if (!supportedHosts.has(url.hostname.toLowerCase()) || !url.pathname || url.pathname === "/") return null;
    url.protocol = "https:";
    return url.toString();
  } catch {
    return null;
  }
}

function isAllowedMediaSrc(src) {
  return typeof src === "string" && (src.startsWith("/api/media?id=") || src.startsWith("/public/uploads/"));
}

function normalizeStartSec(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(36000, Math.round(num));
}

function normalizeVolume(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 100;
  return Math.min(100, Math.max(0, Math.round(num)));
}

function parseTimeToSeconds(text) {
  const raw = String(text || "").trim();
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return normalizeStartSec(Number(raw));
  const parts = raw.split(":");
  if (parts.length !== 2 || !/^\d+$/.test(parts[0]) || !/^\d{1,2}$/.test(parts[1])) return null;
  const minutes = Number(parts[0]);
  const seconds = Number(parts[1]);
  if (seconds >= 60) return null;
  return normalizeStartSec(minutes * 60 + seconds);
}

function normalizeMusic(value) {
  const startSec = normalizeStartSec(value?.startSec);
  const volume = normalizeVolume(value?.volume);
  if (value?.kind === "audio" && isAllowedMediaSrc(value.src)) {
    return { kind: "audio", src: value.src, name: typeof value.name === "string" ? value.name.slice(0, 160) : "Christmas soundtrack", startSec, volume };
  }
  const soundCloudUrl = value?.kind === "soundcloud" ? normalizeSoundCloudUrl(value.url || "") : null;
  return soundCloudUrl ? { kind: "soundcloud", url: soundCloudUrl, startSec, volume } : null;
}

function safeSetState(data) {
  if (!data || !Array.isArray(data.cards) || data.cards.length !== 24) return false;
  state.recipient = typeof data.recipient === "string" ? data.recipient.slice(0, 24) : state.recipient;
  state.sender = typeof data.sender === "string" ? data.sender.slice(0, 24) : state.sender;
  state.cards = data.cards.map((card, index) => ({
    title: typeof card?.title === "string" ? card.title.slice(0, 90) : cardCopy[index].title,
    message: typeof card?.message === "string" ? card.message.slice(0, 700) : cardCopy[index].message,
    photoCaption: typeof card?.photoCaption === "string" ? card.photoCaption.slice(0, 60) : "",
    media: card?.media && isAllowedMediaSrc(card.media.src) && ["image", "video", "audio"].includes(card.media.kind)
      ? { src: card.media.src, kind: card.media.kind, name: typeof card.media.name === "string" ? card.media.name.slice(0, 120) : "Attached media" }
      : null,
    gift: card?.gift && isAllowedMediaSrc(card.gift.src)
      ? { src: card.gift.src, name: typeof card.gift.name === "string" ? card.gift.name.slice(0, 120) : "Gift photo" }
      : null,
    music: normalizeMusic(card?.music),
  }));
  state.customCards = new Set(Array.isArray(data.customCards) ? data.customCards.filter((day) => Number.isInteger(day) && day >= 1 && day <= 24) : []);
  const legacyMusic = normalizeMusic(data.music);
  if (legacyMusic && !state.cards[13].music) state.cards[13].music = legacyMusic;
  state.activeMusicDay = Number.isInteger(data.musicDay) && data.musicDay >= 1 && data.musicDay <= 24 ? data.musicDay : 14;
  return true;
}

function saveLocalState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      recipient: state.recipient,
      sender: state.sender,
      cards: state.cards,
      customCards: [...state.customCards],
      opened: [...state.opened],
      musicDay: state.activeMusicDay,
    }));
  } catch { showToast("This browser couldn’t save your changes."); }
}

async function syncStateToServer() {
  try {
    const response = await fetch(`/api/calendar?id=${encodeURIComponent(CALENDAR_ID)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: state.recipient,
        sender: state.sender,
        cards: state.cards,
        customCards: [...state.customCards],
        musicDay: state.activeMusicDay,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function saveState(syncToServer = true) {
  saveLocalState();
  if (syncToServer && !state.sharedView) {
    pendingServerSave = pendingServerSave.then(() => syncStateToServer());
  }
}

async function loadStateFromServer() {
  try {
    const response = await fetch(`/api/calendar?id=${encodeURIComponent(CALENDAR_ID)}`, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    if (data?.exists && safeSetState(data)) {
      saveLocalState();
      if (recipientInput) recipientInput.value = state.recipient;
      if (senderInput) senderInput.value = state.sender;
      if (!dialog.open) showMusic();
      renderDoors();
    }
  } catch { /* Keep local state when database API is unavailable. */ }
}

function loadState() {
  if (window.location.pathname === "/") {
    window.history.replaceState(null, "", `/preview${window.location.search}${window.location.hash}`);
  }
  const editRoute = /^\/edit\/?$/.test(window.location.pathname);
  const shared = new URLSearchParams(window.location.search).get("calendar");
  if (shared) {
    try {
      state.sharedView = safeSetState(decodeShareData(shared));
      if (state.sharedView) return;
    } catch { /* Invalid share data falls back to the saved local calendar. */ }
  }

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved) {
      safeSetState(saved);
      if (Array.isArray(saved.opened)) state.opened = new Set(saved.opened.filter((day) => Number.isInteger(day) && day >= 1 && day <= 24));
    }
  } catch { /* Keep the editable starter calendar if storage is unavailable. */ }
  state.editMode = editRoute;
  initialServerLoad = loadStateFromServer();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function updateProgress() {
  const count = state.opened.size;
  if (progressCopy) progressCopy.textContent = count ? `${count} of 24 surprises opened` : "24 little surprises, ready to open";
  hotspots.querySelectorAll(".door-hit").forEach((button) => {
    button.classList.toggle("is-opened", state.opened.has(Number(button.dataset.day)));
  });
}

function renderDoors() {
  const fragment = document.createDocumentFragment();
  doors.forEach(({ day, x, y, w, h }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "door-hit";
    button.dataset.day = String(day);
    button.style.left = `${(x / 502) * 100}%`;
    button.style.top = `${(y / 1516) * 100}%`;
    button.style.width = `${(w / 502) * 100}%`;
    button.style.height = `${(h / 1516) * 100}%`;
    button.setAttribute("aria-label", `Open day ${String(day).padStart(2, "0")}: ${state.cards[day - 1].title}`);
    button.addEventListener("click", () => openDoor(day, button));
    fragment.append(button);
  });
  hotspots.replaceChildren(fragment);
  updateProgress();
}

function updateNames() {
  if (recipientInput) state.recipient = recipientInput.value.trim().slice(0, 24) || "Anushka (chiu mauu)";
  if (senderInput) state.sender = senderInput.value.trim().slice(0, 24) || "Parth";
  saveState();
}

function setEditMode(enabled, notify = true) {
  state.editMode = enabled && !state.sharedView;
  stage.classList.toggle("is-editing", state.editMode);
  if (recipientInput) recipientInput.disabled = !state.editMode;
  if (senderInput) senderInput.disabled = !state.editMode;
  if (notify) showToast(state.editMode ? "Edit a door to make it yours." : "Preview mode is ready.");
}

function renderSideCrystals() {
  const symbols = ["✧", "❄", "✦", "❅", "✧", "✶", "❆", "✦", "❄", "✧", "❅", "✦"];
  ["#side-crystal-left", "#side-crystal-right"].forEach((selector) => {
    const column = document.querySelector(selector);
    if (!column) return;
    const fragment = document.createDocumentFragment();
    symbols.forEach((symbol) => {
      const crystal = document.createElement("span");
      crystal.className = "side-crystal";
      crystal.textContent = symbol;
      crystal.style.top = `${5 + Math.random() * 90}%`;
      crystal.style.left = `${12 + Math.random() * 76}%`;
      crystal.style.setProperty("--twinkle-delay", `${-Math.random() * 6}s`);
      crystal.style.setProperty("--crystal-turn", `${Math.round(Math.random() * 50 - 25)}deg`);
      fragment.append(crystal);
    });
    column.replaceChildren(fragment);
  });
}

function makeScrapbookCard(day, card = state.cards[day - 1], includeMusic = true, interactiveMusic = true) {
  const note = document.createElement("article");
  note.className = "scrapbook-card";
  note.setAttribute("aria-label", `December ${day} scrapbook note`);

  const artboard = document.createElement("div");
  artboard.className = "scrapbook-artboard";
  const template = document.createElement("img");
  template.className = "scrapbook-template-art";
  template.src = "assets/card-note-template-pin.png";
  template.alt = "Burgundy Christmas scrapbook card with a lace note and photo frame";
  template.draggable = false;

  const letter = document.createElement("section");
  letter.className = "template-letter";
  const dayLabel = document.createElement("p");
  dayLabel.className = "template-day";
  dayLabel.textContent = `DECEMBER ${String(day).padStart(2, "0")}`;
  const title = document.createElement("h3");
  title.className = "template-title";
  title.textContent = card.title;
  const message = document.createElement("p");
  message.className = "template-message";
  message.textContent = card.message;
  letter.append(dayLabel, title, message);

  const photo = document.createElement("figure");
  photo.className = "template-photo";
  const memoryCaption = card.photoCaption?.trim() || "a little memory";
  const memorySlide = (() => {
    if (card.media?.kind === "image") {
      const image = document.createElement("img");
      image.className = "template-photo-image";
      image.src = card.media.src;
      image.alt = card.media.name || `Photo for day ${day}`;
      return image;
    }
    const placeholder = document.createElement("div");
    placeholder.className = "template-photo-placeholder";
    placeholder.innerHTML = '<span aria-hidden="true">♡</span><small>your photo here</small>';
    return placeholder;
  })();

  const caption = document.createElement("figcaption");
  caption.className = "template-photo-caption";
  caption.textContent = memoryCaption;

  if (card.gift?.src) {
    photo.classList.add("has-gift");
    const viewport = document.createElement("div");
    viewport.className = "template-photo-viewport";
    const track = document.createElement("div");
    track.className = "template-photo-track";

    const slideOne = document.createElement("div");
    slideOne.className = "template-photo-slide";
    slideOne.append(memorySlide);

    const slideTwo = document.createElement("div");
    slideTwo.className = "template-photo-slide";
    const giftImage = document.createElement("img");
    giftImage.className = "template-photo-image";
    giftImage.src = card.gift.src;
    giftImage.alt = card.gift.name || `Gift for day ${day}`;
    slideTwo.append(giftImage);

    track.append(slideOne, slideTwo);
    viewport.append(track);

    const giftToggle = document.createElement("button");
    giftToggle.className = "gift-toggle-button";
    giftToggle.type = "button";
    giftToggle.setAttribute("aria-pressed", "false");
    giftToggle.setAttribute("aria-label", "Open gift photo");
    giftToggle.title = "Open gift";
    const giftIcon = document.createElement("img");
    giftIcon.className = "gift-icon-art";
    giftIcon.src = "assets/pin-gift-box.png";
    giftIcon.alt = "";
    giftIcon.draggable = false;
    const giftBadge = document.createElement("span");
    giftBadge.className = "gift-toggle-label";
    giftBadge.textContent = "Gift";
    giftToggle.append(giftIcon, giftBadge);

    giftToggle.addEventListener("click", (event) => {
      event.stopPropagation();
      const showingGift = !photo.classList.contains("is-gift");
      photo.classList.toggle("is-gift", showingGift);
      giftToggle.setAttribute("aria-pressed", String(showingGift));
      giftToggle.setAttribute("aria-label", showingGift ? "Back to memory photo" : "Open gift photo");
      giftToggle.title = showingGift ? "Back to memory" : "Open gift";
      giftBadge.textContent = showingGift ? "Memory" : "Gift";
      caption.textContent = showingGift ? "a little gift" : memoryCaption;
    });

    photo.append(viewport, caption, giftToggle);
  } else {
    photo.append(memorySlide, caption);
  }

  artboard.append(template, letter, photo);
  if (includeMusic && card.music) artboard.append(makeMusicCard(day, false, null, interactiveMusic));
  note.append(artboard);

  if (card.media && card.media.kind !== "image") {
    const media = document.createElement(card.media.kind);
    media.className = "scrapbook-extra-media";
    media.src = card.media.src;
    media.controls = true;
    if (card.media.kind === "video") media.playsInline = true;
    media.preload = "metadata";
    note.append(media);
  }
  return note;
}

function makeCardArtwork(day) {
  const figure = document.createElement("figure");
  figure.className = "sample-card";
  const image = document.createElement("img");
  image.className = "card-artwork";
  image.src = `assets/card-${String(day).padStart(2, "0")}.svg`;
  image.alt = `Original Advent card artwork for day ${String(day).padStart(2, "0")}`;
  image.decoding = "async";
  figure.append(image);
  if (state.cards[day - 1].music) figure.append(makeMusicCard(day, false));
  return figure;
}

function makeMusicCard(day, showUpload, onMusicChange = null, interactive = true) {
  const music = state.cards[day - 1].music;
  const player = document.createElement("section");
  player.className = "ipod-player-card";
  player.setAttribute("aria-label", `Music player for day ${String(day).padStart(2, "0")}`);

  const frame = document.createElement("div");
  frame.className = "ipod-frame";
  const art = document.createElement("img");
  art.className = "ipod-art";
  art.src = "assets/red-mp3-player-cutout.png";
  art.alt = "Red vintage music player";
  art.draggable = false;

  const screen = document.createElement("div");
  screen.className = "ipod-screen";
  const artwork = document.createElement("img");
  artwork.className = "ipod-artwork";
  artwork.alt = "";
  artwork.hidden = true;
  artwork.addEventListener("error", () => { artwork.hidden = true; });
  const screenLabel = document.createElement("span");
  screenLabel.className = "ipod-screen-label";
  screenLabel.textContent = "NOW PLAYING";
  const track = document.createElement("strong");
  track.className = "ipod-track-name";
  track.textContent = music?.name || (music?.kind === "soundcloud" ? (interactive ? "Loading SoundCloud track…" : "SoundCloud track") : "Your song goes here");
  const screenHint = document.createElement("span");
  screenHint.className = "ipod-screen-hint";
  screenHint.textContent = music?.kind === "soundcloud" ? "SoundCloud stream" : music ? "A little soundtrack for today" : "Add music for this card";
  screen.append(artwork, screenLabel);
  const trackMeta = document.createElement("div");
  trackMeta.className = "ipod-track-meta";
  trackMeta.append(track, screenHint);

  const controlSurface = document.createElement("div");
  controlSurface.className = "ipod-control-surface";
  const progress = document.createElement("input");
  progress.className = "ipod-progress";
  progress.type = "range";
  progress.min = "0";
  progress.max = "100";
  progress.value = "0";
  progress.setAttribute("aria-label", "Music progress");
  if (interactive) progress.addEventListener("input", () => seekMusic(day, Number(progress.value)));
  const times = document.createElement("div");
  times.className = "ipod-time-labels";
  const currentTime = document.createElement("span");
  currentTime.className = "ipod-current-time";
  currentTime.textContent = "0:00";
  const remainingTime = document.createElement("span");
  remainingTime.className = "ipod-remaining-time";
  remainingTime.textContent = "−0:00";
  times.append(currentTime, remainingTime);
  const play = document.createElement("button");
  play.className = "ipod-play";
  play.type = "button";
  play.dataset.day = String(day);
  play.disabled = !interactive || !music;
  play.setAttribute("aria-pressed", String(interactive && day === state.activeMusicDay && (music?.kind === "soundcloud" ? soundCloudPlaying : !calendarAudio.paused && !calendarAudio.ended)));
  play.setAttribute("aria-label", "Play music");
  play.classList.toggle("is-playing", play.getAttribute("aria-pressed") === "true");
  if (interactive) play.addEventListener("click", () => toggleMusic(day));
  frame.append(art, screen, trackMeta, controlSurface, progress, times, play);

  if (music?.kind === "soundcloud" && interactive) {
    const widgetUrl = new URL("https://w.soundcloud.com/player/");
    widgetUrl.searchParams.set("url", music.url);
    widgetUrl.searchParams.set("auto_play", "false");
    widgetUrl.searchParams.set("hide_related", "true");
    widgetUrl.searchParams.set("show_comments", "false");
    widgetUrl.searchParams.set("show_user", "false");
    widgetUrl.searchParams.set("show_reposts", "false");
    widgetUrl.searchParams.set("show_teaser", "false");
    widgetUrl.searchParams.set("visual", "false");
    const source = document.createElement("iframe");
    source.className = "soundcloud-audio-source";
    source.width = 320;
    source.height = 180;
    source.title = "SoundCloud audio source";
    source.tabIndex = -1;
    source.setAttribute("aria-hidden", "true");
    source.allow = "autoplay; encrypted-media";
    source.referrerPolicy = "strict-origin-when-cross-origin";
    frame.append(source);
    const credit = document.createElement("a");
    credit.className = "soundcloud-credit";
    credit.href = music.url;
    credit.target = "_blank";
    credit.rel = "noopener noreferrer";
    credit.textContent = "Open track on SoundCloud ↗";
    player.append(frame);
    if (showUpload) player.append(credit);
    loadSoundCloudApi().then(() => {
      if (!source.isConnected || state.activeMusicDay !== day || state.cards[day - 1].music?.kind !== "soundcloud") return;
      source.src = widgetUrl.toString();
      initializeSoundCloudWidget(source, day);
    }).catch(() => {
      screenHint.textContent = "SoundCloud could not be reached. Check your connection.";
    });
  } else {
    player.append(frame);
  }

  if (interactive) syncMusicProgress();

  if (showUpload && state.editMode && !state.sharedView) {
    const editor = document.createElement("div");
    editor.className = "music-editor-controls";
    const heading = document.createElement("strong");
    heading.className = "music-editor-heading";
    heading.textContent = `Music for day ${String(day).padStart(2, "0")}`;
    const uploadLabel = document.createElement("label");
    uploadLabel.className = "ipod-upload button button-quiet";
    uploadLabel.append(document.createTextNode(music?.kind === "audio" ? "Replace audio file" : "Upload audio file"));
    const input = document.createElement("input");
    input.className = "sr-only";
    input.type = "file";
    input.accept = "audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/aac,audio/flac,audio/webm,.mp3,.m4a,.ogg,.wav,.aac,.flac,.webm";
    input.setAttribute("aria-label", `Upload music for day ${day}`);
    const status = document.createElement("span");
    status.className = "ipod-upload-status";
    status.setAttribute("aria-live", "polite");
    status.textContent = music?.kind === "audio" ? `Attached: ${music.name}` : "MP3, M4A, OGG, WAV, AAC, FLAC, or WebM · up to 4 MB";
    input.addEventListener("change", () => uploadMusic(input, status, day, onMusicChange));
    uploadLabel.append(input);

    const soundCloudForm = document.createElement("div");
    soundCloudForm.className = "soundcloud-entry";
    const soundCloudLabel = document.createElement("label");
    soundCloudLabel.textContent = "Or paste a SoundCloud track or playlist link";
    const soundCloudInput = document.createElement("input");
    soundCloudInput.type = "url";
    soundCloudInput.placeholder = "https://soundcloud.com/artist/track";
    soundCloudInput.autocomplete = "url";
    soundCloudInput.value = music?.kind === "soundcloud" ? music.url : "";
    const soundCloudButton = document.createElement("button");
    soundCloudButton.className = "button button-quiet";
    soundCloudButton.type = "button";
    soundCloudButton.textContent = music?.kind === "soundcloud" ? "Update SoundCloud link" : "Use SoundCloud link";
    const linkStatus = document.createElement("span");
    linkStatus.className = "ipod-upload-status";
    linkStatus.setAttribute("aria-live", "polite");
    linkStatus.textContent = "The card keeps this link with its own music player.";

    const applySoundCloudLink = () => {
      const normalizedUrl = normalizeSoundCloudUrl(soundCloudInput.value);
      if (!normalizedUrl) {
        linkStatus.textContent = "Paste a valid soundcloud.com track or playlist URL.";
        soundCloudInput.focus();
        return false;
      }
      const existing = state.cards[day - 1].music;
      const sameTrack = existing?.kind === "soundcloud" && existing.url === normalizedUrl;
      state.cards[day - 1].music = {
        kind: "soundcloud",
        url: normalizedUrl,
        startSec: sameTrack ? normalizeStartSec(existing.startSec) : 0,
        volume: normalizeVolume(existing?.volume),
      };
      state.customCards.add(day);
      saveState();
      showMusic(day);
      player.replaceWith(makeMusicCard(day, true, onMusicChange, true));
      onMusicChange?.();
      showToast(`SoundCloud track updated for day ${String(day).padStart(2, "0")}.`);
      return true;
    };

    soundCloudButton.addEventListener("click", applySoundCloudLink);
    soundCloudForm.append(soundCloudLabel, soundCloudInput, soundCloudButton, linkStatus);
    editor.append(heading, uploadLabel, status, soundCloudForm);

    let startInput = null;
    const applyStartInput = () => {
      if (!startInput || !state.cards[day - 1].music) return true;
      const parsed = parseTimeToSeconds(startInput.value);
      if (parsed === null) {
        startInput.focus();
        showToast("Enter start time as mm:ss (for example 0:45).");
        return false;
      }
      state.cards[day - 1].music.startSec = parsed;
      startInput.value = formatTime(parsed);
      state.customCards.add(day);
      seekToSeconds(day, parsed);
      return true;
    };

    if (music) {
      const adjustments = document.createElement("div");
      adjustments.className = "music-adjustments";

      const volumeLabel = document.createElement("label");
      volumeLabel.className = "music-adjust-field";
      const currentVolume = normalizeVolume(music.volume);
      const volumeText = document.createElement("span");
      volumeText.textContent = `Player volume · ${currentVolume}%`;
      const volumeRange = document.createElement("input");
      volumeRange.className = "music-volume-slider";
      volumeRange.type = "range";
      volumeRange.min = "0";
      volumeRange.max = "100";
      volumeRange.value = String(currentVolume);
      volumeRange.setAttribute("aria-label", "Player volume");
      volumeRange.addEventListener("input", () => {
        const nextVolume = normalizeVolume(volumeRange.value);
        volumeText.textContent = `Player volume · ${nextVolume}%`;
        if (state.cards[day - 1].music) state.cards[day - 1].music.volume = nextVolume;
        applyPlayerVolume(day, nextVolume);
      });
      volumeRange.addEventListener("change", () => {
        state.customCards.add(day);
        saveState();
      });
      volumeLabel.append(volumeText, volumeRange);

      const startField = document.createElement("div");
      startField.className = "music-start-field";
      const startLabel = document.createElement("label");
      startLabel.textContent = "Start playing at (mm:ss)";
      startInput = document.createElement("input");
      startInput.type = "text";
      startInput.inputMode = "numeric";
      startInput.placeholder = "0:00";
      startInput.value = formatTime(normalizeStartSec(music.startSec));
      startInput.setAttribute("aria-label", "Start playing at timestamp");
      startInput.addEventListener("change", () => {
        if (applyStartInput()) saveState();
      });
      const useCurrentButton = document.createElement("button");
      useCurrentButton.className = "button button-quiet";
      useCurrentButton.type = "button";
      useCurrentButton.textContent = "Use current time";
      useCurrentButton.addEventListener("click", () => {
        const currentSec = getActiveMusicSeconds(day);
        if (state.cards[day - 1].music) {
          state.cards[day - 1].music.startSec = currentSec;
          startInput.value = formatTime(currentSec);
          state.customCards.add(day);
          saveState();
          showToast(`Start time set to ${formatTime(currentSec)}.`);
        }
      });
      const startRow = document.createElement("div");
      startRow.className = "music-start-row";
      startRow.append(startInput, useCurrentButton);
      startLabel.append(startRow);
      startField.append(startLabel);

      const removeMusicButton = document.createElement("button");
      removeMusicButton.className = "button button-quiet";
      removeMusicButton.type = "button";
      removeMusicButton.textContent = "Remove music";
      removeMusicButton.addEventListener("click", () => {
        state.cards[day - 1].music = null;
        state.customCards.add(day);
        saveState();
        showMusic(day);
        player.replaceWith(makeMusicCard(day, true, onMusicChange, true));
        onMusicChange?.();
        showToast(`Music removed from day ${String(day).padStart(2, "0")}.`);
      });

      adjustments.append(volumeLabel, startField, removeMusicButton);
      editor.append(adjustments);
    }

    player._commitPendingMusic = () => {
      const rawUrl = soundCloudInput.value.trim();
      const currentUrl = music?.kind === "soundcloud" ? music.url : "";
      if (rawUrl && rawUrl !== currentUrl) {
        if (!applySoundCloudLink()) return false;
      }
      return applyStartInput();
    };

    editor.append();
    player.append(editor);
    player.classList.add("ipod-editor-card");
  }
  return player;
}

function makeEditor(day) {
  const panel = document.createElement("div");
  panel.className = "edit-panel";
  const form = document.createElement("form");
  form.className = "edit-form";
  let samplePreview;

  const titleLabel = document.createElement("label");
  titleLabel.textContent = "Card headline";
  const titleInput = document.createElement("input");
  titleInput.name = "title";
  titleInput.maxLength = 90;
  titleInput.required = true;
  titleInput.value = state.cards[day - 1].title;
  titleLabel.append(titleInput);

  const messageLabel = document.createElement("label");
  messageLabel.textContent = "Your note or surprise";
  const messageInput = document.createElement("textarea");
  messageInput.name = "message";
  messageInput.maxLength = 700;
  messageInput.required = true;
  messageInput.value = state.cards[day - 1].message;
  messageLabel.append(messageInput);

  const photoCaptionLabel = document.createElement("label");
  photoCaptionLabel.textContent = "Photo caption";
  const photoCaptionInput = document.createElement("input");
  photoCaptionInput.name = "photoCaption";
  photoCaptionInput.maxLength = 60;
  photoCaptionInput.value = state.cards[day - 1].photoCaption || "";
  photoCaptionInput.placeholder = "A little memory";
  photoCaptionLabel.append(photoCaptionInput);

  const enablePhotoPicker = (preview) => {
    const photoSlot = preview?.querySelector(".template-photo");
    if (!photoSlot) return;
    photoSlot.setAttribute("role", "button");
    photoSlot.setAttribute("aria-label", "Choose or replace this card’s photo");
    photoSlot.tabIndex = 0;
  };

  const refreshPreview = () => {
    if (!samplePreview) return;
    const previewCard = makeScrapbookCard(day, {
      ...state.cards[day - 1],
      title: titleInput.value,
      message: messageInput.value,
      photoCaption: photoCaptionInput.value,
    }, true, false);
    samplePreview.replaceWith(previewCard);
    samplePreview = previewCard;
    enablePhotoPicker(samplePreview);
  };
  titleInput.addEventListener("input", refreshPreview);
  messageInput.addEventListener("input", refreshPreview);
  photoCaptionInput.addEventListener("input", refreshPreview);

  const createAttachmentPicker = ({ labelText, accept, ariaLabel, emptyText, removeText, initialValue, onUpload, onRemove }) => {
    const label = document.createElement("label");
    label.className = "media-picker";
    label.append(document.createTextNode(labelText));
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.setAttribute("aria-label", ariaLabel);
    const status = document.createElement("span");
    status.className = "media-status";
    status.textContent = initialValue?.name || emptyText;
    label.append(input, status);

    let removeButton = null;
    const ensureRemoveButton = () => {
      if (removeButton) return;
      removeButton = document.createElement("button");
      removeButton.className = "button button-quiet";
      removeButton.type = "button";
      removeButton.textContent = removeText;
      removeButton.addEventListener("click", () => {
        onRemove();
        saveState();
        status.textContent = emptyText;
        removeButton.remove();
        removeButton = null;
        refreshPreview();
      });
      label.append(removeButton);
    };
    if (initialValue) ensureRemoveButton();

    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      status.textContent = "Uploading…";
      try {
        const uploaded = await uploadMediaFile(file, file.type);
        onUpload(uploaded, file);
        state.customCards.add(day);
        saveState();
        status.textContent = `Attached: ${file.name}`;
        ensureRemoveButton();
        refreshPreview();
      } catch (error) {
        status.textContent = error?.message || "Upload failed. Please try again.";
      } finally {
        input.value = "";
      }
    });

    return { label, input };
  };

  const mediaPicker = createAttachmentPicker({
    labelText: "Add a photo, video, or audio clip",
    accept: "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/mp4,audio/ogg,audio/wav",
    ariaLabel: "Choose a photo, video, or audio clip for this note",
    emptyText: "No attachment selected",
    removeText: "Remove attachment",
    initialValue: state.cards[day - 1].media,
    onUpload: (uploaded, file) => {
      state.cards[day - 1].media = { src: uploaded.src, kind: uploaded.kind, name: file.name };
    },
    onRemove: () => {
      state.cards[day - 1].media = null;
    },
  });

  const giftPicker = createAttachmentPicker({
    labelText: "Add a gift image (revealed when clicking Gift)",
    accept: "image/jpeg,image/png,image/webp,image/gif",
    ariaLabel: "Choose a gift image for this card",
    emptyText: "No gift image selected",
    removeText: "Remove gift",
    initialValue: state.cards[day - 1].gift,
    onUpload: (uploaded, file) => {
      state.cards[day - 1].gift = { src: uploaded.src, name: file.name };
    },
    onRemove: () => {
      state.cards[day - 1].gift = null;
    },
  });

  const actions = document.createElement("div");
  actions.className = "edit-actions";
  const saveButton = document.createElement("button");
  saveButton.className = "button button-primary";
  saveButton.type = "submit";
  saveButton.textContent = "Save this card";
  const cancelButton = document.createElement("button");
  cancelButton.className = "button button-quiet";
  cancelButton.type = "button";
  cancelButton.textContent = "Cancel";
  cancelButton.addEventListener("click", () => dialog.close());
  actions.append(saveButton, cancelButton);

  const musicCard = makeMusicCard(day, true, refreshPreview, true);
  form.append(titleLabel, messageLabel, photoCaptionLabel, mediaPicker.label, giftPicker.label, musicCard, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const activeMusicCard = form.querySelector(".ipod-player-card");
    if (activeMusicCard?._commitPendingMusic && !activeMusicCard._commitPendingMusic()) {
      return;
    }
    state.cards[day - 1] = {
      ...state.cards[day - 1],
      title: titleInput.value.trim(),
      message: messageInput.value.trim(),
      photoCaption: photoCaptionInput.value.trim(),
    };
    state.customCards.add(day);
    saveState();
    renderDoors();
    dialog.close();
    showToast(`Day ${String(day).padStart(2, "0")} saved.`);
  });

  const sample = document.createElement("figure");
  sample.className = "sample-card";
  samplePreview = makeScrapbookCard(day, {
    ...state.cards[day - 1],
    title: titleInput.value,
    message: messageInput.value,
    photoCaption: photoCaptionInput.value,
  }, true, false);
  enablePhotoPicker(samplePreview);
  const openPhotoPicker = (event) => {
    if (event.target.closest(".gift-toggle-button")) return;
    if (!event.target.closest(".template-photo")) return;
    event.preventDefault();
    mediaPicker.input.click();
  };
  sample.addEventListener("click", openPhotoPicker);
  sample.addEventListener("keydown", (event) => {
    if ((event.key === "Enter" || event.key === " ") && event.target.closest(".template-photo")) openPhotoPicker(event);
  });
  const caption = document.createElement("figcaption");
  caption.textContent = "Live card preview · your text and photo";
  sample.append(samplePreview, caption);
  panel.append(form, sample);
  return panel;
}

function openDoor(day, button) {
  lastDoorButton = button;
  showMusic(day);
  dialogTitle.textContent = `Day ${String(day).padStart(2, "0")}`;
  dialogEyebrow.textContent = state.editMode ? "PERSONALIZE THIS CARD" : `TO ${state.recipient.toUpperCase()} · FROM ${state.sender.toUpperCase()}`;
  if (state.editMode) {
    dialogContent.replaceChildren(makeEditor(day));
  } else {
    dialogContent.replaceChildren(makeScrapbookCard(day));
    state.opened.add(day);
    saveState(false);
    updateProgress();
  }
  dialog.showModal();
  dialogClose.focus();
}

async function shareCalendar() {
  updateNames();
  await pendingServerSave;
  const savedToServer = await syncStateToServer();
  const url = new URL(window.location.href);
  url.pathname = "/preview";
  url.search = "";
  url.hash = "";
  if (CALENDAR_ID !== "default") {
    url.searchParams.set("id", CALENDAR_ID);
  }
  if (!savedToServer) {
    const payload = {
      recipient: state.recipient,
      sender: state.sender,
      cards: state.cards,
      customCards: [...state.customCards],
      musicDay: state.activeMusicDay,
    };
    url.searchParams.set("calendar", encodeShareData(payload));
  }
  try {
    if (navigator.share) {
      await navigator.share({ title: "An Advent calendar for you", text: "A little surprise, every day.", url: url.toString() });
      return;
    }
    await navigator.clipboard.writeText(url.toString());
    showToast("Your calendar link is copied and ready to share.");
  } catch (error) {
    if (error?.name !== "AbortError") showToast("Couldn’t share from this browser. Copy the page link to share it.");
  }
}

const audioMimeByExtension = {
  aac: "audio/aac",
  flac: "audio/flac",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  webm: "audio/webm",
};

function loadSoundCloudApi() {
  if (window.SC?.Widget) return Promise.resolve();
  if (soundCloudApiPromise) return soundCloudApiPromise;
  soundCloudApiPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://w.soundcloud.com/player/api.js";
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error("SoundCloud player API failed to load"));
    document.head.append(script);
  });
  return soundCloudApiPromise;
}

function initializeSoundCloudWidget(iframe, day) {
  if (!window.SC?.Widget || !iframe.isConnected || state.activeMusicDay !== day || state.cards[day - 1].music?.kind !== "soundcloud") return;
  const widget = window.SC.Widget(iframe);
  soundCloudWidget = widget;
  soundCloudWidgetReady = false;
  soundCloudDuration = 0;
  soundCloudPosition = 0;
  soundCloudPlaying = false;
  soundCloudAppliedStart = false;
  const events = window.SC.Widget.Events;
  const isActiveWidget = () => widget === soundCloudWidget && iframe.isConnected && state.activeMusicDay === day;

  const onWidgetReady = () => {
    if (!isActiveWidget() || soundCloudWidgetReady) return;
    soundCloudWidgetReady = true;
    const music = state.cards[day - 1]?.music;
    const volume = normalizeVolume(music?.volume);
    const startMs = normalizeStartSec(music?.startSec) * 1000;
    widget.setVolume(volume);
    widget.getDuration((duration) => {
      if (!isActiveWidget()) return;
      soundCloudDuration = Number(duration) || 0;
      if (startMs > 0 && (!soundCloudDuration || startMs < soundCloudDuration)) {
        soundCloudPosition = startMs;
      }
      syncMusicProgress();
    });
    widget.getCurrentSound((sound) => {
      if (!isActiveWidget() || !sound) return;
      const frame = iframe.closest(".ipod-frame");
      const title = frame?.querySelector(".ipod-track-name");
      const hint = frame?.querySelector(".ipod-screen-hint");
      const screen = frame?.querySelector(".ipod-screen");
      const artwork = frame?.querySelector(".ipod-artwork");
      if (title) title.textContent = sound.title || "SoundCloud track";
      if (hint) hint.textContent = sound.user?.username ? `by ${sound.user.username} · SoundCloud` : "Streaming from SoundCloud";
      if (artwork && typeof sound.artwork_url === "string") {
        try {
          const artworkUrl = new URL(sound.artwork_url);
          if (artworkUrl.hostname.endsWith(".sndcdn.com") || artworkUrl.hostname === "sndcdn.com") {
            artwork.src = artworkUrl.toString().replace(/-(?:large|t\d+x\d+)\.(jpg|png|webp)(\?.*)?$/i, "-t500x500.$1$2");
            artwork.alt = `Cover artwork for ${sound.title || "SoundCloud track"}`;
            artwork.hidden = false;
            screen?.classList.add("has-artwork");
          }
        } catch { /* Keep the clean title-only screen if the artwork URL is invalid. */ }
      }
    });
    syncMusicButtons();
    syncMusicProgress();
    if (pendingSoundCloudPlay) {
      pendingSoundCloudPlay = false;
      widget.play();
    }
  };

  widget.bind(events.READY, onWidgetReady);
  // Fallback probe in case the widget finished booting before bind() registered.
  for (const delay of [800, 2000]) {
    window.setTimeout(() => {
      if (!isActiveWidget() || soundCloudWidgetReady) return;
      try {
        widget.getDuration((duration) => {
          if (Number(duration) > 0) onWidgetReady();
        });
      } catch { /* Ignore until iframe finishes loading. */ }
    }, delay);
  }

  widget.bind(events.PLAY, () => {
    if (!isActiveWidget()) return;
    soundCloudWidgetReady = true;
    pendingSoundCloudPlay = false;
    soundCloudPlaying = true;
    const music = state.cards[day - 1]?.music;
    widget.setVolume(normalizeVolume(music?.volume));
    const startMs = normalizeStartSec(music?.startSec) * 1000;
    if (!soundCloudAppliedStart && startMs > 0 && (!soundCloudDuration || startMs < soundCloudDuration)) {
      soundCloudAppliedStart = true;
      widget.getPosition((pos) => {
        if (!isActiveWidget()) return;
        if (Number(pos) < startMs - 1000) {
          widget.seekTo(startMs);
        }
      });
    } else {
      soundCloudAppliedStart = true;
    }
    syncMusicButtons();
  });
  widget.bind(events.PAUSE, () => {
    if (!isActiveWidget()) return;
    soundCloudPlaying = false;
    syncMusicButtons();
  });
  widget.bind(events.PLAY_PROGRESS, (event) => {
    if (!isActiveWidget()) return;
    soundCloudPosition = Number(event.currentPosition) || 0;
    if (!soundCloudDuration && event.relativePosition > 0) widget.getDuration((duration) => { soundCloudDuration = Number(duration) || 0; syncMusicProgress(); });
    syncMusicProgress();
  });
  widget.bind(events.FINISH, () => {
    if (!isActiveWidget()) return;
    soundCloudPlaying = false;
    soundCloudPosition = soundCloudDuration;
    syncMusicButtons();
    syncMusicProgress();
  });
  widget.bind(events.ERROR, () => {
    if (!isActiveWidget()) return;
    soundCloudWidgetReady = false;
    pendingSoundCloudPlay = false;
    const hint = iframe.closest(".ipod-frame")?.querySelector(".ipod-screen-hint");
    if (hint) hint.textContent = "This SoundCloud track can’t be played here.";
    syncMusicButtons();
  });
}

function showMusic(day = state.activeMusicDay) {
  state.activeMusicDay = day;
  const music = state.cards[day - 1]?.music;
  if (soundCloudWidget) {
    try { soundCloudWidget.pause(); } catch { /* Widget may have been unloaded with its card. */ }
  }
  soundCloudWidget = null;
  soundCloudWidgetReady = false;
  soundCloudDuration = 0;
  soundCloudPosition = 0;
  soundCloudPlaying = false;
  soundCloudAppliedStart = false;
  pendingSoundCloudPlay = false;
  audioAppliedStart = false;
  calendarAudio.volume = normalizeVolume(music?.volume) / 100;
  if (music?.kind === "audio") {
    calendarAudio.src = music.src;
    calendarAudio.load();
  } else {
    calendarAudio.pause();
    calendarAudio.removeAttribute("src");
    calendarAudio.load();
  }
  syncMusicButtons();
  syncMusicProgress();
}

function applyPlayerVolume(day, volume) {
  if (day !== state.activeMusicDay) return;
  const normalized = normalizeVolume(volume);
  const music = state.cards[day - 1]?.music;
  if (music?.kind === "audio") {
    calendarAudio.volume = normalized / 100;
  } else if (music?.kind === "soundcloud" && soundCloudWidgetReady && soundCloudWidget) {
    soundCloudWidget.setVolume(normalized);
  }
}

function getActiveMusicSeconds(day) {
  if (day !== state.activeMusicDay) return 0;
  const music = state.cards[day - 1]?.music;
  if (music?.kind === "soundcloud") return Math.max(0, Math.round(soundCloudPosition / 1000));
  if (music?.kind === "audio") return Math.max(0, Math.round(calendarAudio.currentTime || 0));
  return 0;
}

function seekToSeconds(day, seconds) {
  if (day !== state.activeMusicDay) return;
  const music = state.cards[day - 1]?.music;
  const target = normalizeStartSec(seconds);
  if (music?.kind === "audio" && Number.isFinite(calendarAudio.duration)) {
    calendarAudio.currentTime = Math.min(target, calendarAudio.duration || target);
    syncMusicProgress();
  } else if (music?.kind === "soundcloud" && soundCloudWidgetReady && soundCloudWidget) {
    const targetMs = target * 1000;
    soundCloudPosition = soundCloudDuration ? Math.min(targetMs, soundCloudDuration) : targetMs;
    soundCloudWidget.seekTo(soundCloudPosition);
    syncMusicProgress();
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function syncMusicProgress() {
  const music = state.cards[state.activeMusicDay - 1]?.music;
  const usingSoundCloud = music?.kind === "soundcloud";
  const duration = usingSoundCloud ? soundCloudDuration : Number.isFinite(calendarAudio.duration) ? calendarAudio.duration : 0;
  const current = Math.min(usingSoundCloud ? soundCloudPosition : calendarAudio.currentTime || 0, duration || 0);
  const percentage = duration ? (current / duration) * 100 : 0;
  document.querySelectorAll(".ipod-progress").forEach((bar) => {
    bar.value = String(percentage);
    bar.style.setProperty("--playback-progress", `${percentage}%`);
    bar.disabled = !music || !duration;
  });
  const timeScale = usingSoundCloud ? 1000 : 1;
  document.querySelectorAll(".ipod-current-time").forEach((label) => { label.textContent = formatTime(current / timeScale); });
  document.querySelectorAll(".ipod-remaining-time").forEach((label) => { label.textContent = `−${formatTime(Math.max(0, duration - current) / timeScale)}`; });
}

function seekMusic(day, percentage) {
  if (day !== state.activeMusicDay) return;
  const music = state.cards[day - 1]?.music;
  if (music?.kind === "audio" && Number.isFinite(calendarAudio.duration)) {
    calendarAudio.currentTime = (percentage / 100) * calendarAudio.duration;
  } else if (music?.kind === "soundcloud" && soundCloudWidgetReady && soundCloudDuration) {
    soundCloudWidget.seekTo((percentage / 100) * soundCloudDuration);
  }
}

async function optimizeImageForUpload(file, contentType) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(contentType) || file.size <= 1.5 * 1024 * 1024) {
    return { body: file, contentType };
  }
  try {
    const bitmap = await createImageBitmap(file);
    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (blob && blob.size < file.size) {
      return { body: blob, contentType: "image/jpeg" };
    }
  } catch { /* Fall back to original image if canvas decoding is unavailable. */ }
  return { body: file, contentType };
}

async function uploadMediaFile(file, contentType) {
  const prepared = await optimizeImageForUpload(file, contentType);
  if (prepared.body.size > MAX_UPLOAD_BYTES) {
    throw new Error("Choose a file smaller than 4 MB");
  }
  const response = await fetch("/api/media", {
    method: "POST",
    headers: {
      "Content-Type": prepared.contentType,
      "X-File-Name": encodeURIComponent(file.name),
    },
    body: prepared.body,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error || "Upload failed. Please try again.");
  }
  return payload;
}

async function uploadMusic(input, status, day, onMusicChange = null) {
  const file = input.files?.[0];
  if (!file) return;
  const extension = file.name.split(".").pop()?.toLowerCase();
  const contentType = file.type || audioMimeByExtension[extension];
  if (!contentType || !contentType.startsWith("audio/")) {
    status.textContent = "Choose an MP3, M4A, OGG, WAV, AAC, FLAC, or WebM audio file";
    input.value = "";
    return;
  }
  status.textContent = "Uploading your song…";
  try {
    const uploaded = await uploadMediaFile(file, contentType);
    const existingVolume = normalizeVolume(state.cards[day - 1].music?.volume);
    state.cards[day - 1].music = { src: uploaded.src, kind: "audio", name: file.name, startSec: 0, volume: existingVolume };
    state.customCards.add(day);
    saveState();
    showMusic(day);
    const existingPlayer = dialogContent.querySelector(".ipod-player-card");
    if (existingPlayer) existingPlayer.replaceWith(makeMusicCard(day, true, onMusicChange, true));
    onMusicChange?.();
    showToast(`Song added to day ${String(day).padStart(2, "0")}.`);
  } catch (error) {
    status.textContent = error?.message || "Upload failed. Please try again.";
  } finally {
    input.value = "";
  }
}

async function toggleMusic(day) {
  const music = state.cards[day - 1]?.music;
  if (music?.kind === "soundcloud") {
    if (!soundCloudWidget) {
      pendingSoundCloudPlay = true;
      showToast("Loading SoundCloud track…");
      return;
    }
    if (!soundCloudWidgetReady) {
      pendingSoundCloudPlay = true;
    }
    if (soundCloudPlaying) soundCloudWidget.pause();
    else soundCloudWidget.play();
    return;
  }
  if (music?.kind !== "audio") return;
  if (calendarAudio.paused) {
    try {
      await calendarAudio.play();
    } catch {
      showToast("This audio file couldn’t be played in the browser.");
    }
  } else {
    calendarAudio.pause();
  }
}

function syncMusicButtons() {
  document.querySelectorAll(".ipod-play").forEach((button) => {
    const day = Number(button.dataset.day);
    const music = state.cards[day - 1]?.music;
    const playing = day === state.activeMusicDay && (music?.kind === "soundcloud" ? soundCloudPlaying : !calendarAudio.paused && !calendarAudio.ended);
    button.classList.toggle("is-playing", playing);
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", `${playing ? "Pause" : "Play"} music for day ${String(day).padStart(2, "0")}`);
    button.disabled = !music;
  });
}

function initialize() {
  loadState();
  loadSoundCloudApi().catch(() => {});
  setEditMode(state.editMode, false);
  renderSideCrystals();
  if (recipientInput) recipientInput.value = state.recipient;
  if (senderInput) senderInput.value = state.sender;
  showMusic();
  renderDoors();
}

shareButton.addEventListener("click", shareCalendar);
calendarAudio.addEventListener("play", syncMusicButtons);
calendarAudio.addEventListener("pause", syncMusicButtons);
calendarAudio.addEventListener("ended", syncMusicButtons);
calendarAudio.addEventListener("timeupdate", syncMusicProgress);
calendarAudio.addEventListener("durationchange", syncMusicProgress);
calendarAudio.addEventListener("loadedmetadata", () => {
  const music = state.cards[state.activeMusicDay - 1]?.music;
  if (!audioAppliedStart && music?.kind === "audio") {
    audioAppliedStart = true;
    const startSec = normalizeStartSec(music.startSec);
    if (startSec > 0 && Number.isFinite(calendarAudio.duration) && startSec < calendarAudio.duration) {
      calendarAudio.currentTime = startSec;
    }
  }
  syncMusicProgress();
});
recipientInput?.addEventListener("change", updateNames);
senderInput?.addEventListener("change", updateNames);
dialogClose.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => lastDoorButton?.focus());

initialize();
