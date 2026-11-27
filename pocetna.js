/* PAKUM — naslovna v6 (27.11.2026, Lazar: „da se mapa pomera kao na ShipMonk-u, šaljemo i u BiH, sredi ceo sajt na dole, ubaci demo prikaze TopOMS-a“)
   1) živa mapa Srbije i BiH: tačke se razmiču pod mišem i prstom pa se vraćaju, talasi kreću iz Niša,
      paketi lete ka gradovima, klik na grad šalje paket baš tamo
   2) brojevi se odbrojavaju kad dođu na ekran
   3) kartice ulaze redom pri skrolu
   4) „Kako radimo“: paket ide niz liniju koraka, a desno se menja demo ekran TopOMS-a
   5) demo prikazi TopOMS-a „ožive“ kad uđu u ekran
   6) v7: logoi brendova klize u dva reda (suprotni smerovi), stanu pod mišem i van ekrana
   Bez biblioteka. „Manje pokreta“ → ništa se ne kreće. Bez JS-a sve je vidljivo i u konačnom stanju. */
(() => {
  "use strict";

  const manjePokreta =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const imaIO = typeof IntersectionObserver === "function";
  const SVGNS = "http://www.w3.org/2000/svg";

  /** @param {number} p */
  const glatko = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  /** @param {number} n */
  const dve = (n) => (n < 10 ? "0" : "") + n;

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
    ".p4-usluge-lista",
    ".p4-mozaik",
    ".p4-sema-kol",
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
          // kartice koje već otkriva animacije.js (an-stavka, an-logo…) ne diramo: naše čišćenje bi im skinulo an-vidi
          if (/(^|\s)an-/.test(el.className)) return;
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
  const sTackama = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, document.documentElement.lang === "en" ? "," : ".");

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

  /* ─────────────────────────────  3. MAPA  ───────────────────────────── */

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

  /** @param {Element} put */
  const tackeIzPutanje = (put) =>
    (put.getAttribute("d") || "")
      .split("M")
      .slice(1)
      .map((s) => s.replace(/v0\s*$/, "").trim().split(" ").map(Number));

  /**
   * Platno sa tačkama (kao ShipMonk): tačke beže od miša/prsta i vraćaju se na mesto, talasi ih guraju.
   * @param {Element} omot
   * @param {SVGSVGElement} svg
   * @param {(x: number, y: number) => void} naKlik
   */
  function tackePlatno(omot, svg, naKlik) {
    const putanje = Array.from(svg.querySelectorAll(".p4-mapa-tacke"));
    const vb = (svg.getAttribute("viewBox") || "").split(/\s+/).map(Number);
    if (putanje.length === 0 || vb.length !== 4 || !(omot instanceof HTMLElement)) return null;
    const platno = document.createElement("canvas");
    platno.setAttribute("aria-hidden", "true");
    const ctx = platno.getContext("2d");
    if (!ctx) return null;
    omot.insertBefore(platno, svg);

    /** @type {{bx: number, by: number, ox: number, oy: number, vx: number, vy: number, bih: boolean}[]} */
    const tacke = [];
    putanje.forEach((p) => {
      const bih = p.classList.contains("je-bih");
      tackeIzPutanje(p).forEach(([x, y]) => tacke.push({ bx: x, by: y, ox: 0, oy: 0, vx: 0, vy: 0, bih }));
    });

    const R = 44;
    const SNAGA = 2.4;
    const OPRUGA = 0.055;
    const TRENJE = 0.84;
    const BRZINA = 0.17;
    const TRAKA = 11;
    const ZIVOT = 1500;
    const POL = 1.65;
    const NIVOI = 4;

    let s = 1;
    let dpr = 1;
    const mis = { x: 0, y: 0, ima: false };
    /** @type {{x: number, y: number, t0: number, jac: number}[]} */
    let talasi = [];
    let radi = false;
    let vidljivo = true;
    let raf = 0;
    let poslednje = 0;
    let pustiDodir = 0;

    function velicina() {
      const w = omot.clientWidth;
      const h = omot.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      platno.width = Math.round(w * dpr);
      platno.height = Math.round(h * dpr);
      s = w / vb[2];
      crtaj();
    }

    function crtaj() {
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, platno.width, platno.height);
      const k = dpr * s;
      ctx.setTransform(k, 0, 0, k, -vb[0] * k, -vb[1] * k);
      /** @type {{x: number, y: number}[][]} */
      const kante = Array.from({ length: NIVOI }, () => []);
      const mirneSrb = [];
      const mirneBih = [];
      for (const t of tacke) {
        const x = t.bx + t.ox;
        const y = t.by + t.oy;
        const pomak = Math.abs(t.ox) + Math.abs(t.oy);
        if (pomak < 2.2) (t.bih ? mirneBih : mirneSrb).push({ x, y });
        else kante[Math.min(NIVOI - 1, Math.floor(((pomak - 2.2) / 9) * NIVOI))].push({ x, y });
      }
      /**
       * @param {{x: number, y: number}[]} lista
       * @param {string} boja
       * @param {number} r
       */
      const tuf = (lista, boja, r) => {
        if (!lista.length) return;
        ctx.fillStyle = boja;
        ctx.beginPath();
        for (const t of lista) {
          ctx.moveTo(t.x + r, t.y);
          ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
        }
        ctx.fill();
      };
      tuf(mirneSrb, "rgba(255,255,255,0.22)", POL);
      tuf(mirneBih, "rgba(255,255,255,0.15)", POL);
      kante.forEach((lista, i) => {
        const t = (i + 1) / NIVOI;
        tuf(lista, `rgba(253,105,4,${(0.3 + 0.62 * t).toFixed(2)})`, POL + 0.55 * t);
      });
    }

    /** @param {number} sada */
    function okvir(sada) {
      if (!radi) return;
      const dt = Math.min(2.5, (sada - (poslednje || sada - 16.7)) / 16.7);
      poslednje = sada;
      talasi = talasi.filter((t) => sada - t.t0 < ZIVOT);
      let kretanje = 0;
      const R2 = R * R;
      for (const t of tacke) {
        const x = t.bx + t.ox;
        const y = t.by + t.oy;
        if (mis.ima) {
          const dx = x - mis.x;
          const dy = y - mis.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            const d = Math.sqrt(d2) || 0.01;
            const f = (1 - d / R) * SNAGA * dt;
            t.vx += (dx / d) * f;
            t.vy += (dy / d) * f;
          }
        }
        for (const w of talasi) {
          const dx = t.bx - w.x;
          const dy = t.by - w.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
          const r = (sada - w.t0) * BRZINA;
          const u = Math.abs(d - r);
          if (u < TRAKA) {
            const f = (1 - u / TRAKA) * w.jac * (1 - (sada - w.t0) / ZIVOT) * dt;
            t.vx += (dx / d) * f;
            t.vy += (dy / d) * f;
          }
        }
        t.vx += -t.ox * OPRUGA * dt;
        t.vy += -t.oy * OPRUGA * dt;
        const tr = Math.pow(TRENJE, dt);
        t.vx *= tr;
        t.vy *= tr;
        t.ox += t.vx * dt;
        t.oy += t.vy * dt;
        kretanje += Math.abs(t.vx) + Math.abs(t.vy) + Math.abs(t.ox) * 0.05 + Math.abs(t.oy) * 0.05;
      }
      crtaj();
      if (!mis.ima && !talasi.length && kretanje < 0.4) {
        // sve se smirilo: vrati tačke tačno na mesto i spavaj do sledećeg događaja
        for (const t of tacke) t.ox = t.oy = t.vx = t.vy = 0;
        crtaj();
        radi = false;
        return;
      }
      raf = requestAnimationFrame(okvir);
    }

    function budi() {
      if (radi || !vidljivo) return;
      radi = true;
      poslednje = 0;
      raf = requestAnimationFrame(okvir);
    }

    /**
     * @param {number} cx
     * @param {number} cy
     */
    const uMapu = (cx, cy) => {
      const r = omot.getBoundingClientRect();
      return { x: (cx - r.left) / s + vb[0], y: (cy - r.top) / s + vb[1] };
    };

    omot.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const p = uMapu(e.clientX, e.clientY);
      mis.x = p.x;
      mis.y = p.y;
      mis.ima = true;
      budi();
    });
    omot.addEventListener("pointerleave", () => {
      mis.ima = false;
    });
    omot.addEventListener("pointerdown", (e) => {
      const p = uMapu(e.clientX, e.clientY);
      talasi.push({ x: p.x, y: p.y, t0: performance.now(), jac: 1.1 });
      naKlik(p.x, p.y);
      budi();
    });
    /** @param {TouchEvent} e */
    const dodir = (e) => {
      const t = e.touches[0];
      if (!t) return;
      const p = uMapu(t.clientX, t.clientY);
      mis.x = p.x;
      mis.y = p.y;
      mis.ima = true;
      clearTimeout(pustiDodir);
      budi();
    };
    omot.addEventListener("touchstart", dodir, { passive: true });
    omot.addEventListener("touchmove", dodir, { passive: true });
    omot.addEventListener(
      "touchend",
      () => {
        clearTimeout(pustiDodir);
        pustiDodir = window.setTimeout(() => {
          mis.ima = false;
        }, 450);
      },
      { passive: true },
    );

    if (typeof ResizeObserver === "function") new ResizeObserver(velicina).observe(omot);
    else window.addEventListener("resize", velicina);
    velicina();

    return {
      /**
       * @param {number} x
       * @param {number} y
       * @param {number} jac
       */
      talas(x, y, jac) {
        talasi.push({ x, y, t0: performance.now(), jac });
        budi();
      },
      /** @param {boolean} v */
      vidi(v) {
        vidljivo = v;
        if (!v && radi) {
          radi = false;
          cancelAnimationFrame(raf);
        } else if (v) budi();
      },
    };
  }

  function mapa() {
    const svg = document.querySelector(".p4-mapa-svg");
    const figura = document.querySelector(".p4-mapa");
    const omot = document.querySelector(".p4-mapa-platno");
    if (!(svg instanceof SVGSVGElement) || !figura || !omot) return;
    const rute = svg.querySelector(".p4-mapa-rute");
    const iskre = svg.querySelector(".p4-mapa-iskre");
    const hub = svg.querySelector(".p4-hub");
    if (!rute || !iskre || !hub) return;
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

    const sveTacke = Array.from(svg.querySelectorAll(".p4-mapa-tacke")).flatMap(tackeIzPutanje);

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

    /**
     * @param {number} sada
     * @param {number} [cilj] indeks grada (klik na mapu)
     */
    function posalji(sada, cilj) {
      let i = cilj;
      if (i === undefined) {
        i = Math.floor(Math.random() * gradovi.length);
        if (i === poslednji) i = (i + 1) % gradovi.length;
      }
      poslednji = i;
      const g = gradovi[i];
      const put = /** @type {SVGPathElement} */ (svgEl("path", { class: "p4-ruta", d: luk(g) }, rute));
      const duz = put.getTotalLength();
      put.style.strokeDasharray = String(duz);
      put.style.strokeDashoffset = String(duz);
      const sjaj = svgEl("circle", { class: "p4-paket-sjaj", r: 6.5, cx: hx, cy: hy }, rute);
      const glava = svgEl("circle", { class: "p4-paket", r: 2.4, cx: hx, cy: hy }, rute);
      leti.push({ put, sjaj, glava, duz, t0: sada, traje: 1000 + duz * 5, g });
      if (platno) platno.talas(hx, hy, cilj === undefined ? 0.2 : 0.9);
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
      if (platno) platno.talas(f.g.x, f.g.y, 0.16);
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

    // klik ili dodir blizu grada → paket ide baš tamo
    /**
     * @param {number} x
     * @param {number} y
     */
    const naKlik = (x, y) => {
      if (!radi) return;
      let naj = -1;
      let najD = 30;
      gradovi.forEach((g, i) => {
        const d = Math.hypot(g.x - x, g.y - y);
        if (d < najD) {
          najD = d;
          naj = i;
        }
      });
      if (naj >= 0) posalji(performance.now(), naj);
    };
    const platno = tackePlatno(omot, svg, naKlik);
    if (platno) figura.classList.add("ima-platno");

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
    const odluci = () => {
      const sme = naEkranu && !document.hidden;
      if (platno) platno.vidi(sme);
      if (sme) kreni();
      else stani();
    };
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

  /* ─────────────────────────────  4. PUT PORUDŽBINE: KORACI + EKRAN TopOMS-a  ───────────────────────────── */

  /** @param {Element} d */
  function uzivi(d) {
    if (manjePokreta) return;
    d.classList.remove("je-ceka", "je-uziv");
    void (/** @type {HTMLElement} */ (d).offsetWidth);
    d.classList.add("je-uziv");
  }

  function putPorudzbine() {
    const put = document.querySelector(".p4-put");
    const lista = put ? put.querySelector(".p4-koraci") : null;
    if (!(put instanceof HTMLElement) || !(lista instanceof HTMLElement)) return;
    const stavke = Array.from(lista.querySelectorAll(":scope > li"));
    if (stavke.length < 2) return;

    // ekran desno (na širem ekranu): kopije demo prikaza iz koraka, vidi se jedan po jedan
    const ekran = document.createElement("div");
    ekran.className = "p4-k-ekran";
    ekran.setAttribute("aria-hidden", "true");
    const glava = document.createElement("p");
    glava.className = "p4-k-ekran-glava";
    const tackice = document.createElement("span");
    tackice.className = "p4-k-tackice";
    tackice.append(document.createElement("i"), document.createElement("i"), document.createElement("i"));
    const brEl = document.createElement("span");
    brEl.className = "p4-k-ekran-br";
    const naziv = document.createElement("b");
    glava.append(tackice, document.documentElement.lang === "en" ? "TopOMS · demo view " : "TopOMS · demo prikaz ", brEl, naziv);
    const telo = document.createElement("div");
    telo.className = "p4-k-ekran-telo";
    const ekrani = stavke.map((li) => {
      const d = li.querySelector(".p4-k-demo");
      if (!d) return null;
      const k = /** @type {Element} */ (d.cloneNode(true));
      k.classList.remove("p4-k-demo");
      k.classList.add("p4-e-demo");
      telo.appendChild(k);
      return k;
    });
    ekran.append(glava, telo);
    put.appendChild(ekran);
    put.classList.add("je-ziv");
    const imena = stavke.map((li) => {
      const s = li.querySelector(".p4-k-tekst strong");
      return s ? s.textContent || "" : "";
    });

    /** @type {HTMLElement | null} */
    let paket = null;
    if (!manjePokreta) {
      paket = document.createElement("span");
      paket.className = "p4-k-paket";
      paket.setAttribute("aria-hidden", "true");
      lista.prepend(paket);
    }

    let aktivan = -1;
    /** @param {number} i */
    const postavi = (i) => {
      if (i === aktivan) return;
      aktivan = i;
      stavke.forEach((li, k) => {
        li.classList.toggle("je-aktivan", k === i);
        li.classList.toggle("je-dostignut", k <= i);
      });
      ekrani.forEach((e, k) => {
        if (e) e.classList.toggle("je-prikazan", k === i);
      });
      naziv.textContent = imena[i];
      brEl.textContent = `${dve(i + 1)} / ${dve(stavke.length)}`;
      const e = ekrani[i];
      if (e && ekran.offsetParent !== null) uzivi(e);
    };

    let ceka = false;
    const izracunaj = () => {
      ceka = false;
      const fokus = (window.innerHeight || 800) * 0.45;
      const r0 = lista.getBoundingClientRect();
      const centri = stavke.map((li) => {
        const b = li.querySelector(".p4-k-br") || li;
        const r = b.getBoundingClientRect();
        return r.top + r.height / 2 - r0.top;
      });
      const prvi = centri[0];
      const posl = centri[centri.length - 1];
      const y = Math.max(prvi, Math.min(posl, fokus - r0.top));
      let i = 0;
      centri.forEach((c, k) => {
        if (y >= c - 1) i = k;
      });
      lista.style.setProperty("--napredak", `${(y - prvi).toFixed(1)}px`);
      if (paket) paket.style.transform = `translate(23px, ${y.toFixed(1)}px)`;
      postavi(i);
    };
    const zakazi = () => {
      if (ceka) return;
      ceka = true;
      requestAnimationFrame(izracunaj);
    };
    window.addEventListener("scroll", zakazi, { passive: true });
    window.addEventListener("resize", zakazi);
    izracunaj();
    // ekran desno: prvi prikaz oživi kad sekcija dođe na ekran
    prati(
      ekran,
      (vidi) => {
        const e = ekrani[aktivan];
        if (vidi && e) uzivi(e);
      },
      { threshold: 0.4 },
    );
  }

  /* ─────────────────────────────  5. DEMO PRIKAZI OŽIVE  ───────────────────────────── */

  function demoPrikazi() {
    if (manjePokreta || !imaIO) return;
    const io = new IntersectionObserver(
      (unosi) => {
        unosi.forEach((u) => {
          if (!u.isIntersecting) return;
          io.unobserve(u.target);
          uzivi(u.target);
        });
      },
      { threshold: 0.35 },
    );
    document.querySelectorAll(".p4-demo:not(.p4-e-demo)").forEach((d) => {
      d.classList.add("je-ceka");
      io.observe(d);
    });
  }

  /* ─────────────────────────────  6. BRENDOVI KLIZE  ───────────────────────────── */

  function trakaBrendova() {
    const traka = document.querySelector(".p4-traka");
    if (!(traka instanceof HTMLElement) || manjePokreta) return;
    /** @type {HTMLElement[]} */
    const redovi = [];
    traka.querySelectorAll(".p4-traka-red").forEach((r) => {
      if (r instanceof HTMLElement) redovi.push(r);
    });
    if (!redovi.length) return;
    // animacije.js je logotipima dao „an-logo“ (providni do ulaska u ekran) — klonovi bi ostali providni zauvek
    traka.querySelectorAll(".brand-logo").forEach((l) => {
      l.classList.remove("an-logo", "an-vidi");
      if (l instanceof HTMLElement) delete l.dataset.anK;
    });
    const originali = redovi.map((r) => Array.from(r.children));
    traka.classList.add("je-klizi");

    const slozi = () => {
      const sirina = traka.clientWidth;
      redovi.forEach((red, i) => {
        red.querySelectorAll("[data-klon]").forEach((k) => k.remove());
        const komplet = red.getBoundingClientRect().width; // jedan krug logoa, sa razmakom posle poslednjeg
        if (!komplet) return;
        const kopija = Math.ceil(sirina / komplet) + 1;
        for (let k = 0; k < kopija; k++) {
          originali[i].forEach((el) => {
            const c = /** @type {HTMLElement} */ (el.cloneNode(true));
            c.setAttribute("data-klon", "");
            c.setAttribute("aria-hidden", "true");
            red.appendChild(c);
          });
        }
        red.style.setProperty("--pomak", `${-Math.round(komplet)}px`);
        red.style.setProperty("--trajanje", `${Math.max(18, Math.round(komplet / 34))}s`);
      });
    };
    slozi();

    let poslednja = traka.clientWidth;
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(() => {
        const w = traka.clientWidth;
        if (Math.abs(w - poslednja) < 30) return;
        poslednja = w;
        slozi();
      }).observe(traka);
    }
    // van ekrana stoji — ne troši bateriju na telefonu
    prati(traka, (vidi) => traka.classList.toggle("je-van", !vidi), { threshold: 0 });
  }

  const pokreni = () => {
    otkrivanje();
    trakaBrendova();
    putPorudzbine();
    demoPrikazi();
    brojaci();
    mapa();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pokreni);
  else pokreni();
})();
