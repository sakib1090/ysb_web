/**
 * Tiny in-memory router used by the single-file build in place of Next.js routing.
 * Works inside sandboxed frames: navigation never depends on the URL, but mirrors to
 * location.hash (#/path) when the browser allows it so standalone deep links work.
 */
type Listener = () => void;
const listeners = new Set<Listener>();

const normalise = (href: string) => {
  let p = href.startsWith("#") ? href.slice(1) : href;
  if (!p.startsWith("/")) p = "/" + p;
  const [pathAndQuery, anchor] = p.split("#");
  const [path, query] = pathAndQuery.split("?");
  const clean = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return { url: clean + (query ? "?" + query : ""), anchor };
};

function initial() {
  try {
    if (location.hash.startsWith("#/")) return normalise(location.hash.slice(1)).url;
  } catch {
    /* ignore */
  }
  return "/";
}

let current = initial();
let pendingAnchor: string | undefined;

export const getUrl = () => current;
export const subscribe = (l: Listener) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const takeAnchor = () => {
  const a = pendingAnchor;
  pendingAnchor = undefined;
  return a;
};

export function navigate(href: string, opts: { replace?: boolean } = {}) {
  if (/^(https?:|mailto:|tel:)/.test(href)) {
    try {
      window.open(href, "_blank", "noopener");
    } catch {
      /* ignore */
    }
    return;
  }
  const { url, anchor } = normalise(href);
  pendingAnchor = anchor;
  const changed = url !== current;
  current = url;
  try {
    if (opts.replace) history.replaceState(null, "", "#" + url);
    else history.pushState(null, "", "#" + url);
  } catch {
    /* sandboxed: keep routing in memory */
  }
  listeners.forEach((l) => l());
  if (changed && !anchor) {
    try {
      window.scrollTo({ top: 0 });
    } catch {
      /* ignore */
    }
  }
}

if (typeof window !== "undefined") {
  const sync = () => {
    try {
      if (location.hash.startsWith("#/")) {
        const { url } = normalise(location.hash.slice(1));
        if (url !== current) {
          current = url;
          listeners.forEach((l) => l());
        }
      }
    } catch {
      /* ignore */
    }
  };
  window.addEventListener("popstate", sync);
  window.addEventListener("hashchange", sync);
}
