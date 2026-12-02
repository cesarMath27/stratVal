/* One analysis tab + one board tab, reused without reloading (so open work is never lost).
   open("", name) returns the existing named tab without navigating it; only a brand-new tab is pointed at the URL. */
function reuseWindow(url, name) {
  const w = open("", name);
  if (!w) { location.href = url; return null; } // popup blocked: fall back to this tab
  try {
    if (w.location.href === "about:blank") w.location.href = url;
    else if (url.includes("#")) w.location.hash = url.split("#")[1]; // hand-off to a live tab: hash change, no reload
  } catch { w.location.href = url; }
  w.focus();
  return w;
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[target^="nasx-"]');
  if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  reuseWindow(a.href, a.target);
});
