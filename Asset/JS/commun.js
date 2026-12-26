/* ============================================================
   commun.js : utilitaires partagés par toutes les pages
   (à charger AVANT acces.js et avant les scripts de la page)

   Contenu :
   - DH.esc / DH.slug / DH.normTxt / DH.dateDuJour / DH.el
   - DH.stockage          : localStorage protégé (+ avertissement si échec)
   - DH.telechargerJSON / DH.lireJSONFichier
   - DH.toast             : petit message non bloquant
   - DH.alerte / DH.confirmer / DH.demander
                          : remplacent alert() / confirm() / prompt()
                            (non bloquants, retournent une Promise)
   - Délégation de clics  : les attributs data-clic="fonction(args)"
                            remplacent les onclick="..." en ligne
   - PWA                  : enregistrement du service worker (sw.js)
   ============================================================ */
(function () {
  "use strict";
  if (window.DH && window.DH._v) return;
  var DH = (window.DH = window.DH || {});
  DH._v = 1;

  // Adresse de ce script : sert à retrouver commun.css et sw.js
  var SCRIPT_SRC =
    document.currentScript && document.currentScript.src
      ? document.currentScript.src
      : new URL("Asset/JS/commun.js", location.href).href;

  // ============================================================
  // PETITS UTILITAIRES
  // ============================================================
  DH.esc = function (s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  DH.normTxt = function (s) {
    return String(s == null ? "" : s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  };

  DH.slug = function (nom, defaut) {
    return (
      DH.normTxt(nom)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") ||
      defaut ||
      "fichier"
    );
  };

  DH.dateDuJour = function () {
    return new Date().toISOString().slice(0, 10);
  };

  DH.el = function (tag, classe, texte) {
    var n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texte) n.textContent = texte;
    return n;
  };

  // ============================================================
  // STYLE COMMUN (commun.css) : ajouté automatiquement si la page
  // ne l'a pas déjà dans son <head>
  // ============================================================
  DH.assurerStyle = function () {
    if (document.querySelector('link[href*="commun.css"]')) return;
    if (document.getElementById("dh-commun-css")) return;
    var l = document.createElement("link");
    l.id = "dh-commun-css";
    l.rel = "stylesheet";
    l.href = new URL("../CSS/commun.css", SCRIPT_SRC).href;
    document.head.appendChild(l);
  };

  // ============================================================
  // STOCKAGE LOCAL
  // ============================================================
  var dernierAvertissementStockage = 0;
  function avertirStockage() {
    var maintenant = Date.now();
    if (maintenant - dernierAvertissementStockage < 30000) return;
    dernierAvertissementStockage = maintenant;
    DH.toast(
      "Sauvegarde locale impossible (espace plein ou stockage bloqué). Pensez à exporter votre travail.",
      5000,
    );
  }

  DH.stockage = {
    lire: function (cle, defaut) {
      try {
        var v = localStorage.getItem(cle);
        return v == null ? (defaut === undefined ? null : defaut) : v;
      } catch (e) {
        return defaut === undefined ? null : defaut;
      }
    },
    lireJSON: function (cle, defaut) {
      var brut = this.lire(cle, null);
      var d = defaut === undefined ? null : defaut;
      if (brut == null || brut === "") return d;
      try {
        return JSON.parse(brut);
      } catch (e) {
        return d;
      }
    },
    ecrire: function (cle, valeur, silencieux) {
      // Pendant un rechargement voulu (changement de personnage, chargement
      // d'une campagne...), aucune sauvegarde automatique ne doit écraser les données.
      if (DH.ecrituresBloquees) return false;
      try {
        var ancien = localStorage.getItem(cle);
        localStorage.setItem(cle, valeur);
        // compteur de modifications pour le rappel de sauvegarde de campagne
        if (ancien !== valeur && DH.campagne && DH.campagne.noterEcriture) {
          try {
            DH.campagne.noterEcriture(cle);
          } catch (e2) {}
        }
        return true;
      } catch (e) {
        if (!silencieux) avertirStockage();
        return false;
      }
    },
    ecrireJSON: function (cle, obj, silencieux) {
      var texte;
      try {
        texte = JSON.stringify(obj);
      } catch (e) {
        if (!silencieux) avertirStockage();
        return false;
      }
      return this.ecrire(cle, texte, silencieux);
    },
    supprimer: function (cle) {
      try {
        localStorage.removeItem(cle);
        return true;
      } catch (e) {
        return false;
      }
    },
  };

  // Recharge la page en bloquant d'abord toute écriture automatique
  DH.recharger = function () {
    DH.ecrituresBloquees = true;
    location.reload();
  };

  // ============================================================
  // IMPORT / EXPORT JSON
  // ============================================================
  DH.telecharger = function (blob, nomFichier) {
    var a = document.createElement("a");
    var url = URL.createObjectURL(blob);
    a.href = url;
    a.download = nomFichier;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 3000);
  };

  DH.telechargerJSON = function (obj, nomFichier) {
    DH.telecharger(
      new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }),
      nomFichier,
    );
  };

  /* Lit le fichier choisi dans un <input type="file"> (ou un objet File),
     l'analyse comme JSON et appelle ok(donnees).
     - Si le JSON est illisible : erreur(err) si fournie, sinon une alerte.
     - options.englober = true : une exception levée par ok() est traitée
       comme un fichier invalide (même comportement qu'un try/catch autour
       de JSON.parse + traitement). */
  DH.lireJSONFichier = function (source, ok, erreur, options) {
    var f = source && source.files ? source.files[0] : source;
    if (!f) return;
    var englober = !!(options && options.englober);
    var reader = new FileReader();
    reader.onload = function (e) {
      var data;
      var echec = function (err) {
        if (erreur) erreur(err);
        else DH.alerte("Fichier illisible : " + (err && err.message ? err.message : err));
      };
      try {
        data = JSON.parse(e.target.result);
      } catch (err) {
        echec(err);
        return;
      }
      if (englober) {
        try {
          ok(data);
        } catch (err2) {
          echec(err2);
        }
      } else {
        ok(data);
      }
    };
    reader.readAsText(f);
    if (source && source.files) source.value = "";
  };

  // ============================================================
  // TOAST
  // ============================================================
  DH.toast = function (message, duree) {
    DH.assurerStyle();
    var t = DH.el("div", "dhacces-toast", message);
    t.setAttribute("role", "status");
    document.body.appendChild(t);
    setTimeout(
      function () {
        if (t.parentNode) t.parentNode.removeChild(t);
      },
      duree || 2200,
    );
  };

  // ============================================================
  // BOÎTES DE DIALOGUE (remplacent alert / confirm / prompt)
  // ============================================================
  var fileDialogues = [];
  var dialogueActif = false;
  var compteurDialogues = 0;

  function ouvrirDialogue(cfg) {
    return new Promise(function (resolve) {
      fileDialogues.push({ cfg: cfg, resolve: resolve });
      if (!dialogueActif) dialogueSuivant();
    });
  }

  function dialogueSuivant() {
    var item = fileDialogues.shift();
    if (!item) {
      dialogueActif = false;
      return;
    }
    dialogueActif = true;
    afficherDialogue(item);
  }

  function afficherDialogue(item) {
    DH.assurerStyle();
    var c = item.cfg;
    var avant = document.activeElement;
    var id = "dh-dlg-" + ++compteurDialogues;

    var fond = DH.el("div", "dhacces-fond dh-dialogue");
    var boite = DH.el("div", "dhacces-boite dh-dialogue-boite");
    boite.setAttribute("role", c.type === "alerte" ? "alertdialog" : "dialog");
    boite.setAttribute("aria-modal", "true");
    boite.setAttribute("aria-labelledby", id + "-titre");
    boite.setAttribute("aria-describedby", id + "-texte");

    var titre = DH.el("h2", "dhacces-titre", c.titre);
    titre.id = id + "-titre";
    var texte = DH.el("p", "dhacces-texte dh-message", c.message);
    texte.id = id + "-texte";
    boite.appendChild(titre);
    boite.appendChild(texte);

    var champ = null;
    if (c.type === "demander") {
      champ = DH.el("input", "dhacces-champ");
      champ.type = "text";
      champ.autocomplete = "off";
      champ.value = c.defaut == null ? "" : String(c.defaut);
      champ.setAttribute("aria-label", c.message);
      boite.appendChild(champ);
    }

    var actions = DH.el("div", "dhacces-actions");
    var bNon = null;
    var bOui = DH.el(
      "button",
      "dhacces-btn principal" + (c.danger ? " danger" : ""),
      c.oui,
    );
    bOui.type = "button";

    var termine = false;
    function fin(valeur) {
      if (termine) return;
      termine = true;
      document.removeEventListener("keydown", clavier, true);
      if (fond.parentNode) fond.parentNode.removeChild(fond);
      if (avant && avant.focus) {
        try {
          avant.focus();
        } catch (e) {}
      }
      item.resolve(valeur);
      dialogueSuivant();
    }

    var valeurOui = function () {
      return c.type === "confirmer" ? true : c.type === "demander" ? champ.value : undefined;
    };
    var valeurNon = c.type === "confirmer" ? false : c.type === "demander" ? null : undefined;

    bOui.addEventListener("click", function () {
      fin(valeurOui());
    });
    if (c.type !== "alerte") {
      bNon = DH.el("button", "dhacces-btn", c.non);
      bNon.type = "button";
      bNon.addEventListener("click", function () {
        fin(valeurNon);
      });
      actions.appendChild(bNon);
    }
    actions.appendChild(bOui);
    boite.appendChild(actions);
    fond.appendChild(boite);

    function clavier(ev) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        fin(c.type === "alerte" ? valeurOui() : valeurNon);
        return;
      }
      if (ev.key === "Enter" && champ && ev.target === champ) {
        ev.preventDefault();
        ev.stopPropagation();
        fin(champ.value);
        return;
      }
      if (ev.key === "Tab") {
        // le focus reste dans la boîte
        var cibles = Array.prototype.slice.call(
          boite.querySelectorAll("input,button"),
        );
        if (!cibles.length) return;
        var premier = cibles[0];
        var dernier = cibles[cibles.length - 1];
        if (ev.shiftKey && document.activeElement === premier) {
          ev.preventDefault();
          dernier.focus();
        } else if (!ev.shiftKey && document.activeElement === dernier) {
          ev.preventDefault();
          premier.focus();
        } else if (!boite.contains(document.activeElement)) {
          ev.preventDefault();
          premier.focus();
        }
      }
    }
    document.addEventListener("keydown", clavier, true);

    document.body.appendChild(fond);
    // Focus : sur « annuler » pour une action destructrice, sinon sur le bouton principal
    var cible = champ || (c.danger && bNon ? bNon : bOui);
    cible.focus();
    if (champ) champ.select();
  }

  DH.alerte = function (message, options) {
    var o = options || {};
    return ouvrirDialogue({
      type: "alerte",
      message: String(message == null ? "" : message),
      titre: o.titre || "Information",
      oui: o.oui || "ok",
    });
  };

  DH.confirmer = function (message, options) {
    var o = options || {};
    return ouvrirDialogue({
      type: "confirmer",
      message: String(message == null ? "" : message),
      titre: o.titre || "Confirmation",
      oui: o.oui || "confirmer",
      non: o.non || "annuler",
      danger: !!o.danger,
    });
  };

  DH.demander = function (message, defaut, options) {
    var o = options || {};
    return ouvrirDialogue({
      type: "demander",
      message: String(message == null ? "" : message),
      titre: o.titre || "Saisie",
      oui: o.oui || "valider",
      non: o.non || "annuler",
      defaut: defaut,
    });
  };

  // ============================================================
  // DÉLÉGATION DE CLICS : data-clic="fonction(args); autre()"
  //
  // Remplace les onclick="..." en ligne par un seul écouteur sur le
  // document. Sans eval : l'expression est analysée par un petit
  // interpréteur qui accepte seulement
  //   - des appels de fonctions (globales, ou méthodes de this/event/document)
  //   - des arguments : texte 'a' ou "a", nombres, true/false/null,
  //     this, event, ou un appel du même type (ex. document.getElementById('x'))
  //   - le préfixe  if (event.target === this)  pour les fonds de modale
  // ============================================================
  var INTERDITS = {
    eval: 1,
    Function: 1,
    constructor: 1,
    __proto__: 1,
    prototype: 1,
    setTimeout: 1,
    setInterval: 1,
    execScript: 1,
    importScripts: 1,
  };

  function lex(src) {
    var t = [];
    var i = 0;
    var n = src.length;
    while (i < n) {
      var ch = src.charAt(i);
      if (/\s/.test(ch)) {
        i++;
      } else if (ch === "'" || ch === '"') {
        var q = ch;
        var s = "";
        i++;
        var ferme = false;
        while (i < n) {
          var c = src.charAt(i);
          if (c === "\\") {
            var nx = src.charAt(i + 1);
            if (nx === "n") s += "\n";
            else if (nx === "t") s += "\t";
            else if (nx === "u") {
              s += String.fromCharCode(parseInt(src.substr(i + 2, 4), 16));
              i += 4;
            } else s += nx;
            i += 2;
          } else if (c === q) {
            ferme = true;
            i++;
            break;
          } else {
            s += c;
            i++;
          }
        }
        if (!ferme) throw new Error("texte non fermé");
        t.push({ k: "s", v: s });
      } else if (/[0-9]/.test(ch) || (ch === "-" && /[0-9]/.test(src.charAt(i + 1)))) {
        var m = /^-?[0-9]+(\.[0-9]+)?/.exec(src.slice(i));
        t.push({ k: "n", v: parseFloat(m[0]) });
        i += m[0].length;
      } else if (/[A-Za-z_$]/.test(ch)) {
        var m2 = /^[A-Za-z_$][\w$]*/.exec(src.slice(i));
        t.push({ k: "i", v: m2[0] });
        i += m2[0].length;
      } else if (src.substr(i, 3) === "===") {
        t.push({ k: "p", v: "===" });
        i += 3;
      } else if (".(),;".indexOf(ch) >= 0) {
        t.push({ k: "p", v: ch });
        i++;
      } else {
        throw new Error("caractère non pris en charge : " + ch);
      }
    }
    return t;
  }

  function analyser(src) {
    var tk = lex(src);
    var p = 0;
    function est(k, v) {
      var x = tk[p];
      return x && x.k === k && (v === undefined || x.v === v);
    }
    function exige(k, v) {
      if (!est(k, v)) throw new Error("« " + (v || k) + " » attendu");
      return tk[p++];
    }
    function arg() {
      if (est("s") || est("n")) return { lit: tk[p++].v };
      if (est("i", "true")) return p++, { lit: true };
      if (est("i", "false")) return p++, { lit: false };
      if (est("i", "null")) return p++, { lit: null };
      if (est("i", "undefined")) return p++, { lit: undefined };
      return { chaine: chaine() };
    }
    function chaine() {
      var base = exige("i").v;
      var segs = [];
      for (;;) {
        if (est("p", ".")) {
          p++;
          var nom = exige("i").v;
          if (INTERDITS[nom]) throw new Error("nom interdit : " + nom);
          segs.push({ prop: nom });
        } else if (est("p", "(")) {
          p++;
          var args = [];
          if (!est("p", ")")) {
            args.push(arg());
            while (est("p", ",")) {
              p++;
              args.push(arg());
            }
          }
          exige("p", ")");
          segs.push({ appel: args });
        } else break;
      }
      if (INTERDITS[base]) throw new Error("nom interdit : " + base);
      return { base: base, segs: segs };
    }
    var instr = [];
    while (p < tk.length) {
      if (est("p", ";")) {
        p++;
        continue;
      }
      var seulement = false;
      if (est("i", "if")) {
        p++;
        exige("p", "(");
        exige("i", "event");
        exige("p", ".");
        exige("i", "target");
        exige("p", "===");
        exige("i", "this");
        exige("p", ")");
        seulement = true;
      }
      instr.push({ seulement: seulement, chaine: chaine() });
    }
    return instr;
  }

  var cacheAnalyse = {};
  function obtenirAnalyse(src) {
    if (!Object.prototype.hasOwnProperty.call(cacheAnalyse, src)) {
      try {
        cacheAnalyse[src] = analyser(src);
      } catch (err) {
        console.error("[DH] data-clic non pris en charge :", src, err);
        cacheAnalyse[src] = [];
      }
    }
    return cacheAnalyse[src];
  }
  DH._analyser = analyser; // utile pour les tests

  function evaluerChaine(ch, ctx) {
    var cur;
    var base = ch.base;
    if (base === "this") cur = ctx.el;
    else if (base === "event") cur = ctx.evt;
    else if (base === "document") cur = document;
    else if (base === "window") cur = window;
    else {
      if (!(base in window)) throw new ReferenceError(base + " n'est pas défini");
      cur = window[base];
    }
    var porteur;
    for (var i = 0; i < ch.segs.length; i++) {
      var s = ch.segs[i];
      if (s.prop !== undefined) {
        porteur = cur;
        cur = cur == null ? undefined : cur[s.prop];
      } else {
        if (typeof cur !== "function") throw new TypeError("appel impossible");
        var args = s.appel.map(function (a) {
          return a.chaine ? evaluerChaine(a.chaine, ctx) : a.lit;
        });
        cur = cur.apply(porteur, args);
        porteur = undefined;
      }
    }
    return cur;
  }

  function surClic(e) {
    var el = e.target;
    var arrete = false;
    var evt = {
      target: e.target,
      type: e.type,
      stopPropagation: function () {
        arrete = true;
        e.stopPropagation();
      },
      preventDefault: function () {
        e.preventDefault();
      },
    };
    while (el && el.nodeType === 1) {
      var src = el.getAttribute("data-clic");
      if (src) {
        evt.currentTarget = el;
        var liste = obtenirAnalyse(src);
        for (var i = 0; i < liste.length; i++) {
          var ins = liste[i];
          if (ins.seulement && e.target !== el) continue;
          try {
            evaluerChaine(ins.chaine, { el: el, evt: evt });
          } catch (err) {
            console.error("[DH] erreur dans data-clic :", src, err);
          }
        }
        if (arrete) break;
      }
      el = el.parentNode;
    }
  }
  document.addEventListener("click", surClic);

  // ============================================================
  // PWA : mode hors ligne (service worker)
  // Fonctionne en http(s) : GitHub Pages, serveur local... mais pas
  // en ouvrant le fichier directement (file://).
  // ============================================================
  if (
    "serviceWorker" in navigator &&
    (location.protocol === "https:" ||
      location.protocol === "http:") &&
    (location.protocol === "https:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1")
  ) {
    window.addEventListener("load", function () {
      var url = new URL("../../sw.js", SCRIPT_SRC).href;
      var etaitControle = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register(url).catch(function (err) {
        console.warn("[DH] service worker non enregistré :", err);
      });
      navigator.serviceWorker.addEventListener("message", function (ev) {
        if (ev.data && ev.data.type === "dh-precache-ok" && !etaitControle) {
          DH.toast("Le site est maintenant disponible hors ligne.", 3500);
        }
      });
    });
  }
})();

