/* PAKUM — naslovna v5 (27.11.2026, Lazar: „animacije kao ShipMonk i Flow, naše boje“)
   1) živa mapa: paketi kreću iz Niša ka gradovima širom Srbije, kartica porudžbine se menja
   2) brojevi se odbrojavaju kad dođu na ekran
   3) kartice ulaze redom pri skrolu
   4) paket putuje kroz korake „Kako radimo“ i pali svaki korak
   Bez biblioteka. „Manje pokreta“ → ništa se ne kreće (mapa pokazuje nekoliko mirnih ruta).
   Sadržaj se nikad ne krije bez JS-a: klase i dodatni elementi nastaju samo ovde. */
(() => {
  "use strict";

  const manjePokreta =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const imaIO = typeof IntersectionObserver === "function";
  const SVGNS = "http://www.w3.org/2000/svg";

  /** @param {number} p */
  const glatko = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

  /**
   * @param {Element} el
   * @param {(vidi: boolean) => void} javi
   * @param {IntersectionObserverInit} [opcije]
   */
  function prati(el, javi, opcije) {
    if (!imaIO) {
      javi(true);
      return;
    }
    new IntersectionObserver(
      (unosi) => unosi.forEach((u) => javi(u.isIntersecting)),
      opcije || { threshold: 0.15 },
    ).observe(el);
  }

  /* ─────────────────────────────  1. KARTICE ULAZE REDOM  ───────────────────────────── */

  const GRUPE = [
    ".p4-pp",
    ".p4-sitne",
    ".p4-brend-mreza",
    ".p4-usluge-lista",
    ".p4-mozaik",
    ".p4-koraci",
    ".feature-grid",
    ".p4-razlozi",
    ".p4-koraci-uspravno",
  ];

  function otkrivanje() {
    if (manjePokreta || !imaIO) return;
    const io = new IntersectionObserver(
      (unosi) => {
        unosi.forEach((u) => {
          if (!u.isIntersecting) return;
          const el = u.target;
          el.classList.add("an-vidi");
          io.unobserve(el);
          // posle ulaska vraćamo elementu njegove prelaze (hover i sl.)
          setTimeout(() => {
            el.classList.remove("an-ulaz", "an-vidi");
            if (el instanceof HTMLElement) delete el.dataset.anKasni;
          }, 1300);
        });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.1 },
    );
    const visina = window.innerHeight || 800;
    GRUPE.forEach((sel) =>
      document.querySelectorAll(sel).forEach((grupa) => {
        Array.from(grupa.children).forEach((el, i) => {
          if (!(el instanceof HTMLElement) || el.getAttribute("aria-hidden") === "true") return;
          // ono što je već na ekranu se ne krije (bez treptanja pri učitavanju)
          if (el.getBoundingClientRect().top < visina) return;
          el.classList.add("an-ulaz");
          el.dataset.anKasni = String(Math.min(i % 6, 5));
          io.observe(el);
        });
      }),
    );
  }

  /* ─────────────────────────────  2. BROJAČI  ───────────────────────────── */

  /** @param {number} n */
  const sTackama = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  function brojaci() {
    if (manjePokreta) return;
    document.querySelectorAll("[data-broj]").forEach((el) => {
      if (!(el instanceof HTMLElement)) return;
      const cilj = Number(el.dataset.broj);
      if (!cilj) return;
      const konacno = el.textContent || "";
      const posle = el.dataset.posle || "";
      let pokrenut = false;
      prati(
        el,
        (vidi) => {
          if (!vidi || pokrenut) return;
          pokrenut = true;
          const t0 = performance.now();
          const traje = 1500;
          /** @param {number} sada */
          const korak = (sada) => {
            const p = Math.min(1, (sada - t0) / traje);
            const e = 1 - Math.pow(1 - p, 3);
            el.textContent = p < 1 ? sTackama(Math.round(cilj * e)) + posle : konacno;
            if (p < 1) requestAnimationFrame(korak);
          };
          requestAnimationFrame(korak);
        },
        { threshold: 0.6 },
      );
    });
  }

  /* ─────────────────────────────  3. MAPA: PAKETI IZ NIŠA  ───────────────────────────── */

  /**
   * @param {string} oznaka
   * @param {Record<string, string | number>} atributi
   * @param {Element} roditelj
   */
  function svgEl(oznaka, atributi, roditelj) {
    const el = document.createElementNS(SVGNS, oznaka);
    Object.keys(atributi).forEach((k) => el.setAttribute(k, String(atributi[k])));
    roditelj.appendChild(el);
    return el;
  }

  function mapa() {
    const svg = document.querySelector(".p4-mapa-svg");
    if (!svg) return;
    const tacke = svg.querySelector(".p4-mapa-tacke");
    const rute = svg.querySelector(".p4-mapa-rute");
    const iskre = svg.querySelector(".p4-mapa-iskre");
    const hub = svg.querySelector(".p4-hub");
    if (!tacke || !rute || !iskre || !hub) return;
    const hx = Number(hub.getAttribute("cx"));
    const hy = Number(hub.getAttribute("cy"));
    const gradovi = Array.from(svg.querySelectorAll(".p4-grad")).map((el) => ({
      el,
      x: Number(el.getAttribute("cx")),
      y: Number(el.getAttribute("cy")),
      ime: el.getAttribute("data-grad") || "",
    }));
    if (!gradovi.length) return;

    /** @param {{x: number, y: number}} g */
    const luk = (g) => {
      const dx = g.x - hx;
      const dy = g.y - hy;
      const d = Math.hypot(dx, dy) || 1;
      let nx = -dy / d;
      let ny = dx / d;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      const savij = Math.min(64, d * 0.3);
      const cx = (hx + g.x) / 2 + nx * savij;
      const cy = (hy + g.y) / 2 + ny * savij;
      return `M${hx} ${hy}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${g.x} ${g.y}`;
    };

    if (manjePokreta) {
      gradovi.slice(0, 9).forEach((g) => {
        svgEl("path", { class: "p4-ruta", d: luk(g), opacity: 0.45 }, rute);
        g.el.classList.add("je-stigao");
      });
      return;
    }

    const sveTacke = (tacke.getAttribute("d") || "")
      .split("M")
      .slice(1)
      .map((s) => s.replace(/v0\s*$/, "").trim().split(" ").map(Number));

    const kartica = document.querySelector(".p4-mapa-kartica");
    const kGrad = kartica ? kartica.querySelector('[data-mk="grad"]') : null;
    const kBroj = kartica ? kartica.querySelector('[data-mk="broj"]') : null;
    let broj = 24816;
    let karticaPromenjena = 0;

    /** @type {{put: SVGPathElement, sjaj: Element, glava: Element, duz: number, t0: number, traje: number, g: {el: Element, x: number, y: number, ime: string}}[]} */
    let leti = [];
    const bazen = Array.from({ length: 18 }, () =>
      svgEl("circle", { class: "p4-iskra", r: 1.8, cx: hx, cy: hy, opacity: 0 }, iskre),
    );
    let bazenI = 0;
    let poslednji = -1;
    let sledeciPaket = 0;
    let sledecaIskra = 0;
    let radi = false;
    let raf = 0;

    /** @param {number} sada */
    function posalji(sada) {
      let i = Math.floor(Math.random() * gradovi.length);
      if (i === poslednji) i = (i + 1) % gradovi.length;
      poslednji = i;
      const g = gradovi[i];
      const put = /** @type {SVGPathElement} */ (svgEl("path", { class: "p4-ruta", d: luk(g) }, rute));
      const duz = put.getTotalLength();
      put.style.strokeDasharray = String(duz);
      put.style.strokeDashoffset = String(duz);
      const sjaj = svgEl("circle", { class: "p4-paket-sjaj", r: 6.5, cx: hx, cy: hy }, rute);
      const glava = svgEl("circle", { class: "p4-paket", r: 2.4, cx: hx, cy: hy }, rute);
      leti.push({ put, sjaj, glava, duz, t0: sada, traje: 1000 + duz * 5, g });
    }

    /**
     * @param {{put: SVGPathElement, sjaj: Element, glava: Element, g: {el: Element, x: number, y: number, ime: string}}} f
     * @param {number} sada
     */
    function stigao(f, sada) {
      f.sjaj.remove();
      f.glava.remove();
      f.g.el.classList.add("je-stigao");
      setTimeout(() => f.g.el.classList.remove("je-stigao"), 1700);
      const talas = svgEl("circle", { class: "p4-talas", cx: f.g.x, cy: f.g.y, r: 3 }, rute);
      talas.animate([{ transform: "scale(1)", opacity: 0.9 }, { transform: "scale(5)", opacity: 0 }], {
        duration: 1000,
        easing: "ease-out",
      }).onfinish = () => talas.remove();
      f.put.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, delay: 300, fill: "forwards" }).onfinish =
        () => f.put.remove();
      if (kartica instanceof HTMLElement && kGrad && kBroj && sada - karticaPromenjena > 2600) {
        karticaPromenjena = sada;
        broj += 1 + Math.floor(Math.random() * 6);
        kBroj.textContent = `#${broj}`;
        kGrad.textContent = f.g.ime;
        kartica.classList.remove("je-novo");
        void kartica.offsetWidth;
        kartica.classList.add("je-novo");
      }
    }

    function iskra() {
      if (!sveTacke.length) return;
      const [x, y] = sveTacke[Math.floor(Math.random() * sveTacke.length)];
      const c = bazen[bazenI];
      bazenI = (bazenI + 1) % bazen.length;
      c.setAttribute("cx", String(x));
      c.setAttribute("cy", String(y));
      c.animate([{ opacity: 0 }, { opacity: 0.85 }, { opacity: 0 }], { duration: 1500, easing: "ease-in-out" });
    }

    /** @param {number} sada */
    function okvir(sada) {
      if (!radi) return;
      if (sada >= sledeciPaket) {
        posalji(sada);
        sledeciPaket = sada + 620 + Math.random() * 420;
      }
      if (sada >= sledecaIskra) {
        iskra();
        sledecaIskra = sada + 110;
      }
      for (let k = leti.length - 1; k >= 0; k--) {
        const f = leti[k];
        const p = Math.min(1, (sada - f.t0) / f.traje);
        const l = f.duz * glatko(p);
        f.put.style.strokeDashoffset = String(f.duz - l);
        const t = f.put.getPointAtLength(l);
        const x = t.x.toFixed(1);
        const y = t.y.toFixed(1);
        f.glava.setAttribute("cx", x);
        f.glava.setAttribute("cy", y);
        f.sjaj.setAttribute("cx", x);
        f.sjaj.setAttribute("cy", y);
        if (p >= 1) {
          stigao(f, sada);
          leti.splice(k, 1);
        }
      }
      raf = requestAnimationFrame(okvir);
    }

    function kreni() {
      if (radi) return;
      radi = true;
      sledeciPaket = 0;
      raf = requestAnimationFrame(okvir);
    }
    function stani() {
      if (!radi) return;
      radi = false;
      cancelAnimationFrame(raf);
      leti.forEach((f) => {
        f.put.remove();
        f.sjaj.remove();
        f.glava.remove();
      });
      leti = [];
    }

    let naEkranu = false;
    const odluci = () => (naEkranu && !document.hidden ? kreni() : stani());
    prati(
      svg,
      (vidi) => {
        naEkranu = vidi;
        odluci();
      },
      { threshold: 0.05 },
    );
    document.addEventListener("visibilitychange", odluci);
  }

  /* ─────────────────────────────  4. PAKET KROZ KORAKE  ───────────────────────────── */

  function koraci() {
    const lista = document.querySelector(".p4-koraci");
    if (!(lista instanceof HTMLElement) || manjePokreta) return;
    const stavke = Array.from(lista.querySelectorAll(":scope > li"));
    if (stavke.length < 2) return;
    const paket = document.createElement("span");
    paket.className = "p4-k-paket";
    paket.setAttribute("aria-hidden", "true");
    paket.style.opacity = "0";
    lista.prepend(paket);

    const PUT = 850;
    const STOJI = 750;
    const KRAJ = 600;
    const ciklus = stavke.length * STOJI + (stavke.length - 1) * PUT + KRAJ;
    /** @type {{x: number, y: number}[]} */
    let tacke = [];
    let t0 = 0;
    let radi = false;
    let raf = 0;
    let aktivan = -2;

    const izmeri = () => {
      const r0 = lista.getBoundingClientRect();
      tacke = stavke.map((li) => {
        const r = (li.querySelector(".p4-k-br") || li).getBoundingClientRect();
        return { x: r.left - r0.left + r.width / 2, y: r.top - r0.top + r.height / 2 };
      });
    };

    /** @param {number} i */
    const upali = (i) => {
      if (i === aktivan) return;
      aktivan = i;
      stavke.forEach((li, k) => li.classList.toggle("je-aktivan", k === i));
    };

    /** @param {number} sada */
    function okvir(sada) {
      if (!radi) return;
      if (!t0 || sada - t0 >= ciklus) {
        t0 = sada;
        izmeri();
      }
      let ost = sada - t0;
      let x = tacke[0].x;
      let y = tacke[0].y;
      let vid = 1;
      let i = -1;
      for (let k = 0; k < tacke.length; k++) {
        x = tacke[k].x;
        y = tacke[k].y;
        if (ost < STOJI) {
          i = k;
          break;
        }
        ost -= STOJI;
        if (k === tacke.length - 1) {
          vid = Math.max(0, 1 - ost / KRAJ);
          break;
        }
        if (ost < PUT) {
          const e = glatko(ost / PUT);
          x += (tacke[k + 1].x - x) * e;
          y += (tacke[k + 1].y - y) * e;
          break;
        }
        ost -= PUT;
      }
      paket.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      paket.style.opacity = String(vid);
      upali(i);
      raf = requestAnimationFrame(okvir);
    }

    prati(
      lista,
      (vidi) => {
        if (vidi && !radi) {
          radi = true;
          t0 = 0;
          raf = requestAnimationFrame(okvir);
        } else if (!vidi && radi) {
          radi = false;
          cancelAnimationFrame(raf);
          upali(-1);
          paket.style.opacity = "0";
        }
      },
      { threshold: 0.25 },
    );
  }

  const pokreni = () => {
    otkrivanje();
    brojaci();
    mapa();
    koraci();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pokreni);
  else pokreni();
})();
