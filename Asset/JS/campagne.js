/* ============================================================
   campagne.js : sauvegarde de campagne en un clic

   Regroupe dans UN fichier tout ce que le site garde dans le navigateur :
   fiches de personnages (avec leurs notes de session), carte, écran MJ,
   compendium et créations personnalisées du catalogue. Sert aussi à restaurer ces données (autre navigateur,
   autre appareil, après un nettoyage...).

   Un rappel discret propose de sauvegarder après X modifications.

   À charger après commun.js, sur toutes les pages. Expose DH.campagne.
   ============================================================ */
(function () {
  "use strict";
  if (!window.DH || !DH.stockage) return;

  var FORMAT = "la-petite-dague-campagne";
  var CLE_SUIVI = "dh-campagne-suivi-v1";

  // Données sauvegardées : clés exactes + un préfixe (un emplacement par personnage)
  var CLES_EXACTES = [
    "daggerheart-personnages-v1", // liste des personnages
    "daggerheart-fiche-resume-v1", // résumé de la fiche active (lu par la carte)
    "daggerheart-compendium-autosave-v1",
    "daggerheart-contenu-perso-v1", // créations personnalisées du catalogue
    "lapetitedague_ecranmj_auto",
    "cyber_map_data",
    "cyber_map_theme",
    "fiche_dnd",
    "dnd-fiche-resume-v1",
  ];
  var PREFIXE_PERSO = "daggerheart-perso-";
  // Clés dont chaque changement compte comme « une modification » pour le rappel
  var CLES_COMPTEES = [
    "daggerheart-compendium-autosave-v1",
    "daggerheart-contenu-perso-v1",
    "lapetitedague_ecranmj_auto",
    "cyber_map_data",
    "fiche_dnd",
  ];

  // Fonctions appelées juste avant une sauvegarde pour écrire les modifications
  // en attente (chaque page peut y ajouter la sienne).
  DH.avantSauvegardeCampagne = DH.avantSauvegardeCampagne || [];

  function estCleCampagne(cle) {
    return CLES_EXACTES.indexOf(cle) >= 0 || cle.indexOf(PREFIXE_PERSO) === 0;
  }
  function estCleComptee(cle) {
    return CLES_COMPTEES.indexOf(cle) >= 0 || cle.indexOf(PREFIXE_PERSO) === 0;
  }

  // ---------- suivi (compteur de modifications, rappel) ----------
  function lireSuivi() {
    var s = DH.stockage.lireJSON(CLE_SUIVI, null) || {};
    return {
      modifs: Number(s.modifs) > 0 ? Math.floor(Number(s.modifs)) : 0,
      dernierExport: Number(s.dernierExport) > 0 ? Number(s.dernierExport) : 0,
      seuil: s.seuil === 0 ? 0 : Number(s.seuil) > 0 ? Math.floor(Number(s.seuil)) : 50,
    };
  }
  function ecrireSuivi(s) {
    DH.stockage.ecrireJSON(CLE_SUIVI, s, true);
  }

  // ---------- collecte / aperçu ----------
  function collecter() {
    var out = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && estCleCampagne(k)) out[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return out;
  }

  function apercu(donnees) {
    var noms = [];
    try {
      var idx = JSON.parse(donnees["daggerheart-personnages-v1"] || "null");
      if (idx && Array.isArray(idx.liste))
        noms = idx.liste.map(function (p) {
          return String(p && p.nom ? p.nom : "Sans nom");
        });
    } catch (e) {}
    var nbPerso = 0;
    try {
      var cp = JSON.parse(donnees["daggerheart-contenu-perso-v1"] || "null");
      if (cp && typeof cp === "object")
        Object.keys(cp).forEach(function (k) {
          if (Array.isArray(cp[k])) nbPerso += cp[k].length;
        });
    } catch (e) {}
    return {
      creations: nbPerso,
      personnages: noms,
      carte: !!donnees["cyber_map_data"],
      ecranMJ: !!donnees["lapetitedague_ecranmj_auto"],
      compendium: !!donnees["daggerheart-compendium-autosave-v1"],
    };
  }

  function resumeTexte(ap) {
    var parts = [];
    if (ap.personnages && ap.personnages.length) {
      var n = ap.personnages.length;
      var liste = ap.personnages.slice(0, 4).join(", ") + (n > 4 ? "…" : "");
      parts.push(n + " personnage" + (n > 1 ? "s" : "") + " (" + liste + ")");
    }
    if (ap.carte) parts.push("carte");
    if (ap.ecranMJ) parts.push("écran MJ");
    if (ap.compendium) parts.push("compendium");
    if (ap.creations) parts.push(ap.creations + " création" + (ap.creations > 1 ? "s" : "") + " personnalisée" + (ap.creations > 1 ? "s" : ""));
    return parts.length ? parts.join(", ") : "aucune donnée reconnue";
  }

  function formaterDate(ts) {
    try {
      return new Date(ts).toLocaleString("fr-FR", {
        dateStyle: "long",
        timeStyle: "short",
      });
    } catch (e) {
      return String(ts);
    }
  }

  // ---------- export ----------
  async function exporter() {
    (DH.avantSauvegardeCampagne || []).forEach(function (fn) {
      try {
        fn();
      } catch (e) {
        console.warn("[DH] préparation de la sauvegarde :", e);
      }
    });
    var scenes = await DH.base.scenes().catch(function () { return []; });
    var carte = await DH.base.lire("carte").catch(function () { return null; });
    var donnees = collecter();
    if (!donnees.cyber_map_data && carte) donnees.cyber_map_data = carte;
    if (!Object.keys(donnees).length) {
      DH.alerte("Il n'y a encore rien à sauvegarder : créez d'abord une fiche, une carte ou un écran MJ.");
      return false;
    }
    var fichier = {
      format: FORMAT,
      version: 1,
      date: new Date().toISOString(),
      apercu: apercu(donnees),
      donnees: donnees,
      scenes: scenes,
    };
    DH.telechargerJSON(fichier, "campagne-" + DH.dateDuJour() + ".json");
    var s = lireSuivi();
    s.modifs = 0;
    s.dernierExport = Date.now();
    ecrireSuivi(s);
    fermerRappel();
    DH.toast("Campagne sauvegardée (" + resumeTexte(fichier.apercu) + ").", 3500);
    return true;
  }

  // ---------- import ----------
  function importer(source) {
    DH.lireJSONFichier(
      source,
      function (data) {
        traiterImport(data);
      },
      function () {
        DH.alerte("Ce fichier n'est pas une sauvegarde de campagne valide.");
      },
    );
  }

  async function traiterImport(data) {
    if (
      !data ||
      data.format !== FORMAT ||
      data.version !== 1 ||
      !data.donnees ||
      typeof data.donnees !== "object"
    ) {
      DH.alerte("Ce fichier n'est pas une sauvegarde de campagne valide.");
      return;
    }
    // On ne retient que les clés connues, avec des valeurs texte
    var valides = {};
    Object.keys(data.donnees).forEach(function (k) {
      if (estCleCampagne(k) && typeof data.donnees[k] === "string") valides[k] = data.donnees[k];
    });
    if (!Object.keys(valides).length) {
      DH.alerte("Cette sauvegarde ne contient aucune donnée utilisable.");
      return;
    }
    var quand = data.date ? formaterDate(data.date) : "date inconnue";
    var ok = await DH.confirmer(
      "Sauvegarde du " + quand + " : " + resumeTexte(apercu(valides)) + ".\n\n" +
        "Toutes les données actuelles de ce navigateur (fiches, carte, écran MJ, compendium, créations personnalisées) seront remplacées par celles du fichier. " +
        "Si besoin, sauvegardez d'abord la campagne actuelle.",
      { titre: "Charger une campagne", oui: "remplacer", danger: true },
    );
    if (!ok) return;

    // Plus aucune sauvegarde automatique ne doit écraser ce qu'on va écrire
    DH.ecrituresBloquees = true;
    var ancien = collecter();
    var carteImportee = valides.cyber_map_data || null;
    delete valides.cyber_map_data;
    try {
      Object.keys(ancien).forEach(function (k) {
        localStorage.removeItem(k);
      });
      Object.keys(valides).forEach(function (k) {
        localStorage.setItem(k, valides[k]);
      });
    } catch (e) {
      // retour en arrière : on remet ce qui existait
      try {
        Object.keys(valides).forEach(function (k) {
          localStorage.removeItem(k);
        });
        Object.keys(ancien).forEach(function (k) {
          localStorage.setItem(k, ancien[k]);
        });
      } catch (e2) {}
      DH.ecrituresBloquees = false;
      DH.alerte("Chargement impossible (espace de stockage insuffisant ?). Vos données précédentes ont été conservées.");
      return;
    }
    try {
      await DH.base.ecrire("carte", carteImportee);
      if (Array.isArray(data.scenes)) await DH.base.remplacerScenes(data.scenes);
    } catch (e4) {
      DH.alerte("La carte ou les scènes n'ont pas pu être restaurées.");
    }
    var s = lireSuivi();
    s.modifs = 0;
    s.dernierExport = Date.now();
    try {
      localStorage.setItem(CLE_SUIVI, JSON.stringify(s));
    } catch (e3) {}
    DH.toast("Campagne chargée. Rechargement de la page…", 2500);
    setTimeout(function () {
      location.reload();
    }, 900);
  }

  // ---------- rappel après X modifications ----------
  var rappelAffiche = false;
  var rappelEl = null;

  DH.noterModif = function () { var s = lireSuivi(); s.modifs++; ecrireSuivi(s); afficherRappel(); };

  function fermerRappel() {
    if (rappelEl && rappelEl.parentNode) rappelEl.parentNode.removeChild(rappelEl);
    rappelEl = null;
  }

  function afficherRappel() {
    var s = lireSuivi();
    if (!s.seuil || s.modifs < s.seuil || rappelEl) return;
    DH.assurerStyle();
    rappelEl = DH.el("div", "dh-rappel");
    rappelEl.setAttribute("role", "status");
    rappelEl.appendChild(
      DH.el(
        "span",
        "dh-rappel-texte",
        s.modifs + " modifications depuis la dernière sauvegarde de campagne. Pensez à en faire une copie.",
      ),
    );
    var bSauver = DH.el("button", "dhacces-btn principal", "sauvegarder");
    bSauver.type = "button";
    bSauver.addEventListener("click", exporter);
    var bPlusTard = DH.el("button", "dhacces-btn", "plus tard");
    bPlusTard.type = "button";
    bPlusTard.addEventListener("click", function () {
      var t = lireSuivi();
      t.modifs = 0; // on reposera la question après X nouvelles modifications
      ecrireSuivi(t);
      fermerRappel();
    });
    rappelEl.appendChild(bPlusTard);
    rappelEl.appendChild(bSauver);
    document.body.appendChild(rappelEl);
  }

  function verifierRappel() {
    var s = lireSuivi();
    if (!s.seuil || s.modifs < s.seuil || rappelAffiche) return;
    rappelAffiche = true;
    setTimeout(afficherRappel, 1500);
  }

  // Appelé par DH.stockage.ecrire à chaque écriture qui change une valeur
  function noterEcriture(cle) {
    if (!estCleComptee(cle)) return;
    var s = lireSuivi();
    s.modifs += 1;
    ecrireSuivi(s);
    verifierRappel();
  }

  window.addEventListener("load", function () {
    setTimeout(verifierRappel, 3000);
  });

  // ---------- menu « Campagne » ----------
  var menuEl = null;
  function fermerMenu() {
    document.removeEventListener("keydown", clavierMenu, true);
    if (menuEl && menuEl.parentNode) menuEl.parentNode.removeChild(menuEl);
    menuEl = null;
  }
  function clavierMenu(ev) {
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      fermerMenu();
    }
  }

  function ouvrirMenu() {
    if (menuEl) return;
    DH.assurerStyle();
    var s = lireSuivi();
    var fond = DH.el("div", "dhacces-fond dh-dialogue");
    var boite = DH.el("div", "dhacces-boite dh-campagne-boite");
    boite.setAttribute("role", "dialog");
    boite.setAttribute("aria-modal", "true");
    boite.setAttribute("aria-labelledby", "dh-campagne-titre");

    var titre = DH.el("h2", "dhacces-titre", "Campagne");
    titre.id = "dh-campagne-titre";
    boite.appendChild(titre);
    boite.appendChild(
      DH.el(
        "p",
        "dhacces-texte",
        "Un seul fichier pour tout sauvegarder : vos fiches (avec leurs notes de session), la carte, l'écran MJ, le compendium et vos créations personnalisées (classes, cartes, environnements, équipement).",
      ),
    );
    boite.appendChild(
      DH.el(
        "p",
        "dhacces-texte dh-campagne-etat",
        (s.dernierExport
          ? "Dernière sauvegarde : " + formaterDate(s.dernierExport) + "."
          : "Aucune sauvegarde de campagne pour l'instant.") +
          " " + s.modifs + " modification" + (s.modifs > 1 ? "s" : "") + " depuis.",
      ),
    );

    var actions = DH.el("div", "dh-campagne-actions");
    var bExp = DH.el("button", "dhacces-btn principal", "sauvegarder la campagne");
    bExp.type = "button";
    bExp.addEventListener("click", function () {
      if (exporter()) fermerMenu();
    });
    var input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.style.display = "none";
    input.addEventListener("change", function () {
      if (input.files && input.files[0]) {
        fermerMenu();
        importer(input);
      }
    });
    var bImp = DH.el("button", "dhacces-btn", "charger une campagne…");
    bImp.type = "button";
    bImp.addEventListener("click", function () {
      input.click();
    });
    actions.appendChild(bExp);
    actions.appendChild(bImp);
    actions.appendChild(input);
    boite.appendChild(actions);

    var ligne = DH.el("label", "dh-campagne-rappel");
    ligne.appendChild(document.createTextNode("Me rappeler de sauvegarder après "));
    var sel = document.createElement("select");
    [[25, "25 modifications"], [50, "50 modifications"], [100, "100 modifications"], [200, "200 modifications"], [0, "jamais"]].forEach(function (o) {
      var op = document.createElement("option");
      op.value = String(o[0]);
      op.textContent = o[1];
      if (o[0] === s.seuil) op.selected = true;
      sel.appendChild(op);
    });
    if (!sel.querySelector("option[selected]") && s.seuil && [25, 50, 100, 200].indexOf(s.seuil) < 0) {
      var autre = document.createElement("option");
      autre.value = String(s.seuil);
      autre.textContent = s.seuil + " modifications";
      autre.selected = true;
      sel.insertBefore(autre, sel.firstChild);
    }
    sel.addEventListener("change", function () {
      var t = lireSuivi();
      t.seuil = parseInt(sel.value, 10) || 0;
      ecrireSuivi(t);
      rappelAffiche = false;
      DH.toast(t.seuil ? "Rappel après " + t.seuil + " modifications." : "Rappel désactivé.");
    });
    ligne.appendChild(sel);
    boite.appendChild(ligne);

    var pied = DH.el("div", "dhacces-actions");
    var bFermer = DH.el("button", "dhacces-btn", "fermer");
    bFermer.type = "button";
    bFermer.addEventListener("click", fermerMenu);
    pied.appendChild(bFermer);
    boite.appendChild(pied);

    fond.appendChild(boite);
    fond.addEventListener("mousedown", function (ev) {
      if (ev.target === fond) fermerMenu();
    });
    document.addEventListener("keydown", clavierMenu, true);
    document.body.appendChild(fond);
    menuEl = fond;
    bExp.focus();
  }

  DH.campagne = {
    ouvrirMenu: ouvrirMenu,
    exporter: exporter,
    importer: importer,
    collecter: collecter,
    lireSuivi: lireSuivi,
    noterEcriture: noterEcriture,
    estCleCampagne: estCleCampagne,
  };
})();
