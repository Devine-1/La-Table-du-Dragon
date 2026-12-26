// ============================================================
// SESSION EN LIGNE : le MJ héberge, les joueurs sont invités (connexion directe WebRTC)
// - MJ : ouvre une session depuis la carte (bouton SESSION) et envoie le lien.
// - Joueur : ouvre le lien (carte_interactive.html?session=CODE), charge sa fiche, déplace son token.
// - Le navigateur du MJ fait autorité : les joueurs ne reçoivent que la carte, les tokens
//   non cachés et les fiches de personnage. Jamais les stat blocks de monstres ni les signaux.
// - Transport : PeerJS (signalisation publique gratuite, aucun serveur à toi), ou mode essai
//   local (&essai=local) entre deux onglets du même navigateur, sans réseau.
// Chargé APRÈS le script principal de la carte (utilise state, $, saveToStorage...).
// ============================================================
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var CODE_URL = (params.get('session') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  var LOCAL_URL = params.get('essai') === 'local';
  var JOUEUR = !!CODE_URL;
  var CH = 12000; // taille d'un morceau de message (caractères)
  var PEERJS_LOCAL = 'carte/peerjs.min.js';
  var PEERJS_CDN = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  var LS_RESUME = 'daggerheart-fiche-resume-v1';
  var LS_RESUME_JDD = 'dnd-fiche-resume-v1';
  // Un résumé D&D porte pvMax, pas un résumé Daggerheart
  function estDnd(r) { return !!r && r.pvMax !== undefined; }
  var BUILD = 'r21'; // numéro de version affiché dans la fenêtre Session du MJ

  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function alea(n, a) { var s = ''; for (var i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }

  // ---------- envoi / réception par morceaux (avec contrôle du tampon) ----------
  var seq = 0;
  function envoyer(c, obj) {
    var s = JSON.stringify(obj), id = ++seq, n = Math.max(1, Math.ceil(s.length / CH));
    for (var i = 0; i < n; i++) c.file.push({ k: 'c', id: id, i: i, n: n, d: s.slice(i * CH, (i + 1) * CH) });
    pomper(c);
  }
  function pomper(c) {
    if (c.pompe) return;
    c.pompe = true;
    (function boucle() {
      var k = 0;
      while (c.file.length && k < 20 && c.tampon() < 1e6) { try { c.send(c.file.shift()); } catch (e) { c.file.length = 0; } k++; }
      if (c.file.length) setTimeout(boucle, 25); else c.pompe = false;
    })();
  }
  function recevoir(c, m) {
    if (!m || m.k !== 'c') return;
    var b = c.recu[m.id] || (c.recu[m.id] = { n: m.n, p: [], g: 0 });
    b.p[m.i] = m.d;
    if (++b.g === b.n) {
      delete c.recu[m.id];
      var o; try { o = JSON.parse(b.p.join('')); } catch (e) { return; }
      if (c.surMessage) c.surMessage(o);
    }
  }
  function nouveauCanal(send, close, tampon) {
    return { file: [], pompe: false, recu: {}, send: send, close: close, tampon: tampon || function () { return 0; }, surMessage: null, surFermeture: null };
  }

  // ---------- transports ----------
  function chargerPeer(cb) {
    if (window.Peer) return cb(true);
    function essai(src, suite) {
      var s = document.createElement('script'); s.src = src;
      s.onload = function () { cb(true); };
      s.onerror = function () { s.remove(); suite(); };
      document.head.appendChild(s);
    }
    essai(PEERJS_LOCAL, function () { essai(PEERJS_CDN, function () { cb(false); }); });
  }
  function canalPeer(conn) {
    var c = nouveauCanal(function (o) { conn.send(o); }, function () { conn.close(); }, function () { try { return conn.dataChannel.bufferedAmount; } catch (e) { return 0; } });
    conn.on('data', function (m) { recevoir(c, m); });
    conn.on('close', function () { if (c.surFermeture) c.surFermeture(); });
    conn.on('error', function () { if (c.surFermeture) c.surFermeture(); });
    return c;
  }
  // Hôte : appelle surCanal(canal) à chaque joueur ; surPret() quand la session est ouverte
  function ouvrirHote(code, local, surCanal, surPret, surErreur) {
    if (local) {
      var bc = new BroadcastChannel('dhloc-' + code), clients = {};
      bc.onmessage = function (e) {
        var m = e.data; if (m.to !== 'host') return;
        if (m.t === 'join') {
          var c = nouveauCanal(function (o) { bc.postMessage({ to: m.from, o: o }); }, function () { bc.postMessage({ to: m.from, t: 'bye' }); });
          clients[m.from] = c; bc.postMessage({ to: m.from, t: 'ok' }); surCanal(c);
        } else if (m.t === 'bye') { if (clients[m.from] && clients[m.from].surFermeture) clients[m.from].surFermeture(); delete clients[m.from]; }
        else if (clients[m.from]) recevoir(clients[m.from], m.o);
      };
      setTimeout(surPret, 0);
      return { fermer: function () { Object.keys(clients).forEach(function (k) { clients[k].close(); }); bc.close(); } };
    }
    var h = {};
    chargerPeer(function (ok) {
      if (!ok) return surErreur('Bibliothèque PeerJS introuvable (hors ligne ?). Placez peerjs.min.js dans le dossier carte.');
      var peer = new Peer('dhcarte-' + code);
      peer.on('open', surPret);
      peer.on('connection', function (conn) { var c = canalPeer(conn); conn.on('open', function () { surCanal(c); }); });
      peer.on('error', function (e) { surErreur(e.type === 'unavailable-id' ? 'code déjà utilisé, réessayez' : 'erreur de connexion (' + e.type + ')'); });
      h.fermer = function () { peer.destroy(); };
    });
    return { fermer: function () { if (h.fermer) h.fermer(); } };
  }
  // Joueur : surCanal(canal) quand connecté
  function rejoindre(code, local, surCanal, surErreur) {
    if (local) {
      var id = alea(8, 'abcdefghijklmnop'), bc = new BroadcastChannel('dhloc-' + code), c = null;
      c = nouveauCanal(function (o) { bc.postMessage({ to: 'host', from: id, o: o }); }, function () { bc.postMessage({ to: 'host', from: id, t: 'bye' }); bc.close(); });
      bc.onmessage = function (e) {
        var m = e.data; if (m.to !== id) return;
        if (m.t === 'ok') surCanal(c);
        else if (m.t === 'bye') { if (c.surFermeture) c.surFermeture(); }
        else recevoir(c, m.o);
      };
      bc.postMessage({ to: 'host', from: id, t: 'join' });
      return;
    }
    chargerPeer(function (ok) {
      if (!ok) return surErreur('Bibliothèque PeerJS introuvable (hors ligne ?).');
      var peer = new Peer();
      peer.on('open', function () {
        var conn = peer.connect('dhcarte-' + code, { reliable: true, serialization: 'json' });
        conn.on('open', function () { surCanal(canalPeer(conn)); });
      });
      peer.on('error', function (e) { surErreur(e.type === 'peer-unavailable' ? 'Session introuvable : vérifiez le lien' : 'erreur de connexion (' + e.type + ')'); });
    });
  }

  // ---------- images (envoyées une seule fois par joueur) ----------
  var images = {};
  function cleImage(nom, data) { var k = nom + ':' + data.length + ':' + data.slice(-24); images[k] = data; return k; }

  // ============================================================
  // CÔTÉ MJ
  // ============================================================
  var hote = null, code = '', local = false, joueurs = {}, timerDiff = null, erreurSess = '', modalMJ;

  function etatPublic() {
    // Rang de chaque token dans l'ordre d'initiative du MJ (pour que les joueurs voient exactement le même ordre)
    var rangIni = {};
    try { iniTrier(state.tokens.filter(function (t) { return t.ini; })).forEach(function (t, i) { rangIni[t.id] = i; }); } catch (e) {}
    var toks = state.tokens.filter(function (t) {
      return !t.cache;
    }).map(function (t) {
      var o = { id: t.id, name: t.name, x: t.x, y: t.y, borderColor: t.borderColor, fillColor: t.fillColor, size: t.size };
      if (t.owner) o.owner = t.owner;
      if (t.ctrl) o.ctrl = t.ctrl;
      o.vision = t.vision != null ? t.vision : (t.owner || t.ctrl || (t.dh && t.dh.kind === 'pj') ? 6 : 0); o.noir = !!t.noir; o.fantome = !!t.fantome;
      // D&D : initiative visible de tous ; PV seulement pour les personnages, un monstre à terre est signalé sans autre détail
      if (t.ini) o.ini = { v: t.ini.v, tour: !!t.ini.tour, rnd: t.ini.rnd, o: rangIni[t.id] };
      if (t.dnd && t.dnd.kind === 'pj') o.dnd = { kind: 'pj', pv: t.dnd.pv, pvMax: t.dnd.pvMax, pvTemp: t.dnd.pvTemp, init: t.dnd.init };
      else if (t.dnd && t.dnd.pvMax > 0 && t.dnd.pv <= 0) o.dnd = { kind: 'mon', pv: 0 };
      if (t.statuts && t.statuts.length) o.statuts = t.statuts.map(function (s) { return { n: s.n, d: s.d }; });
      if (t.image) o.img = cleImage('t' + t.id, t.image);
      if (t.dh && t.dh.kind === 'pj') o.dh = t.dh;
      return o;
    });
    var echelle = state.scale && state.scale.pixelsPerUnit > 0 ? { p: state.scale.pixelsPerUnit, u: state.scale.unitName } : null;
    var carte = { echelle: echelle, diag: state.diag || 'un', w: state.mapWidth, h: state.mapHeight, gridColor: state.gridColor, gridOpacity: state.gridOpacity, gridSize: state.gridSize, showGrid: state.showGrid, grille: state.grille || 'carre' };
    if (mapImage.src && mapImage.src.indexOf('data:') === 0) carte.key = cleImage('map', mapImage.src);
    return { t: 'etat', tokens: toks, carte: carte, gabarits: state.gabarits || [], vision: (state.brouillard && state.brouillard.vision) || null, systeme: state.systeme };
  }
  function diffuser() {
    if (!hote) return;
    var e = etatPublic();
    Object.keys(joueurs).forEach(function (pid) {
      var j = joueurs[pid]; if (!j.canal || !j.pret) return;
      // Différences seulement : si rien d'autre que des tokens existants n'a changé, on n'envoie que ces tokens
      var reste = JSON.stringify({ c: e.carte, g: e.gabarits, v: e.vision, s: e.systeme, i: e.tokens.map(function (t) { return t.id; }) });
      var siens = e.tokens.map(function (o) {
        if (o.owner !== pid && o.ctrl !== pid) return o;
        var src = state.tokens.find(function (x) { return x.id === o.id; });
        return src && src.dnd ? Object.assign({}, o, { dnd: src.dnd }) : o;
      });
      var tj = {}; siens.forEach(function (t) { tj[t.id] = JSON.stringify(t); });
      var d = j.dernier, envoyes = null;
      if (d && d.reste === reste) {
        envoyes = siens.filter(function (t) { return d.tj[t.id] !== tj[t.id]; });
        if (!envoyes.length) return; // rien de nouveau pour ce joueur
      }
      j.dernier = { reste: reste, tj: tj };
      var cles = (envoyes || e.tokens).map(function (t) { return t.img; }).concat(e.carte.key ? [e.carte.key] : []);
      cles.forEach(function (k) { if (k && !j.envoye[k]) { j.envoye[k] = 1; envoyer(j.canal, { t: 'img', key: k, data: images[k] }); } });
      envoyer(j.canal, envoyes ? { t: 'delta', tokens: envoyes } : Object.assign({}, e, { tokens: siens }));
    });
  }
  function planifierDiffusion() { if (!hote) return; clearTimeout(timerDiff); timerDiff = setTimeout(diffuser, 150); }

  // Image du token choisie par le joueur (petite image carrée, déjà redimensionnée chez lui)
  function appliquerAvatar(pid, img) {
    if (typeof img !== 'string' || img.indexOf('data:image/') !== 0 || img.length > 250000) return;
    var j = joueurs[pid]; if (j) j.avatar = img;
    var t = state.tokens.find(function (x) { return x.owner === pid; });
    if (t) { t.image = img; renderTokens(); renderTokenList(); saveToStorage(); }
  }
  function appliquerFiche(pid, r) {
    if (!r || r.v !== 1) return;
    var j = joueurs[pid], dnd = estDnd(r), dh = dnd ? null : dhDepuisResume(r);
    var sys = dnd ? 'dnd5' : 'daggerheart';
    var t = state.tokens.find(function (x) { return x.owner === pid; });
    if (!t) {
      var n = state.tokens.filter(function (x) { return x.owner; }).length;
      var sp = state.brouillard && state.brouillard.vision && state.brouillard.vision.spawn, dec = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]][n % 9], S = state.gridSize || 50;
      t = { id: genTokenId(), name: r.nom || (j && j.nom) || 'Joueur', x: sp ? sp.x + dec[0] * S : Math.min(state.mapWidth || 200, (state.mapWidth || 200) / 2 + n * 50), y: sp ? sp.y + dec[1] * S : (state.mapHeight || 200) / 2, borderColor: '#8fb4ff', fillColor: '#8fb4ff', size: 40, owner: pid };
      if (dnd) t.dnd = dndDepuisResume(r); else t.dh = dh;
      if (j && j.avatar) t.image = j.avatar;
      state.tokens.push(t);
    } else { if (dnd) t.dnd = dndDepuisResume(r); else t.dh = dh; if (!t.name) t.name = r.nom; }
    if (state.systeme !== sys) applySysteme(sys, false);
    renderTokens(); renderTokenList(); saveToStorage();
  }
  function surCanalJoueur(c) {
    var pid = null;
    c.surMessage = function (m) {
      if (m.t === 'hello' && m.pid) {
        pid = String(m.pid).slice(0, 40);
        var j = joueurs[pid] || (joueurs[pid] = { envoye: {} });
        if (j.canal && j.canal !== c) { try { j.canal.close(); } catch (e) {} }
        j.canal = c; j.nom = String(m.nom || 'Joueur').slice(0, 30); j.pret = true; j.envoye = {};
        j.dernier = null; j.b = String(m.b || '').slice(0, 20); j.c = String(m.c || '').slice(0, 20);
        envoyer(c, { t: 'bienvenue', pid: pid });
        envoyer(c, { t: 'jets', liste: window.DND_HISTORIQUE() });
        if (window.TABLE) envoyer(c, { t: 'table', d: window.TABLE.init() });
        diffuser(); renderMJ();
      } else if (!pid) return;
      else if (m.t === 'table') { if (window.TABLE) window.TABLE.recu(m.d, pid); }
      else if (m.t === 'fiche') appliquerFiche(pid, m.resume);
      else if (m.t === 'dnd') window.DND_APPLIQUER(pid, m);
      else if (m.t === 'jet') window.DND_JET_ENVOI((joueurs[pid].nom || 'Joueur') + ' · ' + String(m.txt).slice(0, 180));
      else if (m.t === 'avatar') appliquerAvatar(pid, m.image);
      else if (m.t === 'trace') {
        // Trace de déplacement d'un joueur : affichée chez le MJ et relayée aux autres joueurs
        var dt = m.d, tp = dt && state.tokens.find(function (x) { return (x.owner === pid || x.ctrl === pid) && x.id === dt.id; });
        if (!tp) return;
        if (typeof traceDistant === 'function') traceDistant(dt);
        Object.keys(joueurs).forEach(function (p2) { var j2 = joueurs[p2]; if (p2 !== pid && j2.canal && j2.pret) envoyer(j2.canal, { t: 'trace', d: dt }); });
      }
      else if (m.t === 'cases') {
        var tc = state.tokens.find(function (x) { return x.owner === pid && x.dh; });
        if (!tc) return;
        ['blessure', 'stress', 'armure', 'espoir'].forEach(function (k) {
          if (Array.isArray(m[k]) && Array.isArray(tc.dh[k]) && m[k].length === tc.dh[k].length) tc.dh[k] = m[k].map(Boolean);
        });
        renderTokens(); renderTokenList();
        if (state.selectedTokenId === tc.id && typeof renderTokenDhSheet === 'function') renderTokenDhSheet(tc);
        saveToStorage();
      }
      else if (m.t === 'move') {
        var t = state.tokens.find(function (x) { return m.id ? x.id === m.id && (x.owner === pid || x.ctrl === pid) : x.owner === pid; });
        if (t && isFinite(m.x) && isFinite(m.y)) { t.x = clamp(+m.x, 0, state.mapWidth); t.y = clamp(+m.y, 0, state.mapHeight); renderTokens(); saveToStorage(); }
      }
    };
    c.surFermeture = function () { if (pid && joueurs[pid] && joueurs[pid].canal === c) { joueurs[pid].pret = false; joueurs[pid].canal = null; renderMJ(); } };
  }
  function ouvrirSession() {
    window.DND_JET_ENVOI = function (txt) {
      window.DND_JET_RECU(txt);
      Object.keys(joueurs).forEach(function (p) { var j = joueurs[p]; if (j.canal && j.pret) envoyer(j.canal, { t: 'jet', txt: txt }); });
    };
    local = $('sessLocal') ? $('sessLocal').checked : false;
    code = alea(6, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'); erreurSess = ''; joueurs = {};
    $('sessInfo').textContent = 'Ouverture...';
    hote = ouvrirHote(code, local, surCanalJoueur, function () { renderMJ(); }, function (msg) { erreurSess = msg; if (hote) { hote.fermer(); } hote = null; renderMJ(); });
  }
  function fermerSession() {
    if (hote) hote.fermer();
    hote = null; joueurs = {}; renderMJ();
  }
  function lienSession() { return location.href.split(/[?#]/)[0] + '?session=' + code + (local ? '&essai=local' : ''); }
  function renderMJ() {
    if (!modalMJ) return;
    var box = $('sessCorps'); box.innerHTML = '';
    if (!hote) {
      box.appendChild(el('p', 'sess-p', 'Ouvre une session pour inviter tes joueurs : ils voient la carte et les tokens visibles, chargent leur fiche et déplacent leur token. Toi, tu gardes tout.'));
      var lab = el('label', 'sess-p'); var cb = el('input'); cb.type = 'checkbox'; cb.id = 'sessLocal'; cb.checked = local;
      lab.appendChild(cb); lab.appendChild(document.createTextNode(' Mode essai local (deux onglets du même navigateur, sans réseau)'));
      box.appendChild(lab);
      if (erreurSess) box.appendChild(el('p', 'sess-err', 'Impossible d\'ouvrir la session : ' + erreurSess));
      var b = el('button', 'btn-primary', 'Ouvrir une session'); b.onclick = ouvrirSession; box.appendChild(b);
      var i = el('span'); i.id = 'sessInfo'; box.appendChild(i);
      return;
    }
    box.appendChild(el('div', 'sess-code', code));
    var row = el('div', 'sess-row'); var inp = el('input'); inp.type = 'text'; inp.readOnly = true; inp.value = lienSession(); inp.onclick = function () { inp.select(); };
    var cp = el('button', 'btn-secondary', 'Copier le lien');
    cp.onclick = function () { inp.select(); try { navigator.clipboard.writeText(inp.value); cp.textContent = 'Copié'; setTimeout(function () { cp.textContent = 'Copier le lien'; }, 1500); } catch (e) { document.execCommand('copy'); } };
    row.appendChild(inp); row.appendChild(cp); box.appendChild(row);
    box.appendChild(el('p', 'sess-p', 'Gardez cet onglet ouvert pendant la partie : si vous le fermez, la session s\'arrête.'));
    var ul = el('div', 'sess-joueurs'); var ids = Object.keys(joueurs);
    if (!ids.length) ul.appendChild(el('p', 'sess-p', 'Aucun joueur connecté pour l\'instant.'));
    ids.forEach(function (pid) {
      var j = joueurs[pid], tj = state.tokens.find(function (x) { return x.owner === pid; });
      var ok = j.b === BUILD && j.c === (window.CARTE_BUILD || '');
      var seuils = tj && tj.dh && tj.dh.fiche ? (tj.dh.fiche.seuilMineur != null || tj.dh.fiche.seuilMajeur != null ? 'seuils reçus' : 'seuils non reçus') : (tj && tj.dnd ? 'fiche reçue' : 'pas de fiche');
      var info = j.pret ? ' · session ' + (j.b || 'ancienne') + ' · carte ' + (j.c || 'ancienne') + ' · ' + seuils + (ok ? '' : ' · VERSION DIFFÉRENTE : recharger la page (Ctrl+F5)') : '';
      ul.appendChild(el('div', 'sess-joueur' + (j.pret ? ' on' : ''), (j.pret ? '● ' : '○ ') + j.nom + (j.pret ? '' : ' (déconnecté)') + info));
    });
    ul.appendChild(el('p', 'sess-p', 'Ta version : session ' + BUILD + ' · carte ' + (window.CARTE_BUILD || '?')));
    box.appendChild(ul);
    var f = el('button', 'btn-danger', 'Fermer la session'); f.onclick = fermerSession; box.appendChild(f);
  }
  function initMJ() {
    window.SESSION_JOUEURS = function () { return Object.keys(joueurs).map(function (p) { return { pid: p, nom: joueurs[p].nom }; }); };
    window.SESSION_TABLE_MJ = function (d) { Object.keys(joueurs).forEach(function (pid) { var j = joueurs[pid]; if (j.canal && j.pret) envoyer(j.canal, { t: 'table', d: d }); }); };
    // Trace de déplacement envoyée en direct à tous les joueurs
    window.SESSION_TRACE = function (d) {
      Object.keys(joueurs).forEach(function (pid) { var j = joueurs[pid]; if (j.canal && j.pret) envoyer(j.canal, { t: 'trace', d: d }); });
    };
    modalMJ = el('div', 'modal-overlay'); modalMJ.id = 'sessModal';
    var m = el('div', 'modal'); m.style.maxWidth = '480px';
    m.appendChild(el('h3', null, 'Session en ligne')); var corps = el('div'); corps.id = 'sessCorps'; m.appendChild(corps);
    var a = el('div', 'modal-actions'); var x = el('button', 'btn-secondary', 'Fermer la fenêtre'); x.onclick = function () { modalMJ.classList.remove('show'); }; a.appendChild(x); m.appendChild(a);
    modalMJ.appendChild(m); modalMJ.addEventListener('click', function (e) { if (e.target === modalMJ) modalMJ.classList.remove('show'); });
    document.body.appendChild(modalMJ);
    var btn = $('btnSession'); if (btn) btn.addEventListener('click', function () { renderMJ(); modalMJ.classList.add('show'); });
    // Chaque enregistrement de la carte (déplacement, case cochée...) est diffusé aux joueurs
    var sauvegardeOrigine = saveToStorage;
    saveToStorage = function () { sauvegardeOrigine.apply(this, arguments); planifierDiffusion(); };
    window.addEventListener('beforeunload', function () { if (hote) hote.fermer(); });
  }

  // ============================================================
  // CÔTÉ JOUEUR
  // ============================================================
  var derniereResume = null, derniereRecuFiche = 0, sigCasesFiche = null, canalMJ = null, monId = '', pending = null, ficheSuivie = false, premiereCarte = true, cleCarte = '', imgs = {}, panneau;
  function pidLocal() {
    var p = DH.stockage.lire('dh_session_pid');
    if (!p) { p = 'p' + alea(12, 'abcdefghijklmnopqrstuvwxyz0123456789'); DH.stockage.ecrire('dh_session_pid', p, true); }
    return p;
  }
  function statut(t, err) { var s = $('sessStatut'); if (s) { s.textContent = t; s.className = 'sess-statut' + (err ? ' err' : ''); } }
  function dire(o) { if (canalMJ) envoyer(canalMJ, o); }
  // Mise à jour partielle : seuls les tokens modifiés sont reçus ; les objets existants sont conservés
  function appliquerDelta(m) {
    if (!Array.isArray(m.tokens)) return;
    m.tokens.forEach(function (t) {
      if (state.draggingTokenId && t.id === state.draggingTokenId) return;
      var ex = state.tokens.find(function (x) { return x.id === t.id; });
      var o = Object.assign({}, t); if (t.img) o.image = imgs[t.img];
      if (!ex) return;
      Object.keys(ex).forEach(function (k) { if (!(k in o)) delete ex[k]; });
      Object.assign(ex, o);
    });
    renderTokens(); majFiche();
    if (typeof renderInitiative === 'function') renderInitiative();
  }
  function lireResume() {
    var cles = state.systeme === 'daggerheart' ? [LS_RESUME, LS_RESUME_JDD] : [LS_RESUME_JDD, LS_RESUME];
    for (var i = 0; i < cles.length; i++) { var r = DH.stockage.lireJSON(cles[i], null); if (r && r.v === 1) return r; }
    return null;
  }
  function appliquerEtat(m) {
    var c = m.carte || {};
    state.gridColor = c.gridColor || state.gridColor; state.gridOpacity = c.gridOpacity != null ? c.gridOpacity : state.gridOpacity;
    state.gridSize = c.gridSize || state.gridSize; state.showGrid = !!c.showGrid;
    state.tokens = m.tokens.map(function (t) { var o = Object.assign({}, t); if (t.img) o.image = imgs[t.img]; return o; });
    state.gabarits = Array.isArray(m.gabarits) ? m.gabarits : [];
    if (c.diag) state.diag = c.diag;
    var grilleAvant = state.grille; state.grille = ['carre', 'hexp', 'hexf'].indexOf(c.grille) >= 0 ? c.grille : 'carre';
    if (grilleAvant !== state.grille && typeof drawGrid === 'function') drawGrid();
    if (c.echelle && c.echelle.p > 0) { state.scale.pixelsPerUnit = +c.echelle.p; state.scale.unitName = String(c.echelle.u || ''); }
    if (m.systeme && m.systeme !== state.systeme) applySysteme(m.systeme, false);
    var cs = {};
    state.brouillard = { calques: [], actif: null, vueJoueur: false };
    if (m.vision) state.brouillard.vision = m.vision;
    if (c.key && c.key !== cleCarte && imgs[c.key]) { cleCarte = c.key; mapImage.src = imgs[c.key]; }
    else { renderMarkers(); renderTokens(); }
    statut('Connecté' + (state.tokens.length ? '' : ' · en attente du MJ'));
    majFiche();
    if (typeof renderInitiative === 'function') renderInitiative();
  }
  function connecter() {
    statut('Connexion au MJ...');
    rejoindre(CODE_URL, LOCAL_URL, function (c) {
      canalMJ = c;
      c.surMessage = function (m) {
        if (m.t === 'bienvenue') { monId = window.SESSION_MON_ID = m.pid; statut('Connecté (' + BUILD + ')'); }
        else if (m.t === 'table') { if (window.TABLE) window.TABLE.recu(m.d); }
        else if (m.t === 'img') imgs[m.key] = m.data;
        else if (m.t === 'jet') window.DND_JET_RECU(m.txt);
        else if (m.t === 'jets') window.DND_HISTORIQUE_RECU(m.liste);
        else if (m.t === 'trace') { if (m.d && typeof traceDistant === 'function' && !(state.draggingTokenId && m.d.id === state.draggingTokenId)) traceDistant(m.d); }
        else if (m.t === 'delta') { appliquerDelta(m); }
        else if (m.t === 'etat') { if (state.draggingTokenId) { pending = m; } else appliquerEtat(m); }
      };
      c.surFermeture = function () { canalMJ = null; statut('Déconnecté du MJ : rechargez la page pour vous reconnecter', true); };
      dire({ t: 'hello', pid: pidLocal(), nom: $('sessNom').value.trim() || 'Joueur', b: BUILD, c: window.CARTE_BUILD || '' });
      var av = DH.stockage.lire('dh_session_avatar');
      if (av) dire({ t: 'avatar', image: av });
      if (derniereResume) dire({ t: 'fiche', resume: derniereResume });
      else if (ficheSuivie && lireResume()) dire({ t: 'fiche', resume: lireResume() });
    }, function (msg) { statut(msg, true); });
  }
  // Fiche du joueur : résumé de son personnage, cases modifiables, liées à celles du MJ
  var panneauFiche = null;
  function sigCases(t) { return ['blessure', 'stress', 'armure', 'espoir'].map(function (k) { return (t.dh[k] || []).filter(Boolean).length + '/' + (t.dh[k] || []).length; }).join('|'); }
  function majFiche() {
    var t = state.tokens.find(function (x) { return x.owner && x.owner === monId && x.dh && x.dh.kind === 'pj'; });
    if (!panneauFiche) {
      var st = document.createElement('style');
      st.textContent = '.sess-fiche{position:fixed;left:12px;top:12px;z-index:60;width:250px;max-height:60vh;overflow:auto;padding:.6rem .7rem;border-radius:12px;border:1px solid var(--border);background:rgba(10,12,24,.88);font-size:.8rem}' +
        '.sess-fiche h4{margin:0 0 .3rem;font-size:.9rem}.sess-fiche .sf-ligne{display:flex;gap:.8rem;margin:.2rem 0;color:var(--text-muted)}.sess-fiche .sf-ligne b{color:var(--text)}';
      document.head.appendChild(st);
      panneauFiche = el('div', 'sess-fiche'); panneauFiche.style.display = 'none'; document.body.appendChild(panneauFiche);
      panneauFiche.addEventListener('change', function (e) {
        var b = e.target; if (!b.classList || !b.classList.contains('dh-box')) return;
        var tk = state.tokens.find(function (x) { return x.owner && x.owner === monId && x.dh; });
        if (!tk || !Array.isArray(tk.dh[b.dataset.piste])) return;
        tk.dh[b.dataset.piste][+b.dataset.i] = b.checked;
        dire({ t: 'cases', blessure: tk.dh.blessure, stress: tk.dh.stress, armure: tk.dh.armure, espoir: tk.dh.espoir });
        sigCasesFiche = sigCases(tk);
        if (typeof dhPousserVersFiche === 'function') dhPousserVersFiche(tk);
        renderTokens();
      });
    }
    if (state.systeme === 'dnd5') { window.DND_PANNEAU(panneauFiche, monId); return; }
    if (!t) { panneauFiche.style.display = 'none'; return; }
    // Cases modifiées par le MJ : renvoyées à la fiche du joueur (sauf juste après un envoi de la fiche elle-même)
    var sig = sigCases(t);
    if (sigCasesFiche !== null && sig !== sigCasesFiche && Date.now() - derniereRecuFiche > 2000 && typeof dhPousserVersFiche === 'function') dhPousserVersFiche(t);
    sigCasesFiche = sig;
    var f = t.dh.fiche || {}, h = '<h4></h4>';
    h += '<div class="sf-ligne"><span>Esquive <b>' + (f.esquive == null ? '-' : +f.esquive) + '</b></span>' +
      (f.seuilMineur != null || f.seuilMajeur != null ? '<span>Dommages mineurs <b>' + (f.seuilMineur == null ? '-' : +f.seuilMineur) + '</b></span><span>Dommages majeurs <b>' + (f.seuilMajeur == null ? '-' : +f.seuilMajeur) + '</b></span>' : '<span>Seuils de dommages non reçus : recharger la fiche (Ctrl+F5) et refaire Rejoindre</span>') + '</div>';
    [['Blessure', 'blessure', 'dh-b'], ['Stress', 'stress', 'dh-s'], ['Armure', 'armure', 'dh-a'], ['Espoir', 'espoir', 'dh-b']].forEach(function (p) {
      var a = t.dh[p[1]]; if (!a || !a.length) return;
      h += '<div class="dh-piste"><span class="dh-piste-label">' + p[0] + '</span><span class="dh-piste-boxes">' +
        a.map(function (v, i) { return '<input type="checkbox" class="dh-box ' + p[2] + '" data-piste="' + p[1] + '" data-i="' + i + '"' + (v ? ' checked' : '') + '>'; }).join('') + '</span></div>';
    });
    if (typeof dhEquip === 'function') h += dhEquip(t.dh.equip);
    panneauFiche.innerHTML = h; panneauFiche.firstChild.textContent = f.nom || t.name || 'Ma fiche';
    panneauFiche.style.display = '';
  }
  function envoyerFiche(r) { if (!r) { DH.alerte('Aucune fiche trouvée.\nRejoignez plutôt la session avec le bouton « Rejoindre » de votre fiche, ou importez un fichier de fiche.'); return; } dire({ t: 'fiche', resume: r }); }
  function initJoueur() {
    window.DND_JET_ENVOI = function (txt) { dire({ t: 'jet', txt: txt }); };
    window.DND_ACTION = function (a) { dire(Object.assign({ t: 'dnd' }, a)); };
    window.SESSION_TABLE = function (d) { dire({ t: 'table', d: d }); };
    window.SESSION_TRACE = function (d) { dire({ t: 'trace', d: d }); };
    document.body.classList.add('mode-joueur');
    setSidebarCollapsed(true);
    mapImage.onload = function () {
      state.mapWidth = mapImage.naturalWidth; state.mapHeight = mapImage.naturalHeight;
      gridCanvas.width = state.mapWidth; gridCanvas.height = state.mapHeight;
      if (premiereCarte) { resetView(); premiereCarte = false; }
      renderMarkers(); renderTokens();
    };
    panneau = el('div', 'sess-panel');
    panneau.innerHTML = '<div class="sess-titre">Session <b></b></div><input type="text" id="sessNom" maxlength="30" placeholder="Votre nom"><div id="sessStatut" class="sess-statut"></div>' +
      '<div class="sess-btns"><button id="sessFiche">Charger ma fiche</button><button id="sessFichier">Fichier de fiche...</button></div>' +
      '<div class="sess-btns"><button id="sessImg">Image de mon token...</button></div><input type="file" id="sessImgFile" accept="image/*" style="display:none">' +
      '<div class="sess-btns"><button id="sessZ1">+</button><button id="sessZ2">−</button><button id="sessZ0">⌂</button></div><div class="sess-btns"><button id="sessAimant"></button></div><input type="file" id="sessFile" accept=".json,application/json" style="display:none">';
    panneau.querySelector('b').textContent = CODE_URL;
    (function () {
      var ba = panneau.querySelector('#sessAimant');
      var maj = function () { ba.textContent = 'Aimantation : ' + (state.aimant ? 'oui' : 'non'); };
      ba.onclick = function () { state.aimant = !state.aimant; maj(); };
      maj();
    })();
    document.body.appendChild(panneau);
    var nom = $('sessNom'); nom.value = DH.stockage.lire('dh_session_nom') || '';
    nom.addEventListener('change', function () { DH.stockage.ecrire('dh_session_nom', nom.value.trim(), true); dire({ t: 'hello', pid: pidLocal(), nom: nom.value.trim() || 'Joueur', b: BUILD, c: window.CARTE_BUILD || '' }); });
    $('sessFiche').onclick = function () { ficheSuivie = true; envoyerFiche(lireResume()); };
    $('sessFichier').onclick = function () { $('sessFile').click(); };
    $('sessFile').onchange = function (e) {
      var f = e.target.files[0]; e.target.value = ''; if (!f) return;
      DH.lireJSONFichier(f, function (d) {
        var r = d && ((d.etat && d.etat.resume) || d.resume);
        if (!r || r.v !== 1) { DH.alerte('Cette sauvegarde ne contient pas le résumé de fiche.\nOuvrez-la dans la fiche mise à jour, puis sauvegardez-la à nouveau.'); return; }
        ficheSuivie = false; envoyerFiche(r);
      }, function () { DH.alerte('Fichier de fiche invalide.'); }, { englober: true });
    };
    // Image du token : recadrée en carré 128 px, gardée sur cet appareil et envoyée au MJ
    $('sessImg').onclick = function () { $('sessImgFile').click(); };
    $('sessImgFile').onchange = function (e) {
      var f = e.target.files[0]; e.target.value = ''; if (!f) return;
      var rd = new FileReader();
      rd.onload = function (ev) {
        var im = new Image();
        im.onload = function () {
          var cv = document.createElement('canvas'); cv.width = cv.height = 128;
          var side = Math.min(im.width, im.height);
          cv.getContext('2d').drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, 128, 128);
          var data = cv.toDataURL('image/png');
          DH.stockage.ecrire('dh_session_avatar', data);
          dire({ t: 'avatar', image: data });
          $('sessImg').textContent = 'Changer l\'image du token';
        };
        im.onerror = function () { DH.alerte('Image illisible.'); };
        im.src = ev.target.result;
      };
      rd.readAsDataURL(f);
    };
    // Venu du bouton « Rejoindre » de la fiche : elle envoie son résumé directement, et à chaque changement
    window.addEventListener('message', function (e) {
      if (e.source !== window.opener || e.origin !== location.origin) return;
      var d = e.data; if (!d || d.t !== 'dh-resume' || !d.resume || d.resume.v !== 1) return;
      derniereResume = d.resume; ficheSuivie = true; derniereRecuFiche = Date.now();
      var nom = $('sessNom');
      if (!nom.value.trim() && d.resume.nom) { nom.value = d.resume.nom; dire({ t: 'hello', pid: pidLocal(), nom: d.resume.nom, b: BUILD, c: window.CARTE_BUILD || '' }); }
      dire({ t: 'fiche', resume: d.resume });
    });
    if (window.opener) { try { window.opener.postMessage({ t: 'dh-pret' }, location.origin === 'null' ? '*' : location.origin); } catch (err) {} }
    var cx = function () { var r = mapContainer.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    $('sessZ1').onclick = function () { var c = cx(); zoomTo(state.zoom * 1.3, c[0], c[1]); };
    $('sessZ2').onclick = function () { var c = cx(); zoomTo(state.zoom / 1.3, c[0], c[1]); };
    $('sessZ0').onclick = function () { resetView(); };
    // La fiche suivie (onglet fiche ouvert sur le même navigateur) se met à jour toute seule
    // Fiche D&D présente sur cet appareil : envoyée dès la connexion
    if (DH.stockage.lireJSON(LS_RESUME_JDD, null)) ficheSuivie = true;
    window.addEventListener('storage', function (e) { if (e.key === LS_RESUME_JDD && ficheSuivie && lireResume()) dire({ t: 'fiche', resume: lireResume() }); if (e.key === LS_RESUME && ficheSuivie && lireResume()) derniereRecuFiche = Date.now(); if (e.key === LS_RESUME && ficheSuivie && lireResume()) dire({ t: 'fiche', resume: lireResume() }); });
    // Le joueur ne sauvegarde rien : un glisser-déposer de son token est envoyé au MJ
    saveToStorage = function () {
      state.tokens.forEach(function (t) { if (monId && (t.owner === monId || t.ctrl === monId)) dire({ t: 'move', id: t.id, x: t.x, y: t.y }); });
      if (pending) { var p = pending; pending = null; setTimeout(function () { appliquerEtat(p); }, 250); }
    };
    connecter();
  }

  if (JOUEUR) initJoueur(); else initMJ();
})();
