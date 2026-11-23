// Accès par mot de passe commun (Cloudflare Pages Functions).
// Variable du projet : MOT_DE_PASSE (secret). Sans elle, tout est refusé.
// La clé de signature des sessions est dérivée du mot de passe : le changer déconnecte tout le monde. Le mot de passe n'est jamais stocké dans le dépôt.
const COOKIE = "acces";
const DUREE_S = 60 * 60 * 24 * 400; // durée maximale acceptée par les navigateurs

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function signer(motDePasse, texte) {
  const cle = await crypto.subtle.digest("SHA-256", enc.encode(`session.point-ia.${motDePasse}`));
  const k = await crypto.subtle.importKey("raw", cle, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(texte)));
}

// Comparaison à temps constant, sur des empreintes de même longueur.
async function egaux(a, b) {
  const [x, y] = await Promise.all([a, b].map((v) => crypto.subtle.digest("SHA-256", enc.encode(v))));
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

function page(message, statut) {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Point IA</title>
<style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#061a33;color:#fff;font:400 18px/29px "Helvetica Neue",Arial,sans-serif}
form{width:min(340px,calc(100vw - 48px))}h1{font:400 34px/40px Georgia,serif;margin:0 0 24px}
label{display:block;margin-bottom:8px;color:rgba(255,255,255,.82)}
input{width:100%;box-sizing:border-box;font:inherit;color:#fff;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:12px 20px}
button{margin-top:16px;font:inherit;color:#fff;background:#2b50f5;border:0;border-radius:999px;padding:12px 24px;cursor:pointer}
p{margin:16px 0 0;color:rgba(255,255,255,.82)}input:focus-visible,button:focus-visible{outline:2px solid #a9c1ff;outline-offset:3px}
</style></head><body><form method="post" action="/acces">
<h1>Point IA</h1><label for="m">Mot de passe</label>
<input id="m" name="mot" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Entrer</button>${message ? `<p role="alert">${message}</p>` : ""}</form></body></html>`;
  return new Response(html, {
    status: statut,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}

async function jetonValide(env, cookies) {
  const m = new RegExp(`(?:^|; )${COOKIE}=(\\d+)\\.([0-9a-f]{64})`).exec(cookies ?? "");
  if (!m) return false;
  if (Number(m[1]) < Date.now() / 1000) return false;
  return egaux(m[2], await signer(env.MOT_DE_PASSE, `acces.${m[1]}`));
}

export async function onRequest({ request, env, next }) {
  if (!env.MOT_DE_PASSE) return page("Accès non configuré.", 503);
  if (env.MOT_DE_PASSE.length < 8) return page("Accès non configuré : mot de passe de moins de 8 caractères.", 503);
  const url = new URL(request.url);

  if (url.pathname === "/acces" && request.method === "POST") {
    // Même origine seulement. Un délai fixe ralentit les essais en série.
    if (request.headers.get("Origin") && request.headers.get("Origin") !== url.origin) return page("Requête refusée.", 403);
    const mot = String((await request.formData()).get("mot") ?? "");
    await new Promise((r) => setTimeout(r, 600));
    if (mot.length > 200 || !(await egaux(mot, env.MOT_DE_PASSE))) return page("Mot de passe incorrect.", 401);
    const fin = Math.floor(Date.now() / 1000) + DUREE_S;
    const jeton = `${fin}.${await signer(env.MOT_DE_PASSE, `acces.${fin}`)}`;
    return new Response(null, {
      status: 303,
      headers: {
        Location: "/",
        "Set-Cookie": `${COOKIE}=${jeton}; Max-Age=${DUREE_S}; Path=/; HttpOnly; Secure; SameSite=Lax`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (!(await jetonValide(env, request.headers.get("Cookie")))) return page("", 401);

  const rep = await next();
  const sortie = new Response(rep.body, rep);
  sortie.headers.set("X-Robots-Tag", "noindex, nofollow");
  sortie.headers.set("X-Frame-Options", "DENY");
  sortie.headers.set("X-Content-Type-Options", "nosniff");
  sortie.headers.set("Referrer-Policy", "no-referrer");
  sortie.headers.set("Cache-Control", "private, no-cache");
  return sortie;
}
