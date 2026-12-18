// Links to pages of this app that also work when the game runs inside a Bash preview.
// The raw preview address of a private space only opens inside Bash, so a new window
// (operator screen, QR card, room join) must go through Bash's public link or its
// preview sign-in page. On the booth laptop / LAN it is just a normal relative link.

const PREVIEW_HOST = /^(\d+)-([a-z0-9]+)\.proxy\./i;

/** Pure: pick the right link. path starts with '/', e.g. '/operator.html'. */
export function buildAppLink(path, { loc, publicUrl = null, bashOrigin = null, inBash = false }) {
  if (publicUrl) return `${publicUrl.replace(/\/$/, '')}/-${path}`;
  const m = PREVIEW_HOST.exec(loc.hostname);
  if (inBash && m && bashOrigin) {
    return `${bashOrigin}/preview-auth?chat=${m[2]}&port=${m[1]}&path=${encodeURIComponent(path)}`;
  }
  return `${loc.protocol}//${loc.host}${path}`;
}

function bashOrigin(doc = document) {
  const s = doc.querySelector('script[src*="bash.tv/bash/"]');
  try {
    return s ? new URL(s.src).origin : null;
  } catch {
    return null;
  }
}

let ctx = null;
/** Reads the Bash context once (gives up after 1.5 s, e.g. offline at the booth). */
export async function loadLinkContext() {
  if (ctx) return ctx;
  let space = null;
  let host = null;
  if (window.bash?.ready) {
    try {
      const r = await Promise.race([window.bash.ready, new Promise((res) => setTimeout(() => res(null), 1500))]);
      space = window.bash.space ?? r?.space ?? null;
      host = window.bash.hostOrigin ?? r?.hostOrigin ?? null;
    } catch {}
  }
  ctx = { space, inBash: Boolean(host) || window.parent !== window };
  return ctx;
}

export function appLink(path) {
  return buildAppLink(path, {
    loc: location,
    publicUrl: window.bash?.space?.publicUrl ?? ctx?.space?.publicUrl ?? null,
    bashOrigin: bashOrigin(),
    inBash: ctx?.inBash ?? window.parent !== window,
  });
}

/** True when links lead through Bash (phones then need internet). */
export function linksGoThroughBash() {
  return appLink('/') !== `${location.protocol}//${location.host}/`;
}
