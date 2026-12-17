// Clé Web3Forms liée à l'adresse qui reçoit les commandes (clé publique par conception).
// Vide = mode démonstration : le formulaire fonctionne, mais aucun courriel ne part.
const CLE_WEB3FORMS = "05aad9fd-9bc5-48da-bf2c-73f437f9c88b";

const INTERAC = { courriel: "paulalexandrerichard@gmail.com", question: "Quel groupe encouragez-vous ?", motDePasse: "harmonie" };

const $ = (id) => document.getElementById(id);
const argent = (n) => n.toLocaleString("fr-CA", { style: "currency", currency: "CAD" });
const sansAccents = (s) => s.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const panier = new Map(); // index du produit -> quantité
let onglet = GROUPES[0];

/* ---------- Liste ---------- */
function rangee(p, i) {
  const q = panier.get(i) || 0;
  const details = p.format.includes("sachets") ? p.det.replace(/ ?\(4 sachets\)/, "") : p.det;
  return `<div class="rang${q ? " choisi" : ""}" data-i="${i}">
    <label><input type="checkbox" value="${i}"${q ? " checked" : ""}>
      <span><span class="nom">${p.nom}</span><span class="det">${details}</span></span></label>
    <span class="format">${p.format}</span>
    <span class="prix">${argent(p.prix)}</span>
    <div class="qte" role="group" aria-label="Quantité, ${p.nom}">
      <button type="button" data-d="-1" aria-label="Diminuer">−</button>
      <output>${q}</output>
      <button type="button" data-d="1" aria-label="Augmenter">+</button>
    </div>
  </div>`;
}

// La recherche porte sur tout le catalogue ; sinon on montre la catégorie choisie.
function dessinerListe() {
  const mots = sansAccents($("recherche").value).split(/\s+/).filter(Boolean);
  const visible = (p) => {
    if (!mots.length) return p.groupe === onglet;
    const texte = sansAccents(`${p.nom} ${p.det} ${p.groupe} ${p.code}`);
    return mots.every((m) => texte.includes(m));
  };
  $("liste").innerHTML = PRODUITS.map((p, i) => (visible(p) ? rangee(p, i) : "")).join("")
    || `<p class="vide">Aucune épice ne correspond. Essayez un mot plus court, comme « ail » ou « poulet ».</p>`;
  $("liste").scrollTop = 0;
  document.querySelectorAll("#onglets button").forEach((b) =>
    b.setAttribute("aria-pressed", String(!mots.length && b.textContent === onglet)));
}

function changer(i, q) {
  q = Math.max(0, Math.min(q, 99));
  if (q) panier.set(i, q); else panier.delete(i);
  const rang = document.querySelector(`.rang[data-i="${i}"]`);
  if (rang) {
    rang.classList.toggle("choisi", q > 0);
    rang.querySelector("input").checked = q > 0;
    rang.querySelector("output").textContent = q;
  }
  actualiser();
}

const total = () => [...panier].reduce((s, [i, q]) => s + q * PRODUITS[i].prix, 0);
const nombre = () => [...panier.values()].reduce((s, q) => s + q, 0);

function tableau() {
  return `<table><tbody>${[...panier].map(([i, q]) =>
    `<tr><td>${q} × ${PRODUITS[i].nom}</td><td>${argent(q * PRODUITS[i].prix)}</td></tr>`).join("")}</tbody>
    <tfoot><tr><th scope="row">Total</th><td>${argent(total())}</td></tr></tfoot></table>`;
}

function actualiser() {
  const n = nombre();
  $("resume").innerHTML = n ? tableau() : `<p class="note">Cochez une épice dans la liste pour commencer.</p>`;
  $("barre").hidden = !n;
  $("barre-total").textContent = argent(total());
  $("barre-nb").textContent = n > 1 ? `pour ${n} articles` : "pour 1 article";
  if (n) $("err-envoi").textContent = "";
}

/* ---------- Paiement ---------- */
// Sans 0/O, 1/I/L : le numéro se recopie à la main dans le message Interac.
function nouveauNumero() {
  const signes = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  return "XAV-" + [...crypto.getRandomValues(new Uint32Array(6))].map((n) => signes[n % signes.length]).join("");
}
let numero = nouveauNumero(); // gardé tel quel si l'envoi doit être refait

function montrerPaiement() {
  const infos = [
    ["Montant", argent(total()), String(total())],
    ["Courriel du destinataire", INTERAC.courriel],
    ["Question de sécurité", INTERAC.question],
    ["Réponse (en minuscules)", INTERAC.motDePasse],
    ["Message", numero],
  ];
  $("interac").innerHTML = infos.map(([nom, valeur, copie = valeur]) =>
    `<div><dt>${nom}</dt><dd>${valeur.replace("@", "<wbr>@")}</dd><button type="button" class="copier" data-copie="${copie}" aria-label="Copier : ${nom}">Copier</button></div>`).join("");
}

