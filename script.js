const guideStages = {
  mascots: {
    name: "坂守 Benjamin 與蘿絲 Rossie",
    message: "我們是臺科大的 Tiger Duck「老虎與鴨子」，名字的英文讀音呼應「台科大」。坂守（Benjamin）是老虎，名字取自校徽裡扳手的意象；蘿絲（Rossie）是鴨子，名字來自校徽的螺絲意象。這對吉祥物由臺科大設計系師生打造，代表務實手做的精神。接下來，選一位陪你認識校園！",
    options: [
      { label: "讓坂守 Benjamin 帶我導覽", mascot: "benjamin" },
      { label: "讓蘿絲 Rossie 帶我導覽", mascot: "rossie" },
    ],
  },
  welcome: {
    message: "太好了！我是你的校園導覽員。接下來先認識臺科大，再看看學習特色、七個學院和校園地圖；導覽結束後，你可以自由探索有興趣的內容。",
    options: [{ label: "認識台科大", action: "about" }],
  },
  about: {
    title: "認識台科大",
    message: "國立臺灣科技大學的校徽核心意象由六角螺絲（或螺帽）與扳手結合而成，象徵著務實動手做、工程技術以及以雙手與專業推動工業發展的精神。\n造型與設計意涵：\n• 六角螺絲／螺帽：代表工業與精密製造的基礎。\n• 扳手：象徵實作技術與雙手，傳達透過動手操作與工程專業貢獻產業的理念。",
    options: [{ label: "臺科大怎麼學？", action: "learning" }],
  },
  learning: {
    message: "臺科大鼓勵把知識拿來實作：從專業基礎出發，把概念變成設計、作品、程式或解決方案。學習也結合博雅素養、跨領域合作與國際連結，幫助你把專業做深、把視野打開，長出自己的 π 型能力。",
    options: [{ label: "七個學院在學什麼？", action: "colleges" }],
  },
  colleges: {
    message: "臺科大有七個學院：工程、電資、管理、設計、人文社會、應用科技，以及產學創新學院。從工程技術、數位科技與商業管理，到設計、人文和產業實務，每個學院都提供不同的解題角度；你可以從感興趣的問題開始找方向。",
    options: [{ label: "帶我逛校園", action: "campus" }],
  },
  campus: {
    message: "校園地圖整理了教學大樓、行政處室、公共設施與宿舍。你可以點選建築標記認識各個地點，也能參考讀書空間、生活熱點或初次到校的建議路線，看看學習與日常如何交會。",
    options: [{ label: "自行探索", action: "explore" }],
  },
  explore: {
    message: "導覽到這裡告一段落！接下來由你決定想深入看哪裡。",
    options: [
      { label: "臺科大特色", action: "explore-story" },
      { label: "七個學院", action: "explore-colleges" },
      { label: "校園地圖", action: "explore-campus" },
    ],
  },
};

const mascotNames = { benjamin: "坂守 Benjamin", rossie: "蘿絲 Rossie" };
const guideStorageKey = "ntust-guide-mascot";
const guideCharacter = document.querySelector("#guide-character");
const guideAvatarPair = document.querySelector("#guide-avatar-pair");
const guideAvatars = {
  benjamin: document.querySelector("#guide-avatar-benjamin"),
  rossie: document.querySelector("#guide-avatar-rossie"),
};
const guideMascotButtons = [...document.querySelectorAll("[data-guide-mascot]")];
const guideTagLabel = document.querySelector("#guide-tag-label");
const guideDialog = document.querySelector("#guide-dialog");
const guideTitle = document.querySelector("#guide-title");
const guideSpeaker = document.querySelector("#message-speaker");
const guideMessage = document.querySelector("#message-text");
const guideMessageBox = document.querySelector("#guide-message");
const guideMessageAnnouncement = document.querySelector("#guide-message-announcement");
const guideOptions = document.querySelector("#guide-options");
const guideProgress = document.querySelector("#guide-progress");
const guideProgressFill = document.querySelector("#guide-progress-fill");
const guideProgressSteps = [...document.querySelectorAll("[data-guide-step]")];
const guideProgressIndex = { mascots: 0, welcome: 0, about: 1, learning: 2, colleges: 3, campus: 4, explore: 5 };
let guideTypingTimer = null;
const guideTypingSpeed = 0.325;
const guideTypingBaseDelayMs = 24;
let activeGuideStage = "mascots";
let selectedGuide = (() => {
  try {
    const savedGuide = window.localStorage.getItem(guideStorageKey);
    return Object.hasOwn(mascotNames, savedGuide) ? savedGuide : null;
  } catch {
    return null;
  }
})();
const reducedMotionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const bookShell = document.querySelector(".book-shell");
const bookPages = [...document.querySelectorAll("[data-book-page]")];
const bookPageIndex = new Map(bookPages.map((page, index) => [page.dataset.bookPage, index]));
const previousPageButton = document.querySelector("#previous-page");
const nextPageButton = document.querySelector("#next-page");
const bookControls = document.querySelector("#book-controls");
const bookControlsToggle = document.querySelector("#book-controls-toggle");
const backToTopButton = document.querySelector("#back-to-top");
const pageCount = document.querySelector("#page-count");
const pageProgressFill = document.querySelector("#page-progress-fill");
const bookNavLinks = [...document.querySelectorAll(".main-nav a, .mobile-nav a")];
let activeBookIndex = 0;
let turnTimer = null;
let bookControlsPointerInside = false;
let bookControlsFocusInside = false;
let bookControlsPinnedOpen = false;
let lastBookControlsPointerType = "";
const typewriterTitles = [...document.querySelectorAll(".typewriter-title")];
const titleTypewriterTimers = new Map();
const titleTypewriterWaitTimers = new Map();
const titleTypewriterDelayMs = 116;

function splitTitleGraphemes(text) {
  if (typeof Intl.Segmenter === "function") {
    return [...new Intl.Segmenter("zh-Hant", { granularity: "grapheme" }).segment(text)]
      .map((part) => part.segment);
  }
  return Array.from(text);
}

function prepareTitleTypewriter(title) {
  if (title.dataset.typewriterPrepared === "true") return;
  const accessibleText = title.innerText.replace(/\s+/g, " ").trim();
  title.setAttribute("aria-label", accessibleText);

  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  textNodes.forEach((textNode) => {
    const fragment = document.createDocumentFragment();
    splitTitleGraphemes(textNode.nodeValue).forEach((grapheme) => {
      const character = document.createElement("span");
      character.className = "typewriter-char";
      character.setAttribute("aria-hidden", "true");
      character.textContent = grapheme;
      fragment.append(character);
    });
    textNode.replaceWith(fragment);
  });
  title.classList.add("is-typewriter-prepared");
  title.dataset.typewriterPrepared = "true";
}

function getTitleTypewriterCaret(title) {
  let caret = title.querySelector(".title-typewriter-caret");
  if (!caret) {
    caret = document.createElement("span");
    caret.className = "title-typewriter-caret";
    caret.setAttribute("aria-hidden", "true");
    caret.textContent = "|";
  }
  return caret;
}

function finishTitleTypewriter(title) {
  const timer = titleTypewriterTimers.get(title);
  if (timer) window.clearTimeout(timer);
  titleTypewriterTimers.delete(title);
  const characters = [...title.querySelectorAll(".typewriter-char")];
  characters.forEach((character) => character.classList.add("is-visible"));
  const caret = getTitleTypewriterCaret(title);
  if (characters.length) characters[characters.length - 1].after(caret);
  else title.append(caret);
  title.dataset.typewriterStarted = "true";
  title.dataset.typewriterComplete = "true";
}

