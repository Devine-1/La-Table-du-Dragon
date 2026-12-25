/* ============================================================
   sw.js : service worker (mode hors ligne / PWA)

   Stratégie :
   - Au premier chargement, les pages, scripts, styles, polices et
     images listés dans FICHIERS sont mis en cache (une seule fois).
   - Pages, scripts, styles et données : réseau d'abord (vous voyez
     toujours la dernière version quand vous êtes en ligne), avec le
     cache en secours hors ligne ou si le réseau est trop lent.
   - Polices et images : cache d'abord (elles ne changent presque jamais).
   - Un fichier absent de la liste est tout de même mis en cache dès
     qu'il a été chargé une fois.

   À faire quand vous ajoutez ou renommez un fichier : l'ajouter à
   FICHIERS, puis changer VERSION pour que les anciens caches soient
   supprimés.
   ============================================================ */
"use strict";

var VERSION = "2026-12-21-17";
var CACHE = "dh-" + VERSION;
var DELAI_RESEAU_MS = 4000;

var FICHIERS = [
  "./",
  "index.html",
  "catalogue.html",
  "carte_interactive.html",
  "Compendium.html",
  "ecran-mj.html",
  "kohd.html",
  "manifest.webmanifest",
  "assets/CSS/commun.css",
  "assets/CSS/fiche.css",
  "assets/JS/acces.js",
  "assets/JS/arme_principale.js",
  "assets/JS/arme_secondaire.js",
  "assets/JS/armure.js",
  "assets/JS/artiste_martiale.js",
  "assets/JS/ascendances.js",
  "assets/JS/bestiaire.js",
  "assets/JS/butin.js",
  "assets/JS/carte.js",
  "assets/JS/classes.js",
  "assets/JS/catalogue_perso.js",
  "assets/JS/commun.js",
  "assets/JS/contenu_perso.js",
  "assets/JS/campagne.js",
  "assets/JS/personnages.js",
  "assets/JS/communautes.js",
  "assets/JS/consommable.js",
  "assets/JS/domaines.js",
  "assets/JS/environnements.js",
  "assets/JS/export_pdf.js",
  "assets/JS/fiche.js",
  "assets/JS/fiche_pdf_modele.js",
  "assets/JS/forme_bestiale.js",
  "assets/JS/notes_session.js",
  "assets/JS/pdf-lib.min.js",
  "carte/session.js",
  "carte/vision.js",
  "carte/table.js",
  "assets/JS/transformation.js",
  "assets/Font/LeagueSpartan-ExtraBold.ttf",
  "assets/Font/Merriweather-BoldItalic.ttf",
  "assets/Font/Merriweather-Italic.ttf",
  "assets/Font/Montserrat-Light.ttf",
  "assets/Font/Montserrat-Regular.ttf",
  "assets/Font/Montserrat-SemiBold.ttf",
  "assets/Font/Montserrat-Thin.ttf",
  "assets/Image/Arcane.svg",
  "assets/Image/Codex.svg",
  "assets/Image/Gr%C3%A2ce.svg",
  "assets/Image/Lame.svg",
  "assets/Image/Minuit.svg",
  "assets/Image/Os.svg",
  "assets/Image/Effroi.svg",
  "assets/Image/Sagesse.svg",
  "assets/Image/Splendeur.svg",
  "assets/Image/Vaillance.svg",
  "assets/Image/icone-192.png",
  "assets/Image/icone-512-maskable.png",
  "assets/Image/icone-512.png",
  "assets/Image/icone-apple-180.png",
  "assets/Image/onglet.svg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(function (cache) {
        // Un fichier manquant ne doit pas faire échouer toute l'installation
        return Promise.all(
          FICHIERS.map(function (url) {
            return cache.add(new Request(url, { cache: "reload" })).catch(function () {});
          }),
        );
      })
      .then(function () {
        return self.skipWaiting();
      })
      .then(function () {
        return self.clients.matchAll({ includeUncontrolled: true });
      })
      .then(function (clients) {
        clients.forEach(function (c) {
          c.postMessage({ type: "dh-precache-ok", version: VERSION });
        });
      }),
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (noms) {
        return Promise.all(
          noms
            .filter(function (n) {
              return n.indexOf("dh-") === 0 && n !== CACHE;
            })
            .map(function (n) {
              return caches.delete(n);
            }),
        );
      })
      .then(function () {
        return self.clients.claim();
      }),
  );
});

function mettreEnCache(requete, reponse) {
  if (!reponse || (reponse.status !== 200 && reponse.type !== "opaque")) return reponse;
  var copie = reponse.clone();
  caches.open(CACHE).then(function (cache) {
    cache.put(requete, copie);
  });
  return reponse;
}

function cacheDabord(requete) {
  return caches.match(requete, { ignoreSearch: true }).then(function (trouve) {
    if (trouve) return trouve;
    return fetch(requete).then(function (rep) {
      return mettreEnCache(requete, rep);
    });
  });
}

function reseauDabord(requete) {
  return new Promise(function (resolve) {
    var repondu = false;
    var minuteur = setTimeout(function () {
      // réseau trop lent : on sert le cache s'il existe, le réseau continue en arrière-plan
      caches.match(requete, { ignoreSearch: true }).then(function (trouve) {
        if (trouve && !repondu) {
          repondu = true;
          resolve(trouve);
        }
      });
    }, DELAI_RESEAU_MS);

    fetch(requete)
      .then(function (rep) {
        clearTimeout(minuteur);
        mettreEnCache(requete, rep);
        if (!repondu) {
          repondu = true;
          resolve(rep);
        }
      })
      .catch(function () {
        clearTimeout(minuteur);
        if (repondu) return;
        caches.match(requete, { ignoreSearch: true }).then(function (trouve) {
          repondu = true;
          if (trouve) return resolve(trouve);
          if (requete.mode === "navigate") {
            return caches.match("index.html").then(function (accueil) {
              resolve(accueil || Response.error());
            });
          }
          resolve(Response.error());
        });
      });
  });
}

self.addEventListener("fetch", function (event) {
  var requete = event.request;
  if (requete.method !== "GET") return;
  var url = new URL(requete.url);

  // Script PeerJS (session en ligne) chargé depuis le CDN : mis en cache à l'usage
  if (url.origin !== self.location.origin) {
    if (url.hostname === "cdn.jsdelivr.net") event.respondWith(cacheDabord(requete));
    return;
  }

  var dest = requete.destination;
  if (dest === "font" || dest === "image") {
    event.respondWith(cacheDabord(requete));
  } else {
    event.respondWith(reseauDabord(requete));
  }
});
