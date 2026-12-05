/* Asset/JS/sorts.js - lecture/nettoyage des sorts + fiche de sort + sorts personnalisés (partagé par index.html et Grimoire.html) */
(() => {
  const CLASSES = [
    "Artificier",
    "Barde",
    "Clerc",
    "Druide",
    "Ensorceleur",
    "Guerrier",
    "Magicien",
    "Occultiste",
    "Paladin",
    "Rôdeur",
    "Roublard",
  ];
  const norm = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/œ/gi, "oe")
      .toLowerCase()
      .trim();
  const clean = (s) =>
    String(s || "")
      .replace(/_x[0-9a-f]{4}_/gi, "")
      .replace(/´/g, "’")
      .replace(/[ \t]+/g, " ")
      .trim();
  const RE_HDR_FIELD =
    /^(Temps d.incantation|Portée|Composantes?|Composants|Durée|Classes?)\s*:/i;
  const RE_HDR_LEVEL =
    /^(niveau\s+\d+\b[^.]{0,60}$|.{3,30}\s+de niveau\s+\d+|(?:.{3,30},\s*)?Tour de magie\b)/i;
  const RE_EN_NAME = /^[\[(]\s*[^\])]+\s*[\])]$/;
  const RE_SRC = /^source\s*:\s*(.+)$/i;
  const RE_HIGHER =
    /^(Aux?\s+niveaux?\s+supérieurs?|À\s+plus\s+haut\s+niveau|A\s+plus\s+haut\s+niveau|À\s+des\s+niveaux\s+supérieurs)/i;
  const hasClassName = (s) => CLASSES.some((c) => s.includes(c));

  const prettyName = (n) =>
    n.length > 3 && n === n.toUpperCase() && n !== n.toLowerCase()
      ? n.charAt(0) + n.slice(1).toLowerCase()
      : n;
  function parseLegacy(raw, id) {
    let lines = String(raw.description || "")
      .split("\n")
      .map(clean)
      .filter(Boolean);
    const nameN = norm(raw.nom);
    let nomEn = raw.nom_en || "",
      source = "";
    // en-tête
    let guard = 0;
    while (lines.length && guard++ < 14) {
      const l = lines[0];
      if (
        norm(l) === nameN ||
        RE_HDR_FIELD.test(l) ||
        RE_HDR_LEVEL.test(l) ||
        (RE_EN_NAME.test(l) && l.length < 80)
      ) {
        if (RE_EN_NAME.test(l)) nomEn = l.replace(/^[\[(]\s*|\s*[\])]$/g, "");
        lines.shift();
      } else break;
    }
    // pied de page : source / liste de classes
    guard = 0;
    while (lines.length && guard++ < 4) {
      const l = lines[lines.length - 1];
      let m;
      if ((m = l.match(RE_SRC))) {
        source = m[1].trim();
        lines.pop();
        continue;
      }
      if (/^Sort d['’e]/i.test(l) && l.length < 120) {
        lines.pop();
        continue;
      }
      if (
        l.length < 160 &&
        (m = l.match(/^([^()]*?)\s*\(([^()]+)\)\s*$/)) &&
        hasClassName(m[1]) &&
        !/[.:;]/.test(m[1])
      ) {
        source = source || m[2].trim();
        lines.pop();
        continue;
      }
      if (
        l.length < 120 &&
        hasClassName(l) &&
        /^[\p{L}’'\s\/,-]+$/u.test(l) &&
        l
          .split(/[\/,]/)
          .every((p) =>
            CLASSES.some((c) => norm(p).startsWith(norm(c).slice(0, 5))),
          )
      ) {
        lines.pop();
        continue;
      }
      break;
    }
    if (nomEn)
      nomEn = nomEn
        .toLowerCase()
        .replace(/(^|[\s'’-])\p{L}/gu, (c) => c.toUpperCase());
    // niveaux supérieurs
    let sup = "";
    if (lines.length > 1 && RE_HIGHER.test(lines[lines.length - 1]))
      sup = lines.pop();
    const SRC_ALIAS = {
      "le guide complet de xanathar": "Xanathar’s Guide to Everything",
      "guide complet de xanathar": "Xanathar’s Guide to Everything",
      "les tresors draconiques de fizban": "Fizban’s Treasury of Dragons",
    };
    const source1 = source.replace(/'/g, "’");
    const source2 = SRC_ALIAS[norm(source1)] || source1;

    const ecoleRaw = clean(raw.ecole);
    const base = ecoleRaw.replace(/\s*\(.*$/, "").trim();
    const tags = [...ecoleRaw.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim());
    const rituel = /rituel/i.test(ecoleRaw);
    const duree = clean(raw.duree);
    const comp = clean(raw.composantes);
    const p = comp.indexOf("(");
    const flagsPart = p >= 0 ? comp.slice(0, p) : comp;
    const flags = ["V", "S", "M"].filter((f) =>
      new RegExp("(^|[\\s,])" + f + "([\\s,]|$)").test(flagsPart),
    );
    const materiel =
      p >= 0
        ? comp
            .slice(
              p + 1,
              comp.lastIndexOf(")") > p ? comp.lastIndexOf(")") : undefined,
            )
            .trim()
        : "";
    const lv = raw.niveau;
    const niveau = /^\d+$/.test(String(lv)) ? parseInt(lv, 10) : 99;
    return {
      id,
      nom: prettyName(clean(raw.nom)),
      nomEn,
      niveau,
      niveauLabel:
        niveau === 0
          ? "Tour de magie"
          : niveau === 99
            ? "Spéciale"
            : "Niveau " + niveau,
      ecole: base,
      ecoleFull: ecoleRaw,
      tags,
      rituel,
      concentration: /^concentration/i.test(duree),
      temps: clean(raw.temps_incantation),
      portee: clean(raw.portee),
      duree,
      composantes: comp,
      flags,
      materiel,
      classes: (raw.classes || []).slice(),
      texte: lines,
      sup,
      source: source2 || raw.source || "",
      perso: !!raw.perso,
      uid: raw.uid || "",
      raw,
      _s: norm(raw.nom + " " + nomEn),
      _t: norm(lines.join(" ")),
    };
  }

  /* Format actuel de grimoire_dnd.json (nettoyé par outils/nettoyer_grimoire.js) : champs déjà structurés, aucune analyse de texte.
   niveau = 0 à 9, ou null avec special:true ; texte = tableau de paragraphes. */
  function parseSpell(raw, id) {
    if (!Array.isArray(raw.texte)) return parseLegacy(raw, id); // ancien format : sorts personnalisés et anciens imports
    const niveau =
      raw.niveau === null || raw.niveau === undefined ? 99 : +raw.niveau;
    const tags = (raw.tags || []).slice();
    const ecole = raw.ecole || "";
    const ecoleFull =
      ecole +
      [raw.rituel ? "rituel" : "", ...tags]
        .filter(Boolean)
        .map((t) => " (" + t + ")")
        .join("");
    const nomEn = raw.nom_en || "";
    return {
      id,
      nom: raw.nom,
      nomEn,
      niveau,
      niveauLabel:
        niveau === 0
          ? "Tour de magie"
          : niveau === 99
            ? "Spéciale"
            : "Niveau " + niveau,
      ecole,
      ecoleFull,
      tags,
      rituel: !!raw.rituel,
      concentration: !!raw.concentration,
      temps: raw.temps_incantation || "",
      portee: raw.portee || "",
      duree: raw.duree || "",
      composantes: raw.composantes || "",
      flags: (raw.flags || []).slice(),
      materiel: raw.materiel || "",
      classes: (raw.classes || []).slice(),
      texte: raw.texte.slice(),
      sup: raw.sup || "",
      source: raw.source || "",
      perso: !!raw.perso,
      uid: raw.uid || "",
      raw,
      _s: norm(raw.nom + " " + nomEn),
      _t: norm(raw.texte.join(" ")),
    };
  }

  const esc = (s) =>
      String(s ?? "").replace(
        /[&<>"]/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
      ),
    cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const PERSO_KEY = "grimoire_perso";
  const getPerso = () => {
    try {
      const a = JSON.parse(localStorage.getItem(PERSO_KEY) || "[]");
      return Array.isArray(a) ? a : [];
    } catch (e) {
      return [];
    }
  };
  const setPerso = (a) => localStorage.setItem(PERSO_KEY, JSON.stringify(a));
  const css = document.createElement("style");
  css.textContent = `.sp-sheet{--b:#5e1914;--g:#9c7a1e;max-width:780px;margin:8px auto;padding:20px 26px 22px;background:#f4e7c8;border:1px solid var(--b);border-radius:6px;box-shadow:inset 0 0 60px rgba(150,110,50,.18);position:relative;color:#2a1a10;font-family:Cormorant,Georgia,serif;text-align:left}
.sp-sheet::before{content:"";position:absolute;inset:6px;border:1px solid var(--g);border-radius:3px;pointer-events:none}.sp-sheet.perso,.sp-sheet.perso::before{border-color:#1d6b6f}
.sp-sheet h3{font:700 1.6rem "Cinzel Deco",serif;color:var(--b);text-align:center;margin:4px 0 2px}.sp-en{font:1rem Hand,cursive;text-align:center;color:#5b4331;margin:0}.sp-sub{font:italic 1.1rem "IM Fell",serif;text-align:center;margin:6px 0}
.sp-orn{height:16px;position:relative;margin:8px 0}.sp-orn::before{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:linear-gradient(90deg,transparent,var(--g),transparent)}.sp-orn::after{content:"";position:absolute;left:50%;top:50%;width:8px;height:8px;background:var(--b);transform:translate(-50%,-50%) rotate(45deg);box-shadow:0 0 0 3px #f4e7c8}
.sp-stamps{display:flex;justify-content:center;gap:14px}.sp-stamp{font:1rem "Stamp",Impact,sans-serif;color:#8b1a1a;border:3px solid #8b1a1a;border-radius:5px;padding:2px 10px;letter-spacing:.08em;transform:rotate(-4deg);opacity:.82}
.sp-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px 22px}.sp-k{font:.85rem Medieval,serif;color:var(--b)}.sp-v{font:1.1rem "IM Fell",serif;line-height:1.25}.sp-w{grid-column:1/-1}
.sp-vsm{display:inline-flex;gap:5px;margin-right:8px;vertical-align:middle}.sp-vsm i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font:normal .8rem "Cinzel Deco",serif;border:1.5px solid var(--b);color:var(--b)}.sp-vsm i.on{background:var(--b);color:#f6ead0}.sp-mat{display:block;font-style:italic;font-size:1rem;color:#5b4331}
.sp-body p{margin:0 0 .7em;font-size:1.18rem;line-height:1.5}.sp-sup{margin-top:10px;padding:8px 12px;border-left:3px solid var(--g);background:rgba(201,162,39,.12);font:1rem/1.55 Hand,cursive}
.sp-cls{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.sp-cls span{padding:2px 11px;border:1px solid var(--b);border-radius:14px;font:1rem "IM Fell",serif}.sp-src{margin-top:12px;text-align:right;font:italic .95rem "IM Fell",serif;color:#5b4331}
.sp-pb{display:table;margin:0 auto 6px;font:.8rem Medieval,serif;color:#fff;background:#1d6b6f;border-radius:10px;padding:1px 12px}`;
  document.head.append(css);
  function spellSheet(s) {
    const st = (k, v, c = "") =>
      v
        ? `<div class="${c}"><div class="sp-k">${k}</div><div class="sp-v">${v}</div></div>`
        : "";
    const sub =
      (s.niveau === 0
        ? "Tour de magie"
        : s.niveau === 99
          ? "Spéciale"
          : "Niveau " + s.niveau) +
      (s.ecoleFull ? " · " + cap(s.ecoleFull) : "");
    const vsm =
      s.flags.length || s.materiel
        ? `<span class="sp-vsm">${["V", "S", "M"].map((f) => `<i class="${s.flags.includes(f) ? "on" : ""}" title="${{ V: "Verbale", S: "Gestuelle", M: "Matérielle" }[f]}">${f}</i>`).join("")}</span>`
        : "";
    const comp = s.composantes
      ? vsm +
        (s.flags.length ? "" : esc(s.composantes)) +
        (s.materiel ? `<span class="sp-mat">${esc(s.materiel)}</span>` : "")
      : "";
    return `<div class="sp-sheet ${s.perso ? "perso" : ""}">${s.perso ? '<div class="sp-pb">Sort personnalisé</div>' : ""}<h3>${esc(s.nom)}</h3>${s.nomEn ? `<p class="sp-en">${esc(s.nomEn)}</p>` : ""}<p class="sp-sub">${esc(sub)}</p>${s.rituel || s.concentration ? `<div class="sp-stamps">${s.rituel ? '<span class="sp-stamp">Rituel</span>' : ""}${s.concentration ? '<span class="sp-stamp">Concentration</span>' : ""}</div>` : ""}<div class="sp-orn"></div><div class="sp-stats">${st("Temps d’incantation", esc(s.temps))}${st("Portée", esc(s.portee))}${st("Composantes", comp, s.materiel.length > 60 ? "sp-w" : "")}${st("Durée", esc(s.duree))}</div><div class="sp-orn"></div><div class="sp-body">${s.texte.map((t) => `<p>${esc(t)}</p>`).join("")}</div>${s.sup ? `<div class="sp-sup">${esc(s.sup)}</div>` : ""}${s.classes.length ? `<div class="sp-orn"></div><div class="sp-k">Classes</div><div class="sp-cls">${s.classes.map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : ""}${s.source ? `<div class="sp-src">${esc(s.source)}</div>` : ""}</div>`;
  }
  window.GrimoireLib = {
    parseSpell,
    parseLegacy,
    norm,
    CLASSES,
    spellSheet,
    getPerso,
    setPerso,
    esc,
    cap,
  };
})();