function startTitleTypewriter(title) {
  if (title.dataset.typewriterStarted === "true") return;
  title.dataset.typewriterStarted = "true";
  const characters = [...title.querySelectorAll(".typewriter-char")];
  const caret = getTitleTypewriterCaret(title);
  if (reducedMotionPreference.matches) {
    finishTitleTypewriter(title);
    return;
  }

  let index = 0;
  const revealNextCharacter = () => {
    const character = characters[index];
    if (!character) {
      title.dataset.typewriterComplete = "true";
      titleTypewriterTimers.delete(title);
      return;
    }
    character.classList.add("is-visible");
    character.after(caret);
    index += 1;
    if (index < characters.length) {
      titleTypewriterTimers.set(title, window.setTimeout(revealNextCharacter, titleTypewriterDelayMs));
    } else {
      title.dataset.typewriterComplete = "true";
      titleTypewriterTimers.delete(title);
    }
  };
  revealNextCharacter();
}

typewriterTitles.forEach(prepareTitleTypewriter);
if (reducedMotionPreference.matches) {
  typewriterTitles.forEach(finishTitleTypewriter);
} else if ("IntersectionObserver" in window) {
  const titleTypewriterObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const page = entry.target.closest("[data-book-page]");
      if (page && (page.hidden || !page.classList.contains("is-active"))) return;

      const pageIsTurning = page?.classList.contains("turn-in-next")
        || page?.classList.contains("turn-in-previous");
      if (pageIsTurning) {
        if (!titleTypewriterWaitTimers.has(entry.target)) {
          const timer = window.setTimeout(() => {
            titleTypewriterWaitTimers.delete(entry.target);
            if (page.hidden || !page.classList.contains("is-active")) return;
            // Re-observe after the page-turn class is removed to read its final visibility.
            observer.unobserve(entry.target);
            observer.observe(entry.target);
          }, 720);
          titleTypewriterWaitTimers.set(entry.target, timer);
        }
        return;
      }

      const waitTimer = titleTypewriterWaitTimers.get(entry.target);
      if (waitTimer) window.clearTimeout(waitTimer);
      titleTypewriterWaitTimers.delete(entry.target);
      observer.unobserve(entry.target);
      startTitleTypewriter(entry.target);
    });
  }, { threshold: .15 });
  typewriterTitles.forEach((title) => titleTypewriterObserver.observe(title));
} else {
  window.requestAnimationFrame(() => {
    typewriterTitles.forEach((title) => {
      const page = title.closest("[data-book-page]");
      if (!page || (!page.hidden && page.classList.contains("is-active"))) startTitleTypewriter(title);
    });
  });
}

reducedMotionPreference.addEventListener?.("change", (event) => {
  if (event.matches) typewriterTitles.forEach(finishTitleTypewriter);
});

function updateBookControlsExpansion() {
  const expanded = bookControlsPointerInside || bookControlsFocusInside || bookControlsPinnedOpen;
  bookControls.classList.toggle("is-expanded", expanded);
  bookControlsToggle.setAttribute("aria-expanded", String(expanded));
  bookControlsToggle.setAttribute("aria-label", expanded ? "收合翻頁控制" : "展開翻頁控制");
}

function setBookPageState() {
  bookPages.forEach((page, index) => {
    const isCurrent = index === activeBookIndex;
    page.hidden = !isCurrent;
    page.inert = !isCurrent;
    page.setAttribute("aria-hidden", String(!isCurrent));
    page.classList.toggle("is-active", isCurrent);
    page.classList.remove("turn-out-next", "turn-in-next", "turn-out-previous", "turn-in-previous");
  });
}

function updateBookControls() {
  const page = bookPages[activeBookIndex];
  if (!page) return;
  const number = String(activeBookIndex + 1).padStart(2, "0");
  pageCount.textContent = `${page.dataset.bookTitle} · ${number} / ${String(bookPages.length).padStart(2, "0")}`;
  pageProgressFill.style.width = `${((activeBookIndex + 1) / bookPages.length) * 100}%`;
  previousPageButton.disabled = activeBookIndex === 0;
  nextPageButton.disabled = activeBookIndex === bookPages.length - 1;
  bookNavLinks.forEach((link) => {
    const targetId = link.getAttribute("href")?.slice(1);
    const target = targetId ? document.getElementById(targetId) : null;
    const targetPage = target?.closest("[data-book-page]");
    const current = targetPage?.dataset.bookPage === page.dataset.bookPage;
    if (current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function scrollWithinBookPage(page, target) {
  if (!target || target === page) {
    page.scrollTo({ top: 0, behavior: "auto" });
    return;
  }
  const top = target.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - 20;
  const reduceMotion = reducedMotionPreference.matches;
  page.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? "auto" : "smooth" });
}

function activateBookPage(index, { target = null, addHistory = false, animate = true } = {}) {
  if (!bookPages.length || index < 0 || index >= bookPages.length) return;
  if (turnTimer) {
    window.clearTimeout(turnTimer);
    turnTimer = null;
    setBookPageState();
  }

  const previousIndex = activeBookIndex;
  if (index === previousIndex) {
    if (target) scrollWithinBookPage(bookPages[index], target);
    if (addHistory && target?.id) window.history.pushState({ bookPage: bookPages[index].dataset.bookPage }, "", `#${target.id}`);
    return;
  }

  const previous = bookPages[previousIndex];
  const next = bookPages[index];
  const direction = index > previousIndex ? "next" : "previous";
  activeBookIndex = index;
  bookPages.forEach((page, pageIndex) => {
    const isTurningPage = pageIndex === previousIndex || pageIndex === index;
    page.hidden = !isTurningPage;
    page.inert = pageIndex === previousIndex;
    page.setAttribute("aria-hidden", String(pageIndex === previousIndex || (!isTurningPage && pageIndex !== index)));
  });
  previous.classList.remove("is-active");
  previous.classList.add(`turn-out-${direction}`);
  next.classList.remove("turn-out-next", "turn-out-previous", "turn-in-next", "turn-in-previous");
  next.classList.add(`turn-in-${direction}`);
  next.classList.add("is-active");

  if (target) scrollWithinBookPage(next, target);
  else next.scrollTo({ top: 0, behavior: "auto" });

  updateBookControls();
  if (addHistory) {
    const hashTarget = target?.id || next.querySelector("section[id]")?.id || "top";
    window.history.pushState({ bookPage: next.dataset.bookPage }, "", `#${hashTarget}`);
  }

  const shouldAnimate = animate && !reducedMotionPreference.matches;
  if (!shouldAnimate) {
    setBookPageState();
    if (next.contains(mapCanvas)) scheduleMapPinLayout();
    return;
  }
  turnTimer = window.setTimeout(() => {
    turnTimer = null;
    setBookPageState();
    if (next.contains(mapCanvas)) scheduleMapPinLayout();
  }, 700);
}

function navigateToHashTarget(target, addHistory = true) {
  const page = target?.closest("[data-book-page]");
  if (!page) return false;
  const index = bookPageIndex.get(page.dataset.bookPage);
  if (index === undefined) return false;
  activateBookPage(index, { target, addHistory });
  return true;
}

if (bookPages.length) {
  bookShell.classList.add("has-book-navigation");
  bookControls.hidden = false;
  backToTopButton.hidden = false;
  backToTopButton.addEventListener("click", () => {
    bookPages[activeBookIndex]?.scrollTo({
      top: 0,
      behavior: reducedMotionPreference.matches ? "auto" : "smooth",
    });
  });
  bookControls.addEventListener("pointerdown", (event) => {
    lastBookControlsPointerType = event.pointerType;
    bookControlsFocusInside = false;
    updateBookControlsExpansion();
  });
  bookControls.addEventListener("keydown", () => {
    lastBookControlsPointerType = "keyboard";
  });
  bookControls.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    bookControlsPointerInside = true;
    updateBookControlsExpansion();
  });
  bookControls.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    bookControlsPointerInside = false;
    updateBookControlsExpansion();
  });
  document.addEventListener("keydown", () => {
    lastBookControlsPointerType = "keyboard";
  }, true);
  bookControls.addEventListener("focusin", (event) => {
    if (!event.target.matches(":focus-visible")) return;
    bookControlsFocusInside = true;
    updateBookControlsExpansion();
  });
  bookControls.addEventListener("focusout", (event) => {
    if (event.relatedTarget && bookControls.contains(event.relatedTarget)) {
      bookControlsFocusInside = event.relatedTarget.matches(":focus-visible");
    } else {
      bookControlsFocusInside = false;
    }
    updateBookControlsExpansion();
  });
  bookControlsToggle.addEventListener("click", () => {
    const touchInput = lastBookControlsPointerType === "touch" || window.matchMedia("(hover: none)").matches;
    const keyboardInput = lastBookControlsPointerType === "keyboard";
    if (keyboardInput) {
      bookControlsPinnedOpen = false;
      bookControlsFocusInside = false;
      bookControlsToggle.blur();
      updateBookControlsExpansion();
      return;
    }
    if (!touchInput) return;
    bookControlsPinnedOpen = !bookControlsPinnedOpen;
    if (!bookControlsPinnedOpen) {
      bookControlsFocusInside = false;
      bookControlsToggle.blur();
    }
    updateBookControlsExpansion();
  });
  if (!location.hash) window.history.replaceState({ bookPage: "top" }, "", "#top");
  let initialTarget = location.hash ? document.getElementById(location.hash.slice(1)) : null;
  let initialPage = initialTarget?.closest("[data-book-page]");
  activeBookIndex = initialPage ? bookPageIndex.get(initialPage.dataset.bookPage) ?? 0 : 0;
  setBookPageState();
  updateBookControls();
  if (initialTarget && initialPage) scrollWithinBookPage(initialPage, initialTarget);

  previousPageButton.addEventListener("click", () => activateBookPage(activeBookIndex - 1, { addHistory: true }));
  nextPageButton.addEventListener("click", () => activateBookPage(activeBookIndex + 1, { addHistory: true }));

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute("href").slice(1);
    const target = document.getElementById(id);
    if (!target || !navigateToHashTarget(target)) return;
    event.preventDefault();
  });

  window.addEventListener("popstate", () => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : document.getElementById("top");
    const page = target?.closest("[data-book-page]");
    const index = page ? bookPageIndex.get(page.dataset.bookPage) : 0;
    if (index !== undefined) activateBookPage(index, { target, animate: !reducedMotionPreference.matches });
  });
}

