// Carte D&D : détails de fiche (DD, attaque, sauvegardes, compétences, armes),
// panneau du joueur (sa fiche puis les tokens confiés) et lanceur de dés partagé.
(function () {
  'use strict';
  var CARACS = [['for', 'FOR', 'str'], ['dex', 'DEX', 'dex'], ['con', 'CON', 'con'], ['int', 'INT', 'int'], ['sag', 'SAG', 'wis'], ['cha', 'CHA', 'cha']];
  var COMPS = { acrobatics: ['Acrobaties', 'dex'], arcana: ['Arcanes', 'int'], athletics: ['Athlétisme', 'str'], stealth: ['Discrétion', 'dex'], 'animal-handling': ['Dressage', 'wis'], 'sleight-of-hand': ['Escamotage', 'dex'], history: ['Histoire', 'int'], intimidation: ['Intimidation', 'cha'], insight: ['Intuition', 'wis'], investigation: ['Investigation', 'int'], medicine: ['Médecine', 'wis'], nature: ['Nature', 'int'], perception: ['Perception', 'wis'], persuasion: ['Persuasion', 'cha'], religion: ['Religion', 'int'], performance: ['Représentation', 'cha'], survival: ['Survie', 'wis'], deception: ['Tromperie', 'cha'] };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var sg = function (n) { n = Math.round(+n || 0); return (n >= 0 ? '+' : '') + n; };
  var de = function (f) { return 1 + Math.floor(Math.random() * f); };

  // ---------- monstres : sauvegardes et compétences calculées depuis la fiche ----------
  window.dndExtrasMonstre = function (m) {
    var ab = m.abilities || {}, fp = String(m.cr || '0').split('/'), n = fp[1] ? fp[0] / fp[1] : +fp[0] || 0;
    var bm = 2 + Math.floor((Math.max(1, n) - 1) / 4);
    var mod = function (k) { return Math.floor(((parseInt(ab[k], 10) || 10) - 10) / 2); };
    var o = {};
    if (m.abilities) {
      o.sv = CARACS.map(function (c) { return { n: c[1], v: mod(c[2]) + (m.saves && m.saves[c[2]] ? bm : 0) }; });
      o.comp = Object.keys(COMPS).map(function (k) { var p = +(m.skills && m.skills[k]) || 0; return { n: COMPS[k][0], v: mod(COMPS[k][1]) + p * bm, m: p }; });
    }
    var txt = ['abilitiesText', 'actionsText', 'bonusActionsText', 'reactionsText', 'legendaryText'].map(function (k) { return typeof m[k] === 'string' ? m[k] : ''; }).filter(Boolean).join('\n\n');
    if (txt) o.texte = txt.replace(/[*_]+/g, '').slice(0, 6000);
    return o;
  };

  // ---------- HTML commun (hôte et joueur) ----------
  var ouverts = {};
  function bloc(cle, titre, contenu) { return '<details data-bloc="' + cle + '"' + (ouverts[cle] ? ' open' : '') + '><summary>' + titre + '</summary>' + contenu + '</details>'; }
  function bouton(nom, v, affiche) { return '<button type="button" class="dj-jet" data-jet="' + esc(nom) + '" data-bonus="' + (+v || 0) + '">' + (affiche || esc(nom) + ' <b>' + sg(v) + '</b>') + '</button>'; }
  window.dndDetails = function (d) {
    var h = '';
    if (d.dd != null) h += '<div class="dj-sorts"><span>DD de sauvegarde des sorts <b>' + (+d.dd) + '</b></span>' + bouton('Attaque avec un sort', d.att, "Bonus d'attaque avec un sort <b>" + sg(d.att) + '</b>') + '</div>';
    if (d.armes && d.armes.length) h += bloc('armes', 'Armes', d.armes.map(function (a) {
      return '<div class="dj-arme">' + bouton('Attaque : ' + a.n, a.t, esc(a.n) + ' <b>' + sg(a.t) + '</b>') + (a.d ? '<button type="button" class="dj-jet" data-degats="' + esc(a.d) + '" data-nom="' + esc(a.n) + '">' + esc(a.d) + '</button>' : '') + '</div>';
    }).join(''));
    if (d.sv) h += bloc('sv', 'Sauvegardes', '<div class="dj-grille">' + d.sv.map(function (s) { return bouton('Sauvegarde ' + s.n, s.v, (s.m ? '● ' : '') + esc(s.n) + ' <b>' + sg(s.v) + '</b>'); }).join('') + '</div>');
    if (d.comp) h += bloc('comp', 'Compétences', '<div class="dj-grille">' + d.comp.map(function (s) { return bouton(s.n, s.v, (s.m > 1 ? '◆ ' : s.m ? '● ' : '') + esc(s.n) + ' <b>' + sg(s.v) + '</b>'); }).join('') + '</div>');
    if (d.texte) h += bloc('texte', 'Capacités et actions', '<div class="dj-texte">' + esc(d.texte) + '</div>');
    return h ? '<div class="dj-details">' + h + '</div>' : '';
  };
  document.addEventListener('toggle', function (e) { var b = e.target.getAttribute && e.target.getAttribute('data-bloc'); if (b) ouverts[b] = e.target.open; }, true);

  // ---------- journal des jets, partagé par la session ----------
  var journal = [], mode = 'normal';
  try { journal = JSON.parse(sessionStorage.getItem('dnd-jets')) || []; } catch (e) {}
  function afficher(ligne) {
    journal.unshift(String(ligne).slice(0, 200)); journal = journal.slice(0, 10);
    dessinerJournal();
    var l = document.getElementById('djLanceur'); if (l) l.classList.add('ouvert');
  }
  function dessinerJournal() {
    try { sessionStorage.setItem('dnd-jets', JSON.stringify(journal)); } catch (e) {}
    var z = document.getElementById('djJournal'); if (!z) return;
    z.textContent = journal.length ? '' : 'Aucun jet pour le moment.';
    journal.forEach(function (l) { var p = document.createElement('p'); p.textContent = l; z.appendChild(p); });
  }
  window.DND_HISTORIQUE = function () { return journal; };
  // À la connexion, le joueur reprend l'historique de la table
  window.DND_HISTORIQUE_RECU = function (liste) { if (Array.isArray(liste)) { journal = liste.slice(0, 10).map(String); dessinerJournal(); } };
  window.DND_JET_RECU = afficher;
  function publier(ligne) {
    if (window.DND_JET_ENVOI) window.DND_JET_ENVOI(ligne); // session : le MJ redistribue à tous
    else afficher(ligne);
  }
  function lancer(nb, faces, bonus, nom) {
    var t = [], total, detail, note = '';
    if (faces === 20 && nb === 1) {
      var a = de(20), b = mode === 'normal' ? null : de(20);
      var r = b == null ? a : (mode === 'avantage' ? Math.max(a, b) : Math.min(a, b));
      detail = b == null ? 'd20 ' + a : 'd20 ' + a + ' et ' + b + ', ' + mode + ' → ' + r;
      total = r + bonus;
      note = r === 20 ? ' · 20 naturel !' : r === 1 ? ' · 1 naturel' : '';
    } else {
      for (var i = 0; i < nb; i++) t.push(de(faces));
      total = t.reduce(function (s, v) { return s + v; }, bonus);
      detail = nb + 'd' + faces + ' [' + t.join(', ') + ']';
    }
    publier((nom ? nom + ' : ' : '') + detail + (bonus ? ' ' + sg(bonus) : '') + ' = ' + total + note);
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.dj-jet'); if (!b) return;
    var carte = b.closest('[data-qui]'), qui = carte ? carte.getAttribute('data-qui') : ((typeof dndTokenSel === 'function' && dndTokenSel()) || {}).name;
    var pre = qui ? qui + ', ' : '';
    if (b.dataset.degats !== undefined) {
      var total = dndJetExpr(b.dataset.degats);
      publier(pre + 'dégâts ' + b.dataset.nom + ' (' + b.dataset.degats + ')' + (total == null ? '' : ' = ' + total));
    } else lancer(1, 20, +b.dataset.bonus, pre + b.dataset.jet);
  });

  // ---------- panneau du joueur ----------
  var dernierPv = null;
  function majSaFiche(d) {
    var cle = d.pv + '/' + (d.pvTemp || 0);
    if (dernierPv !== null && cle !== dernierPv) {
      try {
        localStorage.setItem('dnd-carte-pv', JSON.stringify({ nom: d.nom, pv: d.pv, pvTemp: d.pvTemp || 0, ts: Date.now() }));
        var r = JSON.parse(localStorage.getItem('dnd-fiche-resume-v1'));
        if (r && r.nom === d.nom) { r.pv = d.pv; r.pvTemp = d.pvTemp || 0; localStorage.setItem('dnd-fiche-resume-v1', JSON.stringify(r)); }
      } catch (e) {}
    }
    dernierPv = cle;
  }
  function carteToken(t, confie) {
    var d = t.dnd, h = '<div class="dj-carte" data-id="' + esc(t.id) + '" data-qui="' + esc(t.name) + '"><h4>' + esc(t.name) + (confie ? ' <small>token confié</small>' : '') + '</h4>';
    if (!d) return h + '<p>Aucune fiche liée à ce token.</p></div>';
    h += dndBarreHtml(d);
    h += '<div class="dj-stats"><span>CA <b>' + (d.ca == null ? '-' : +d.ca) + '</b></span><span>Vitesse <b>' + dndCases(d.vitesse) + ' cases</b></span><span>Init. <b>' + sg(d.init) + '</b></span></div>';
    h += '<div class="dj-pv"><input type="number" min="0" value="1" class="dj-montant" aria-label="Montant"><button type="button" data-dj="degats">Dégâts</button><button type="button" data-dj="soin">Soins</button><button type="button" data-dj="temp">PV temp.</button></div>';
    h += '<div class="dj-pv"><button type="button" data-dj="init">Lancer l\'initiative' + (t.ini ? ' (' + (+t.ini.v) + ')' : '') + '</button></div>';
    return h + dndDetails(d) + '</div>';
  }
  var derniereSig = '';
  window.DND_PANNEAU = function (panneau, monId) {
    var miens = state.tokens.filter(function (t) { return monId && t.owner === monId; });
    var confies = state.tokens.filter(function (t) { return monId && t.ctrl === monId && t.owner !== monId; });
    var tous = miens.concat(confies);
    panneau.classList.add('dj-panneau');
    panneau.style.display = tous.length ? '' : 'none';
    if (miens[0] && miens[0].dnd) majSaFiche(miens[0].dnd);
    var sig = JSON.stringify(tous.map(function (t) { return [t.id, t.name, t.dnd, t.ini && t.ini.v]; }));
    if (sig === derniereSig && panneau.querySelector('.dj-carte')) return;
    derniereSig = sig;
    var y = panneau.scrollTop;
    panneau.innerHTML = miens.map(function (t) { return carteToken(t, false); }).join('') + confies.map(function (t) { return carteToken(t, true); }).join('');
    panneau.scrollTop = y;
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-dj]'); if (!b) return;
    var carte = b.closest('.dj-carte'), n = Math.max(0, Math.round(+(carte.querySelector('.dj-montant') || {}).value || 0));
    if (window.DND_ACTION) window.DND_ACTION({ id: carte.getAttribute('data-id'), act: b.dataset.dj, n: n });
  });

  // Chez le MJ : applique la demande d'un joueur sur un token qui est le sien ou qui lui est confié
  window.DND_APPLIQUER = function (pid, m) {
    var t = state.tokens.find(function (x) { return x.id === m.id && (x.owner === pid || x.ctrl === pid); });
    if (!t || !t.dnd) return;
    var d = t.dnd, n = Math.max(0, Math.min(9999, Math.round(+m.n || 0)));
    if (m.act === 'degats') { var a = Math.min(d.pvTemp || 0, n); d.pvTemp = (d.pvTemp || 0) - a; d.pv = Math.max(0, d.pv - (n - a)); }
    else if (m.act === 'soin') d.pv = Math.min(d.pvMax, d.pv + n);
    else if (m.act === 'temp') d.pvTemp = n;
    else if (m.act === 'init') { iniLancer(t); if (window.DND_JET_ENVOI) window.DND_JET_ENVOI(t.name + ', initiative = ' + t.ini.v); }
    else return;
    dndMajToken(t);
  };

  // ---------- lanceur de dés ----------
  var st = document.createElement('style');
  st.textContent = '#djLanceur{display:none;position:fixed;right:12px;bottom:120px;z-index:70;font-size:.8rem}body.sys-dnd5 #djLanceur{display:block}' +
    '#djOuvrir,#djCorps,.dj-panneau button,.dj-jet{font:inherit}#djOuvrir{float:right}' +
    '#djCorps{display:none;clear:both;width:270px;max-height:60vh;overflow:auto;padding:.6rem;border-radius:12px;border:1px solid var(--border);background:rgba(10,12,24,.95);color:var(--text)}#djLanceur.ouvert #djCorps{display:block}' +
    '#djCorps input,#djCorps select,.dj-montant{width:60px;background:#111426;color:var(--text);border:1px solid var(--border);border-radius:6px;padding:.25rem}#djCorps select{width:auto}' +
    '#djLanceur button,.dj-panneau button,.dj-jet{background:#171b33;color:var(--text);border:1px solid var(--border);border-radius:6px;padding:.3rem .5rem;cursor:pointer}' +
    '#djCorps .dj-grille{grid-template-columns:repeat(4,1fr)}#djCorps button[data-faces="20"]{border-color:#00f0ff}#djCorps .dj-ligne{display:flex;gap:.4rem;align-items:center;margin-bottom:.5rem}' +
    '#djJournal p{margin:.25rem 0;border-top:1px solid var(--border);padding-top:.25rem}#djJournal p:first-child{font-weight:700;font-size:.9rem}' +
    '.sess-fiche.dj-panneau{width:310px;max-height:72vh}.dj-carte+.dj-carte{border-top:2px solid var(--border);margin-top:.7rem;padding-top:.5rem}.dj-carte h4{margin:0 0 .3rem}.dj-panneau .dnd-pvbar{box-sizing:border-box;width:100%}' +
    '.dj-stats,.dj-pv,.dj-sorts{display:flex;flex-wrap:wrap;gap:.4rem;margin:.35rem 0;align-items:center}.dj-grille{display:grid;grid-template-columns:1fr 1fr;gap:.25rem;margin:.3rem 0}' +
    '.dj-arme{display:flex;gap:.3rem;margin:.25rem 0}.dj-arme button:first-child{flex:1;text-align:left}.dj-details summary{cursor:pointer;margin:.3rem 0}.dj-texte{white-space:pre-wrap;max-height:220px;overflow:auto}';
  document.head.appendChild(st);
  var z = document.createElement('div'); z.id = 'djLanceur';
  z.innerHTML = '<button type="button" id="djOuvrir">Piste à dés</button><div id="djCorps">' +
    '<div class="dj-ligne"><label>Nombre <input type="number" id="djNb" min="1" max="30" value="1"></label><label>Modif. <input type="number" id="djMod" value="0"></label></div>' +
    '<div class="dj-ligne"><label>d20 <select id="djMode"><option value="normal">Normal</option><option value="avantage">Avantage</option><option value="désavantage">Désavantage</option></select></label></div>' +
    '<div class="dj-grille">' + [20, 4, 6, 8, 10, 12, 100].map(function (f) { return '<button type="button" data-faces="' + f + '">d' + f + '</button>'; }).join('') + '</div><h4>Historique (10 derniers jets)</h4><div id="djJournal"></div></div>';
  document.body.appendChild(z);
  dessinerJournal();
  z.querySelector('#djOuvrir').onclick = function () { z.classList.toggle('ouvert'); };
  z.querySelector('#djMode').onchange = function (e) { mode = e.target.value; };
  z.addEventListener('click', function (e) {
    var f = e.target.getAttribute('data-faces'); if (!f) return;
    var nb = Math.max(1, Math.min(30, parseInt(z.querySelector('#djNb').value, 10) || 1));
    var qui = window.MODE_JOUEUR ? '' : 'MJ, ';
    lancer(nb, +f, parseInt(z.querySelector('#djMod').value, 10) || 0, qui + 'jet libre');
  });
})();
