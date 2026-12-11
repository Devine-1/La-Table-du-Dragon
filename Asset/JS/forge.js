/* Asset/JS/forge.js - Forge au monstre : modèle de données, rendu du stat block, dés et stockage (partagé par Compendium.html et Monstre.html) */
(() => {
  const sizeNames = {
    TP: { m: "très petite", f: "très petite" },
    P: { m: "petit", f: "petite" },
    M: { m: "moyen", f: "moyenne" },
    G: { m: "grand", f: "grande" },
    TG: { m: "très grand", f: "très grande" },
    Gig: { m: "gigantesque", f: "gigantesque" },
  };
  const crTable = {
    0: { prof: 2, xp: "0 ou 10" },
    "1/8": { prof: 2, xp: "25" },
    "1/4": { prof: 2, xp: "50" },
    "1/2": { prof: 2, xp: "100" },
    1: { prof: 2, xp: "200" },
    2: { prof: 2, xp: "450" },
    3: { prof: 2, xp: "700" },
    4: { prof: 2, xp: "1 100" },
    5: { prof: 3, xp: "1 800" },
    6: { prof: 3, xp: "2 300" },
    7: { prof: 3, xp: "2 900" },
    8: { prof: 3, xp: "3 900" },
    9: { prof: 4, xp: "5 000" },
    10: { prof: 4, xp: "5 900" },
    11: { prof: 4, xp: "7 200" },
    12: { prof: 4, xp: "8 400" },
    13: { prof: 5, xp: "10 000" },
    14: { prof: 5, xp: "11 500" },
    15: { prof: 5, xp: "13 000" },
    16: { prof: 5, xp: "15 000" },
    17: { prof: 6, xp: "18 000" },
    18: { prof: 6, xp: "20 000" },
    19: { prof: 6, xp: "22 000" },
    20: { prof: 6, xp: "25 000" },
    21: { prof: 7, xp: "33 000" },
    22: { prof: 7, xp: "41 000" },
    23: { prof: 7, xp: "50 000" },
    24: { prof: 7, xp: "62 000" },
    25: { prof: 8, xp: "75 000" },
    26: { prof: 8, xp: "90 000" },
    27: { prof: 8, xp: "105 000" },
    28: { prof: 8, xp: "120 000" },
    29: { prof: 9, xp: "135 000" },
    30: { prof: 9, xp: "155 000" },
  };
  const acTable = {
    "": { base: 10, dex: true, maxDex: null, label: "" },
    "armure naturelle": {
      base: 10,
      dex: true,
      maxDex: null,
      prof: true,
      label: "armure naturelle",
    },
    matelassée: {
      base: 11,
      dex: true,
      maxDex: null,
      label: "armure matelassée",
    },
    cuir: { base: 11, dex: true, maxDex: null, label: "armure de cuir" },
    "cuir clouté": {
      base: 12,
      dex: true,
      maxDex: null,
      label: "armure de cuir clouté",
    },
    peaux: { base: 12, dex: true, maxDex: 2, label: "armure de peaux" },
    "chemise de mailles": {
      base: 13,
      dex: true,
      maxDex: 2,
      label: "chemise de mailles",
    },
    écailles: { base: 14, dex: true, maxDex: 2, label: "armure d'écailles" },
    cuirasse: { base: 14, dex: true, maxDex: 2, label: "cuirasse" },
    "demi-plate": { base: 15, dex: true, maxDex: 2, label: "demi-plate" },
    broigne: { base: 14, dex: false, label: "broigne" },
    "cotte de mailles": { base: 16, dex: false, label: "cotte de mailles" },
    clibanion: { base: 17, dex: false, label: "clibanion" },
    harnois: { base: 18, dex: false, label: "harnois" },
    personnalisé: { base: null, dex: false, label: "" },
  };
  const skillChipData = [
    { id: "acrobatics", ability: "dex", name: "Acrobatie" },
    { id: "arcana", ability: "int", name: "Arcane" },
    { id: "athletics", ability: "str", name: "Athlétisme" },
    { id: "stealth", ability: "dex", name: "Discrétion" },
    { id: "animal-handling", ability: "wis", name: "Dressage" },
    { id: "sleight-of-hand", ability: "dex", name: "Escamotage" },
    { id: "history", ability: "int", name: "Histoire" },
    { id: "intimidation", ability: "cha", name: "Intimidation" },
    { id: "insight", ability: "wis", name: "Intuition" },
    { id: "investigation", ability: "int", name: "Investigation" },
    { id: "medicine", ability: "wis", name: "Médecine" },
    { id: "nature", ability: "int", name: "Nature" },
    { id: "perception", ability: "wis", name: "Perception" },
    { id: "persuasion", ability: "cha", name: "Persuasion" },
    { id: "religion", ability: "int", name: "Religion" },
    { id: "performance", ability: "cha", name: "Représentation" },
    { id: "survival", ability: "wis", name: "Survie" },
    { id: "deception", ability: "cha", name: "Tromperie" },
  ];
  const AB = ["str", "dex", "con", "int", "wis", "cha"],
    ABN = {
      str: "FOR",
      dex: "DEX",
      con: "CON",
      int: "INT",
      wis: "SAG",
      cha: "CHA",
    };
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
  const mod = (v) => Math.floor(((parseInt(v) || 10) - 10) / 2),
    sg = (n) => (n >= 0 ? "+" : "") + n,
    num = (v) => parseFloat(v) || 0;
  const prof = (m) => (crTable[m.cr] || { prof: 2 }).prof;
  const uid = () =>
    "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ───────── texte enrichi (identique au créateur) + liens de jets ───────── */
  function md(text, rolls) {
    if (!text) return "";
    let h = esc(text);
    h = h
      .replace(/^###\s+(.+)$/gm, '<h4 class="sb-title">$1</h4>')
      .replace(/^##\s+(.+)$/gm, '<h3 class="sb-title">$1</h3>')
      .replace(/^#\s+(.+)$/gm, '<h2 class="sb-title">$1</h2>')
      .replace(/_\*\*(.+?)\*\*_/g, "<em><strong>$1</strong></em>")
      .replace(/\*\*\*(.+?)\*\*\*/g, "<em><strong>$1</strong></em>")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/_(.+?)_/g, "<em>$1</em>")
      .replace(/\n/g, "<br>");
    if (rolls) {
      const n = (v) => v.replace(/[−–]/g, "-").replace(/\s+/g, "");
      h = h
        .replace(
          /(Jet d['’]attaque[^:<]*:\s*)([+\-−–]\s?\d+)/gi,
          (a, p, v) =>
            `${p}<a class="rl" data-r="atk" data-v="${n(v)}">${v}</a>`,
        )
        .replace(
          /([+\-−–]\d+)(\s+(?:pour toucher|au toucher))/gi,
          (a, v, t) =>
            `<a class="rl" data-r="atk" data-v="${n(v)}">${v}</a>${t}`,
        )
        .replace(
          /\((\d+d\d+(?:\s*[+\-−–]\s*\d+)?)\)/g,
          (a, e) => `(<a class="rl" data-r="dmg" data-v="${n(e)}">${e}</a>)`,
        );
    }
    return h;
  }
  const cols = (t) =>
    t && t.includes("||COLONNE||")
      ? t.split("||COLONNE||").map((x) => x.trim())
      : [t || "", ""];

  /* ───────── valeurs dérivées ───────── */
  function derive(m) {
    const P = prof(m),
      A = m.abilities || {},
      d = { P };
    const sz = SZ_(m),
      fem = [
        "aberration",
        "bête",
        "construction",
        "fée",
        "monstruosité",
        "plante",
        "vase",
      ].includes(m.type);
    d.meta =
      (m.swarm
        ? "Nuée de créatures " +
          (sizeNames[m.swarmSize || "M"] || sizeNames.M).f +
          "s"
        : sz[fem ? "f" : "m"] +
          " " +
          (m.type || "") +
          (m.subtype ? " (" + m.subtype + ")" : "")) +
      ", " +
      (m.alignment || "non aligné");
    const ac = acTable[m.acType || ""];
    d.ac =
      (parseInt(m.ac) || 10) +
      (ac && ac.label ? " (" + ac.label + ")" : "") +
      (m.shield ? ", bouclier" : "");
    const cm = mod(A.con),
      hc = parseInt(m.hdCount) || 1,
      hs = parseInt(m.hdSize) || 8;
    d.hpExpr =
      m.hdCustom && m.hdCustom.trim()
        ? m.hdCustom.trim()
        : hc + "d" + hs + (cm ? sg(hc * cm) : "");
    d.hp = (m.hp || "4") + " (" + d.hpExpr + ")";
    const sp = m.speeds || {},
      S = [];
    if (num(sp.walk) > 0) S.push(num(sp.walk) + " m");
    if (num(sp.climb) > 0) S.push("escalade " + num(sp.climb) + " m");
    if (num(sp.burrow) > 0) S.push("fouissement " + num(sp.burrow) + " m");
    if (num(sp.swim) > 0) S.push("nage " + num(sp.swim) + " m");
    if (num(sp.fly) > 0)
      S.push("vol " + num(sp.fly) + " m" + (sp.hover ? " (stationnaire)" : ""));
    d.speed = S.join(", ") || "0 m";
    d.abil = AB.map((k) => ({
      k,
      n: ABN[k],
      v: parseInt(A[k]) || 10,
      m: mod(A[k]),
    }));
    d.saves = AB.filter((k) => (m.saves || {})[k]).map((k) => ({
      k,
      n: ABN[k],
      t: mod(A[k]) + P,
    }));
    d.skills = skillChipData
      .map((s) => {
        const l = (m.skills || {})[s.id] || 0;
        return l > 0
          ? {
              id: s.id,
              ab: s.ability,
              n: s.name,
              t:
                mod(A[s.ability]) +
                (l == 1 ? Math.ceil(P / 2) : l == 2 ? P : P * 2),
            }
          : null;
      })
      .filter(Boolean);
    const se = m.senses || {},
      SE = [];
    if (num(se.tremorsense) > 0)
      SE.push("perception des vibrations " + num(se.tremorsense) + " m");
    if (num(se.blindsight) > 0)
      SE.push("vision aveugle " + num(se.blindsight) + " m");
    if (num(se.darkvision) > 0)
      SE.push("vision dans le noir " + num(se.darkvision) + " m");
    if (num(se.truesight) > 0)
      SE.push("vision parfaite " + num(se.truesight) + " m");
    SE.push("Perception passive " + (se.pp || "10"));
    d.senses = SE.join(", ");
    const L = [];
    if ((m.lang || "").trim())
      L.push(
        ...m.lang
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      );
    if ((m.customLang || "").trim()) L.push(m.customLang.trim());
    if (num(m.telepathy) > 0) L.push("télépathie " + num(m.telepathy) + " m");
    d.langs = L.join(", ") || "-";
    d.cr = m.cr + " (PX : " + (crTable[m.cr] || { xp: "-" }).xp + ")";
    return d;
  }
  const SZ_ = (m) => sizeNames[m.size || "M"] || sizeNames.M;

  /* ───────── rendu du stat block (même mise en forme que le créateur) ───────── */
  const CSS = `.fgsb{--sb-title:#9c2b1b;--sb-text:#2b1f17;display:inline-block;max-width:100%}.fgsb .fg-comb{display:flex;align-items:stretch;width:fit-content;max-width:100%}
.fgsb .fg-ill{flex:none;overflow:hidden;border:2px solid var(--sb-title);border-right:none;border-radius:6px 0 0 6px;box-shadow:0 2px 6px rgba(0,0,0,.2);background:#f5f0e8}.fgsb .fg-ill img{width:100%;height:100%;display:block;object-fit:cover}
.fgsb .fg-tw{display:flex;align-items:stretch;background-color:#fdf1dc;background-size:cover;background-position:center;border:1px solid #e69a28;border-top:3px solid #e69a28;border-bottom:3px solid #e69a28;border-radius:6px;box-shadow:0 3px 15px rgba(0,0,0,.2)}
.fgsb .stat-block{width:400px;min-width:400px;background:transparent;padding:.8rem 1rem;color:var(--sb-text);font-size:.82rem;line-height:1.4;overflow-wrap:break-word}
.fgsb .stat-block-col2{width:400px;min-width:400px;padding:.8rem 1rem .8rem .6rem;color:var(--sb-text);font-size:.82rem;line-height:1.4;overflow-wrap:break-word}
.fgsb h2.fg-name{font-size:1.4rem;font-weight:700;color:var(--sb-title);margin:0;line-height:1.1;text-transform:capitalize;border-bottom:2px solid var(--sb-title);padding-bottom:.3rem;margin-bottom:.4rem}
.fgsb .meta{font-size:.78rem;font-style:italic;margin:-.25rem 0 .4rem}.fgsb .dv{height:3px;background:var(--sb-title);margin:.35rem 0;position:relative}.fgsb .dv::after{content:"";position:absolute;top:50%;left:0;right:0;height:1px;background:var(--sb-title)}
.fgsb .ln{margin:.2rem 0}.fgsb .ln strong{color:var(--sb-title);font-weight:700}.fgsb .ar{display:flex;justify-content:space-between;padding:.25rem 0;margin:.35rem 0}.fgsb .ac{flex:1;text-align:center;padding:.15rem 0}.fgsb .ac:not(:last-child){border-right:1px solid #d4c4a8}
.fgsb .ac strong{display:block;font-weight:700;font-size:.75rem;color:var(--sb-title);margin-bottom:.1rem}.fgsb .ac span{font-size:.78rem}
.fgsb .sb-title{color:var(--sb-title);font-size:1.15rem;font-weight:700;border-bottom:1px solid var(--sb-title);margin:.5rem 0 .25rem;padding-bottom:.35rem;line-height:1.4}.fgsb .sb-title:first-child{margin-top:0}
.fgsb strong{font-weight:700}.fgsb .au{margin-top:.6rem;padding-top:.4rem;border-top:1px solid #d4c4a8;font-size:.72rem;color:#8a7a6a;font-style:italic}
.fgsb a.rl{color:inherit;font-weight:700;text-decoration:none;border-bottom:1px dotted var(--sb-title);cursor:pointer}.fgsb a.rl:hover{background:rgba(201,162,39,.35);border-radius:3px}.fgsb .ac.rl{cursor:pointer}.fgsb .ac.rl:hover{background:rgba(201,162,39,.25)}`;
  const st = document.createElement("style");
  st.textContent = CSS;
  document.head.append(st);
  function block(m, o = {}) {
    const r = !!o.rolls,
      d = derive(m),
      TC = m.sbTitleColor || "#9c2b1b",
      XC = m.sbTextColor || "#2b1f17",
      FX = m.sbFontText || "'IM Fell English', Georgia, serif",
      FT = m.sbFontTitle || "'Cinzel', serif";
    const f = m.sbIllustFocus || { x: 50, y: 20, z: 100 },
      W = m.sbIllustW || 320,
      L = (a, id) =>
        a
          .map((x) =>
            r
              ? `<a class="rl" data-r="${id}" data-k="${x.k || x.ab}" data-v="${x.t}" data-lb="${esc(x.n)}">${esc(x.n)} ${sg(x.t)}</a>`
              : `${esc(x.n)} ${sg(x.t)}`,
          )
          .join(", ");
    const line = (l, v) =>
      v ? `<div class="ln"><strong>${l}</strong> ${v}</div>` : "";
    const [c1, c2] = cols(m.abilitiesText || "");
    const col1 = `<div class="stat-block" style="font-family:${FX}"><h2 class="fg-name" style="font-family:${FT}">${esc(m.name || "Nouvelle créature")}</h2><div class="meta">${esc(d.meta)}</div><div class="dv"></div>
   ${line("Classe d'armure", esc(d.ac))}${line("Points de vie", r ? `<a class="rl" data-r="hp" data-v="${esc(d.hpExpr)}">${esc(m.hp || "4")}</a> (${esc(d.hpExpr)})` : esc(d.hp))}${line("Vitesse", esc(d.speed))}<div class="dv"></div>
   <div class="ar">${d.abil.map((a) => `<div class="ac${r ? " rl" : ""}" ${r ? `data-r="ab" data-k="${a.k}" data-v="${a.m}" data-lb="${a.n}"` : ""}><strong>${a.n}</strong><span>${a.v} (${sg(a.m)})</span></div>`).join("")}</div><div class="dv"></div>
   ${line("Jets de sauvegarde", d.saves.length ? L(d.saves, "save") : "")}${line("Compétences", d.skills.length ? L(d.skills, "skill") : "")}${line("Vulnérabilité aux dégâts", esc((m.vuln || "").trim()))}${line("Résistance aux dégâts", esc((m.res || "").trim()))}${line("Immunité aux dégâts", esc((m.imm || "").trim()))}${line("Immunité états spéciaux", esc((m.cond || "").trim()))}
   ${line("Sens", esc(d.senses))}${line("Langues", esc(d.langs))}${line("Dangerosité", esc(d.cr))}<div class="dv"></div><div class="fgc" style="font-family:${FX}">${md(c1, r)}</div>${(m.author || "").trim() ? `<div class="au">Auteur : ${esc(m.author)}</div>` : ""}</div>`;
    const col2 = c2
      ? `<div class="stat-block-col2" style="font-family:${FX}">${md(c2, r)}</div>`
      : "";
    const ill = m.sbIllust
      ? `<div class="fg-ill" style="width:${W}px"><img src="${m.sbIllust}" alt="" style="object-position:${f.x}% ${f.y}%;transform:scale(${(f.z || 100) / 100});transform-origin:${f.x}% ${f.y}%"></div>`
      : "";
    return `<div class="fgsb" style="--sb-title:${TC};--sb-text:${XC};--ft:${FT}"><div class="fg-comb">${ill}<div class="fg-tw" style="${m.sbBg ? `background-image:url(${m.sbBg})` : ""}">${col1}${col2}</div></div></div><style>.fgsb .sb-title{font-family:${FT}}</style>`;
  }

  /* ───────── dés ───────── */
  const rnd = (n) => 1 + Math.floor(Math.random() * n);
  function rollExpr(expr, crit) {
    const e = String(expr).replace(/[−–]/g, "-").replace(/\s+/g, ""),
      terms = e.match(/[+-]?[^+-]+/g);
    if (!terms) return null;
    let total = 0;
    const dice = [];
    for (const t of terms) {
      const sign = t[0] == "-" ? -1 : 1,
        b = t.replace(/^[+-]/, ""),
        m = b.match(/^(\d*)d(\d+)$/i);
      if (m) {
        let c = parseInt(m[1] || "1");
        if (crit) c *= 2;
        const v = Array.from({ length: Math.min(c, 200) }, () => rnd(+m[2]));
        dice.push({ f: +m[2], v, sign });
        total += sign * v.reduce((a, b) => a + b, 0);
      } else if (/^\d+$/.test(b)) {
        total += sign * +b;
        dice.push({ f: 0, v: [+b], sign });
      } else return null;
    }
    return { total, dice, expr: e };
  }
  function d20(modif, state) {
    const a = rnd(20),
      b = state == "normal" ? null : rnd(20),
      nat = b == null ? a : state == "adv" ? Math.max(a, b) : Math.min(a, b);
    return { a, b, nat, total: nat + modif, modif, state };
  }

  /* ───────── stockage (IndexedDB) ───────── */
  const DB = () =>
    new Promise((ok, ko) => {
      const r = indexedDB.open("forge_dnd", 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore("monstres", { keyPath: "uid" });
        d.createObjectStore("listes", { keyPath: "id" });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
  const tx = async (st, mode, fn) => {
    const d = await DB();
    return new Promise((ok, ko) => {
      const t = d.transaction(st, mode);
      let r;
      try {
        r = fn(t.objectStore(st));
      } catch (e) {
        return ko(e);
      }
      t.oncomplete = () => ok(r && r.result);
      t.onerror = () => ko(t.error);
    });
  };
  const Store = {
    all: (st) => tx(st, "readonly", (s) => s.getAll()),
    get: (st, k) => tx(st, "readonly", (s) => s.get(k)),
    put: (st, o) => tx(st, "readwrite", (s) => s.put(o)),
    del: (st, k) => tx(st, "readwrite", (s) => s.delete(k)),
    putMany: (st, a) =>
      tx(st, "readwrite", (s) => {
        a.forEach((o) => s.put(o));
      }),
  };

  /* ───────── images : réduction et vignette (qualité maîtrisée) ───────── */
  function image(src, maxSide, type, q) {
    return new Promise((ok, ko) => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, maxSide / Math.max(im.width, im.height)),
          c = document.createElement("canvas");
        c.width = Math.round(im.width * k);
        c.height = Math.round(im.height * k);
        const x = c.getContext("2d");
        x.imageSmoothingQuality = "high";
        x.drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL(type, q));
      };
      im.onerror = () => ko(new Error("image illisible"));
      im.src = src;
    });
  }
  const fileData = (f) =>
    new Promise((ok, ko) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = ko;
      r.readAsDataURL(f);
    });
  async function illust(file, maxSide = 1600) {
    const src = await fileData(file);
    const png = /png|webp|gif/i.test(file.type);
    return image(src, maxSide, png ? "image/png" : "image/jpeg", 0.92);
  }
  const thumb = (src) =>
    src
      ? image(src, 120, "image/jpeg", 0.8).catch(() => "")
      : Promise.resolve("");

  /* ───────── import / export ───────── */
  /* ───────── import d'une page de monstre AideDD (HTML) → créature au format Forge ───────── */
  function fromAideDD(html) {
    const doc = new DOMParser().parseFromString(html, "text/html"),
      jaune = doc.querySelector(".jaune");
    if (!jaune || !jaune.querySelector("h1")) return null;
    const T = (e) =>
        e
          ? e.textContent
              .replace(/\u00a0/g, " ")
              .replace(/\s+/g, " ")
              .trim()
          : "",
      N = (x) =>
        String(x || "")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .trim(),
      num = (x) => parseFloat(String(x).replace(",", ".")) || 0,
      sgn = (x) => parseInt(String(x).replace(/[−–]/g, "-")) || 0,
      m = {
        version: "2.0",
        name: T(jaune.querySelector("h1")),
        size: "M",
        type: "",
        subtype: "",
        alignment: "",
        cr: "0",
        swarm: false,
        abilities: {},
        ac: "10",
        acType: "",
        shield: false,
        hdCount: "1",
        hdSize: "8",
        hdCustom: "",
        hp: "1",
        speeds: {
          walk: "0",
          climb: "0",
          burrow: "0",
          swim: "0",
          fly: "0",
          hover: false,
        },
        senses: {},
        saves: {},
        skills: {},
        cond: "",
        vuln: "",
        res: "",
        imm: "",
        lang: "",
        customLang: "",
        telepathy: "",
        abilitiesText: "",
      };
    /* ligne de type : « Dragon (chromatique) de taille Gig, chaotique mauvais » */
    const ty = T(jaune.querySelector(".type")),
      mt = ty.match(
        /^(.+?) de taille (TP|P|M|G|TG|Gig)(?: ou (?:TP|P|M|G|TG|Gig))?(?: d[e'’]\s*(.+?))?,\s*(.+)$/,
      );
    if (mt) {
      m.size = mt[2];
      m.alignment = mt[4];
      const tp = mt[1].match(/^([^(]+?)(?:\s*\((.*)\))?$/);
      if (/^essaim/i.test(mt[1])) {
        m.swarm = true;
        m.swarmSize = mt[2];
        const q = (mt[3] || "").match(/^([^(]+?)(?:\s*\((.*)\))?$/);
        m.type = q ? q[1].trim().replace(/s$/, "") : "bête";
        m.subtype = q && q[2] ? q[2] : "";
      } else if (tp) {
        m.type = tp[1].trim().replace(/^./, (c) => c.toLowerCase());
        m.subtype = tp[2] || "";
      }
    } else m.type = ty;
    /* bloc rouge : champs « libellé valeur » */
    const red = jaune.querySelector(".red"),
      F = {};
    let cur = null;
    if (red)
      red.childNodes.forEach((n) => {
        if (n.nodeType == 1 && n.tagName == "STRONG") {
          cur = T(n);
          F[cur] = "";
        } else if (n.nodeType == 1 && n.classList.contains("carac")) {
          const k = T(n.querySelector("strong")),
            v = T(n).replace(k, "").trim(),
            K = {
              FOR: "str",
              DEX: "dex",
              CON: "con",
              INT: "int",
              SAG: "wis",
              CHA: "cha",
            }[k];
          if (K) m.abilities[K] = String(parseInt(v) || 10);
          cur = null;
        } else if (
          cur !== null &&
          (n.nodeType == 3 ||
            (n.nodeType == 1 && n.tagName != "BR" && n.tagName != "DIV"))
        )
          F[cur] += n.textContent.replace(/\u00a0/g, " ");
      });
    const get = (re) => {
      const k = Object.keys(F).find((x) => re.test(N(x)));
      return k ? F[k].replace(/\s+/g, " ").trim() : "";
    };
    ["str", "dex", "con", "int", "wis", "cha"].forEach(
      (k) => (m.abilities[k] = m.abilities[k] || "10"),
    );
    const A = (k) => Math.floor((parseInt(m.abilities[k]) - 10) / 2);
    /* puissance */
    const cr = get(/^puissance|^dangerosite/).match(/^([\d/]+)/);
    m.cr = cr ? cr[1] : "0";
    const P = (crTable[m.cr] || { prof: 2 }).prof;
    /* classe d'armure */
    const ac = get(/^classe d.armure/).match(/^(\d+)\s*(?:\((.*)\))?/);
    if (ac) {
      m.ac = ac[1];
      let t = N(ac[2] || "");
      if (/bouclier/.test(t)) {
        m.shield = true;
        t = t.replace(/,?\s*bouclier/, "").trim();
      }
      const norm = (x) =>
          N(x)
            .replace(/^armure (d[e'’]\s*|de la |du )?/, "")
            .replace(/^armure /, "")
            .trim(),
        key =
          t &&
          Object.keys(acTable).find(
            (k) =>
              k &&
              k != "personnalisé" &&
              (norm(k) == norm(t) || norm(acTable[k].label) == norm(t)),
          );
      m.acType = key || "";
    }
    /* points de vie */
    const hp = get(/^points de vie/).match(
      /^(\d+)\s*(?:\((\d+)d(\d+)\s*(?:([+\-−–])\s*(\d+))?\))?/,
    );
    if (hp) {
      m.hp = hp[1];
      if (hp[2]) {
        m.hdCount = hp[2];
        m.hdSize = hp[3];
        const b = hp[5] ? (/[+]/.test(hp[4]) ? 1 : -1) * +hp[5] : 0;
        if (b != +hp[2] * A("con"))
          m.hdCustom =
            hp[2] + "d" + hp[3] + (b ? (b > 0 ? " + " + b : " − " + -b) : "");
      }
    }
    /* vitesses */
    const sv = get(/^vitesse/);
    for (const x of sv.matchAll(
      /(?:(escalade|creusement|fouissement|nage|vol)\s+)?(\d+(?:[.,]\d+)?)\s*m/g,
    )) {
      const k =
        {
          escalade: "climb",
          creusement: "burrow",
          fouissement: "burrow",
          nage: "swim",
          vol: "fly",
        }[x[1]] || "walk";
      m.speeds[k] = String(num(x[2]));
    }
    if (/stationnaire/.test(sv)) m.speeds.hover = true;
    /* sauvegardes et compétences : bonus total → niveau de maîtrise */
    const SV = {
      for: "str",
      dex: "dex",
      con: "con",
      int: "int",
      sag: "wis",
      cha: "cha",
    };
    for (const x of get(/^jets de sauvegarde/).matchAll(
      /(For|Dex|Con|Int|Sag|Cha)\s*([+\-−–]\d+)/gi,
    ))
      m.saves[SV[N(x[1])]] = true;
    const SKI = {
      acrobaties: ["acrobatics", "dex"],
      acrobatie: ["acrobatics", "dex"],
      arcanes: ["arcana", "int"],
      arcane: ["arcana", "int"],
      athletisme: ["athletics", "str"],
      discretion: ["stealth", "dex"],
      dressage: ["animal-handling", "wis"],
      escamotage: ["sleight-of-hand", "dex"],
      histoire: ["history", "int"],
      intimidation: ["intimidation", "cha"],
      intuition: ["insight", "wis"],
      investigation: ["investigation", "int"],
      medecine: ["medicine", "wis"],
      nature: ["nature", "int"],
      perception: ["perception", "wis"],
      persuasion: ["persuasion", "cha"],
      religion: ["religion", "int"],
      representation: ["performance", "cha"],
      supercherie: ["deception", "cha"],
      survie: ["survival", "wis"],
    };
    for (const x of get(/^competences/).matchAll(
      /([A-Za-zÀ-ÿ' -]+?)\s*([+\-−–]\d+)/g,
    )) {
      const d = SKI[N(x[1])];
      if (!d) continue;
      const r = (sgn(x[2]) - A(d[1])) / P;
      m.skills[d[0]] = r < 0.75 ? 1 : r < 1.5 ? 2 : 3;
    }
    /* résistances, immunités */
    m.vuln = get(/^vulnerabilite/);
    m.res = get(/^resistance/);
    m.imm = get(/^immunites? aux degats/);
    m.cond = get(/^immunites? aux etats/);
    /* sens */
    const se = get(/^sens/),
      pick = (re) => {
        const x = se.match(re);
        return x ? String(num(x[1])) : "";
      };
    [
      ["blindsight", /vision aveugle\s+(\d+(?:[.,]\d+)?)/i],
      ["darkvision", /vision dans le noir\s+(\d+(?:[.,]\d+)?)/i],
      ["tremorsense", /perception des vibrations\s+(\d+(?:[.,]\d+)?)/i],
      ["truesight", /vision parfaite\s+(\d+(?:[.,]\d+)?)/i],
      ["pp", /Perception passive\s+(\d+)/i],
    ].forEach(([k, re]) => {
      const v = pick(re);
      if (v) m.senses[k] = v;
    });
    /* langues, télépathie */
    let lg = get(/^langues/);
    const te = lg.match(/télépathie\s+(\d+(?:[.,]\d+)?)\s*m/i);
    if (te) {
      m.telepathy = String(num(te[1]));
      lg = lg.replace(/,?\s*télépathie\s+\d+(?:[.,]\d+)?\s*m/i, "");
    }
    lg = lg.replace(/^[,\s]+|[,\s]+$/g, "");
    m.customLang = /^[-–-]$/.test(lg) ? "" : lg;
    /* capacités, actions, réactions… en texte enrichi de la Forge */
    const inl = (n) => {
      if (n.nodeType == 3) return n.textContent.replace(/\u00a0/g, " ");
      if (n.nodeType != 1) return "";
      const tg = n.tagName,
        c = [...n.childNodes].map(inl).join("");
      if (tg == "BR") return "\n";
      if (tg == "LI") return "\n- " + c.trim();
      if (
        tg == "STRONG" &&
        n.firstElementChild &&
        n.firstElementChild.tagName == "EM" &&
        T(n) == T(n.firstElementChild)
      )
        return "_**" + T(n) + "**_";
      if (tg == "STRONG") return "**" + c.trim() + "**";
      if (tg == "EM") return c.trim() ? "_" + c.trim() + "_" : "";
      return c;
    };
    const box = jaune.querySelector(".sansSerif"),
      out = [];
    if (box)
      [...box.children].forEach((e) => {
        if (e.tagName == "P")
          out.push(
            inl(e)
              .replace(/[ \t]+/g, " ")
              .replace(/ ?\n ?/g, "\n")
              .replace(/_ :/g, "_ :")
              .trim(),
          );
        else if (e.classList.contains("rub")) out.push("## " + T(e));
        else if (e.tagName == "UL" || e.tagName == "OL")
          out.push(inl(e).trim());
      });
    m.abilitiesText = out.filter(Boolean).join("\n\n");
    /* informations annexes */
    const src = T(doc.querySelector(".source")),
      en = T(doc.querySelector(".trad a")),
      ds = T(doc.querySelector(".description")),
      img = doc.querySelector(".picture img");
    if (src) m.source = src;
    m.author = src ? src + " · " : "";
    if (en) m.nameEn = en;
    if (ds) m.lore = ds;
    if (img)
      m.imgSrc = decodeURIComponent(
        (img.getAttribute("src") || "").split("/").pop(),
      );
    m.uid =
      "aidedd:" +
      N(m.name)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    return m;
  }
  function normalise(j) {
    const out = { monstres: [], listes: [] };
    const one = (m) => {
      if (m && typeof m == "object" && (m.name || m.abilities)) {
        m = { ...m };
        m.uid = m.uid || uid();
        out.monstres.push(m);
      }
    };
    if (Array.isArray(j)) j.forEach(one);
    else if (j && Array.isArray(j.creatures)) {
      j.creatures.forEach(one);
      (j.listes || []).forEach((l) => out.listes.push(l));
      if (j.type == "liste" && !(j.listes || []).length)
        out.listes.push({
          id: "l" + uid(),
          nom: j.nom || "Liste importée",
          entries: out.monstres.map((m) => ({ uid: m.uid, n: 1 })),
        });
    } else one(j);
    return out;
  }
  window.Forge = {
    sizeNames,
    crTable,
    acTable,
    skillChipData,
    AB,
    ABN,
    esc,
    mod,
    sg,
    prof,
    uid,
    md,
    derive,
    block,
    rollExpr,
    d20,
    rnd,
    Store,
    image,
    illust,
    thumb,
    fileData,
    normalise,
    fromAideDD,
  };
})();