function syncMascotImages() {
  document.querySelectorAll("[data-mascot]").forEach((image) => {
    image.src = reducedMotionPreference.matches
      ? `assets/${image.dataset.mascot}-guide.png`
      : `assets/${image.dataset.mascot}-${image.dataset.mascotAction || "walk"}.gif`;
  });
}

syncMascotImages();
reducedMotionPreference.addEventListener?.("change", syncMascotImages);

function renderGuide(stageName) {
  const stage = guideStages[stageName] ?? guideStages.mascots;
  activeGuideStage = Object.hasOwn(guideStages, stageName) ? stageName : "mascots";
  const isMascotIntroduction = activeGuideStage === "mascots";
  updateGuideProgress();
  guideCharacter.classList.toggle("is-recognizing-mascots", isMascotIntroduction);
  guideAvatarPair.setAttribute("aria-hidden", "true");
  Object.entries(guideAvatars).forEach(([mascot, image]) => {
    image.hidden = !isMascotIntroduction && mascot !== selectedGuide;
  });
  guideMascotButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.guideMascot === selectedGuide));
  });
  guideTitle.textContent = stage.title ?? "吉祥物帶路時間";
  guideTagLabel.textContent = "導覽員";
  syncMascotImages();
  guideSpeaker.textContent = isMascotIntroduction ? stage.name : (mascotNames[selectedGuide] ?? "請選擇導覽員");
  typeGuideMessage(stage.message);
  guideOptions.replaceChildren();

  stage.options.forEach((option) => {
    const button = document.createElement("button");
    button.type = "button";
    if (option.mascot) button.dataset.guideMascot = option.mascot;
    if (option.action) button.dataset.guideAction = option.action;
    button.append(document.createTextNode(option.label));
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    button.append(arrow);
    guideOptions.append(button);
  });
}

function updateGuideProgress() {
  const currentIndex = guideProgressIndex[activeGuideStage] ?? -1;
  const progress = currentIndex < 0 ? 0 : Math.min(currentIndex / (guideProgressSteps.length - 1), 1) * 100;
  guideProgressFill.style.width = `${progress}%`;
  guideProgressSteps.forEach((button, index) => {
    button.disabled = index > 0 && (activeGuideStage === "mascots" || !selectedGuide);
    button.classList.toggle("is-complete", currentIndex > index);
    if (index === currentIndex && currentIndex < guideProgressSteps.length) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
}

function typeGuideMessage(message) {
  if (guideTypingTimer) {
    window.clearTimeout(guideTypingTimer);
    guideTypingTimer = null;
  }
  guideMessageAnnouncement.textContent = guideDialog.open ? message : "";
  guideMessage.textContent = "";

  if (!guideDialog.open || reducedMotionPreference.matches) {
    guideMessageBox.classList.remove("is-typing");
    guideMessage.textContent = message;
    return;
  }

  const characters = Array.from(message);
  let position = 0;
  guideMessageBox.classList.add("is-typing");
  const typeNextCharacter = () => {
    guideMessage.textContent += characters[position];
    position += 1;
    if (position < characters.length) {
      guideTypingTimer = window.setTimeout(typeNextCharacter, Math.round(guideTypingBaseDelayMs / guideTypingSpeed));
    } else {
      guideTypingTimer = null;
      guideMessageBox.classList.remove("is-typing");
    }
  };
  typeNextCharacter();
}

function selectGuideMascot(mascot) {
  if (!Object.hasOwn(mascotNames, mascot)) return;
  selectedGuide = mascot;
  try {
    window.localStorage.setItem(guideStorageKey, mascot);
  } catch {
    // The guide remains usable when browser storage is unavailable.
  }

  if (activeGuideStage === "mascots") {
    renderGuide("welcome");
    return;
  }

  guideSpeaker.textContent = mascotNames[mascot];
  Object.entries(guideAvatars).forEach(([name, image]) => {
    image.hidden = name !== selectedGuide;
  });
  guideMascotButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.guideMascot === selectedGuide));
  });
  syncMascotImages();
}

