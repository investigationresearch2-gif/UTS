"use strict";

const navigationStatus = document.querySelector("#navigation-status");
let pendingNavigation;

function clearNavigationFeedback() {
  pendingNavigation = undefined;
  document.documentElement.removeAttribute("data-navigating");
  if (navigationStatus) {
    navigationStatus.textContent = "";
  }
}

document.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    !(event.target instanceof Element)
  ) {
    return;
  }

  const link = event.target.closest("a[data-navigation][href]");
  if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) {
    return;
  }

  const destination = new URL(link.href);
  const current = new URL(window.location.href);
  const localFile = current.protocol === "file:" && destination.protocol === "file:";
  const ownSite = /^https?:$/.test(current.protocol) && destination.origin === current.origin;
  const sameDocument = destination.pathname === current.pathname && destination.search === current.search;

  if ((!localFile && !ownSite) || sameDocument) {
    return;
  }

  pendingNavigation = { url: destination.href };
  document.documentElement.setAttribute("data-navigating", "");
  if (navigationStatus) {
    navigationStatus.textContent = "Loading page…";
  }
});

window.navigation?.addEventListener("navigate", (event) => {
  const pending = pendingNavigation;
  if (pending?.url === event.destination.url) {
    event.signal.addEventListener("abort", () => {
      if (pendingNavigation === pending) {
        clearNavigationFeedback();
      }
    }, { once: true });
  }
});

window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    clearNavigationFeedback();
  }
});

for (const frame of document.querySelectorAll(".media-frame")) {
  const image = frame.querySelector("img");
  const status = frame.querySelector(".media-status");

  if (!image) {
    continue;
  }

  const updateImageState = () => {
    const loaded = image.naturalWidth > 0;
    frame.dataset.state = loaded ? "loaded" : "error";
    if (status) {
      status.textContent = loaded ? "" : "This image could not load.";
    }
  };

  image.addEventListener("load", updateImageState);
  image.addEventListener("error", updateImageState);

  if (image.complete) {
    updateImageState();
  } else {
    frame.dataset.state = "loading";
  }
}

function prefetchGallery() {
  const galleryLink = document.querySelector("a[data-prefetch][href]");
  const connection = navigator.connection;

  // Leave bandwidth available for the current page and respect data-saving mode.
  if (
    !galleryLink ||
    !/^https?:$/.test(window.location.protocol) ||
    !navigator.onLine ||
    document.visibilityState !== "visible" ||
    document.documentElement.hasAttribute("data-navigating") ||
    !connection ||
    connection.saveData ||
    connection.effectiveType !== "4g" ||
    (connection.downlink > 0 && connection.downlink < 1.5) ||
    connection.rtt > 350 ||
    window.matchMedia("(prefers-reduced-data: reduce)").matches
  ) {
    return;
  }

  const prefetch = document.createElement("link");
  if (!prefetch.relList?.supports?.("prefetch")) {
    return;
  }

  const destination = new URL(galleryLink.href);
  if (destination.origin === window.location.origin) {
    prefetch.rel = "prefetch";
    prefetch.href = destination.href;
    document.head.append(prefetch);
  }
}

function schedulePrefetch() {
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(prefetchGallery);
  } else {
    prefetchGallery();
  }
}

if (document.readyState === "complete") {
  schedulePrefetch();
} else {
  window.addEventListener("load", schedulePrefetch, { once: true });
}
