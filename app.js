// Point IA : chargement de l'édition, navigation par onglets, pages.
// Routes : #/ (une), #/r/<rubrique>, #/dossier/<rubrique>, #/voix, #/quiz, #/semaines.
import { index, charger, enregistrer } from "./edition.js";
import { el, riche, lien, ligne, blocs, section, question } from "./rendu.js";
import { T } from "./textes.js";
import * as suivi from "./suivi.js";

const page = document.getElementById("page");
const onglets = document.getElementById("onglets");
const semaine = document.getElementById("semaine");
const RELECTURE_MS = 30 * 60 * 1000;

let liste = [];
let edition = null;
let choisie = null; // date d'une semaine passée, sinon la dernière
let derniereVerif = 0;

const route = () => {
  const [, a = "", b = ""] = location.hash.replace(/^#/, "").split("/");
  return { vue: a || "une", id: b };
};
const rubrique = (id) => edition?.rubriques?.find((r) => r.id === id) ?? null;

function dessinerOnglets() {
  const { vue, id } = route();
  const items = [{ href: "#/", nom: T.une, actif: vue === "une" }];
  for (const r of edition?.rubriques ?? []) {
    items.push({ href: `#/r/${r.id}`, nom: r.nom, actif: (vue === "r" || vue === "dossier") && id === r.id });
  }
  if (edition?.quiz?.length) items.push({ href: "#/quiz", nom: T.quiz, actif: vue === "quiz" });
  onglets.replaceChildren(...items.map((i) => {
    const a = el("a", "", i.nom);
    a.href = i.href;
    if (i.actif) a.setAttribute("aria-current", "page");
    return a;
  }));
  onglets.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
}

function blocQuiz(i, { suite }) {
  const qs = edition.quiz;
  const rep = suivi.reponses(edition.date, qs.length);
  const g = el("section", "quiz");
  g.setAttribute("aria-label", T.quiz);
  const apres = el("div");
  const montrerSuite = () => apres.replaceChildren(suite());
  g.append(question(qs[i], rep[i], (c) => { suivi.repondre(edition.date, qs.length, i, c); montrerSuite(); }), apres);
  if (rep[i] != null) montrerSuite();
  return g;
}

function pageUne() {
  const u = edition.une;
  const f = document.createDocumentFragment();
  if (u.visuel) {
    const img = el("img", "visuel-une");
    img.src = u.visuel;
    img.alt = "";
    f.append(img);
  }
  const tete = el("article", "tete-une");
  tete.append(el("h1", "titre-tete", u.titre), riche("p", "texte", u.texte));
  const r = rubrique(u.rubrique);
  if (r) tete.append(lien(`#/r/${r.id}`, T.rubrique(r.nom)));
  f.append(tete);
  const lues = suivi.lues(edition.date);
  const nav = el("nav");
  nav.setAttribute("aria-label", "Dans ce numéro");
  for (const x of edition.rubriques) {
    nav.append(ligne({ href: `#/r/${x.id}`, nom: x.nom, texte: x.resume, note: T.min(x.minutes), classe: lues.has(x.id) ? "lue" : "" }));
  }
  if (edition.voix) nav.append(ligne({ href: "#/voix", nom: T.voix, texte: edition.voix.resume, note: T.min(edition.voix.minutes) }));
  f.append(nav);
  if (edition.quiz?.length) {
    const reste = edition.quiz.length - 1;
    f.append(blocQuiz(0, { suite: () => lien("#/quiz", T.autresQuestions(reste)) }));
  }
  const pied = el("p", "pied");
  if (liste.length > 1) pied.append(lien("#/semaines", T.editions));
  f.append(pied);
  return f;
}

function pageRubrique(r) {
  const f = document.createDocumentFragment();
  const tete = el("header", "entete-rubrique");
  tete.append(el("h1", "nom-rubrique", r.nom), el("p", "note", T.minutes(r.minutes)));
  f.append(tete);
  if (r.sections?.length) f.append(...r.sections.map(section));
  else f.append(riche("p", "texte section", r.resume));
  if (r.dossier) {
    f.append(ligne({ href: `#/dossier/${r.id}`, nom: r.dossier.titre, note: T.dossier(r.dossier.minutes), classe: "ligne-dossier" }));
  }
  const i = edition.rubriques.indexOf(r);
  const suivante = edition.rubriques[i + 1];
  if (suivante) f.append(ligne({ href: `#/r/${suivante.id}`, nom: T.rubrique(suivante.nom), texte: suivante.resume, classe: "bande" }));
  else if (edition.quiz?.length) f.append(ligne({ href: "#/quiz", nom: T.quiz, classe: "bande" }));
  suivi.marquerLue(edition.date, r.id);
  return f;
}

function pageTexte(nom, note, contenu, retour) {
  const f = document.createDocumentFragment();
  const tete = el("header", "entete-rubrique");
  tete.append(el("h1", "titre-tete", nom), el("p", "note", note));
  const s = el("section", "section");
  s.append(...blocs(contenu));
  f.append(tete, s);
  if (retour) f.append(ligne({ ...retour, classe: "bande" }));
  return f;
}

function pageQuiz() {
  const qs = edition.quiz;
  const f = document.createDocumentFragment();
  const tete = el("header", "entete-rubrique");
  tete.append(el("h1", "nom-rubrique", T.quiz));
  f.append(tete);
  const zone = el("div");
  const dessiner = () => {
    const rep = suivi.reponses(edition.date, qs.length);
    const blocsQ = [];
    const jusqu = Math.min(qs.length - 1, rep.findIndex((x) => x == null) === -1 ? qs.length - 1 : rep.findIndex((x) => x == null));
    for (let i = 0; i <= jusqu; i++) {
      blocsQ.push(blocQuiz(i, { suite: () => {
        const fin = suivi.reponses(edition.date, qs.length);
        if (fin.every((x) => x != null)) {
          const justes = fin.filter((x, k) => x === qs[k].reponse).length;
          const g = el("div");
          const b = el("button", "lien", T.recommencer);
          b.type = "button";
          b.addEventListener("click", () => { suivi.effacerQuiz(edition.date); dessiner(); scrollTo(0, 0); });
          if (i === qs.length - 1) g.append(el("p", "verdict", T.score(justes, qs.length)), b);
          return g;
        }
        if (i === jusqu) {
          const b = el("button", "lien", T.suivante);
          b.type = "button";
          b.addEventListener("click", dessiner);
          return b;
        }
        return el("span");
      } }));
    }
    zone.replaceChildren(...blocsQ);
    zone.lastElementChild?.scrollIntoView({ block: "nearest" });
  };
  dessiner();
  f.append(zone);
  return f;
}

function pageSemaines() {
  const f = document.createDocumentFragment();
  const tete = el("header", "entete-rubrique");
  tete.append(el("h1", "nom-rubrique", T.editions));
  f.append(tete);
  for (const e of liste) {
    const a = ligne({ href: "#/", nom: e.semaine_texte, texte: e.titre ?? "" });
    a.addEventListener("click", () => { choisie = e.date === liste[0].date ? null : e.date; afficher(); });
    f.append(a);
  }
  return f;
}

function dessiner() {
  if (!edition) return;
  const { vue, id } = route();
  semaine.textContent = edition.semaine_texte;
  dessinerOnglets();
  let contenu = null;
  if (vue === "une") contenu = pageUne();
  else if (vue === "r" && rubrique(id)) contenu = pageRubrique(rubrique(id));
  else if (vue === "dossier" && rubrique(id)?.dossier) {
    const r = rubrique(id);
    contenu = pageTexte(r.dossier.titre, T.dossier(r.dossier.minutes), r.dossier.blocs, { href: `#/r/${r.id}`, nom: T.rubrique(r.nom) });
  } else if (vue === "voix" && edition.voix) {
    contenu = pageTexte(edition.voix.nom, T.voix, edition.voix.blocs, { href: "#/", nom: T.une });
  } else if (vue === "quiz" && edition.quiz?.length) contenu = pageQuiz();
  else if (vue === "semaines") contenu = pageSemaines();
  else contenu = el("p", "note attente", T.introuvable);
  page.replaceChildren(contenu);
  if (choisie && vue === "une") {
    const b = el("button", "lien", T.retourDerniere);
    b.type = "button";
    b.addEventListener("click", () => { choisie = null; afficher(); });
    page.prepend(b);
  }
  scrollTo(0, 0);
  document.title = vue === "r" && rubrique(id) ? `${rubrique(id).nom}, Point IA` : "Point IA";
}

async function afficher({ silencieux = false } = {}) {
  if (!silencieux && !edition) page.replaceChildren(el("p", "note attente", T.chargement));
  const i = await index();
  derniereVerif = Date.now();
  if (!i?.liste.length) {
    if (!edition) page.replaceChildren(el("p", "note attente", T.rien));
    return;
  }
  liste = i.liste;
  const date = choisie && liste.some((e) => e.date === choisie) ? choisie : liste[0].date;
  if (silencieux && edition?.date === date && i.source === "cache") return;
  const e = await charger(date);
  if (!e) {
    if (!edition) page.replaceChildren(el("p", "note attente", T.horsLigne));
    return;
  }
  const change = JSON.stringify(e.donnees) !== JSON.stringify(edition);
  edition = e.donnees;
  if (change || !silencieux) dessiner();
  if (e.source === "reseau") enregistrer(edition, [liste[0].date, date]);
}

addEventListener("hashchange", dessiner);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - derniereVerif > RELECTURE_MS) afficher({ silencieux: true });
});

// Mise à jour de l'app : proposée, jamais imposée en cours de lecture.
if ("serviceWorker" in navigator) {
  const bandeau = document.getElementById("maj");
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    const proposer = (sw) => {
      if (!sw || !navigator.serviceWorker.controller) return;
      bandeau.hidden = false;
      document.getElementById("maj-bouton").onclick = () => sw.postMessage("activer");
    };
    if (reg.waiting) proposer(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const sw = reg.installing;
      sw?.addEventListener("statechange", () => { if (sw.state === "installed") proposer(sw); });
    });
  }).catch(() => {});
  let recharge = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (recharge) return;
    recharge = true;
    location.reload();
  });
}

suivi.purger();
afficher();