function jumpTo(id) {
  const target = document.getElementById(id);
  if (!target) return;
  if (navigateToHashTarget(target, true)) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

guideOptions.addEventListener("click", (event) => {
  const mascotButton = event.target.closest("[data-guide-mascot]");
  if (mascotButton) {
    selectGuideMascot(mascotButton.dataset.guideMascot);
    return;
  }

  const button = event.target.closest("[data-guide-action]");
  if (!button) return;
  const action = button.dataset.guideAction;
  if (action === "explore") {
    renderGuide("explore");
    return;
  }
  const explorationTargets = {
    "explore-story": "story",
    "explore-colleges": "colleges",
    "explore-campus": "campus",
  };
  if (explorationTargets[action]) {
    if (guideDialog.open && typeof guideDialog.close === "function") guideDialog.close();
    jumpTo(explorationTargets[action]);
    return;
  }
  renderGuide(action);
});

document.querySelector("#guide-tag").addEventListener("click", (event) => {
  const button = event.target.closest("[data-guide-mascot]");
  if (button) selectGuideMascot(button.dataset.guideMascot);
});

guideProgress.addEventListener("click", (event) => {
  const button = event.target.closest("[data-guide-step]");
  if (!button || button.disabled) return;
  renderGuide(button.dataset.guideStep);
});

renderGuide("mascots");

function openGuideDialog() {
  if (guideDialog.open) return;
  if (typeof guideDialog.showModal === "function") guideDialog.showModal();
  else guideDialog.setAttribute("open", "");
  renderGuide(activeGuideStage);
}

function finishGuideTypingOnClose() {
  if (guideTypingTimer) {
    window.clearTimeout(guideTypingTimer);
    guideTypingTimer = null;
  }
  guideMessageBox.classList.remove("is-typing");
  guideMessage.textContent = guideStages[activeGuideStage]?.message ?? "";
}

document.querySelectorAll("[data-open-guide]").forEach((button) => {
  button.addEventListener("click", openGuideDialog);
});
if (location.hash === "#guide") openGuideDialog();
window.addEventListener("hashchange", () => {
  if (location.hash === "#guide") {
    renderGuide("mascots");
    openGuideDialog();
  }
});
document.querySelector("#close-guide").addEventListener("click", () => {
  if (typeof guideDialog.close === "function") guideDialog.close();
  else {
    guideDialog.removeAttribute("open");
    finishGuideTypingOnClose();
  }
});
guideDialog.addEventListener("click", (event) => {
  if (event.target === guideDialog && typeof guideDialog.close === "function") guideDialog.close();
});
guideDialog.addEventListener("close", finishGuideTypingOnClose);

const collegeCards = [...document.querySelectorAll(".college-card")];
const filterButtons = [...document.querySelectorAll("[data-filter]")];
const interestButtons = [...document.querySelectorAll("[data-interest]")];
const interestResult = document.querySelector("#interest-result");
const clearInterestButton = document.querySelector("#clear-interest");
let activeInterestIds = null;

function applyCollegeFilters(category = "all") {
  collegeCards.forEach((card) => {
    const categoryMatches = category === "all" || card.dataset.category === category;
    const interestMatches = !activeInterestIds || activeInterestIds.includes(card.dataset.college);
    card.hidden = !(categoryMatches && interestMatches);
  });
}

function setActiveCategory(category) {
  filterButtons.forEach((button) => {
    const active = button.dataset.filter === category;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function clearInterestSelection() {
  activeInterestIds = null;
  interestButtons.forEach((button) => button.classList.remove("is-picked"));
  clearInterestButton.hidden = true;
  interestResult.textContent = "這些只是探索起點，點開卡片看看每個學院的方向。";
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    clearInterestSelection();
    const category = button.dataset.filter;
    setActiveCategory(category);
    applyCollegeFilters(category);
  });
});

const interestRecommendations = {
  build: {
    ids: ["engineering", "electrical", "applied", "innovation"],
    label: "拆解與製作",
    colleges: "工程學院、電資學院、應用科技學院與產學創新學院",
  },
  digital: {
    ids: ["electrical", "management", "applied", "innovation"],
    label: "科技與數位生活",
    colleges: "電資學院、管理學院、應用科技學院與產學創新學院",
  },
  create: {
    ids: ["management", "design", "innovation"],
    label: "設計與創意",
    colleges: "管理學院、設計學院與產學創新學院",
  },
  people: {
    ids: ["management", "humanities"],
    label: "人與社會",
    colleges: "人文社會學院與管理學院",
  },
};

interestButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const recommendation = interestRecommendations[button.dataset.interest];
    if (!recommendation) return;
    activeInterestIds = recommendation.ids;
    setActiveCategory("all");
    interestButtons.forEach((item) => item.classList.toggle("is-picked", item === button));
    interestResult.textContent = `對「${recommendation.label}」好奇？可以先從${recommendation.colleges}開始看看。`;
    clearInterestButton.hidden = false;
    applyCollegeFilters("all");
  });
});

clearInterestButton.addEventListener("click", () => {
  clearInterestSelection();
  setActiveCategory("all");
  applyCollegeFilters("all");
});

const makePlace = (category, pin, mapNumber, x, y, title, icon, kicker, description, type, offsetX = 0, offsetY = 0) => ({
  category, pin, x, y, offsetX, offsetY,
  index: category === "public" && pin === mapNumber ? `PUBLIC · ${pin}` : `${pin} · ${mapNumber}`,
  title, icon, kicker, description, type,
});

// x/y are measured in pixels from the supplied 2400 × 1413 campus map.
const places = {
  t1: makePlace("academic", "T1", "07", 630, 1090, "T1 第一教學大樓", "↗", "START WITH ENGINEERING", "工程學院與自動化及控制相關教學、研究空間。沿著自己的問題，從基礎課程一步步動手。", "教學與實作"),
  "engineering-building": makePlace("academic", "E1", "08", 788, 805, "E1 工程一館", "⚙", "IDEAS INTO PRACTICE", "機械工程、材料科學與工程相關教學空間，讓設計、製作和實驗彼此連起來。", "教學與實作"),
  e2: makePlace("academic", "E2", "09", 1305, 850, "E2 工程二館", "⌘", "BUILD, TEST, IMPROVE", "化學工程、土木工程等領域的教學研究空間，從材料到環境都能找到實作題目。", "教學與實作"),
  ma: makePlace("academic", "MA", "10", 1220, 690, "MA 管理大樓", "◎", "MAKE IDEAS WORK", "管理學院的學習空間，從企業、資訊到創新管理，練習理解組織如何解決問題。", "教學與交流"),
  ee: makePlace("academic", "EE", "11", 1295, 535, "EE 電資館", "⌁", "CONNECT THE DIGITAL WORLD", "電機、電子與資訊相關教學研究空間，探索電路、通訊、運算與智慧科技。", "教學與實作"),
  t2: makePlace("academic", "T2", "12", 1380, 690, "T2 第二教學大樓", "⌘", "COMPUTE WHAT’S NEXT", "電資與資訊相關教學空間，從程式、系統到新興科技，將想法化成可用的工具。", "教學與實作"),
  rb: makePlace("academic", "RB", "13", 790, 1135, "RB 綜合研究大樓", "✳", "DESIGN ACROSS FIELDS", "設計學院與跨領域研究空間，讓不同專業一起觀察、構思並完成作品。", "研究與設計"),
  t4: makePlace("academic", "T4", "14", 735, 960, "T4 第四教學大樓", "✎", "LANGUAGE, PEOPLE, SOCIETY", "人文社會與應用外語等領域的學習空間，從語言、教育與社會理解科技如何影響生活。", "教學與交流"),
  tr: makePlace("academic", "TR", "15", 220, 1050, "TR 研揚大樓", "⌁", "APPLIED SCIENCE IN ACTION", "應用科技與產學研究空間，接觸生醫、材料、色彩與其他科技應用。", "教學與研究"),
  haoyang: makePlace("academic", "HAO", "16", 1208, 475, "浩揚實驗大樓", "✳", "EXPERIMENT AND INNOVATE", "配置圖標示的實驗與產學創新空間，讓專業和產業現場的問題相互連結。", "實驗與創新"),
  "administration-building": makePlace("administration", "AD", "01", 1045, 960, "AD 行政大樓", "⌖", "THE CAMPUS HUB", "校長室、副校長室與多個行政處室所在位置；辦理校務時可先查看臺科大官方資訊確認窗口。", "行政服務"),
  "international-building": makePlace("administration", "IB", "04", 1280, 1130, "IB 國際大樓", "◎", "CONNECT WITH THE WORLD", "國際事務、研究發展、會議與展覽等空間，連結校內外的學術交流。", "國際與研究"),
  t3: makePlace("administration", "T3", "05", 575, 625, "T3 第三教學大樓", "⌖", "CAMPUS SERVICES", "配置圖列在行政區域的建築之一，校內部分行政與服務空間設於此棟。", "行政與教學"),
  ia: makePlace("administration", "IA", "06", 220, 825, "IA 醫揚大樓", "✚", "HEALTH AND BIOMEDICAL TECH", "包含生醫材料、醫學工程與健康相關研究空間；實際服務地點請依校內公告為準。", "生醫與研究"),
  "student-center": makePlace("public", "2", "02", 530, 750, "學生活動中心", "✳", "MEET & MAKE FRIENDS", "找社團、參加活動、和新朋友碰面的地方。新生活的第一週，這裡很適合開始探索。", "生活與交流"),
  gym: makePlace("public", "3", "03", 338, 710, "體育館", "↗", "MOVE, PLAY, RESET", "校園裡讓身體動起來的空間之一。從課後運動到校園活動，替忙碌的一天換個節奏。", "運動與活動"),
  library: makePlace("public", "17", "17", 850, 1085, "圖書館", "⌑", "FIND A QUIET CORNER", "需要專心讀書、找資料，或想安靜整理一下思緒時，可以先把這裡記進校園地圖。", "閱讀與學習"),
  auditorium: makePlace("public", "18", "18", 730, 1015, "視聽館", "♫", "LISTEN, WATCH, SHARE", "配置圖標示的視聽與活動空間，校內活動與使用方式請留意公告。", "活動與展演"),
  "swimming-pool": makePlace("public", "19", "19", 335, 620, "游泳池", "≈", "TAKE A BREAK", "校園運動設施之一，開放時段與使用規定請依現場及校方公告為準。", "運動與休閒"),
  "cafeteria-1": makePlace("public", "20", "20", 610, 790, "活動中心第一餐廳", "♨", "A CAMPUS MEAL", "校園用餐地點之一，餐飲供應與營業時間可能調整，請依現場資訊為準。", "餐飲與生活", -13, -12),
  "post-office": makePlace("public", "21", "21", 605, 830, "郵局", "✉", "SEND A LITTLE SOMETHING", "配置圖標示的郵局位置；服務項目與營業時間請以現場資訊為準。", "校園服務", 14, 0),
  "cafeteria-2": makePlace("public", "22", "22", 575, 855, "活動中心第二餐廳", "♨", "ANOTHER PLACE TO REFUEL", "學生活動中心周邊的餐飲地點，實際店家與營業時間請依現場資訊為準。", "餐飲與生活", -10, 13),
  "ia-cafeteria": makePlace("public", "23", "23", 250, 830, "IA 餐廳", "♨", "A QUICK CAMPUS BITE", "配置圖標示的校園餐飲地點，店家與供餐時段請依現場資訊為準。", "餐飲與生活"),
  "t2-cafeteria": makePlace("public", "24", "24", 1300, 720, "T2 咖啡廳", "☕", "COFFEE BETWEEN CLASSES", "第二教學大樓周邊的休息與餐飲地點，供應內容及營業時間請依現場資訊為準。", "餐飲與休息"),
  "graduate-parking": makePlace("public", "25", "25", 1640, 345, "碩博士生停車場", "P", "PARKING AREA", "配置圖標示的停車區域；校園停車資格與入場方式請依校方規定辦理。", "停車與交通"),
  "dorm-1": makePlace("public", "26", "26", 680, 495, "第一學生宿舍", "⌂", "YOUR FIRST CAMPUS HOME", "校園學生宿舍區之一，住宿申請、床位與生活規範請以學校最新公告為準。", "學生住宿"),
  "dorm-2": makePlace("public", "27", "27", 1050, 490, "第二學生宿舍", "⌂", "LIVE AND LEARN", "校園學生宿舍區之一，住宿申請、床位與生活規範請以學校最新公告為準。", "學生住宿"),
  "dorm-3": makePlace("public", "28", "28", 940, 490, "第三學生宿舍", "⌂", "MAKE CAMPUS YOURS", "校園學生宿舍區之一，住宿申請、床位與生活規範請以學校最新公告為準。", "學生住宿"),
  "faculty-dorm-1": makePlace("public", "29", "29", 1020, 330, "職務一舍", "⌂", "FACULTY DORMITORY", "配置圖標示的職務宿舍區，使用資訊請依校方管理規定為準。", "職務宿舍"),
  "faculty-dorm-2": makePlace("public", "30", "30", 1130, 335, "職務二舍", "⌂", "FACULTY DORMITORY", "配置圖標示的職務宿舍區，使用資訊請依校方管理規定為準。", "職務宿舍"),
  "faculty-dorm-3": makePlace("public", "31", "31", 1245, 340, "職務三舍", "⌂", "FACULTY DORMITORY", "配置圖標示的職務宿舍區，使用資訊請依校方管理規定為準。", "職務宿舍"),
  "international-house-1": makePlace("public", "32", "32", 850, 510, "國際會館一館", "⌂", "AN INTERNATIONAL HOME", "配置圖上的國際會館之一，住宿資格與申請方式請依學校公告為準。", "宿舍與交流"),
  "international-house-2": makePlace("public", "33", "33", 470, 610, "國際會館二館", "⌂", "A PLACE TO MEET THE WORLD", "配置圖上的國際會館之一，住宿資格與申請方式請依學校公告為準。", "宿舍與交流"),
  "main-gate": makePlace("public", "00", "入口", 1065, 1190, "基隆路校門", "⌖", "START YOUR CAMPUS DAY", "位於基隆路四段的校園入口。首次到訪時，請先確認交通方式及校門開放資訊。", "校園入口"),
};

