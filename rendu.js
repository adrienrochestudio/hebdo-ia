// Fabrique le DOM d'une édition (schéma dans SCHEMA.md). Aucun HTML injecté : tout passe par createElement.
import { T } from "./textes.js";

const SVG = "http://www.w3.org/2000/svg";

export function el(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte != null) e.textContent = texte;
  return e;
}

// "**x**" dans un texte : mise en avant (couleur pleine), sans gras.
export function riche(balise, classe, texte) {
  const e = el(balise, classe);
  String(texte ?? "").split(/\*\*(.+?)\*\*/g).forEach((morceau, i) => {
    if (!morceau) return;
    e.append(i % 2 ? el("span", "fort", morceau) : document.createTextNode(morceau));
  });
  return e;
}

export function fleche() {
  const s = document.createElementNS(SVG, "svg");
  s.setAttribute("class", "fleche");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("fill", "none");
  s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "1.5");
  s.setAttribute("stroke-linecap", "round");
  s.setAttribute("stroke-linejoin", "round");
  s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(SVG, "path");
  p.setAttribute("d", "M4 12h15M13 6l6 6-6 6");
  s.append(p);
  return s;
}

export function lien(href, texte, avecFleche = true) {
  const a = el("a", "lien", texte);
  a.href = href;
  if (avecFleche) a.append(fleche());
  return a;
}

// Ligne cliquable : nom en serif, flèche, phrase, note.
export function ligne({ href, nom, texte, note, classe = "" }) {
  const a = el("a", `ligne ${classe}`.trim());
  a.href = href;
  const haut = el("span", "ligne-haut");
  haut.append(el("span", "ligne-nom", nom), fleche());
  a.append(haut);
  if (texte) a.append(el("span", "texte", texte));
  if (note) a.append(el("span", "source", note));
  return a;
}

function sources(liste) {
  if (!liste?.length) return null;
  const p = el("p", "source");
  liste.forEach((s, i) => {
    if (i) p.append(", ");
    if (typeof s === "string" || !/^https:\/\//.test(s.url ?? "")) {
      p.append(typeof s === "string" ? s : s.titre);
    } else {
      const a = el("a", "", s.titre);
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      p.append(a);
    }
  });
  return p;
}

function figure(b, corps) {
  const f = el("figure", "figure");
  if (b.titre) f.append(el("figcaption", "figure-titre", b.titre));
  f.append(corps);
  if (b.legende) f.append(el("p", "note", b.legende));
  const s = sources(b.sources);
  if (s) f.append(s);
  return f;
}

function points(b) {
  const g = el("div", "points");
  g.setAttribute("role", "img");
  g.setAttribute("aria-label", b.alt ?? b.titre ?? "");
  const marques = new Set(b.marques ?? []);
  for (let i = 0; i < b.total; i++) g.append(el("span", marques.has(i) ? "marque-point" : ""));
  return figure(b, g);
}

function anneaux(b) {
  const g = el("div", "anneaux");
  for (const it of b.items) {
    const l = el("div", "anneau-ligne");
    const a = el("div", "anneau");
    a.style.setProperty("--v", String(Math.max(0, Math.min(100, it.valeur))));
    a.setAttribute("role", "img");
    a.setAttribute("aria-label", `${it.valeur} %`);
    a.append(el("span", "", `${String(it.valeur).replace(".", ",")} %`));
    l.append(a, el("span", "", it.texte));
    g.append(l);
  }
  return figure(b, g);
}

