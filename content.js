function getMessageRoots() {
  const roots = Array.from(document.querySelectorAll('div[data-test-id="mailMessageBodyContainer"]'));
  if (roots.length > 0) return roots;

  const fallback = document.querySelector('.wide-content-host');
  return fallback ? [fallback] : [];
}

function normalizeStyle(styleAttr) {
  // Lowercase + remove whitespace to match variants like "#EEEEEE" / spaces / ordering differences
  return (styleAttr || "").toLowerCase().replace(/\s+/g, "");
}

function looksLikeOverflowTarget(node) {
  const s = normalizeStyle(node.getAttribute("style"));

  // Must have overflow hidden
  if (!s.includes("overflow:hidden")) return false;

  // Must look like the “white card” section: padding 0 24px and left/right borders exist
  const hasPadding24 =
      s.includes("padding:024px") ||
      s.includes("padding:0px24px") ||
      s.includes("padding:0.024px"); // defensive

  const hasBorders = s.includes("border-left:1pxsolid") && s.includes("border-right:1pxsolid");
  const hasWhiteBg = s.includes("background-color:white") || s.includes("background-color:rgb(255,255,255)");

  return hasPadding24 && hasBorders && hasWhiteBg;
}

function applyOverflowFix(root) {
  // Search wider, then filter by signature
  const candidates = root.querySelectorAll('div[style*="overflow" i]');
  candidates.forEach((node) => {
    if (!looksLikeOverflowTarget(node)) return;

    node.style.overflow = "auto";
    node.style.overflowX = "auto";
    node.style.overflowY = "auto";

    // Remove literal "overflow:hidden" if it remains in attribute string (Outlook sometimes rewrites it back)
    const styleAttr = node.getAttribute("style");
    if (styleAttr && /overflow\s*:\s*hidden\s*;?/i.test(styleAttr)) {
      node.setAttribute("style", styleAttr.replace(/overflow\s*:\s*hidden\s*;?/gi, "overflow:auto;"));
    }
  });
}

function applyWidthFix(root) {
  const widthCandidates = root.querySelectorAll('div[style*="width" i][style*="margin" i][style*="auto" i]');

  widthCandidates.forEach((node) => {
    const s = normalizeStyle(node.getAttribute("style"));

    // Only touch classic fixed-width email wrappers (600px)
    if (!s.includes("width:600px")) return;

    node.style.width = "min(1000px, calc(100vw - 48px))";
    node.style.maxWidth = "min(1000px, calc(100vw - 48px))";

    // Also patch literal token if present
    const styleAttr = node.getAttribute("style");
    if (styleAttr && /width\s*:\s*600px\s*;?/i.test(styleAttr)) {
      node.setAttribute("style", styleAttr.replace(/width\s*:\s*600px\s*;?/gi, "width: min(1000px, calc(100vw - 48px));"));
    }
  });
}

function applyFixes() {
  const roots = getMessageRoots();
  roots.forEach((root) => {
    applyOverflowFix(root);
    applyWidthFix(root);
  });
}

let scheduled = false;
function scheduleApply() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    applyFixes();
  });
}

scheduleApply();

const observer = new MutationObserver((mutations) => {
  for (const m of mutations) {
    if (m.type === "childList" && (m.addedNodes?.length || m.removedNodes?.length)) {
      scheduleApply();
      return;
    }
    if (m.type === "attributes" && m.attributeName === "style") {
      scheduleApply();
      return;
    }
  }
});

observer.observe(document.documentElement, {
  subtree: true,
  childList: true,
  attributes: true,
  attributeFilter: ["style"]
});