const placeFacilities = {
  "administration-building": ["校長室", "副校長室", "秘書室", "主計室", "人事室", "教務處", "總務處", "校史室"],
  "student-center": ["學生事務處", "原住民族學生資源中心"],
  gym: ["體育室", "衛生保健組(健康中心)"],
  "international-building": ["研究發展處", "國際事務處", "環境保護暨安全衛生室", "臺巴科技大學專案辦公室", "推廣教育中心", "語言中心", "教學發展中心", "教務處綜合業務組", "學生學習中心學習討論室", "財務金融研究所", "色彩與照明科技研究所", "國際大樓會議室", "IB展覽會場A區/B區", "一般教室"],
  t3: ["總務處保管組", "總務處檔案室", "一般教室"],
  ia: ["尖端薄膜材料研究中心", "鈊象臺科AI遊戲研發中心", "數位發展研究中心", "國立臺灣科技大學校友總會", "產學營運處", "創新育成中心", "企業服務中心", "智財技轉中心", "國際產學聯盟推動辦公室", "無線通訊與電磁相容技術研發中心", "物聯網創新中心", "通識教育中心", "資通安全研究與教學中心", "永續發展與校務研究中心"],
  t1: ["工程學院", "自動化及控制研究所", "一般教室"],
  "engineering-building": ["機械工程系", "材料科學與工程系"],
  e2: ["化學工程系", "營建工程系"],
  ma: ["管理學院", "工業管理系", "企業管理系", "資訊管理系", "管理研究所"],
  ee: ["電子工程系", "電機工程系", "光電工程研究所"],
  t2: ["電資學院", "第二教學大樓餐廳", "一般教學教室", "部分化工系研究室", "防災中心"],
  rb: ["設計學院", "建築系", "設計系", "電子計算機中心", "RB101會議室", "國際會議室", "演講廳"],
  t4: ["人文社會學院", "應用外語系", "數位學習與教育研究所", "人文社會學科", "師資培育中心", "資訊工程系", "一般教室"],
  tr: ["應用科技學院", "應用科技研究所", "醫學工程研究所", "科技管理研究所", "專利研究所", "應用科技學士學位學程", "不分系學士班", "新竹分部辦公室", "技職賦能中心", "一般教室"],
  haoyang: ["產學創新學院", "臺灣高速3D列印研究中心"],
};

const routePlaces = {
  study: ["library", "engineering-building", "student-center"],
  friends: ["student-center", "gym", "swimming-pool"],
  arrive: ["main-gate", "library", "student-center"],
};

const mapCanvas = document.querySelector("#map-canvas");
const mapImage = mapCanvas.querySelector("img");
const mapPinLayer = document.querySelector("#map-pin-layer");
const mapTabs = [...document.querySelectorAll("[data-map-category]")];
const routeButtons = [...document.querySelectorAll("[data-route]")];
const placeFields = {
  index: document.querySelector("#place-index"),
  icon: document.querySelector("#place-illustration"),
  kicker: document.querySelector("#place-kicker"),
  title: document.querySelector("#place-title"),
  description: document.querySelector("#place-description"),
  meta: document.querySelector("#place-meta"),
  facilities: document.querySelector("#place-facilities"),
};
let activeMapCategory = "academic";
const mapPins = Object.entries(places).map(([placeId, place]) => {
  const anchor = document.createElement("span");
  const stem = document.createElement("span");
  const pin = document.createElement("button");
  const label = document.createElement("span");
  anchor.className = "map-pin-anchor";
  stem.className = "map-pin-stem";
  anchor.hidden = false;
  pin.style.left = `${place.offsetX}px`;
  pin.stem = stem;
  pin.type = "button";
  pin.className = "map-pin";
  pin.dataset.place = placeId;
  pin.setAttribute("aria-label", `${place.title}，地圖標示 ${place.pin}`);
  pin.setAttribute("aria-pressed", "false");
  label.textContent = place.pin;
  pin.append(label);
  anchor.append(stem, pin);
  pin.addEventListener("click", () => selectPlace(placeId));
  mapPinLayer.append(anchor);
  pin.anchor = anchor;
  return pin;
});