async function copier(e) {
  const b = e.target.closest("[data-copie]");
  if (!b) return;
  try {
    await navigator.clipboard.writeText(b.dataset.copie);
    b.textContent = "Copié";
  } catch {
    b.textContent = "Copie impossible";
  }
  setTimeout(() => (b.textContent = "Copier"), 1800);
}

/* ---------- Envoi ---------- */
function erreurChamp(id, message) {
  $("err-" + id).textContent = message;
  $(id).setAttribute("aria-invalid", String(!!message));
  return !message;
}

function valider() {
  const okNom = erreurChamp("nom", $("nom").value.trim() ? "" : "Entrez votre nom.");
  const okCourriel = erreurChamp("courriel", /^\S+@\S+\.\S+$/.test($("courriel").value.trim()) ? "" : "Entrez un courriel complet, comme nom@exemple.com.");
  const okPanier = panier.size > 0;
  $("err-envoi").textContent = okPanier ? "" : "Choisissez au moins une épice avant d'envoyer.";
  if (!okNom) $("nom").focus(); else if (!okCourriel) $("courriel").focus();
  return okNom && okCourriel && okPanier;
}

function messageCourriel() {
  const items = [...panier].map(([i, q]) => {
    const p = PRODUITS[i];
    return `${q} × ${p.nom} (code ${p.code || "absent du catalogue"}, ${p.format}) : ${argent(q * p.prix)}`;
  });
  return [`Numéro de confirmation : ${numero}`, "Paiement : virement Interac (à vérifier)", "", ...items, "", `Total : ${argent(total())}`].join("\n");
}

async function envoyer(e) {
  e.preventDefault();
  if ($("envoyer").disabled || !valider()) return;
  const nom = $("nom").value.trim();
  const courriel = $("courriel").value.trim();
  $("envoyer").disabled = true;
  $("envoyer").textContent = "Envoi en cours…";
  try {
    if (CLE_WEB3FORMS) {
      const rep = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: CLE_WEB3FORMS,
          subject: `${nom} : commande ${numero} (${argent(total())})`,
          from_name: "Épices pour Xavier",
          name: nom, email: courriel, replyto: courriel,
          message: messageCourriel(),
          botcheck: $("botcheck").checked,
        }),
      });
      const corps = await rep.json();
      if (!rep.ok || !corps.success) throw new Error(corps.message);
    }
    $("merci-nom").textContent = nom;
    $("merci-texte").textContent = CLE_WEB3FORMS
      ? `Votre commande ${numero} est envoyée. Il reste à la payer. Nous vous écrirons à ${courriel} pour la livraison.`
      : "Démonstration : aucun courriel n'a été envoyé. Ne faites pas de virement.";
    $("merci-resume").innerHTML = tableau();
    montrerPaiement();
    $("commande").hidden = true;
    $("barre").hidden = true;
    $("merci").hidden = false;
    $("merci").focus();
    $("merci").scrollIntoView();
  } catch {
    $("err-envoi").textContent = "La commande n'est pas partie. Vérifiez votre connexion et envoyez-la de nouveau ; vos choix sont conservés.";
  } finally {
    $("envoyer").disabled = false;
    $("envoyer").textContent = "Envoyer ma commande";
  }
}

/* ---------- Démarrage ---------- */
$("onglets").innerHTML = GROUPES.map((g) => `<button type="button">${g}</button>`).join("");
dessinerListe();
actualiser();
$("avis-demo").hidden = !!CLE_WEB3FORMS;
$("interac").addEventListener("click", copier);
["nom", "courriel"].forEach((id) => $(id).addEventListener("input", () => erreurChamp(id, "")));
$("liste").addEventListener("change", (e) => {
  if (e.target.type === "checkbox") changer(+e.target.value, e.target.checked ? 1 : 0);
});
$("liste").addEventListener("click", (e) => {
  const b = e.target.closest("[data-d]");
  if (!b) return;
  const i = +b.closest(".rang").dataset.i;
  changer(i, (panier.get(i) || 0) + +b.dataset.d);
});
$("onglets").addEventListener("click", (e) => {
  if (e.target.tagName !== "BUTTON") return;
  onglet = e.target.textContent;
  $("recherche").value = "";
  dessinerListe();
});
$("recherche").addEventListener("input", dessinerListe);
$("recherche").addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
$("commande").addEventListener("submit", envoyer);
$("recommencer").addEventListener("click", () => {
  [...panier.keys()].forEach((i) => changer(i, 0));
  $("commande").reset();
  numero = nouveauNumero();
  dessinerListe();
  $("merci").hidden = true;
  $("commande").hidden = false;
  $("commande").scrollIntoView();
});

