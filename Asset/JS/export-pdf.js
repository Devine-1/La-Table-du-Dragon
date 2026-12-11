/* Export PDF : grimoire (liste des sorts) et fiche de personnage modifiable.
   Dépend de pdf-lib (global PDFLib) : Asset/JS/pdf-lib.min.js */
const PdfExport = (() => {
  const { PDFDocument, StandardFonts, rgb, TextAlignment } = PDFLib;
  const GREY = rgb(0.45, 0.45, 0.48),
    INK = rgb(0.1, 0.1, 0.12),
    LIGHT = rgb(0.8, 0.8, 0.82),
    GOLD = rgb(0.55, 0.38, 0.1);
  const MAP = {
    "\u202f": " ", "\u00a0": " ", "\u2009": " ", "\u200a": " ", "\u2007": " ",
    "\u2212": "-", "\u2011": "-", "\u2264": "<=", "\u2265": ">=", "\u2192": "->",
    "\u2248": "~", "\u2153": "1/3", "\u00bd": "1/2",
  };
  const mk = (font) => {
    const ok = new Set(font.getCharacterSet());
    return (s) =>
      Array.from(String(s ?? "").replace(/\r/g, ""))
        .map((ch) => (ch === "\n" ? ch : MAP[ch] ?? (ok.has(ch.codePointAt(0)) ? ch : "")))
        .join("");
  };
  const sg = (n) => (n >= 0 ? "+" : "") + n;
  const nzk = (s) =>
    String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const plain = (h) =>
    String(h || "")
      .replace(/<\s*br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h\d|tr)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "- ")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
      .replace(/\n{3,}/g, "\n\n").trim();
  const fname = (pre, c) =>
    `${pre} de ${(c.nom || "personnage").replace(/[\\/:*?"<>|]/g, "").trim() || "personnage"} Niv ${c.S.niv}.pdf`;

  function wrap(text, font, size, width) {
    const out = [];
    String(text).split("\n").forEach((par) => {
      if (!par.trim()) return out.push("");
      let line = "";
      par.split(/\s+/).forEach((w) => {
        const t = line ? line + " " + w : w;
        if (!line || font.widthOfTextAtSize(t, size) <= width) line = t;
        else { out.push(line); line = w; }
      });
      out.push(line);
    });
    return out;
  }

  function download(bytes, name) {
    const u = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })),
      a = document.createElement("a");
    a.href = u; a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  }

  /* ---------- Texte d'un paragraphe de sort (chaîne, liste ou tableau) ---------- */
  const para = (p) => {
    if (typeof p == "string") return p;
    if (!p) return "";
    if (p.colonnes)
      return [p.colonnes.join(" | "), ...(p.lignes || []).map((l) => l.join(" | "))].join("\n");
    if (p.elements)
      return p.elements.map((e) => "- " + (typeof e == "string" ? e : e.texte || "")).join("\n");
    return p.texte || "";
  };
  const clean = (t) => String(t || "").replace(/<[^>]+>/g, "").replace(/\*/g, "");

  /* =========================== GRIMOIRE =========================== */
  async function grimoire(c) {
    const doc = await PDFDocument.create();
    const reg = await doc.embedFont(StandardFonts.TimesRoman),
      bold = await doc.embedFont(StandardFonts.TimesRomanBold),
      ital = await doc.embedFont(StandardFonts.TimesRomanItalic),
      cl = mk(reg);
    const W = 595.28, H = 841.89, M = 48, CW = W - 2 * M;
    doc.setTitle(fname("Grimoire", c).replace(/\.pdf$/, ""));
    let page, y;
    const np = () => { page = doc.addPage([W, H]); y = H - M; };
    const need = (h) => { if (y - h < M + 14) np(); };
    const txt = (s, x, size, f, col) =>
      page.drawText(cl(s), { x, y, size, font: f, color: col || INK });
    np();

    // En-tête
    const title = cl(`Grimoire de ${c.nom || "personnage"}`);
    page.drawText(title, { x: (W - bold.widthOfTextAtSize(title, 26)) / 2, y: y - 22, size: 26, font: bold, color: INK });
    y -= 40;
    const sub = cl([c.classe, c.sc, `niveau ${c.S.niv}`, c.espece].filter(Boolean).join("  ·  "));
    page.drawText(sub, { x: (W - ital.widthOfTextAtSize(sub, 11)) / 2, y, size: 11, font: ital, color: GREY });
    y -= 16;
    if (c.C.inc) {
      const t = cl(`${c.incNom} · DD des sorts ${c.C.dd} · Bonus d'attaque ${sg(c.C.att)}`);
      page.drawText(t, { x: (W - reg.widthOfTextAtSize(t, 10.5)) / 2, y, size: 10.5, font: reg, color: INK });
      y -= 14;
    }
    const sl = (c.C.slots || []).map((n, i) => (n ? `niv. ${i + 1} : ${n}` : "")).filter(Boolean);
    if (sl.length) {
      const t = cl("Emplacements - " + sl.join("  ·  "));
      page.drawText(t, { x: (W - reg.widthOfTextAtSize(t, 9.5)) / 2, y, size: 9.5, font: reg, color: GREY });
      y -= 14;
    }
    page.drawLine({ start: { x: M, y: y - 2 }, end: { x: W - M, y: y - 2 }, thickness: 1, color: GOLD });
    y -= 22;

    // Sorts triés : tours de magie puis niveaux 1 à 9 (spéciaux à la fin)
    const list = [...c.spells].sort(
      (a, b) => a.niveau - b.niveau || a.nom.localeCompare(b.nom, "fr"),
    );
    if (!list.length) {
      txt("Aucun sort dans le grimoire de ce personnage.", M, 11, ital, GREY);
      y -= 14;
    }
    let curLv = null;
    list.forEach((x) => {
      if (x.niveau !== curLv) {
        curLv = x.niveau;
        need(70);
        const lab = x.niveau === 0 ? "Tours de magie" : x.niveau === 99 ? "Sorts spéciaux" : `Sorts de niveau ${x.niveau}`;
        txt(lab, M, 15, bold, GOLD);
        y -= 5;
        page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: GOLD });
        y -= 16;
      }
      need(64);
      // nom + marqueurs
      txt(x.nom + (x.perso ? " (perso)" : ""), M, 12.5, bold);
      const tags = [x.concentration ? "Concentration" : "", x.rituel ? "Rituel" : ""].filter(Boolean).join(" · ");
      if (tags) {
        const tw = ital.widthOfTextAtSize(cl(tags), 8.5);
        page.drawText(cl(tags), { x: W - M - tw, y, size: 8.5, font: ital, color: GREY });
      }
      y -= 12;
      const school = [x.ecole, x.niveau === 0 ? "tour de magie" : x.niveau === 99 ? "" : `niveau ${x.niveau}`].filter(Boolean).join(" - ");
      if (school) { txt(school, M, 9, ital, GREY); y -= 11; }
      const meta = [
        x.temps && `Incantation : ${x.temps}`,
        x.portee && `Portée : ${x.portee}`,
        (x.flags || []).length && `Composantes : ${x.flags.join(" ")}`,
        x.duree && `Durée : ${x.duree}`,
      ].filter(Boolean).join("   |   ");
      wrap(cl(meta), reg, 9, CW).forEach((ln) => { need(11); txt(ln, M, 9, reg, GREY); y -= 11; });
      y -= 2;
      const body = (x.texte || []).map((p) => clean(para(p))).filter(Boolean);
      const up = x.sup || x.niveauSup || x.niveau_sup || x.superieur || x.hl;
      if (up && typeof up == "string") body.push("Aux niveaux supérieurs. " + clean(up));
      body.forEach((p) => {
        wrap(cl(p), reg, 10, CW).forEach((ln) => { need(12.5); txt(ln, M, 10, reg); y -= 12.5; });
        y -= 3;
      });
      y -= 9;
    });

    // Pied de page
    const pages = doc.getPages();
    pages.forEach((p, i) => {
      const t = cl(`${fname("Grimoire", c).replace(/\.pdf$/, "")}  -  page ${i + 1}/${pages.length}`);
      p.drawText(t, { x: (W - ital.widthOfTextAtSize(t, 8)) / 2, y: 26, size: 8, font: ital, color: GREY });
    });
    return doc.save();
  }

  /* ============== FICHE MODIFIABLE (champs de formulaire) ============== */
  async function fiche(c) {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica),
      bold = await doc.embedFont(StandardFonts.HelveticaBold),
      form = doc.getForm(),
      cl = mk(font);
    doc.setTitle(fname("Fiche", c).replace(/\.pdf$/, ""));
    const { S, C } = c;
    const PW = 612, PH = 792, k = PW / 959;
    const p1 = doc.addPage([PW, PH]), p2 = doc.addPage([PW, PH]);
    let page = p1;
    const X = (x) => x * k, Y = (y) => PH - y * k;
    const L = (x1, y1, x2, y2, col = LIGHT, t = 0.6) =>
      page.drawLine({ start: { x: X(x1), y: Y(y1) }, end: { x: X(x2), y: Y(y2) }, thickness: t, color: col });
    const R = (x, y, w, h, o = {}) =>
      page.drawRectangle({ x: X(x), y: Y(y + h), width: w * k, height: h * k, borderColor: o.bc || GREY, borderWidth: o.bw ?? 1, color: o.fill });
    const T = (s, x, y, o = {}) => {
      s = cl(s);
      const f = o.b ? bold : font, sz = o.s || 6;
      let px = X(x);
      const w = f.widthOfTextAtSize(s, sz);
      if (o.c) px -= w / 2;
      if (o.r) px -= w;
      page.drawText(s, { x: px, y: Y(y), size: sz, font: f, color: o.col || GREY });
    };
    const panel = (x, y, w, h, title) => {
      R(x, y, w, h, { bw: 1.3 });
      R(x + 3, y + 3, w - 6, h - 6, { bw: 0.4, bc: LIGHT });
      if (title) {
        const ts = Array.isArray(title) ? title : [title];
        ts.forEach((t, i) => T(t, x + w / 2, y + 14 + i * 8, { c: 1, b: 1, s: 7, col: INK }));
        const ly = y + 19 + (ts.length - 1) * 8;
        L(x + 10, ly, x + w - 10, ly, GREY, 0.7);
      }
    };
    const tf = (name, val, x, y, w, h, o = {}) => {
      const f = form.createTextField(name);
      if (o.multi) f.enableMultiline();
      if (val !== undefined && val !== null && val !== "") f.setText(cl(val));
      if (o.center) f.setAlignment(TextAlignment.Center);
      f.addToPage(page, { x: X(x), y: Y(y + h), width: w * k, height: h * k, borderWidth: 0, font, textColor: INK });
      f.setFontSize(o.size ?? 0);
      return f;
    };
    const cbx = (name, checked, x, y, s = 13) => {
      const b = form.createCheckBox(name);
      b.addToPage(page, { x: X(x), y: Y(y + s), width: s * k, height: s * k, borderWidth: 1, borderColor: GREY, backgroundColor: rgb(1, 1, 1) });
      if (checked) b.check();
    };
    const M = C.M, sk = (n) => c.SK.findIndex((x) => x[0] == n);

    /* ----- Page 1 : en-tête ----- */
    page = p1;
    R(16, 16, 380, 118, { bw: 1.3 });
    [[46, "NOM DU PERSONNAGE", 38, 344], [88, "HISTORIQUE", 38, 187], [88, "CLASSE", 232, 150], [122, "ESPÈCE", 38, 187], [122, "SOUS-CLASSE", 232, 150]].forEach(([ly, lb, lx, lw]) => {
      L(lx, ly, lx + lw, ly, GREY, 0.7);
      T(lb, lx, ly + 7, { s: 5 });
    });
    tf("nom", c.nom, 38, 26, 344, 20, { size: 13 });
    tf("historique", c.hist, 38, 68, 187, 19, { size: 10 });
    tf("classe", c.classe, 232, 68, 150, 19, { size: 10 });
    tf("espece", c.espece, 38, 102, 187, 19, { size: 10 });
    tf("sous_classe", c.sc, 232, 102, 150, 19, { size: 10 });
    page.drawEllipse({ x: X(435), y: Y(78), xScale: 40 * k, yScale: 62 * k, borderColor: GREY, borderWidth: 1.3, color: rgb(1, 1, 1) });
    T("NIVEAU", 435, 40, { c: 1, s: 6, col: INK });
    tf("niveau", S.niv, 415, 46, 40, 26, { center: 1, size: 14 });
    L(405, 80, 465, 80);
    tf("px", "", 413, 84, 44, 20, { center: 1, size: 10 });
    T("PX", 435, 116, { c: 1, s: 6, col: INK });

    panel(498, 18, 86, 117, ["CLASSE", "D'ARMURE"]);
    tf("classe_armure", C.ca, 511, 52, 60, 48, { center: 1, size: 26 });
    T("BOUCLIER", 541, 112, { c: 1, s: 5.5, col: INK });
    cbx("bouclier", S.bouclier, 534, 116, 13);

    panel(595, 18, 188, 117, "POINTS DE VIE");
    tf("pv_actuel", C.pvmax ? S.pvc : "", 601, 44, 84, 68, { center: 1, size: 24 });
    T("ACTUEL", 643, 123, { c: 1, s: 5.5, col: INK });
    tf("pv_temp", S.pvt || "", 692, 44, 86, 34, { center: 1, size: 16 });
    T("TEMP", 735, 88, { c: 1, s: 5.5, col: INK });
    tf("pv_max", C.pvmax || "", 692, 94, 86, 20, { center: 1, size: 13 });
    T("MAX", 735, 123, { c: 1, s: 5.5, col: INK });
    L(688, 36, 688, 128, LIGHT);

    panel(783, 18, 72, 117, ["DÉS", "DE VIE"]);
    tf("dv_depenses", c.dvUsed != null ? c.dvUsed : S.dvu || "", 789, 52, 60, 30, { center: 1, size: c.dvUsed != null && String(c.dvUsed).length > 3 ? 9 : 14 });
    T("DÉPENSÉS", 819, 90, { c: 1, s: 5, col: INK });
    tf("dv_max", c.dvTxt || (c.deVie ? `${S.niv} d${c.deVie}` : ""), 789, 98, 60, 20, { center: 1, size: c.dvTxt && c.dvTxt.length > 8 ? 7 : 11 });
    T("MAX", 819, 126, { c: 1, s: 5.5, col: INK });

    panel(855, 18, 85, 117, ["JETS CONTRE", "LA MORT"]);
    [0, 1, 2].forEach((i) => cbx(`mort_succes_${i + 1}`, false, 864 + i * 22, 56, 14));
    T("SUCCÈS", 898, 82, { c: 1, s: 5.5, col: INK });
    [0, 1, 2].forEach((i) => cbx(`mort_echec_${i + 1}`, false, 864 + i * 22, 90, 14));
    T("ÉCHECS", 898, 116, { c: 1, s: 5.5, col: INK });

    L(30, 152, 330, 152, GREY, 0.7); L(630, 152, 930, 152, GREY, 0.7);
    T("FICHE DE PERSONNAGE", 480, 156, { c: 1, b: 1, s: 11, col: INK });

    /* ----- Colonne gauche ----- */
    panel(16, 178, 154, 100, ["BONUS DE", "MAÎTRISE"]);
    tf("bonus_maitrise", sg(C.BM), 56, 214, 74, 44, { center: 1, size: 22 });

    const ability = (key, label, x, w, top, bot, saveY, skills) => {
      panel(x, top, w, bot - top, label);
      page.drawCircle({ x: X(x + 48), y: Y(top + 62), size: 30 * k, borderColor: GREY, borderWidth: 1.2, color: rgb(1, 1, 1) });
      tf(`${key}_mod`, sg(M[key]), x + 18, top + 48, 60, 28, { center: 1, size: 17 });
      T("MODIFICATEUR", x + 48, top + 100, { c: 1, s: 5, col: INK });
      R(x + w - 68, top + 48, 56, 26, { bw: 1 });
      tf(`${key}_valeur`, S.c[key], x + w - 66, top + 50, 52, 22, { center: 1, size: 13 });
      T("VALEUR", x + w - 40, top + 84, { c: 1, s: 5, col: INK });
      const row = (base, lab, y, checked, val, b) => {
        L(x + 8, y - 11, x + w - 8, y - 11);
        cbx(`${base}_maitrise`, checked, x + 10, y - 7, 13);
        tf(base, val, x + 28, y - 9, 32, 17, { center: 1, size: 9 });
        T(lab, x + 64, y + 3, { s: 7.5, b, col: INK });
      };
      row(`${key}_sauv`, "Sauvegarde", saveY, c.profSv(key), sg(C.sv[key]), true);
      skills.forEach(([n, y]) => {
        const i = sk(n === "Tromperie" ? "Supercherie" : n);
        row(`comp_${nzk(n)}`, n, y, (S.comp[c.SK[i][0]] || 0) > 0, sg(C.sk[i]), false);
      });
    };
    ability("for", "FORCE", 16, 154, 304, 468, 421, [["Athlétisme", 453]]);
    ability("dex", "DEXTÉRITÉ", 16, 154, 474, 710, 617, [["Acrobaties", 649], ["Discrétion", 671], ["Escamotage", 694]]);
    ability("con", "CONSTITUTION", 16, 154, 728, 862, 842, []);
    ability("int", "INTELLIGENCE", 187, 148, 181, 437, 299, [["Arcanes", 331], ["Histoire", 353], ["Investigation", 376], ["Nature", 398], ["Religion", 420]]);
    ability("sag", "SAGESSE", 187, 148, 459, 708, 576, [["Dressage", 608], ["Intuition", 630], ["Médecine", 652], ["Perception", 675], ["Survie", 697]]);
    ability("cha", "CHARISME", 187, 148, 735, 966, 853, [["Intimidation", 885], ["Persuasion", 907], ["Représentation", 929], ["Tromperie", 951]]);

    panel(16, 881, 154, 114, ["INSPIRATION", "HÉROÏQUE"]);
    cbx("inspiration", S.insp, 81, 934, 24);

    panel(16, 1003, 319, 222, "ENTRAÎNEMENTS & MAÎTRISES");
    T("ARMURES", 24, 1046, { s: 6.5, b: 1, col: INK });
    const pa = (S.pArm || []).join(" ").toLowerCase();
    [["l", "Légères", 91, /l[ée]g|toutes/], ["i", "Intermed.", 144, /interm|moyen|toutes/], ["h", "Lourdes", 216, /lourd|toutes/], ["b", "Boucliers", 274, /bouclier/]].forEach(([id, lab, x, re]) => {
      cbx(`armure_${id}`, re.test(pa), x, 1035, 12);
      T(lab, x + 15, 1045, { s: 6.5, col: INK });
    });
    L(22, 1053, 330, 1053, GREY, 0.7);
    T("ARMES", 24, 1063, { s: 6, col: INK });
    tf("maitrise_armes", (S.pArmes || []).join(", "), 22, 1067, 308, 98, { multi: 1, size: 8 });
    L(22, 1172, 330, 1172, GREY, 0.7);
    T("OUTILS", 24, 1182, { s: 6, col: INK });
    const outils = [...(S.outils || []).map((o) => o.n).filter(Boolean), ...((S.pVeh || []).length ? ["Véhicules : " + S.pVeh.join(", ")] : [])];
    tf("maitrise_outils", outils.join(", "), 22, 1186, 308, 34, { multi: 1, size: 8 });

    /* ----- Colonne droite ----- */
    [["INITIATIVE", 352, 138, "initiative", sg(C.init), 20], ["VITESSE", 497, 135, "vitesse", C.vit + " m", 20], ["TAILLE", 639, 151, "taille", c.taille, 14], ["PERCEPTION PASSIVE", 797, 143, "perception_passive", C.pp, 20]].forEach(([t, x, w, n, v, sz]) => {
      panel(x, 178, w, 68, t);
      tf(n, v, x + 10, 202, w - 20, 38, { center: 1, size: sz });
    });

    panel(352, 260, 588, 250, "ARMES & SORTS MINEURS");
    [["Nom", 362], ["Bonus Att / DD", 535], ["Dégâts & Type", 611], ["Notes", 735]].forEach(([t, x]) => T(t, x, 304, { s: 6.5, col: INK }));
    [530, 607, 730].forEach((x) => L(x, 308, x, 500));
    for (let i = 0; i < 6; i++) {
      const a = (S.armes || [])[i], top = 311 + i * 31;
      L(358, top + 26, 934, top + 26);
      let bonus = "";
      if (a) {
        const m = a.car == "f" ? Math.max(M.dex, M.for) : M[a.car || "for"];
        bonus = sg(m + (a.p ? C.BM : 0) + (+a.b || 0));
      }
      tf(`arme_${i + 1}_nom`, a ? a.n : "", 362, top + 2, 165, 22, { size: 9 });
      tf(`arme_${i + 1}_bonus`, bonus, 533, top + 2, 72, 22, { center: 1, size: 10 });
      tf(`arme_${i + 1}_degats`, a ? a.d : "", 610, top + 2, 117, 22, { size: 9 });
      tf(`arme_${i + 1}_notes`, a ? a.pr : "", 733, top + 2, 202, 22, { size: 7.5 });
    }

    // Capacités de classe : compteurs + atouts, répartis sur deux colonnes
    panel(352, 522, 588, 368, "CAPACITÉS DE CLASSE");
    L(647, 556, 647, 884);
    const cnt = [];
    if (S.res && S.res.n) cnt.push(`${S.res.n} : ${Math.max(0, S.res.max - (S.res.u || 0))}/${S.res.max}`);
    (S.cnt || []).forEach((q) => q.n && cnt.push(`${q.n} : ${Math.max(0, q.max - (q.u || 0))}/${q.max}`));
    const capTxt = [cnt.join("\n"), plain(S.traits)].filter(Boolean).join("\n\n");
    const ls = wrap(cl(capTxt), font, 7.5, 272 * k), half = Math.ceil(ls.length / 2);
    const left = ls.length > 40 ? ls.slice(0, half) : ls, right = ls.length > 40 ? ls.slice(half) : [];
    tf("capacites_classe_1", left.join("\n"), 358, 560, 284, 322, { multi: 1, size: 7.5 });
    tf("capacites_classe_2", right.join("\n"), 652, 560, 284, 322, { multi: 1, size: 7.5 });

    panel(352, 905, 280, 320, "TRAITS D'ESPÈCE");
    tf("traits_espece", "", 358, 940, 268, 280, { multi: 1, size: 8 });
    panel(647, 905, 293, 320, "DONS");
    tf("dons", c.dons.join("\n"), 653, 940, 281, 280, { multi: 1, size: 8 });

    /* ----- Page 2 : sorts ----- */
    page = p2;
    panel(16, 16, 209, 184);
    [["caractéristique", "CARACTÉRISTIQUE D'INCANTATION", 18, 34, (c.incNom || "").slice(0, 3).toUpperCase(), 15], ["modificateur", "MODIFICATEUR D'INCANTATION", 56, 44, C.inc ? sg(M[C.inc]) : "", 15], ["dd", "DD DE SAUVEGARDE CONTRE LES SORTS", 104, 44, C.dd ?? "", 15], ["attaque", "BONUS D'ATTAQUE AVEC UN SORT", 152, 46, C.att != null ? sg(C.att) : "", 15]].forEach(([n, lab, y, h, v, sz]) => {
      R(22, y, 62, h, { bw: 1 });
      tf(`incantation_${n}`, v, 24, y + 2, 58, h - 4, { center: 1, size: sz });
      const ls2 = wrap(lab, bold, 6.5, 110 * k);
      ls2.forEach((t, i) => T(t, 92, y + h / 2 - (ls2.length - 1) * 4 + i * 8 + 2, { s: 6.5, b: 1, col: INK }));
    });

    panel(238, 86, 390, 114, "EMPLACEMENTS DE SORTS");
    const SLN = [4, 3, 3, 3, 3, 2, 2, 1, 1];
    for (let lv = 1; lv <= 9; lv++) {
      const col = Math.floor((lv - 1) / 3), row = (lv - 1) % 3;
      const x = [246, 386, 516][col], y = 130 + row * 24;
      if (row === 0) { T("Total", x + 38, 116, { s: 5, col: INK }); T("Dépensés", x + 66, 116, { s: 5, col: INK }); }
      T(`NIVEAU ${lv}`, x, y + 9, { s: 6.5, b: 1, col: INK });
      tf(`emplacements_${lv}_total`, C.slots[lv - 1] || "", x + 38, y - 1, 24, 15, { center: 1, size: 9 });
      L(x + 38, y + 14, x + 62, y + 14, GREY);
      for (let j = 0; j < SLN[lv - 1]; j++) cbx(`emplacements_${lv}_${j + 1}`, j < (S.sl[lv] || 0), x + 66 + j * 16, y, 13);
    }

    const spellTable = (top, bottom, rows, from) => {
      panel(16, top, 612, bottom - top, "SORTS MINEURS & SORTS PRÉPARÉS");
      const hy = top + 58;
      [["Niveau", 24], ["Nom", 68], ["Portée", 303], ["Notes", 487]].forEach(([t, x]) => T(t, x, hy, { s: 6, col: INK }));
      T("Temps", 245, hy - 8, { s: 5.5, col: INK }); T("d'incant.", 245, hy, { s: 5.5, col: INK });
      T("Concentration, Rituel", 376, hy - 8, { s: 5.5, col: INK });
      T("& Matériel requis", 376, hy, { s: 5.5, col: INK });
      for (let r = 0; r < rows; r++) {
        const i = from + r, s = c.spells[i], t0 = top + 71 + r * 30.9;
        L(22, t0 + 24, 622, t0 + 24);
        tf(`sort_${i + 1}_niveau`, s ? (s.niveau === 99 ? "S" : s.niveau) : "", 22, t0 + 2, 38, 21, { center: 1, size: 9 });
        tf(`sort_${i + 1}_nom`, s ? s.nom : "", 66, t0 + 2, 172, 21, { size: 8.5 });
        tf(`sort_${i + 1}_temps`, s ? s.temps : "", 244, t0 + 2, 54, 21, { size: 6.5 });
        tf(`sort_${i + 1}_portee`, s ? s.portee : "", 300, t0 + 2, 72, 21, { size: 6.5 });
        cbx(`sort_${i + 1}_c`, !!(s && s.concentration), 376, t0 + 5, 12); T("C", 391, t0 + 15, { s: 6.5, b: 1, col: INK });
        cbx(`sort_${i + 1}_r`, !!(s && s.rituel), 411, t0 + 5, 12); T("R", 426, t0 + 15, { s: 6.5, col: INK });
        cbx(`sort_${i + 1}_m`, !!(s && (s.flags || []).some((f) => /(^|[^A-Za-zÀ-ÿ])M([^A-Za-zÀ-ÿ]|$)/.test(f))), 446, t0 + 5, 12); T("M", 461, t0 + 15, { s: 6.5, col: INK });
        tf(`sort_${i + 1}_notes`, s ? s.duree : "", 487, t0 + 2, 136, 21, { size: 6.5 });
      }
    };
    spellTable(214, 1228, 30, 0);
    // Pages de suite si plus de 30 sorts
    for (let from = 30; from < c.spells.length; from += 36) {
      page = doc.addPage([PW, PH]);
      spellTable(16, 1228, 36, from);
      T("Mise en page inspirée de la fiche officielle - générée depuis le site.", 24, 1236, { s: 5 });
    }
    page = p2;

    panel(645, 16, 295, 152, "APPARENCE");
    tf("apparence", "", 651, 40, 283, 122, { multi: 1, size: 8 });
    panel(645, 188, 295, 297, "HISTOIRE & PERSONNALITÉ");
    tf("histoire", "", 651, 212, 283, 232, { multi: 1, size: 8 });
    T("Alignement", 651, 455, { s: 6.5, col: INK });
    tf("alignement", "", 651, 458, 283, 20, { size: 9 });
    L(651, 479, 934, 479, GREY, 0.7);
    panel(645, 510, 295, 92, "LANGUES");
    tf("langues", (S.langues || []).join(", "), 651, 535, 283, 62, { multi: 1, size: 8 });
    panel(645, 622, 295, 425, "ÉQUIPEMENT");
    const eq = (S.inv || []).filter((o) => o.n).map((o) => (+o.q > 1 ? `${o.q} × ` : "") + o.n);
    tf("equipement", eq.join("\n"), 651, 648, 283, 265, { multi: 1, size: 8 });
    T("Lien avec des objets magiques", 651, 938, { s: 6.5, col: INK });
    for (let i = 0; i < 3; i++) {
      const y = 950 + i * 28;
      cbx(`objet_magique_lien_${i + 1}`, false, 660, y + 4, 14);
      tf(`objet_magique_${i + 1}`, "", 683, y, 250, 22, { size: 8.5 });
      L(683, y + 24, 934, y + 24, GREY, 0.7);
    }
    panel(645, 1062, 295, 125, "PIÈCES");
    [["PC", "pc"], ["PA", "pa"], ["PE", "pe"], ["PO", "po"], ["PP", "pp"]].forEach(([lab, id], i) => {
      const cx = 677 + i * 57;
      T(lab, cx, 1106, { c: 1, s: 6.5, col: INK });
      R(cx - 26, 1112, 52, 42, { bw: 1 });
      tf(`pieces_${id}`, (S.arg || {})[id] || "", cx - 24, 1114, 48, 38, { center: 1, size: 12 });
    });
    T("Mise en page inspirée de la fiche officielle - générée depuis le site.", 645, 1215, { s: 5 });

    // Aperçus corrects dans tous les lecteurs
    form.updateFieldAppearances(font);
    return doc.save();
  }

  return { grimoire, fiche, download, fname };
})();
if (typeof module !== "undefined") module.exports = PdfExport;