function updateMapLayer() {
  mapTabs.forEach((tab) => {
    const isActive = tab.dataset.mapCategory === activeMapCategory;
    tab.setAttribute("aria-selected", String(isActive));
    tab.tabIndex = isActive ? 0 : -1;
  });
  mapCanvas.setAttribute("aria-labelledby", `map-tab-${activeMapCategory}`);
  mapPins.forEach((pin) => {
    const place = places[pin.dataset.place];
    pin.hidden = place.category !== activeMapCategory && !pin.classList.contains("is-on-route");
    pin.anchor.hidden = pin.hidden;
  });
}

function positionMapPins() {
  if (!mapImage.naturalWidth || !mapImage.naturalHeight) return;
  const imageRect = mapImage.getBoundingClientRect();
  const canvasRect = mapCanvas.getBoundingClientRect();
  if (!imageRect.width || !imageRect.height || !canvasRect.width || !canvasRect.height) return;
  const scaleX = imageRect.width / mapImage.naturalWidth;
  const scaleY = imageRect.height / mapImage.naturalHeight;
  mapPins.forEach((pin) => {
    const place = places[pin.dataset.place];
    const markerHeight = pin.offsetHeight || Number.parseFloat(getComputedStyle(pin).height) || 0;
    const markerOffsetY = place.offsetY - markerHeight / 2;
    const stemLength = Math.hypot(place.offsetX, markerOffsetY);
    pin.anchor.style.left = `${imageRect.left - canvasRect.left + place.x * scaleX}px`;
    pin.anchor.style.top = `${imageRect.top - canvasRect.top + place.y * scaleY}px`;
    pin.style.top = `${markerOffsetY}px`;
    pin.stem.style.width = `${stemLength}px`;
    pin.stem.style.transform = `translateY(-50%) rotate(${Math.atan2(markerOffsetY, place.offsetX)}rad)`;
  });
}

let mapPinLayoutTimer = 0;
let mapPinLayoutFrame = 0;

function readMapLayoutMetrics() {
  const imageRect = mapImage.getBoundingClientRect();
  const canvasRect = mapCanvas.getBoundingClientRect();
  return [
    canvasRect.left, canvasRect.top, canvasRect.width, canvasRect.height,
    imageRect.left, imageRect.top, imageRect.width, imageRect.height,
  ];
}

function mapLayoutMetricsMatch(previous, current) {
  return previous && current.every((value, index) => Math.abs(value - previous[index]) < .05);
}

function scheduleMapPinLayout() {
  window.clearTimeout(mapPinLayoutTimer);
  if (mapPinLayoutFrame) window.cancelAnimationFrame(mapPinLayoutFrame);
  mapPinLayer.classList.add("is-layout-pending");

  // Let viewport, grid, image sizing, and any page-turn transform settle first.
  mapPinLayoutTimer = window.setTimeout(() => {
    let previousMetrics = null;
    let stableFrames = 0;
    let checkedFrames = 0;

    const waitForStableCanvas = () => {
      const metrics = readMapLayoutMetrics();
      const hasLayout = mapImage.naturalWidth && metrics[2] > 0 && metrics[3] > 0
        && metrics[6] > 0 && metrics[7] > 0;

      if (hasLayout && mapLayoutMetricsMatch(previousMetrics, metrics)) stableFrames += 1;
      else stableFrames = 0;
      previousMetrics = metrics;
      checkedFrames += 1;

      if (hasLayout && stableFrames >= 2) {
        positionMapPins();
        mapPinLayer.classList.remove("is-layout-pending");
        mapPinLayoutFrame = 0;
        return;
      }
      if (!hasLayout && checkedFrames >= 40) {
        mapPinLayer.classList.remove("is-layout-pending");
        mapPinLayoutFrame = 0;
        return;
      }
      mapPinLayoutFrame = window.requestAnimationFrame(waitForStableCanvas);
    };

    mapPinLayoutFrame = window.requestAnimationFrame(waitForStableCanvas);
  }, 60);
}

mapImage.addEventListener("load", scheduleMapPinLayout);
window.addEventListener("resize", scheduleMapPinLayout, { passive: true });
if ("ResizeObserver" in window) {
  const mapSizeObserver = new ResizeObserver(scheduleMapPinLayout);
  mapSizeObserver.observe(mapCanvas);
  mapSizeObserver.observe(mapImage);
}
if (mapImage.complete && mapImage.naturalWidth) scheduleMapPinLayout();

function clearRouteSelection() {
  routeButtons.forEach((button) => {
    button.classList.remove("is-active");
    button.setAttribute("aria-pressed", "false");
  });
  mapPins.forEach((pin) => pin.classList.remove("is-on-route"));
}

function selectPlace(placeId, clearRoute = true) {
  const place = places[placeId];
  if (!place) return;
  if (clearRoute) clearRouteSelection();
  activeMapCategory = place.category;
  updateMapLayer();
  placeFields.index.textContent = place.index;
  placeFields.icon.textContent = place.icon;
  placeFields.kicker.textContent = place.kicker;
  placeFields.title.textContent = place.title;
  placeFields.description.textContent = place.description;
  const facilities = placeFacilities[placeId] ?? [];
  placeFields.facilities.replaceChildren(...facilities.map((name) => {
    const item = document.createElement("li");
    item.textContent = name;
    return item;
  }));
  placeFields.meta.hidden = facilities.length === 0;
  mapPins.forEach((pin) => {
    const selected = pin.dataset.place === placeId;
    pin.classList.toggle("is-selected", selected);
    pin.setAttribute("aria-pressed", String(selected));
  });
}

mapTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => {
    const firstPlace = Object.entries(places).find(([, place]) => place.category === tab.dataset.mapCategory)?.[0];
    if (firstPlace) selectPlace(firstPlace);
  });
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const nextIndex = event.key === "Home" ? 0
      : event.key === "End" ? mapTabs.length - 1
        : (index + (event.key === "ArrowRight" ? 1 : -1) + mapTabs.length) % mapTabs.length;
    mapTabs[nextIndex].focus();
    mapTabs[nextIndex].click();
  });
});

routeButtons.forEach((button) => {
  button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", () => {
    const route = routePlaces[button.dataset.route];
    if (!route) return;
    routeButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    mapPins.forEach((pin) => pin.classList.toggle("is-on-route", route.includes(pin.dataset.place)));
    selectPlace(route[0], false);
    scheduleMapPinLayout();
  });
});

selectPlace("t1", false);
scheduleMapPinLayout();

const mapDialog = document.querySelector("#map-dialog");
document.querySelector("#open-map").addEventListener("click", () => {
  if (typeof mapDialog.showModal === "function") mapDialog.showModal();
  else mapDialog.setAttribute("open", "");
});
document.querySelector("#close-map").addEventListener("click", () => {
  if (typeof mapDialog.close === "function") mapDialog.close();
  else mapDialog.removeAttribute("open");
});
mapDialog.addEventListener("click", (event) => {
  if (event.target === mapDialog && typeof mapDialog.close === "function") mapDialog.close();
});

const knowledgeDialog = document.querySelector("#knowledge-dialog");
document.querySelector("#open-knowledge").addEventListener("click", () => {
  if (typeof knowledgeDialog.showModal === "function") knowledgeDialog.showModal();
  else knowledgeDialog.setAttribute("open", "");
});
document.querySelector("#close-knowledge").addEventListener("click", () => {
  if (typeof knowledgeDialog.close === "function") knowledgeDialog.close();
  else knowledgeDialog.removeAttribute("open");
});
document.querySelector(".knowledge-toc").addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#knowledge-"]');
  if (!link) return;
  const target = document.querySelector(link.getAttribute("href"));
  if (!target) return;
  event.preventDefault();
  target.scrollIntoView({ behavior: reducedMotionPreference.matches ? "auto" : "smooth", block: "start" });
});
knowledgeDialog.addEventListener("click", (event) => {
  if (event.target === knowledgeDialog && typeof knowledgeDialog.close === "function") knowledgeDialog.close();
});

