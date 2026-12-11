/* Asset/JS/entete.js - bandeau commun à toutes les pages (navigation, retour à la fiche, version) + mentions légales.
   Données : Asset/JS/site.json. Chaque page fournit <header class="top"><div class="hl" id="hnav"></div><div class="ht" id="hct"></div><div class="hr">…actions de la page…</div></header> et, si besoin, <footer id="ft"></footer>. */
(() => {
  /* Favicon commun : dé à 20 faces en bordeaux (Asset/image/dé 20.svg). Page à part : carte_interactive.html (n'utilise pas ce bandeau). */
  try {
    const src = (document.currentScript && document.currentScript.src) || "",
      href = new URL("../image/dé 20.svg", src || location.href).href;
    document
      .querySelectorAll('link[rel~="icon"],link[rel="shortcut icon"]')
      .forEach((l) => l.remove());
    const ic = document.createElement("link");
    ic.rel = "icon";
    ic.type = "image/svg+xml";
    ic.href = href;
    document.head.append(ic);
  } catch (err) {
    /* favicon facultatif */
  }
  const css = document.createElement("style");
  css.textContent = `header.top{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;padding:8px 16px;background:linear-gradient(180deg,#5e1914,#3d0f0b);color:#f6ead0;border-bottom:2px solid #c9a227;box-shadow:0 2px 10px rgba(0,0,0,.35);position:sticky;top:0;z-index:30}
header.top .hl,header.top .hr,header.top .hg{display:flex;flex-wrap:wrap;gap:6px;align-items:center}header.top .hr{justify-content:flex-end}header.top .ht{text-align:center}
header.top .hb,header.top .b,header.top .btn{min-height:34px;padding:0 10px;border:1px solid rgba(246,234,208,.7);border-radius:8px;background:transparent;color:#f6ead0;font:.85rem Medieval,Georgia,serif;display:inline-flex;align-items:center;text-decoration:none;cursor:pointer;white-space:nowrap}
header.top .hb:hover,header.top .b:hover,header.top .btn:hover{background:rgba(255,255,255,.14)}
header.top .hb[aria-current=page]{background:#f6ead0;color:#5e1914;border-color:#f6ead0;cursor:default}header.top .hb[disabled]{opacity:.5;cursor:not-allowed}
header.top .btn.perso{background:#1d6b6f;border-color:#7fd0d4;color:#fff}header.top .hb.fiche{font:700 1.2rem "Cinzel Deco",Georgia,serif;padding:0 18px;min-height:38px}
header.top #ver{font:.8rem Medieval,Georgia,serif;opacity:.85;margin-top:2px}header.top .sep{width:1px;height:26px;background:#c9a227;opacity:.75;margin:0 4px}
header.top .btn.tog{display:none}@media(max-width:1179px){header.top .btn.tog{display:inline-flex}}
@media(max-width:1250px){header.top{grid-template-columns:1fr}header.top .hl,header.top .hr{justify-content:center}}
footer#ft{margin:20px 16px 16px;padding:12px;text-align:center;font-size:.85rem;color:#5b4331;border-top:1px solid rgba(94,25,20,.28)}footer#ft a{color:#5e1914}`;
  document.head.append(css);
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
  async function init() {
    if (
      location.protocol === "file:" &&
      !document.getElementById("avis-file")
    ) {
      const h = document.querySelector("header.top"),
        a = document.createElement("div");
      a.id = "avis-file";
      a.setAttribute("role", "alert");
      a.style.cssText =
        "margin:10px 16px;padding:10px 14px;border:2px solid #a11a1a;border-radius:8px;background:#fbe9e7;color:#5b1111;font:1rem Georgia,serif";
      a.innerHTML =
        "<b>Le site est ouvert directement depuis un fichier.</b> Les navigateurs bloquent alors la lecture des données (JSON). Lancez-le depuis un serveur : dans le dossier du site, <code>python -m http.server 8000</code>, puis ouvrez <code>http://localhost:8000/</code> (ou hébergez-le, par exemple sur GitHub Pages).";
      if (h) h.insertAdjacentElement("afterend", a);
      else document.body.prepend(a);
    }
    const x = await fetch("Asset/JS/site.json")
      .then((r) => {
        if (!r.ok) throw Error("HTTP " + r.status);
        return r.json();
      })
      .catch((e) => {
        console.warn("site.json introuvable : " + e.message);
        return {};
      });
    const cur = (
        location.pathname.split("/").pop() || "index.html"
      ).toLowerCase(),
      home = x.accueil || { nom: "Fiche de personnage", href: "index.html" };
    const nav = x.navigation || [
      { nom: "Grimoire du mage dément", href: "Grimoire.html" },
    ];
    const libelle = async (n) => {
      if (!n.selon) return n;
      try {
        const c = await fetch(n.selon).then((r) => r.json()),
          f = JSON.parse(localStorage.getItem("fiche_dnd") || "null") || {},
          mc =
            f.mc &&
            f.mc.classe &&
            (f.mc.niveaux || []).some((l) => l >= 2 && l <= (+f.niv || 1))
              ? f.mc
              : null,
          r = (c.selon || []).find(
            (y) =>
              (y.classe && y.classe == f.classe) ||
              (y.sc && y.sc == f.sc) ||
              (mc &&
                ((y.classe && y.classe == mc.classe) ||
                  (y.sc && y.sc == mc.sc))),
          );
        return {
          ...n,
          nom: (c.bouton || {})[r ? r.mode : "familier"] || n.nom,
        };
      } catch (err) {
        return n;
      }
    };
    const navR = await Promise.all(nav.map(libelle));
    const item = (n, extra = "") =>
      !n.href
        ? `<button class="hb" disabled title="Page à venir">${esc(n.nom)}</button>`
        : n.href.toLowerCase() == cur
          ? `<a class="hb ${extra}" href="${esc(n.href)}" aria-current="page" onclick="return false">${esc(n.nom)}</a>`
          : `<a class="hb ${extra}" href="${esc(n.href)}">${esc(n.nom)}</a>`;
    const hn = document.getElementById("hnav"),
      hc = document.getElementById("hct"),
      ft = document.getElementById("ft");
    if (hn) hn.innerHTML = navR.map((n) => item(n)).join("");
    if (hc)
      hc.innerHTML =
        item(home, "fiche") +
        `<div id="ver">${esc(x.version || "")}${x.date ? " - " + esc(x.date) : ""}</div>`;
    if (ft) {
      const l = x.licence || {};
      ft.innerHTML = (x.legal || [])
        .map(
          (p) =>
            `<p style="margin:.3em 0">${esc(p).replace("{licence}", `<a href="${esc(l.url || "#")}" target="_blank" rel="noopener">${esc(l.texte || "licence")}</a>`)}</p>`,
        )
        .join("");
    }
  }
  window.Entete = { init };
})();
