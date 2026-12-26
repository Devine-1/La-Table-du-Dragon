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

var VERSION = "2026-12-26-04";
var CACHE = "dnd-" + VERSION;
var DELAI_RESEAU_MS = 4000;

var FICHIERS = [
  "./",
  "Compendium.html",
  "Grimoire.html",
  "Matos.html",
  "Monstre.html",
  "Objets_Magique.html",
  "carte_interactive.html",
  "elixirs.html",
  "familier.html",
  "index.html",
  "regles.html",
  "Asset/CSS/commun.css",
  "Asset/JS/acces.js",
  "Asset/JS/campagne.js",
  "Asset/JS/commun.js",
  "Asset/JS/entete.js",
  "Asset/JS/export-pdf.js",
  "Asset/JS/forge.js",
  "Asset/JS/pdf-lib.min.js",
  "Asset/JS/site.json",
  "Asset/JS/sorts.js",
  "Asset/Font/CinzelDecorative-Bold.ttf",
  "Asset/Font/CormorantGaramond-Regular.ttf",
  "Asset/Font/CormorantGaramond-SemiBoldItalic.ttf",
  "Asset/Font/EduNSWACTHandPre-Medium.ttf",
  "Asset/Font/IMFellEnglish-Italic.ttf",
  "Asset/Font/IMFellEnglish-Regular.ttf",
  "Asset/Font/LeagueSpartan-ExtraBold.ttf",
  "Asset/Font/MedievalSharp-Regular.ttf",
  "Asset/Font/Merriweather-BoldItalic.ttf",
  "Asset/Font/Merriweather-Italic.ttf",
  "Asset/Font/Montserrat-Light.ttf",
  "Asset/Font/Montserrat-Regular.ttf",
  "Asset/Font/Montserrat-SemiBold.ttf",
  "Asset/Font/Montserrat-Thin.ttf",
  "Asset/Font/TopSecretStamp-Regular.ttf",
  "Asset/image/Fond-DND.jpg",
  "Asset/image/de20-180.png",
  "Asset/image/d%C3%A9%2020.svg",
  "carte/dnd-joueur.js",
  "carte/peerjs.min.js",
  "carte/session.js",
  "carte/table.js",
  "carte/vision.js"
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
              return n.indexOf("dnd-") === 0 && n !== CACHE;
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