// Carte : fond SVG de l'édition, lieux placés en pourcentage, un lieu affiché à la fois.
function carte(b) {
  const bloc = el("div");
  const fond = el("div", "carte-fond");
  const img = el("img");
  img.src = b.src;
  img.alt = b.alt ?? "";
  if (b.largeur && b.hauteur) { img.width = b.largeur; img.height = b.hauteur; }
  fond.append(img);
  const choix = el("div", "choix");
  const texte = el("p", "carte-texte");
  const marques = [];
  const boutons = [];
  const choisir = (i) => {
    marques.forEach((m, k) => m.classList.toggle("choisi", k === i));
    boutons.forEach((x, k) => x.setAttribute("aria-pressed", String(k === i)));
    const l = b.lieux[i];
    texte.replaceChildren(el("span", "fort", `${l.nom}${l.region ? `, ${l.region}` : ""}.`), ` ${l.texte}`);
  };
  b.lieux.forEach((l, i) => {
    const m = el("span", "carte-point");
    m.style.setProperty("--x", String(l.x));
    m.style.setProperty("--y", String(l.y));
    m.setAttribute("aria-hidden", "true");
    fond.append(m);
    marques.push(m);
    const bt = el("button", "", l.nom);
    bt.type = "button";
    bt.addEventListener("click", () => choisir(i));
    choix.append(bt);
    boutons.push(bt);
  });
  texte.setAttribute("aria-live", "polite");
  choisir(0);
  bloc.append(fond, choix, texte);
  return figure(b, bloc);
}

// Étapes d'un mécanisme : une ouverte à la fois, du bleu le plus transparent au plus dense.
function etapes(b) {
  const g = el("div", "etapes");
  const n = b.items.length;
  const details = [];
  const boutons = [];
  const ouvrir = (i) => {
    details.forEach((d, k) => { d.hidden = k !== i; });
    boutons.forEach((x, k) => x.setAttribute("aria-expanded", String(k === i)));
  };
  b.items.forEach((it, i) => {
    const bt = el("button", "etape");
    bt.type = "button";
    bt.style.setProperty("--a", (0.2 + (0.62 * i) / Math.max(1, n - 1)).toFixed(2));
    const haut = el("span", "etape-haut");
    haut.append(el("span", "etape-n", String(i + 1)), el("span", "", it.titre));
    const d = el("span", "etape-detail", it.detail);
    bt.append(haut, d);
    bt.addEventListener("click", () => ouvrir(i));
    g.append(bt);
    details.push(d);
    boutons.push(bt);
  });
  ouvrir(Math.min(b.ouverte ?? 0, n - 1));
  const f = el("div");
  f.append(g);
  const s = sources(b.sources);
  if (b.legende) f.append(riche("p", "texte", b.legende));
  if (s) f.append(s);
  f.querySelector(".texte")?.classList.add("apres-etapes");
  return f;
}

// Carrés dont la surface est proportionnelle à la valeur.
function surfaces(b) {
  const g = el("div", "surfaces");
  const max = Math.max(...b.items.map((i) => i.valeur));
  const COTE = 176;
  g.setAttribute("role", "img");
  g.setAttribute("aria-label", b.alt ?? b.items.map((i) => `${i.nom} : ${i.texte}`).join(", "));
  b.items.forEach((it) => {
    const cote = Math.max(8, Math.round(COTE * Math.sqrt(it.valeur / max)));
    const s = el("div", "surface");
    const carre = el("i");
    s.style.setProperty("--c", `${cote}px`);
    const etiquette = el("span");
    etiquette.append(it.nom, el("br"), it.texte);
    if (cote >= 140) s.classList.add("grande", "dedans");
    s.append(carre, etiquette);
    g.append(s);
  });
  return figure(b, g);
}

