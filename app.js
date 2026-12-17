// Le site de Poivre des Îles n'accepte pas de code dans un lien : on le copie pour que l'acheteur le colle.
const code = document.getElementById("code").textContent.trim();
const statuts = document.querySelectorAll(".statut");

// Copie immédiate, avant que le nouvel onglet prenne le focus (l'API Clipboard peut alors être refusée).
function copierCode() {
  const zone = document.createElement("textarea");
  zone.value = code;
  zone.readOnly = true;
  zone.style.cssText = "position:fixed;top:0;opacity:0;font-size:16px";
  document.body.append(zone);
  zone.select();
  zone.setSelectionRange(0, code.length);
  const ok = document.execCommand("copy");
  zone.remove();
  return ok;
}

function annoncer(ok) {
  const message = ok
    ? "Code copié. Collez-le dans la case « Code Usager »."
    : "Le code n'a pas pu être copié. Notez-le avant de continuer.";
  statuts.forEach((s) => (s.textContent = message));
}

document.querySelectorAll(".commander").forEach((b) => b.addEventListener("click", () => annoncer(copierCode())));
document.getElementById("copier").addEventListener("click", (e) => {
  annoncer(copierCode());
  e.currentTarget.focus();
});