// Stockage IndexedDB : carte courante (sans la limite de localStorage) et scènes
(function () {
  function ouvrir(nom, store, opt) {
    return new Promise(function (ok, ko) {
      var r = indexedDB.open(nom, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(store, opt); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = ko;
    });
  }
  function faire(nom, store, opt, mode, f) {
    return ouvrir(nom, store, opt).then(function (db) {
      return new Promise(function (ok, ko) {
        var t = db.transaction(store, mode), r = f(t.objectStore(store));
        t.oncomplete = function () { db.close(); ok(r && r.result); }; t.onerror = t.onabort = ko;
      });
    });
  }
  DH.base = {
    lire: function (cle) { return faire("dh-carte", "kv", undefined, "readonly", function (s) { return s.get(cle); }); },
    ecrire: function (cle, v) { return faire("dh-carte", "kv", undefined, "readwrite", function (s) { return v == null ? s.delete(cle) : s.put(v, cle); }); },
    scenes: function () { return faire("dh-scenes", "s", { keyPath: "id" }, "readonly", function (s) { return s.getAll(); }); },
    remplacerScenes: function (l) { return faire("dh-scenes", "s", { keyPath: "id" }, "readwrite", function (s) { s.clear(); l.forEach(function (x) { if (x && x.id) s.put(x); }); }); },
  };
})();