function courbe(b) {
  const L = 350, H = 200, G = 24, D = 326, BAS = 160, HAUT = 18;
  const max = Math.max(...b.points.map((p) => p.valeur)) * 1.0;
  const n = b.points.length;
  const X = (i) => G + ((D - G) * i) / Math.max(1, n - 1);
  const Y = (v) => BAS - ((BAS - HAUT) * v) / max;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "courbe");
  svg.setAttribute("viewBox", `0 0 ${L} ${H}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", b.alt ?? b.titre ?? "");
  const ajoute = (nom, attrs, texte) => {
    const e = document.createElementNS(SVG, nom);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (texte != null) e.textContent = texte;
    svg.append(e);
  };
  const trace = b.points.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(p.valeur).toFixed(1)}`).join(" ");
  ajoute("path", { class: "aire", d: `${trace} L${D} ${BAS} L${G} ${BAS} Z` });
  ajoute("path", { class: "base", d: `M${G} ${BAS} H${D}` });
  ajoute("path", { class: "trace", d: trace });
  b.points.forEach((p, i) => {
    const fin = i === n - 1 && n > 1;
    ajoute("circle", { cx: X(i).toFixed(1), cy: Y(p.valeur).toFixed(1), r: 5 });
    if (i === 0 || fin) {
      const y = Y(p.valeur) + (fin && Y(p.valeur) < 40 ? 27 : -13);
      ajoute("text", { class: "valeur", x: X(i), y, "text-anchor": fin ? "end" : "start" }, p.texte);
      ajoute("text", { class: "axe", x: X(i), y: BAS + 26, "text-anchor": fin ? "end" : "start" }, p.repere);
    }
  });
  return figure(b, svg);
}

function barres(b) {
  const g = el("div", "barres");
  const max = Math.max(...b.items.map((i) => i.valeur));
  for (const it of b.items) {
    const l = el("div", it.mise ? "barre mise" : "barre");
    const haut = el("div", "barre-haut");
    haut.append(el("span", "", it.nom), el("span", "", it.texte));
    const piste = el("div", "barre-piste");
    const i = el("i");
    i.style.setProperty("--v", ((100 * it.valeur) / max).toFixed(1));
    piste.append(i);
    l.append(haut, piste);
    g.append(l);
  }
  return figure(b, g);
}

function suite(b) {
  const g = el("div");
  const corps = el("div");
  corps.hidden = true;
  corps.append(...blocs(b.blocs));
  const bt = el("button", "lien", T.lireSuite);
  bt.type = "button";
  bt.setAttribute("aria-expanded", "false");
  bt.addEventListener("click", () => {
    corps.hidden = !corps.hidden;
    bt.textContent = corps.hidden ? T.lireSuite : T.replier;
    bt.setAttribute("aria-expanded", String(!corps.hidden));
  });
  g.append(corps, bt);
  return g;
}

const FABRIQUES = {
  p: (b) => riche("p", "texte", b.texte),
  titre: (b) => el("h3", b.niveau === 1 ? "titre-tete" : "titre", b.texte),
  sources: (b) => sources(b.sources),
  points, anneaux, carte, etapes, surfaces, courbe, barres, suite,
};

export function blocs(liste) {
  return (liste ?? []).map((b) => FABRIQUES[b.type]?.(b)).filter(Boolean);
}

export function section(s) {
  const e = el("section", s.fond === "clair" ? "section claire" : "section");
  e.append(...blocs(s.blocs));
  return e;
}

// Une question de quiz. surReponse(choix) est appelé une fois.
export function question(q, choix, surReponse) {
  const g = el("div");
  g.append(el("p", "question", q.question));
  const longues = q.options.some((o) => String(o).length > 6);
  const r = el("div", longues ? "reponses longues" : "reponses");
  const verdict = el("p", "verdict");
  verdict.setAttribute("aria-live", "polite");
  const boutons = q.options.map((o, i) => {
    const b = el("button", "", String(o));
    b.type = "button";
    b.addEventListener("click", () => { montrer(i); surReponse(i); });
    r.append(b);
    return b;
  });
  function montrer(c) {
    boutons.forEach((b, i) => { b.disabled = true; b.classList.toggle("juste", i === q.reponse); });
    verdict.textContent = `${c === q.reponse ? T.oui : T.non} ${q.explication}`;
  }
  g.append(r, verdict);
  if (choix != null) montrer(choix);
  return g;
}
