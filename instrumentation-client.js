// Browser extensions may annotate server HTML before React attaches.
// Limit cleanup to the two known markers during initial page loading.
function clearExtensionMarkers() {
  document.body?.removeAttribute("bis_register");
  for (const element of document.querySelectorAll("div[bis_skin_checked]")) {
    element.removeAttribute("bis_skin_checked");
  }
}

clearExtensionMarkers();
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", clearExtensionMarkers, { once: true });
}
