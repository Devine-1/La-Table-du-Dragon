// Table Daggerheart : dés de Dualité, Peur, ping, scènes. Chargé après la carte, session.js et vision.js.
(function () {
  'use strict';
  var MJ = !window.MODE_JOUEUR && !new URLSearchParams(location.search).get('session');
  var K = 'dh_peur', jets = [], peur = +localStorage.getItem(K) || 0, av = 0;
  function el(tag, parent, txt, cls) { var e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  function emettre(d) { var f = MJ ? window.SESSION_TABLE_MJ : window.SESSION_TABLE; if (f) f(d); }
  el('style', document.head, '#dhTable{position:fixed;right:12px;top:70px;z-index:60;width:230px;max-height:75vh;overflow:auto;background:rgba(10,12,24,.92);border:1px solid var(--border);border-radius:12px;padding:.6rem;font-size:.8rem;color:var(--text)}#dhTable summary{cursor:pointer;font-weight:700}#dhTable button,#dhTable input{background:var(--bg-lighter);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:.35rem .5rem;cursor:pointer}#dhTable .on{border-color:#05ffa1;color:#05ffa1}.dht-l{display:flex;gap:.3rem;margin:.45rem 0;flex-wrap:wrap;align-items:center}.dht-des{display:flex;justify-content:space-between;margin:.6rem 0}.dht-de{width:82px;padding:.4rem 0;text-align:center;border-radius:12px;font-size:1.7rem;font-weight:800}.dht-de small{display:block;font-size:.7rem}.dht-e{background:#f2c14e;color:#231800}.dht-p{background:#4b1f7a;color:#fff;border:2px solid #c59bff}.dht-peur{width:14px;height:14px;border:1px solid #c59bff;transform:rotate(45deg);margin:3px;cursor:pointer}.dht-peur.on{background:#9b5cff}.dht-ping{position:absolute;width:60px;height:60px;margin:-30px;border:5px solid #ffdd33;border-radius:50%;z-index:60;pointer-events:none;animation:dhtping .8s ease-out 3}body:not(.sys-daggerheart) .dht-dh,body.sys-daggerheart .dht-autre,body.mode-joueur:not(.sys-daggerheart) #dhTable{display:none}@keyframes dhtping{from{scale:.2;opacity:1}to{scale:1.6;opacity:0}}');

  var box = el('details', document.body); box.id = 'dhTable'; box.open = window.innerWidth > 700;
  var titre = el('summary', box); el('span', titre, MJ ? 'Dés et Peur' : 'Dés', 'dht-dh'); el('span', titre, 'Scènes', 'dht-autre');
  var zDh = el('div', box, null, 'dht-dh'), zPeur = el('div', zDh, null, 'dht-l'), zCmd = el('div', zDh, null, 'dht-l');
  var bA = el('button', zCmd, 'Avantage +1d6'), bD = el('button', zCmd, 'Désavantage -1d6');
  el('span', zCmd, 'Modif.'); var mod = el('input', zCmd); mod.type = 'number'; mod.value = 0; mod.style.width = '55px';
  var bJ = el('button', zCmd, 'Lancer'); bJ.style.width = '100%';
  var zRes = el('div', zDh);
  function majAv() { bA.classList.toggle('on', av === 1); bD.classList.toggle('on', av === -1); }
  bA.onclick = function () { av = av === 1 ? 0 : 1; majAv(); };
  bD.onclick = function () { av = av === -1 ? 0 : -1; majAv(); };
  function d(n) { return 1 + Math.floor(Math.random() * n); }
  function issue(j) { return j.e === j.p ? 'Réussite critique' : j.e > j.p ? 'avec Espoir' : 'avec Peur'; }
  function total(j) { return j.e + j.p + j.m + j.a * j.d6; }
  function renderJets() {
    zRes.textContent = '';
    jets.forEach(function (j, i) {
      if (i) { el('div', zRes, j.n + ' : ' + total(j) + ' ' + issue(j)); return; }
      el('div', zRes, j.n);
      var z = el('div', zRes, null, 'dht-des');
      [[j.e, 'Espoir', 'dht-e'], [j.p, 'Peur', 'dht-p']].forEach(function (x) { el('small', el('div', z, x[0], 'dht-de ' + x[2]), x[1]); });
      el('div', zRes, 'Total ' + total(j) + ' ' + issue(j) + (j.a ? ' (d6 ' + (j.a > 0 ? '+' : '-') + j.d6 + ')' : '')).style.fontWeight = '700';
    });
  }
  function ajouter(j) { jets.unshift(j); jets.length = Math.min(jets.length, 6); renderJets(); box.open = true; }
  bJ.onclick = function () {
    var nom = MJ ? 'MJ' : ((document.getElementById('sessNom') || {}).value || 'Joueur');
    var j = { n: nom, e: d(12), p: d(12), a: av, d6: av ? d(6) : 0, m: parseInt(mod.value, 10) || 0 };
    ajouter(j); emettre({ k: 'jet', j: j }); av = 0; majAv();
  };

  function renderPeur() {
    zPeur.textContent = ''; el('b', zPeur, 'Peur ' + peur + '/12').style.width = '100%';
    for (var i = 0; i < 12; i++) (function (i) {
      var c = el('span', zPeur, null, 'dht-peur' + (i < peur ? ' on' : ''));
      if (MJ) c.onclick = function () { fixerPeur(i + 1 === peur ? i : i + 1); };
    })(i);
  }
  function fixerPeur(n) { peur = n; localStorage.setItem(K, n); renderPeur(); }
  if (MJ) window.addEventListener('storage', function (e) { if (e.key === K && +e.newValue !== peur) fixerPeur(+e.newValue); });

  // Ping : clic long (ou appui long) sur la carte avec l'outil Sélectionner
  function ping(p) {
    var e = el('div', mapWrapper, null, 'dht-ping'); e.style.left = p.x + 'px'; e.style.top = p.y + 'px';
    e.style.zoom = 1; e.style.transform = 'scale(' + 1 / (state.zoom || 1) + ')';
    setTimeout(function () { e.remove(); }, 2500);
  }
  var timer = null, depart = null;
  function annule() { clearTimeout(timer); }
  mapContainer.addEventListener('pointerdown', function (e) {
    annule();
    if (!e.isPrimary || e.button !== 0 || (state.tool && state.tool !== 'select') || e.target.closest('.token,button,input,select')) return;
    depart = [e.clientX, e.clientY];
    timer = setTimeout(function () {
      var r = mapWrapper.getBoundingClientRect(), k = state.mapWidth / r.width;
      var p = { x: (depart[0] - r.left) * k, y: (depart[1] - r.top) * k };
      ping(p); emettre({ k: 'ping', p: p });
    }, 600);
  });
  window.addEventListener('pointermove', function (e) { if (depart && Math.hypot(e.clientX - depart[0], e.clientY - depart[1]) > 6) annule(); });
  window.addEventListener('pointerup', annule); window.addEventListener('pointercancel', annule);

  // ---- Pièges et « ! », portes pour les joueurs, tokens confiés ----
  var vus = [], couche, pose = null, avant = {}, carteAvant = '', envoi = '';
  function pieges() { if (!MJ) return vus; var b = state.brouillard; return b.pieges || (b.pieges = []); }
  function versCarte(e) { var r = mapWrapper.getBoundingClientRect(), k = state.mapWidth / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; }
  function distPorte(p, m) {
    var dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], k = Math.max(0, Math.min(1, ((p.x - m.a[0]) * dx + (p.y - m.a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - m.a[0] - k * dx, p.y - m.a[1] - k * dy);
  }
  function porteA(p) { var v = state.brouillard && state.brouillard.vision; return v && v.murs.find(function (m) { return m.t !== 'mur' && distPorte(p, m) < state.gridSize * 0.35; }); }
  function marque(x, y, txt, fond, op) {
    var e = el('div', couche, txt), s = state.gridSize * 0.6;
    e.style.cssText = 'position:absolute;display:flex;align-items:center;justify-content:center;border-radius:50%;font-weight:800;border:3px solid #fff;color:#fff;left:' + (x - s / 2) + 'px;top:' + (y - s / 2) + 'px;width:' + s + 'px;height:' + s + 'px;font-size:' + s * 0.6 + 'px;background:' + fond + ';opacity:' + op;
    return e;
  }
  function dessinerDecor() {
    if (!couche || !couche.isConnected) { couche = el('div', mapWrapper); couche.style.cssText = 'position:absolute;left:0;top:0;z-index:55'; }
    couche.textContent = '';
    pieges().forEach(function (g) {
      var e = marque(g.x, g.y, g.t === 'stop' ? '!' : 'P', g.t === 'stop' ? '#d98200' : '#b3122f', g.revele || !MJ ? 1 : 0.45);
      if (!MJ) return;
      e.style.cursor = 'pointer'; e.title = 'Clic : révéler ou masquer. Clic droit : supprimer';
      e.onmousedown = e.onpointerdown = function (ev) { ev.stopPropagation(); };
      e.onclick = function () { g.revele = !g.revele; saveToStorage(); };
      e.oncontextmenu = function (ev) { ev.preventDefault(); ev.stopPropagation(); state.brouillard.pieges = pieges().filter(function (x) { return x !== g; }); saveToStorage(); };
    });
    var v = state.brouillard && state.brouillard.vision;
    if (MJ && v) v.murs.forEach(function (m) { if (m.t !== 'mur' && m.v) marque((m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2, 'V', '#444', 0.9).style.pointerEvents = 'none'; });
  }
  function revelees() { return pieges().filter(function (g) { return g.revele; }); }
  if (MJ) {
    var enregistrer = saveToStorage;
    saveToStorage = function () {
      var cle = (mapImage.src || '').length + mapImage.src.slice(-30);
      if (cle !== carteAvant) { carteAvant = cle; avant = {}; }
      var stoppe = false;
      state.tokens.forEach(function (t) {
        var a = avant[t.id];
        if (a && !hist.silence && (t.owner || t.ctrl || (t.dh && t.dh.kind === 'pj') || (t.dnd && t.dnd.kind === 'pj')) && (a.x !== t.x || a.y !== t.y)) {
          var touches = pieges().filter(function (g) { return !g.revele && distPorte(g, { a: [a.x, a.y], b: [t.x, t.y] }) < state.gridSize * 0.5; })
            .sort(function (g, h) { return Math.hypot(g.x - a.x, g.y - a.y) - Math.hypot(h.x - a.x, h.y - a.y); });
          if (touches.length) { touches[0].revele = true; t.x = touches[0].x; t.y = touches[0].y; stoppe = true; }
        }
        avant[t.id] = { x: t.x, y: t.y };
      });
      if (stoppe) renderTokens();
      enregistrer.apply(this, arguments);
      dessinerDecor();
      var s = JSON.stringify(revelees());
      if (s !== envoi) { envoi = s; emettre({ k: 'pieges', l: revelees() }); }
    };
    mapContainer.addEventListener('mousedown', function (e) {
      if (!pose || e.button !== 0) return;
      e.stopImmediatePropagation(); e.preventDefault();
      var p = versCarte(e); pieges().push({ x: p.x, y: p.y, t: pose, revele: false }); pose = null; saveToStorage();
    }, true);
    mapContainer.addEventListener('contextmenu', function (e) {
      var m = porteA(versCarte(e)); if (!m) return;
      e.preventDefault(); e.stopImmediatePropagation(); m.v = !m.v; if (m.v) m.o = false; saveToStorage();
    }, true);
    setTimeout(dessinerDecor, 1500);
  } else {
    var sigPuces = '', zPuces;
    setInterval(function () {
      var v = state.brouillard && state.brouillard.vision, moi = window.SESSION_MON_ID, l = [];
      if (v && moi) v.murs.forEach(function (m) {
        if (m.t !== 'mur' && state.tokens.some(function (t) { return (t.owner === moi || t.ctrl === moi) && distPorte(t, m) < state.gridSize * 1.8; })) l.push(m);
      });
      var sig = JSON.stringify([l, state.zoom]);
      if (sig === sigPuces && zPuces && zPuces.isConnected) return;
      sigPuces = sig;
      if (!zPuces || !zPuces.isConnected) { zPuces = el('div', mapWrapper); zPuces.style.cssText = 'position:absolute;left:0;top:0;z-index:58'; }
      zPuces.textContent = '';
      l.forEach(function (m) {
        var p = { x: (m.a[0] + m.b[0]) / 2, y: (m.a[1] + m.b[1]) / 2 }, nom = m.t === 'porte' ? 'porte' : 'fenêtre';
        var b = el('button', zPuces, m.v ? 'V' : m.o ? 'F' : 'O');
        b.title = (m.v ? 'Verrouillé : ' : m.o ? 'Fermer la ' : 'Ouvrir la ') + nom;
        b.style.cssText = 'position:absolute;transform:translate(-50%,-50%) scale(' + 1 / (state.zoom || 1) + ');left:' + p.x + 'px;top:' + p.y + 'px;width:24px;height:24px;padding:0;border-radius:50%;border:2px solid #fff;font-weight:700;font-size:12px;line-height:1;color:#fff;cursor:pointer;background:' + (m.v ? '#555' : m.o ? '#b3122f' : '#0a7d55');
        b.onpointerdown = b.onmousedown = function (e) { e.stopPropagation(); };
        b.onclick = function (e) { e.stopPropagation(); if (!m.v) emettre({ k: 'porte', p: p }); };
      });
    }, 300);
  }
  function actionPorte(p, pid) {
    var m = porteA(p); if (!m || m.v) return;
    var pres = state.tokens.some(function (t) { return (t.owner === pid || t.ctrl === pid) && distPorte(t, m) < state.gridSize * 1.8; });
    if (pres) { m.o = !m.o; saveToStorage(); }
  }

  window.TABLE = {
    init: function () { return { k: 'init', jets: jets, pieges: revelees() }; },
    recu: function (m, pid) {
      if (!m) return;
      if (m.k === 'porte') { if (MJ && m.p) actionPorte(m.p, pid); return; }
      if (!MJ && m.k === 'pieges') { vus = m.l || []; dessinerDecor(); return; }
      if (m.k === 'ping' && m.p) { ping(m.p); if (MJ) emettre(m); }
      else if (m.k === 'jet' && m.j) { ajouter(m.j); if (MJ) emettre(m); }
      else if (!MJ && m.k === 'init') { jets = m.jets || []; renderJets(); vus = m.pieges || []; setTimeout(dessinerDecor, 800); }
    }
  };
  if (!MJ) return;
  renderPeur();

  // Scènes (MJ), rangées dans IndexedDB
  var base = new Promise(function (ok, ko) { var r = indexedDB.open('dh-scenes', 1); r.onupgradeneeded = function () { r.result.createObjectStore('s', { keyPath: 'id' }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = ko; });
  function req(mode, f) { return base.then(function (db) { return new Promise(function (ok, ko) { var t = db.transaction('s', mode), r = f(t.objectStore('s')); t.oncomplete = function () { ok(r.result); }; t.onerror = t.onabort = ko; }); }); }
  var LS_A = 'dh_scene_active', zSc = el('details', box); el('summary', zSc, 'Scènes');
  var liste = el('div', zSc), bN = el('button', zSc, 'Enregistrer la carte comme scène');
  function contenu() { return JSON.stringify(carteDonnees()); }
  function sauverActive() {
    var id = localStorage.getItem(LS_A); if (!id) return Promise.resolve();
    var image = mapImage.src, data = contenu(); // lus tout de suite, avant un changement de carte
    return req('readonly', function (s) { return s.get(id); }).then(function (sc) {
      // Carte remplacée entre-temps : on ne touche pas à l'ancienne scène
      if (!sc || JSON.parse(sc.data).mapImage !== image) return;
      sc.data = data; return req('readwrite', function (s) { return s.put(sc); });
    });
  }
  function ouvrir(sc) {
    sauverActive().then(function () { return req('readonly', function (s) { return s.get(sc.id); }); }).then(function (s) {
      var pj = state.tokens.filter(function (t) { return t.owner; });
      mapImage.onload = function () {
        state.mapWidth = mapImage.naturalWidth; state.mapHeight = mapImage.naturalHeight;
        gridCanvas.width = state.mapWidth; gridCanvas.height = state.mapHeight;
        var sp = state.brouillard.vision && state.brouillard.vision.spawn || { x: state.mapWidth / 2, y: state.mapHeight / 2 };
        pj.forEach(function (t, i) { t.x = sp.x + (i % 3) * state.gridSize; t.y = sp.y + Math.floor(i / 3) * state.gridSize; });
        state.tokens = state.tokens.filter(function (t) { return !t.owner; }).concat(pj);
        uploadOverlay.classList.add('hidden'); syncGrille(); if (typeof drawGrid === 'function') drawGrid();
        resetView(); renderMarkers(); renderSidebar(); renderTokenList(); renderTokens();
        if (typeof renderInitiative === 'function') renderInitiative();
        saveToStorage(); histReset();
      };
      state.selectedTokenId = null; hideTokenDetail(); hideMarkerDetail();
      if (loadFromStorage(s.data)) { localStorage.setItem(LS_A, s.id); renderScenes(); }
    }).catch(function () { alert('Impossible d’ouvrir la scène.'); });
  }
  function renderScenes() {
    req('readonly', function (s) { return s.getAll(); }).then(function (l) {
      liste.textContent = '';
      l.forEach(function (sc) {
        var li = el('div', liste, null, 'dht-l'), b = el('button', li, sc.nom, sc.id === localStorage.getItem(LS_A) ? 'on' : '');
        b.onclick = function () { ouvrir(sc); };
        el('button', li, 'Suppr.').onclick = function () { if (confirm('Supprimer la scène « ' + sc.nom + ' » ?')) req('readwrite', function (s) { return s.delete(sc.id); }).then(renderScenes); };
      });
    });
  }
  bN.onclick = function () {
    if (!mapImage.src || !state.mapWidth) return alert('Chargez d’abord une carte.');
    var nom = prompt('Nom de la scène'); if (!nom) return;
    var sc = { id: 's' + Date.now(), nom: nom, data: contenu() };
    sauverActive().then(function () { return req('readwrite', function (s) { return s.put(sc); }); })
      .then(function () { localStorage.setItem(LS_A, sc.id); renderScenes(); }).catch(function () { alert('Enregistrement impossible.'); });
  };
  function viderDecor() {
    var b = state.brouillard || (state.brouillard = { calques: [], actif: null, vueJoueur: false }), v = b.vision;
    b.calques = []; b.actif = null; b.pieges = []; state.gabarits = [];
    if (v) { v.murs = []; v.lampes = []; delete v.spawn; v.raz = (v.raz || 0) + 1; }
  }
  // Appelé avant de charger une autre image : la scène quittée est enregistrée, la nouvelle carte part vierge
  window.TABLE.nouvelleCarte = function () {
    sauverActive(); localStorage.removeItem(LS_A); viderDecor(); renderScenes();
  };
  el('button', zSc, 'Vider murs, lumières et point d’apparition').onclick = function () {
    if (confirm('Effacer les murs, portes, lumières et le point d’apparition de la carte affichée ?')) { viderDecor(); saveToStorage(); }
  };
  renderScenes();

  var zMj = el('details', box); el('summary', zMj, 'Pièges et portes');
  var lp = el('div', zMj, null, 'dht-l');
  el('button', lp, 'Poser un !').onclick = function () { pose = 'stop'; };
  el('button', lp, 'Poser un piège').onclick = function () { pose = 'piege'; };
  el('div', zMj, 'Cliquez ensuite sur la carte. Clic droit sur une porte ou une fenêtre : verrouiller.');
  var bloc = el('div'), sigBloc = '', rangee = document.getElementById('btnDeleteToken').parentNode;
  rangee.parentNode.insertBefore(bloc, rangee.nextSibling);
  bloc.style.cssText = 'margin:.6rem 0;font-size:.82rem';
  function confier(t, pid) { if (pid) t.ctrl = pid; else delete t.ctrl; renderTokens(); saveToStorage(); majBloc(); }
  function menu(titre, vide, options, valeur, choisir) {
    el('div', bloc, titre).style.fontWeight = '700';
    var sel = el('select', bloc); sel.style.cssText = 'width:100%;padding:.4rem;margin-top:.3rem;background:var(--bg-lighter);color:var(--text);border:1px solid var(--border);border-radius:6px';
    el('option', sel, vide).value = '';
    options.forEach(function (o) { el('option', sel, o[1]).value = o[0]; });
    sel.value = valeur || ''; sel.onchange = function () { choisir(sel.value); sel.blur(); };
  }
  function majBloc() {
    var t = state.tokens.find(function (x) { return x.id === state.selectedTokenId; });
    var joueurs = window.SESSION_JOUEURS ? window.SESSION_JOUEURS() : [];
    var sig = JSON.stringify([t && t.id, joueurs, state.tokens.map(function (x) { return [x.id, x.name, x.owner, x.ctrl]; })]);
    if (sig === sigBloc || bloc.contains(document.activeElement)) return;
    sigBloc = sig; bloc.textContent = '';
    if (!t) return;
    function perso(pid) {
      var j = joueurs.find(function (x) { return x.pid === pid; }), k = state.tokens.find(function (x) { return x.owner === pid; });
      return (k ? k.name : 'Sans token') + (j ? ' (joueur ' + j.nom + ')' : ' (déconnecté)');
    }
    if (t.owner) {
      // Token d'un joueur : lui ajouter d'autres tokens de la carte
      menu('Confier un autre token à ' + perso(t.owner), 'Choisir un token de la carte…',
        state.tokens.filter(function (x) { return !x.owner && x.ctrl !== t.owner; }).map(function (x) { return [x.id, x.name]; }), '',
        function (id) { var x = state.tokens.find(function (y) { return y.id === id; }); if (x) confier(x, t.owner); });
      state.tokens.filter(function (x) { return x.ctrl === t.owner; }).forEach(function (x) {
        var li = el('div', bloc, x.name + ' '); li.style.marginTop = '.3rem';
        el('button', li, 'Retirer').onclick = function () { confier(x, ''); };
      });
    } else {
      var pids = joueurs.map(function (j) { return j.pid; });
      state.tokens.forEach(function (x) { if (x.owner && pids.indexOf(x.owner) < 0) pids.push(x.owner); });
      menu('Ce token est contrôlé par', pids.length ? 'Le MJ seulement' : 'Aucun joueur connecté',
        pids.map(function (p) { return [p, perso(p)]; }), t.ctrl, function (p) { confier(t, p); });
    }
  }
  setInterval(majBloc, 400);
})();