const menuToggle = document.querySelector(".menu-toggle");
const mobileNav = document.querySelector("#mobile-nav");
menuToggle.addEventListener("click", () => {
  const willOpen = mobileNav.hidden;
  mobileNav.hidden = !willOpen;
  menuToggle.setAttribute("aria-expanded", String(willOpen));
  menuToggle.setAttribute("aria-label", willOpen ? "關閉導覽選單" : "開啟導覽選單");
});
mobileNav.addEventListener("click", (event) => {
  if (event.target.closest("a, button[data-open-guide]")) {
    mobileNav.hidden = true;
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "開啟導覽選單");
  }
});

document.querySelector("#copyright-year").textContent = String(new Date().getFullYear());

const rankingAgencySelect = document.querySelector("#ranking-agency");
const rankingChartCanvas = document.querySelector("#ranking-chart");
const rankingTable = document.querySelector(".ranking-table");
const rankingTableBody = document.querySelector("#ranking-table-body");
const rankingTableIntro = document.querySelector("#ranking-table-intro");
const rankingTableNote = document.querySelector("#ranking-table-note");
const rankingChartNote = document.querySelector("#ranking-chart-note");
const rankingCurrentHighlight = document.querySelector("#ranking-current-highlight");
const rankingTableStatus = document.querySelector("#ranking-table-status");
const rankingChartStatus = document.querySelector("#ranking-chart-status");
const rankingSources = document.querySelector("#ranking-sources");
let rankingChart;
let rankingTableRows = [];
let rankingSort = { key: "year", direction: "asc" };

function renderRankingSources(sources) {
  rankingSources.replaceChildren();
  const details = document.createElement("details");
  details.className = "ranking-source-details";
  const summary = document.createElement("summary");
  summary.textContent = `資料來源（${sources.length}）`;
  const links = document.createElement("div");
  links.className = "ranking-source-list";

  sources.forEach((source) => {
    const link = document.createElement("a");
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = source.label;
    link.title = source.covers;
    links.append(link);
  });

  details.append(summary, links);
  rankingSources.append(details);
}

function renderRankingTableRows(latestYear) {
  const direction = rankingSort.direction === "asc" ? 1 : -1;
  const sortedRows = [...rankingTableRows].sort((first, second) => {
    const firstValue = rankingSort.key === "year" ? first.year : first[`${rankingSort.key}Value`];
    const secondValue = rankingSort.key === "year" ? second.year : second[`${rankingSort.key}Value`];
    if (firstValue === null && secondValue !== null) return 1;
    if (secondValue === null && firstValue !== null) return -1;
    if (firstValue === null && secondValue === null) return first.year - second.year;
    return (firstValue - secondValue) * direction || first.year - second.year;
  });

  rankingTableBody.replaceChildren();
  sortedRows.forEach((rowData) => {
    const row = document.createElement("tr");
    row.classList.toggle("is-current-year", rowData.year === latestYear);
    [String(rowData.year), rowData.worldRank, rowData.asiaRank].forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    });
    rankingTableBody.append(row);
  });

  rankingTable.querySelectorAll("[data-ranking-sort-column]").forEach((heading) => {
    const active = heading.dataset.rankingSortColumn === rankingSort.key;
    heading.setAttribute("aria-sort", active ? (rankingSort.direction === "asc" ? "ascending" : "descending") : "none");
    const indicator = heading.querySelector(".ranking-sort-indicator");
    if (indicator) indicator.textContent = active ? (rankingSort.direction === "asc" ? "↑" : "↓") : "↕";
  });
}

rankingTable.addEventListener("click", (event) => {
  const button = event.target.closest("[data-ranking-sort]");
  if (!button) return;
  const key = button.dataset.rankingSort;
  if (rankingSort.key === key) {
    rankingSort.direction = rankingSort.direction === "asc" ? "desc" : "asc";
  } else {
    rankingSort = { key, direction: "asc" };
  }
  renderRankingTableRows(rankingTableRows[rankingTableRows.length - 1]?.year);
});

function renderRankingChart(agencyKey, agency, years) {
  if (typeof Chart === "undefined") {
    rankingChartStatus.hidden = false;
    rankingChartStatus.textContent = "圖表程式庫載入失敗，排名表仍可查看。";
    return;
  }

  rankingChartStatus.hidden = true;
  rankingChartCanvas.setAttribute("aria-label", `${agencyKey} 世界與亞洲大學排名趨勢圖`);
  const series = [
    { label: "世界排名（左軸）", values: agency.world, color: "#be5847", axis: "yWorld" },
    { label: "亞洲排名（右軸）", values: agency.asia, color: "#397857", axis: "yAsia" }
  ];
  const latestPointIndex = years.length - 1;
  const datasets = series.map(({ label, values, color, axis }) => ({
    label,
    data: years.map((year) => values.find((point) => point.year === year)?.plot ?? null),
    rankValues: values,
    yAxisID: axis,
    borderColor: color,
    backgroundColor: color,
    borderWidth: 2.5,
    pointRadius: years.map((_, index) => index === latestPointIndex ? 6 : 3),
    pointHoverRadius: years.map((_, index) => index === latestPointIndex ? 8 : 5),
    pointBackgroundColor: years.map((_, index) => index === latestPointIndex ? "#ffdc75" : color),
    pointBorderWidth: years.map((_, index) => index === latestPointIndex ? 2.5 : 1.5),
    pointBorderColor: years.map((_, index) => index === latestPointIndex ? "#20231f" : "#fffdf4"),
    tension: 0.28,
    spanGaps: false
  }));

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: reducedMotionPreference.matches ? 0 : 700, easing: "easeOutCubic" },
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        position: "bottom",
        labels: { color: "#454b42", boxWidth: 9, boxHeight: 9, padding: 10, font: { size: 10 } }
      },
      tooltip: {
        callbacks: {
          title(items) {
            return items.length ? `${items[0].label} 年` : "";
          },
          label(context) {
            const point = context.dataset.rankValues.find((item) => item.year === Number(context.label));
            return `${context.dataset.label}: ${point?.rank ?? "尚未公布"}`;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: "rgba(32,35,31,.08)" },
        ticks: { color: "#62675d", maxRotation: 0, autoSkip: false, font: { size: 9 } }
      },
      yWorld: {
        type: "linear",
        position: "left",
        min: 1,
        max: 900,
        reverse: true,
        grid: { color: "rgba(32,35,31,.08)" },
        ticks: { color: "#9b493d", maxTicksLimit: 5, font: { size: 9 } }
      },
      yAsia: {
        type: "linear",
        position: "right",
        min: 1,
        max: 200,
        reverse: true,
        grid: { drawOnChartArea: false },
        ticks: { color: "#397857", maxTicksLimit: 5, font: { size: 9 } }
      }
    }
  };

  if (rankingChart) {
    rankingChart.data.labels = years.map(String);
    rankingChart.data.datasets = datasets;
    rankingChart.options = options;
    rankingChart.update();
  } else {
    rankingChart = new Chart(rankingChartCanvas, { type: "line", data: { labels: years.map(String), datasets }, options });
  }
}

