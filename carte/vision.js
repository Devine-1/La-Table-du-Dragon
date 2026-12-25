// Vision dynamique : murs, portes, fenêtres, lumières. Tracés libres, indépendants de la grille.
// Les portées sont exprimées en cases. Pénombre : 25 % au-delà de la vue claire, voile à 70 %.
(function () {
  var memoire, courant, memChange = false, memRaz = null, memDernier = 0, mode = '', debut = null, choisi = null, apercu = '', porteeLampe = 4, couleurLampe = '#ffb060', fxLampe = 'flamme', halo, halos = [], signature = '';
  var dark, traits, panneau, bouton, tmp = {};
  var DECALAGES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  function V() { var b = state.brouillard; return b.vision || (b.vision = { actif: false, murs: [], lampes: [] }); }
  function portee(t) { return t.vision != null ? +t.vision : (t.owner || t.ctrl || (t.dh && t.dh.kind === 'pj') ? 6 : 0); }

  // Polygone visible depuis (x, y), limité à un carré de demi-côté R
  function polygone(x, y, R, murs) {
    var seg = murs.filter(function (m) { return !(m.t !== 'mur' && m.o); }).map(function (m) { return [m.a, m.b]; });
    var c = [[x - R, y - R], [x + R, y - R], [x + R, y + R], [x - R, y + R]];
    for (var i = 0; i < 4; i++) seg.push([c[i], c[(i + 1) % 4]]);
    var angles = [];
    seg.forEach(function (s) { s.forEach(function (p) { var a = Math.atan2(p[1] - y, p[0] - x); angles.push(a - 1e-4, a, a + 1e-4); }); });
    angles.sort(function (a, b) { return a - b; });
    return angles.map(function (a) {
      var dx = Math.cos(a), dy = Math.sin(a), min = R * 2;
      seg.forEach(function (s) {
        var ex = s[1][0] - s[0][0], ey = s[1][1] - s[0][1], d = dx * ey - dy * ex;
        if (!d) return;
        var t = ((s[0][0] - x) * ey - (s[0][1] - y) * ex) / d, u = ((s[0][0] - x) * dy - (s[0][1] - y) * dx) / d;
        if (t > 0 && t < min && u >= -1e-6 && u <= 1 + 1e-6) min = t;
      });
      return [x + dx * min, y + dy * min];
    });
  }
  // Collision : un token ne traverse ni mur ni ouvrant fermé (sauf fantôme)
  window.visionBloque = function (token, x, y) {
    if (token.fantome) return false;
    var a = [token.x, token.y], b = [x, y], marge = state.gridSize * 0.25;
    function cote(p, q, r) { return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); }
    return V().murs.some(function (m) {
      if (m.t !== 'mur' && m.o) return false;
      if (cote(a, b, m.a) * cote(a, b, m.b) <= 0 && cote(m.a, m.b, a) * cote(m.a, m.b, b) < 0) return true;
      var d = distSeg(b, m); return d < marge && d < distSeg(a, m) - 0.01;
    });
  };
  // Halo coloré des lumières ; la flamme ondule, la pulsation respire
  function dessineHalos(k, w, h) {
    var g = halo.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
    var v = V(); if (!v.actif) return;
    g.setTransform(k, 0, 0, k, 0, 0);
    var T = Date.now() / 1000;
    v.lampes.forEach(function (l, i) {
      if (!halos[i]) return;
      var f = 1;
      if (l.fx === 'flamme') f = 1 + 0.06 * Math.sin(T * 7 + i) + 0.04 * Math.sin(T * 17 + i * 3) + 0.03 * Math.random();
      else if (l.fx === 'pulsation') f = 1 + 0.12 * Math.sin(T * 2 + i);
      var R = l.r * state.gridSize * f, c = l.couleur || '#ffb060';
      var degrade = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, R);
      degrade.addColorStop(0, c + '88'); degrade.addColorStop(0.6, c + '44'); degrade.addColorStop(1, c + '00');
      g.save(); chemin(g, halos[i]); g.clip(); g.fillStyle = degrade; g.beginPath(); g.arc(l.x, l.y, R, 0, 7); g.fill(); g.restore();
    });
    if (dark.actif) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(courant, 0, 0); }
  }
  function chemin(g, p) { g.beginPath(); p.forEach(function (q, i) { g[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); g.closePath(); }
  function toile(nom, w, h, k) {
    var c = tmp[nom] || (tmp[nom] = document.createElement('canvas'));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    var g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, w, h); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#fff';
    return g;
  }
  function voyants() {
    if (window.MODE_JOUEUR) return state.tokens.filter(function (t) { return window.SESSION_MON_ID && (t.owner === window.SESSION_MON_ID || t.ctrl === window.SESSION_MON_ID); });
    return state.tokens.filter(function (t) { return t.id === apercu; });
  }

  // ---- Mémoire d'exploration (côté joueur) : ce qui a été vu reste visible en voilé, sans les créatures ----
  function cleMemoire() { return 'dhVisionMem:' + (window.SESSION_MON_ID || 'x') + ':' + state.mapWidth + 'x' + state.mapHeight + ':' + (mapImage.src || '').length; }
  function chargerMemoire() {
    try {
      var o = JSON.parse(localStorage.getItem(cleMemoire()) || 'null'); memRaz = o ? o.raz : null;
      if (!o || o.raz !== (V().raz || 0)) { memRaz = V().raz || 0; return; }
      var img = new Image(); img.onload = function () { memoire.getContext('2d').drawImage(img, 0, 0, memoire.width, memoire.height); signature = ''; }; img.src = o.data;
    } catch (e) { memRaz = V().raz || 0; }
  }
  function sauverMemoire() {
    if (!memChange || Date.now() - memDernier < 5000) return;
    memChange = false; memDernier = Date.now();
    try { localStorage.setItem(cleMemoire(), JSON.stringify({ raz: V().raz || 0, data: memoire.toDataURL() })); } catch (e) {}
  }
  function obscurite(k, w, h) {
    var actif = obscuriteBrute(k, w, h);
    var cg = courant.getContext('2d', { willReadFrequently: true });
    cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, w, h); cg.drawImage(dark, 0, 0);
    if (actif && window.MODE_JOUEUR && V().memoire !== false) {
      var g = dark.getContext('2d'); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.55; g.drawImage(memoire, 0, 0); g.globalAlpha = 1;
    }
    return actif;
  }
  function retenir(source) { if (window.MODE_JOUEUR) { memoire.getContext('2d').drawImage(source, 0, 0); memChange = true; } }
  function obscuriteBrute(k, w, h) {
    var S = state.gridSize, v = V();
    var g = dark.getContext('2d', { willReadFrequently: true });
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    var globale = !window.MODE_JOUEUR && !apercu;   // vue d'ensemble du MJ
    if (!v.actif) return false;
    var loin = Math.max(state.mapWidth, state.mapHeight) * 2;
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#05060a'; g.fillRect(0, 0, w, h);
    var lumieres = v.lampes.map(function (l) { return { x: l.x, y: l.y, r: l.r }; });
    var percer = function (forme) {
      g.save(); g.setTransform(k, 0, 0, k, 0, 0); g.globalCompositeOperation = 'destination-out'; chemin(g, forme); g.fill(); g.restore();
      if (window.MODE_JOUEUR) { var m = memoire.getContext('2d'); m.save(); m.setTransform(k, 0, 0, k, 0, 0); chemin(m, forme); m.fillStyle = '#fff'; m.fill(); m.restore(); memChange = true; }
    };
    if (v.jour) {
      // Plein jour : aucune limite de portée, seuls les murs et ouvrants fermés arrêtent la vue
      (globale ? state.tokens : voyants()).forEach(function (t) { percer(polygone(t.x, t.y, loin, v.murs)); });
      return true;
    }
    if (globale) {
      // Somme de toutes les lumières et de la vision de chaque token
      var toutes = lumieres.concat(state.tokens.map(function (t) { return { x: t.x, y: t.y, r: portee(t) }; }));
      [[1.25, 0.3], [1, 1]].forEach(function (z) {
        var masque = toile('g', w, h, k);
        toutes.forEach(function (s) {
          if (!(s.r > 0)) return;
          masque.save(); chemin(masque, polygone(s.x, s.y, s.r * S * 1.25, v.murs)); masque.clip();
          masque.beginPath(); masque.arc(s.x, s.y, s.r * S * z[0], 0, 7); masque.fill(); masque.restore();
        });
        g.globalCompositeOperation = 'destination-out'; g.globalAlpha = z[1]; g.drawImage(tmp.g, 0, 0); g.globalAlpha = 1;
      });
      return true;
    }
    voyants().forEach(function (moi) {
      var sources = lumieres.concat([{ x: moi.x, y: moi.y, r: portee(moi) }]);
      state.tokens.forEach(function (t) { if (t !== moi && !t.noir && !t.cache) sources.push({ x: t.x, y: t.y, r: portee(t) }); });
      var penombre = toile('p', w, h, k), claire = toile('c', w, h, k);
      sources.forEach(function (s) {
        if (!(s.r > 0)) return;
        var p = polygone(s.x, s.y, s.r * S * 1.25, v.murs);
        [[penombre, 1.25], [claire, 1]].forEach(function (z) {
          var c = z[0]; c.save(); chemin(c, p); c.clip(); c.beginPath(); c.arc(s.x, s.y, s.r * S * z[1], 0, 7); c.fill(); c.restore();
        });
      });
      // On ne garde que la lumière située dans la ligne de vue du personnage
      var vue = polygone(moi.x, moi.y, loin, v.murs);
      [['p', penombre, 0.3], ['c', claire, 1]].forEach(function (z) {
        z[1].globalCompositeOperation = 'destination-in'; chemin(z[1], vue); z[1].fill();
        retenir(tmp[z[0]]); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = z[2]; g.drawImage(tmp[z[0]], 0, 0); g.globalAlpha = 1;
      });
    });
    return true;
  }

  // Brouillard épais : bords fondus puis volutes, uniquement là où il fait sombre
  var tampon = document.createElement('canvas'), volutes = null;
  function textureVolutes() {
    var c = document.createElement('canvas'); c.width = c.height = 512;
    var g = c.getContext('2d');
    for (var i = 0; i < 90; i++) {
      var x = Math.random() * 512, y = Math.random() * 512, r = 30 + Math.random() * 80;
      var teinte = i % 2 ? '125,135,160' : '0,0,0';
      // Recopié sur les bords voisins pour que le motif se répète sans couture
      [-512, 0, 512].forEach(function (dx) { [-512, 0, 512].forEach(function (dy) {
        var d = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        d.addColorStop(0, 'rgba(' + teinte + ',0.16)'); d.addColorStop(1, 'rgba(' + teinte + ',0)');
        g.fillStyle = d; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      }); });
    }
    return c;
  }
  function brouillard(w, h, cellule) {
    var g = dark.getContext('2d'), flou = Math.max(6, Math.round(cellule * 0.45)), m = flou * 2;
    // Marge sombre autour de l'image : le flou ne doit pas éclaircir les bords de la carte
    tampon.width = w + 2 * m; tampon.height = h + 2 * m;
    var t = tampon.getContext('2d');
    t.fillStyle = '#05060a'; t.fillRect(0, 0, tampon.width, tampon.height); t.clearRect(m, m, w, h); t.drawImage(dark, m, m);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h); g.filter = 'blur(' + flou + 'px)'; g.drawImage(tampon, -m, -m); g.filter = 'none';
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = g.createPattern(volutes || (volutes = textureVolutes()), 'repeat'); g.fillRect(0, 0, w, h);
    g.restore();
  }

  function dessine() {
    var w0 = state.mapWidth, h0 = state.mapHeight; if (!w0 || !h0) return;
    if (!dark || !dark.isConnected) {
      dark = document.createElement('canvas'); halo = document.createElement('canvas'); traits = document.createElement('canvas');
      [[dark, 39], [halo, 39], [traits, 41]].forEach(function (z) {
        z[0].style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:' + z[1] + ';width:' + w0 + 'px;height:' + h0 + 'px';
        mapWrapper.appendChild(z[0]);
      });
      signature = '';
    }
    [dark, halo, traits].forEach(function (c) { c.style.width = w0 + 'px'; c.style.height = h0 + 'px'; });
    var v = V();
    var sig = JSON.stringify([v, state.systeme, state.scale, survol, apercu, mode, debut, choisi && choisi.id, w0, h0, state.gridSize,
      state.tokens.map(function (t) { return [t.id, t.x, t.y, t.vision, t.noir, t.cache, t.owner, t.ctrl]; })]);
    var change = sig !== signature; signature = sig;
    var k = Math.min(1, 2048 / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k);
    if (change) {
      if (dark.width !== w || dark.height !== h || !memoire) {
        dark.width = halo.width = traits.width = w; dark.height = halo.height = traits.height = h;
        memoire = document.createElement('canvas'); courant = document.createElement('canvas'); memoire.width = courant.width = w; memoire.height = courant.height = h;
        if (window.MODE_JOUEUR) chargerMemoire();
      }
      if (window.MODE_JOUEUR && memRaz !== (v.raz || 0)) { memoire.getContext('2d').clearRect(0, 0, w, h); memRaz = v.raz || 0; memChange = true; }
      dark.actif = obscurite(k, w, h);
      if (dark.actif) brouillard(w, h, state.gridSize * k);
      // Chez le MJ le voile reste transparent, pour garder toute la carte lisible
      dark.style.opacity = window.MODE_JOUEUR || apercu ? 1 : 0.55;
      halos = v.lampes.map(function (l) { return polygone(l.x, l.y, l.r * state.gridSize * 1.3, v.murs); });
      var g = traits.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(k, 0, 0, k, 0, 0);
      var joueur = window.MODE_JOUEUR || !!apercu;
      traits.style.zIndex = joueur ? 39 : 41;   // chez le joueur, le brouillard manuel reste par-dessus
      if (joueur) {
        if (dark.actif) v.murs.forEach(function (m) { if (m.t !== 'mur' && eclaire(m, k, w, h)) ouvrant(g, m); });
      } else if (mode || v.actif) {
        v.murs.forEach(function (m) { if (m.t === 'mur') { g.lineCap = 'round'; ligne(g, m.a, m.b, '#ff5a5a', 5); } else ouvrant(g, m); });
        if (v.spawn) {
          g.strokeStyle = '#05ffa1'; g.lineWidth = 4; g.beginPath(); g.arc(v.spawn.x, v.spawn.y, 16, 0, 7); g.moveTo(v.spawn.x - 24, v.spawn.y); g.lineTo(v.spawn.x + 24, v.spawn.y); g.moveTo(v.spawn.x, v.spawn.y - 24); g.lineTo(v.spawn.x, v.spawn.y + 24); g.stroke();
        }
        g.fillStyle = '#ffe28a';
        v.lampes.forEach(function (l) { g.beginPath(); g.arc(l.x, l.y, 9, 0, 7); g.fill(); });
        if (mode === 'mur' || mode === 'porte' || mode === 'fenetre') {
          v.murs.forEach(function (m) { [m.a, m.b].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 5, 0, 7); g.fill(); }); });
          if (survol) {
            if (debut) ligne(g, debut, survol, '#ffffff', 2, [8, 6]);
            g.strokeStyle = '#05ffa1'; g.lineWidth = 3; g.beginPath(); g.arc(survol[0], survol[1], rayon * 0.6, 0, 7); g.stroke();
          }
        }
      }
    }
    sauverMemoire();
    dessineHalos(k, w, h);
    // Les tokens hors de vue sont masqués (réappliqué à chaque passage : les tokens sont redessinés par la carte)
    var d = courant.getContext('2d', { willReadFrequently: true }), miens = voyants().map(function (t) { return t.id; });
    mapWrapper.querySelectorAll('.token').forEach(function (el) {
      var t = state.tokens.find(function (x) { return x.id === el.dataset.id; }); if (!t) return;
      var cache = dark.actif && (window.MODE_JOUEUR || apercu) && miens.indexOf(t.id) < 0 && d.getImageData(Math.max(0, Math.min(w - 1, t.x * k)), Math.max(0, Math.min(h - 1, t.y * k)), 1, 1).data[3] > 230;
      if (cache) { el.style.visibility = 'hidden'; el.dataset.vh = 1; }
      else if (el.dataset.vh) { el.style.visibility = ''; delete el.dataset.vh; }
    });
  }

  function distSeg(p, m) {
    var ex = m.b[0] - m.a[0], ey = m.b[1] - m.a[1], u = Math.max(0, Math.min(1, ((p[0] - m.a[0]) * ex + (p[1] - m.a[1]) * ey) / (ex * ex + ey * ey || 1)));
    return Math.hypot(p[0] - m.a[0] - u * ex, p[1] - m.a[1] - u * ey);
  }
  // Rayon d'accroche constant à l'écran, quel que soit le zoom
  var rayon = 18, survol = null;
  function accroche(p) {
    var r = null, min = rayon;
    V().murs.forEach(function (m) { [m.a, m.b].forEach(function (q) { var d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < min) { min = d; r = q.slice(); } }); });
    if (r) return r;
    min = rayon * 0.7;
    V().murs.forEach(function (m) { var d = distSeg(p, m); if (d < min) { min = d; r = projete(p, m); } });
    return r || p;
  }
  function projete(p, m) {
    var ex = m.b[0] - m.a[0], ey = m.b[1] - m.a[1], u = Math.max(0, Math.min(1, ((p[0] - m.a[0]) * ex + (p[1] - m.a[1]) * ey) / (ex * ex + ey * ey || 1)));
    return [m.a[0] + u * ex, m.a[1] + u * ey];
  }
  // Une porte ou une fenêtre posée sur un mur découpe ce mur, pour qu'elle puisse vraiment s'ouvrir
  function decoupe(a, b) {
    var v = V();
    var i = v.murs.findIndex(function (m) { return m.t === 'mur' && distSeg(a, m) < 2 && distSeg(b, m) < 2; });
    if (i < 0) return;
    var m = v.murs[i], da = Math.hypot(a[0] - m.a[0], a[1] - m.a[1]), db = Math.hypot(b[0] - m.a[0], b[1] - m.a[1]);
    var restes = [[m.a, da < db ? a : b], [da < db ? b : a, m.b]].filter(function (s) { return Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) > 2; });
    v.murs.splice.apply(v.murs, [i, 1].concat(restes.map(function (s) { return { a: s[0], b: s[1], t: 'mur', o: false }; })));
  }

  function ligne(g, a, b, couleur, largeur, tirets) {
    g.strokeStyle = couleur; g.lineWidth = largeur; g.setLineDash(tirets || []); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]);
  }
  // Porte : panneau de bois (pivoté si ouverte). Fenêtre : vitre bleue (volets fermés ou en pointillés).
  function ouvrant(g, m) {
    var a = m.a, b = m.b;
    g.lineCap = 'butt';
    if (m.t === 'porte') {
      if (m.o) { ligne(g, a, b, '#ffd27a', 2, [6, 8]); b = [a[0] - (m.b[1] - a[1]), a[1] + (m.b[0] - a[0])]; }
      ligne(g, a, b, '#ffd27a', 12); ligne(g, a, b, '#8a5a24', 7);
    } else {
      ligne(g, a, b, '#bdf0ff', 11); ligne(g, a, b, m.o ? '#14162b' : '#2b8fc4', 6); ligne(g, a, b, '#bdf0ff', 2, m.o ? [5, 9] : []);
    }
    g.fillStyle = '#fff';
    [m.a, m.b].forEach(function (p) { g.fillRect(p[0] - 4, p[1] - 4, 8, 8); });
  }
  // Un ouvrant est montré au joueur dès qu'un point situé d'un côté ou de l'autre est éclairé
  function eclaire(m, k, w, h) {
    var d = dark.getContext('2d'), dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], n = Math.hypot(dx, dy) || 1;
    return [0.1, 0.3, 0.5, 0.7, 0.9].some(function (u) {
      return [-8, 8].some(function (e) {
        var x = (m.a[0] + u * dx - e * dy / n) * k, y = (m.a[1] + u * dy + e * dx / n) * k;
        return x >= 0 && y >= 0 && x < w && y < h && d.getImageData(x, y, 1, 1).data[3] < 240;
      });
    });
  }

  function clic(p) {
    var v = V();
    if (mode === 'mur' || mode === 'porte' || mode === 'fenetre') {
      var q = accroche(p);
      if (!debut) debut = q;
      else if (Math.hypot(q[0] - debut[0], q[1] - debut[1]) > 3) { if (mode !== 'mur') decoupe(debut, q); v.murs.push({ a: debut, b: q, t: mode, o: false }); debut = mode === 'mur' ? q : null; }
    } else if (mode === 'lampe') {
      var neuve = { x: p[0], y: p[1], r: porteeLampe, couleur: couleurLampe, fx: fxLampe };
      var j = v.lampes.findIndex(function (x) { return Math.hypot(x.x - p[0], x.y - p[1]) < 15; });
      if (j >= 0) { neuve.x = v.lampes[j].x; neuve.y = v.lampes[j].y; v.lampes[j] = neuve; } else v.lampes.push(neuve);
    }
    else if (mode === 'ouvrir') {
      var o = v.murs.filter(function (m) { return m.t !== 'mur' && distSeg(p, m) < 20; })[0]; if (o) o.o = !o.o;
    } else if (mode === 'effacer') {
      var l = v.lampes.findIndex(function (x) { return Math.hypot(x.x - p[0], x.y - p[1]) < 15; });
      if (l >= 0) v.lampes.splice(l, 1);
      else { var i = v.murs.findIndex(function (m) { return distSeg(p, m) < 12; }); if (i >= 0) v.murs.splice(i, 1); }
    } else if (mode === 'apparition') { v.spawn = { x: p[0], y: p[1] };
    } else if (mode === 'token') {
      choisi = state.tokens.filter(function (t) { return Math.hypot(t.x - p[0], t.y - p[1]) < state.gridSize * 0.7; })[0] || null;
      menu();
    }
    saveToStorage();
  }

  function el(tag, texte, parent) { var e = document.createElement(tag); if (texte) e.textContent = texte; (parent || panneau).appendChild(e); return e; }
  // Équivalent réel d'une portée : 1,5 m par case en D&D 5e, sinon l'échelle choisie pour la carte
  function distance(n) {
    function fr(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
    if (state.systeme === 'dnd5') return '= ' + fr(n * 1.5) + ' m';
    var e = state.scale;
    return e && e.pixelsPerUnit > 0 ? '= ' + fr(n * state.gridSize / e.pixelsPerUnit) + ' ' + (e.unitName || 'm') : '';
  }
  function menu() {
    panneau.textContent = '';
    var v = V();
    el('button', v.actif ? 'Vision : activée' : 'Vision : désactivée').onclick = function () { v.actif = !v.actif; saveToStorage(); menu(); };
    el('button', v.memoire === false ? 'Exploration : non mémorisée' : 'Exploration : mémorisée').onclick = function () { v.memoire = v.memoire === false; saveToStorage(); menu(); };
    el('button', 'Effacer l’exploration des joueurs').onclick = function () { v.raz = (v.raz || 0) + 1; saveToStorage(); };
    el('button', v.jour ? 'Ambiance : plein jour' : 'Ambiance : nuit').onclick = function () { v.jour = !v.jour; saveToStorage(); menu(); };
    [['apparition', 'Point d’apparition'], ['mur', 'Mur'], ['porte', 'Porte'], ['fenetre', 'Fenêtre'], ['ouvrir', 'Ouvrir / fermer'], ['lampe', 'Lumière'], ['token', 'Régler un token'], ['effacer', 'Effacer']].forEach(function (m) {
      var b = el('button', m[1]); if (mode === m[0]) b.className = 'on';
      b.onclick = function () { mode = mode === m[0] ? '' : m[0]; debut = choisi = null; apercu = ''; menu(); };
    });
    function nombre(titre, valeur, fn) {
      var l = el('label', titre + ' '), i = el('input', '', l); i.type = 'number'; i.min = 0; i.step = 1; i.value = valeur; i.style.width = '60px';
      var m = el('span', ' ' + distance(valeur), l);
      i.oninput = function () { m.textContent = ' ' + distance(Math.max(0, +i.value || 0)); };
      i.onchange = function () { fn(Math.max(0, +i.value || 0)); saveToStorage(); };
    }
    if (mode === 'lampe') {
      nombre('Portée (cases)', porteeLampe, function (n) { porteeLampe = n; });
      var lc = el('label', 'Couleur '), ic = el('input', '', lc); ic.type = 'color'; ic.value = couleurLampe; ic.onchange = function () { couleurLampe = ic.value; };
      var fx = el('select');
      [['fixe', 'Fixe'], ['flamme', 'Flamme'], ['pulsation', 'Pulsation magique']].forEach(function (o) { el('option', o[1], fx).value = o[0]; });
      fx.value = fxLampe; fx.onchange = function () { fxLampe = fx.value; };
      el('span', 'Cliquer une lumière la modifie.');
    }
    if (mode === 'token') {
      if (!choisi) el('span', 'Cliquez sur un token.');
      else {
        var t = choisi;
        nombre(t.name + ' : vue claire (cases)', portee(t), function (n) { t.vision = n; });
        var l = el('label', 'Vision dans le noir (n’éclaire pas) '), c = el('input', '', l); c.type = 'checkbox'; c.checked = !!t.noir;
        c.onchange = function () { t.noir = c.checked; saveToStorage(); };
        var lf = el('label', 'Fantôme (traverse les murs) '), cf = el('input', '', lf); cf.type = 'checkbox'; cf.checked = !!t.fantome;
        cf.onchange = function () { t.fantome = cf.checked; saveToStorage(); };
      }
    }
    if (v.spawn) el('button', 'Replacer les joueurs au point').onclick = function () {
      var i = 0; state.tokens.forEach(function (t) { if (t.owner) { var o = DECALAGES[i++ % 9]; t.x = v.spawn.x + o[0] * state.gridSize; t.y = v.spawn.y + o[1] * state.gridSize; } });
      saveToStorage(); if (window.renderTokens) renderTokens();
    };
    var s = el('select'); el('option', 'Vue MJ', s).value = '';
    state.tokens.forEach(function (t) { el('option', 'Voir comme ' + t.name, s).value = t.id; });
    s.value = apercu; s.onchange = function () { apercu = s.value; mode = ''; debut = null; menu(); };
  }

  function dansCarte(e) { return mapWrapper.parentElement.contains(e.target); }
  function point(e) {
    var p = screenToMap(e.clientX, e.clientY);
    rayon = Math.abs(screenToMap(e.clientX + 18, e.clientY).x - p.x);
    return [p.x, p.y];
  }
  window.addEventListener('mousemove', function (e) {
    survol = (mode === 'mur' || mode === 'porte' || mode === 'fenetre') && dansCarte(e) ? accroche(point(e)) : null;
  });
  window.addEventListener('mousedown', function (e) {
    if (!mode || e.button !== 0 || !dansCarte(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    clic(point(e));
  }, true);
  window.addEventListener('contextmenu', function (e) { if (mode && dansCarte(e)) { e.preventDefault(); e.stopImmediatePropagation(); debut = null; } }, true);
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape') debut = null; });

  setInterval(function () {
    if (!bouton) {
      bouton = document.createElement('button'); bouton.textContent = 'Vision'; bouton.id = 'visionBtn';
      var style = document.createElement('style');
      style.textContent = '#visionBtn,#visionPanel button,#visionPanel select,#visionPanel input{font-family:var(--font-body);font-size:.78rem;color:var(--text);background:var(--bg);border:1px solid var(--border);border-radius:5px;padding:.35rem .7rem;cursor:pointer}' +
        '#visionBtn{position:fixed;right:12px;bottom:4.2rem;z-index:5500;background:var(--bg-light);border-color:var(--accent);color:var(--accent);text-transform:uppercase;letter-spacing:.08em;box-shadow:var(--glow-cyan)}' +
        '#visionPanel{position:fixed;right:12px;bottom:6.8rem;z-index:5500;flex-direction:column;gap:.4rem;padding:.6rem;background:var(--bg-light);color:var(--text);border:1px solid var(--accent);border-radius:8px;font:.78rem var(--font-body);max-height:70vh;overflow:auto}' +
        '#visionPanel button:hover,#visionPanel button.on,#visionBtn:hover{border-color:var(--accent);color:var(--accent);box-shadow:var(--glow-cyan)}';
      document.head.appendChild(style);
      panneau = document.createElement('div'); panneau.id = 'visionPanel'; panneau.style.display = 'none';
      bouton.onclick = function () {
        var ouvre = panneau.style.display === 'none'; panneau.style.display = ouvre ? 'flex' : 'none';
        if (ouvre) menu(); else { mode = ''; debut = null; apercu = ''; }
      };
      document.body.append(bouton, panneau);
    }
    bouton.hidden = !!window.MODE_JOUEUR; if (window.MODE_JOUEUR) { panneau.style.display = 'none'; mode = ''; }
    dessine();
  }, 90);
})();
