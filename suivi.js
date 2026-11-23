// État propre à cet appareil : réponses au quiz et rubriques ouvertes, par édition.
// Stockage local, chaque accès protégé (parfois indisponible en navigation privée).
const SEMAINES = 26;

function lire(cle, defaut) {
  try {
    const v = localStorage.getItem(cle);
    return v ? JSON.parse(v) : defaut;
  } catch {
    return defaut;
  }
}

function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {}
}

export function purger() {
  const limite = new Date(Date.now() - SEMAINES * 7 * 864e5).toISOString().slice(0, 10);
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      const m = /^(quiz|lues)\.(\d{4}-\d{2}-\d{2})$/.exec(k ?? "");
      if (m && m[2] < limite) localStorage.removeItem(k);
    }
  } catch {}
}

// Réponses au quiz d'une édition : tableau d'indices choisis (null = pas répondu).
export const reponses = (date, n) => {
  const r = lire(`quiz.${date}`, []);
  return Array.from({ length: n }, (_, i) => (Number.isInteger(r[i]) ? r[i] : null));
};
export const repondre = (date, n, i, choix) => {
  const r = reponses(date, n);
  r[i] = choix;
  ecrire(`quiz.${date}`, r);
  return r;
};
export const effacerQuiz = (date) => ecrire(`quiz.${date}`, []);

export const lues = (date) => new Set(lire(`lues.${date}`, []));
export const marquerLue = (date, id) => {
  const s = lues(date);
  s.add(id);
  ecrire(`lues.${date}`, [...s]);
};