function renderRankingAgency(data, agencyKey) {
  const agency = data.agencies[agencyKey];
  if (!agency) return;
  const agencyDescription = agencyKey === "THE"
    ? "THE英國泰晤士報高等教育特刊（Times Higher Education，THE）"
    : "QS英國高等教育調查機構（Quacquarelli Symonds, QS）";
  const agencyMethodology = agencyKey === "THE"
    ? "英國泰晤士報高等教育特刊（THE）的世界排名保留原榜單區間，趨勢圖以區間中點繪製。"
    : "英國高等教育調查機構（QS）的世界排名與亞洲排名依原榜單呈現。";
  const worldRanks = new Map(agency.world.map((point) => [point.year, point]));
  const asiaRanks = new Map(agency.asia.map((point) => [point.year, point]));
  const latestYear = data.years[data.years.length - 1];
  rankingTableIntro.textContent = `${data.years[0]}–${latestYear} 年度排名｜${agencyDescription}`;
  const latestWorldRank = worldRanks.get(latestYear)?.rank ?? "尚未公布";
  const latestAsiaRank = asiaRanks.get(latestYear)?.rank ?? (asiaRanks.get(latestYear)?.status === "not-yet-published" ? "尚未公布" : "—");
  rankingCurrentHighlight.textContent = `${latestYear} 最新｜世界 ${latestWorldRank}　亞洲 ${latestAsiaRank}`;
  rankingChartNote.textContent = agencyKey === "THE"
    ? "名次數字越小越前；左右軸分別顯示世界與亞洲排名，THE 世界區間取中點。"
    : "名次數字越小越前；左右軸分別顯示世界與亞洲排名；「=」表示並列名次。";
  rankingTableRows = data.years.map((year) => {
    const world = worldRanks.get(year);
    const asia = asiaRanks.get(year);
    return {
      year,
      worldRank: world?.rank ?? "—",
      worldValue: world?.plot ?? null,
      asiaRank: asia?.rank ?? (asia?.status === "not-yet-published" ? "尚未公布" : "—"),
      asiaValue: asia?.plot ?? null
    };
  });
  rankingSort = { key: "year", direction: "asc" };
  renderRankingTableRows(latestYear);

  rankingTableNote.textContent = `${agencyMethodology}名次前的「=」表示並列名次。null 表示該年度區域榜單截至資料更新日尚未公布。`;
  renderRankingSources(data.sources[agencyKey] ?? []);
  renderRankingChart(agencyKey, agency, data.years);
}

async function initializeRankings() {
  try {
    let rankingData;
    if (window.location.protocol === "file:") {
      const embeddedRankingData = document.querySelector("#ranking-data-fallback");
      if (!embeddedRankingData) throw new Error("No local ranking data fallback");
      rankingData = JSON.parse(embeddedRankingData.textContent);
    } else {
      // 備援資料位於 index.html，是 assets/ntust-rankings.json 的鏡像；更新排名時，請同步更新 index.html 與 assets/ntust-rankings.json。
      const response = await fetch("assets/ntust-rankings.json");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      rankingData = await response.json();
    }
    renderRankingAgency(rankingData, rankingAgencySelect.value);
    rankingAgencySelect.addEventListener("change", () => renderRankingAgency(rankingData, rankingAgencySelect.value));
    rankingTableStatus.textContent = "";
  } catch (error) {
    rankingTableStatus.textContent = "排名資料載入失敗，請重新整理頁面；若持續發生，請以網站伺服器開啟。";
    rankingChartStatus.hidden = false;
    rankingChartStatus.textContent = "排名圖表目前無法顯示。";
  }
}

initializeRankings();

const sealPreview = document.querySelector(".about-seal-preview");
const sealDetail = document.querySelector("#seal-detail");
const sealPreviewImage = document.querySelector("#seal-preview-image");
const sealPartDetails = {
  ICON: {
    image: "assets/NTUST_ICON.png",
    alt: "國立臺灣科技大學完整校徽圖樣",
    description: "校徽以扳手與六角螺帽為核心意象，傳達務實實作與工程專業。",
  },
  wrench: {
    image: "assets/NTUST_ICON_wrench-maple-red.png",
    alt: "校徽扳手意象楓葉紅版本",
    description: "扳手象徵實作技術與雙手，傳達透過動手操作與工程專業貢獻產業的理念。",
  },
  nut: {
    image: "assets/NTUST_ICON_nut-maple-red.png",
    alt: "校徽六角螺帽意象楓葉紅版本",
    description: "六角螺絲／螺帽，代表工業與精密製造的基礎。",
  },
};
sealPreview.addEventListener("click", (event) => {
  const button = event.target.closest("[data-seal-part]");
  if (!button) return;
  const selectedPart = sealPartDetails[button.dataset.sealPart];
  if (!selectedPart) return;
  sealPreview.querySelectorAll("[data-seal-part]").forEach((partButton) => {
    partButton.setAttribute("aria-pressed", String(partButton === button));
  });
  sealPreviewImage.src = selectedPart.image;
  sealPreviewImage.alt = selectedPart.alt;
  sealDetail.textContent = selectedPart.description;
});

const anthemAudio = document.querySelector(".anthem-audio");
const anthemPreview = document.querySelector("#anthem-preview");
const anthemPreviewLabel = document.querySelector("#anthem-preview-label");
function startAnthemWave() {
  anthemPreview.classList.add("is-playing");
  anthemPreviewLabel.textContent = "正在播放 · 純 Lo-fi 伴奏版";
}

function stopAnthemWave() {
  anthemPreview.classList.remove("is-playing");
  anthemPreviewLabel.textContent = "純 Lo-fi 伴奏版";
}

anthemAudio.addEventListener("play", startAnthemWave);
anthemAudio.addEventListener("pause", stopAnthemWave);
anthemAudio.addEventListener("ended", stopAnthemWave);

const piShape = document.querySelector("#pi-shape");
const piDetail = document.querySelector("#pi-detail");
const piPartDescriptions = {
  practice: "專業實作：把基礎知識動手做成作品、程式或解決方案，再依測試結果修正。",
  across: "跨域思考：從工程、管理、設計與人文等不同角度看問題，找到新的切入方式。",
  integration: "整合應用：把專業知識、跨域觀點與合作溝通串連起來，形成完整的解決方案。"
};
const piPartLabels = { practice: "專業實作", across: "跨域思考", integration: "整合應用" };
const piCard = piShape.closest(".pi-card");
const piPartSelectors = piCard.querySelector(".pi-part-selectors");
const piSkillCards = [...piShape.closest(".story-grid").querySelectorAll(".skill-card[data-skill-part]")];

function activatePiPart(button) {
  const part = button.dataset.piPart;
  piShape.dataset.activePart = part;
  piShape.setAttribute("aria-label", `π 型人才圖，已選擇${piPartLabels[part]}能力`);
  piPartSelectors.querySelectorAll("[data-pi-part]").forEach((partButton) => {
    partButton.setAttribute("aria-pressed", String(partButton === button));
  });
  piDetail.textContent = piPartDescriptions[part];
  piSkillCards.forEach((skillCard) => {
    skillCard.classList.toggle("is-pi-highlighted", skillCard.dataset.skillPart === part);
  });
}

piPartSelectors.addEventListener("click", (event) => {
  const button = event.target.closest("[data-pi-part]");
  if (!button) return;
  activatePiPart(button);
});

const initialPiPart = piPartSelectors.querySelector('[data-pi-part][aria-pressed="true"]');
if (initialPiPart) activatePiPart(initialPiPart);

const skillList = document.querySelector(".skill-list");
skillList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-scenario-toggle]");
  if (!button) return;
  const selectedCard = button.closest(".skill-card");
  const selectedPanel = document.getElementById(button.getAttribute("aria-controls"));
  const willExpand = button.getAttribute("aria-expanded") !== "true";

  skillList.querySelectorAll("[data-scenario-toggle]").forEach((otherButton) => {
    const isSelected = otherButton === button;
    const isExpanded = isSelected && willExpand;
    otherButton.setAttribute("aria-expanded", String(isExpanded));
    otherButton.closest(".skill-card").classList.toggle("is-expanded", isExpanded);
    document.getElementById(otherButton.getAttribute("aria-controls")).hidden = !isExpanded;
    otherButton.querySelector("span").textContent = isExpanded ? "−" : "+";
    otherButton.firstChild.textContent = isExpanded ? "收起情境 " : "看一個情境 ";
  });

  if (willExpand) selectedPanel.hidden = false;
  if (!willExpand) selectedCard.classList.remove("is-expanded");
});
