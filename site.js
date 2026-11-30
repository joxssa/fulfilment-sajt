// @ts-check
(() => {
  const burger = document.getElementById("burger");
  const links = document.querySelector(".nav-links");
  if (burger && links) {
    const closeMenu = () => {
      links.classList.remove("open");
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", "Otvori meni");
    };
    burger.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Zatvori meni" : "Otvori meni");
    });
    links
      .querySelectorAll("a")
      .forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && links.classList.contains("open")) {
        closeMenu();
        burger.focus();
      }
    });
    document.addEventListener("click", (event) => {
      if (event.target instanceof Element && !event.target.closest("nav"))
        closeMenu();
    });
  }

  document.querySelectorAll(".nav-drop").forEach((drop) => {
    const button = drop.querySelector(".nav-drop-btn");
    if (!(button instanceof HTMLButtonElement)) return;
    /** @param {boolean} open */
    const setOpen = (open) => {
      drop.classList.toggle("open", open);
      button.setAttribute("aria-expanded", String(open));
    };
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      setOpen(!drop.classList.contains("open"));
    });
    document.addEventListener("click", (event) => {
      if (event.target instanceof Element && !event.target.closest(".nav-drop"))
        setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && drop.classList.contains("open")) {
        setOpen(false);
        button.focus();
      }
    });
  });

  // Obe forme (zahtev za ponudu i partnerska prijava) idu istim kanalom:
  // sus.rs → Slack #asistent, plus kopija u BizOMS (Fulfilment › Prijave sa sajta).
  const PRIMARY_URL = "https://sus.rs/api/pakum/prijava";

  // Brojevi sa kojih se prijava ne šalje (samo cifre, domaći oblik 06…). 30.11.2026: „Zlatni ključ"
  // (066240212 + jednom 069240212 greškom u kucanju).
  const BLOKIRANI_TELEFONI = ["066240212", "069240212"];
  // Sajt nije obavezan (Lazar 30.11.2026 ujutru: „nemoj da link bude obavezan"). Kad je upisan, polje
  // prima i adresu bez https:// i Instagram profil sa @, pa se ovde svodi na pun link.
  /** @param {string} unos */
  const urediSajt = (unos) => {
    const s = String(unos || "").trim();
    if (!s) return "";
    if (s.startsWith("@")) return `https://instagram.com/${s.slice(1)}`;
    return /^https?:\/\//i.test(s) ? s : `https://${s}`;
  };
  /** @param {string} broj */
  const domaciBroj = (broj) => {
    let cifre = String(broj || "").replace(/\D/g, "");
    if (cifre.startsWith("00381")) cifre = "0" + cifre.slice(5);
    else if (cifre.startsWith("381")) cifre = "0" + cifre.slice(3);
    else if (cifre.length && !cifre.startsWith("0")) cifre = "0" + cifre;
    return cifre;
  };
  /** @param {string} broj */
  const blokiranTelefon = (broj) => BLOKIRANI_TELEFONI.includes(domaciBroj(broj));

  // Meta „Lead" samo za prijavu koja liči na firmu (Lazar 30.11.2026: na oglas se javljaju ljudi koji traže
  // posao ili misle da poručuju robu, pa Meta uči na pogrešnim ljudima). Firma = upisan sajt ili Instagram,
  // PIB, mejl na domenu firme, ili DOO/PR/AD/SZR u imenu. Ostale prijave i dalje stižu u Slack i BizOMS,
  // samo strana potvrde ne javlja Meti „Lead" (?p=f / ?p=o ka /hvala/).
  const BESPLATNI_MEJL =
    /^(gmail|gmai|gmial|gamil|gnail|googlemail|yahoo|yaho|ymail|rocketmail|hotmail|hotmial|outlook|live|msn|icloud|me|mac|aol|mail|gmx|proton|protonmail|pm|yandex|abv|inbox|eunet|sbb|mts|ptt|beotel|orion|neobee|verat|open\.telekom|t-com|telekom)\.[a-z.]+$/i;
  const OZNAKA_FIRME = /(^|[\s,.(:])(d\.?\s?o\.?\s?o|a\.?\s?d|pr|szr|stur|ltd|llc|gmbh|inc)\.?(?=$|[\s,.)])/i;
  /** @param {Record<string, string>} data */
  const jeFirma = (data) => {
    if (String(data.sajt || "").trim()) return true;
    if (String(data.pib || "").replace(/\D/g, "").length >= 8) return true;
    const domen = String(data.email || "").trim().split("@")[1] || "";
    if (domen.includes(".") && !BESPLATNI_MEJL.test(domen)) return true;
    return OZNAKA_FIRME.test(`${data.ime || ""} ${data.firma || ""} ${data.brend || ""}`);
  };

  // Ista prijava više puta (Lazar 30.11.2026: jedna osoba je poslala 13 prijava): isti broj sa iste forme
  // u roku od 7 dana se ne šalje ponovo, posetilac vidi da je prijava primljena. Pamti se u localStorage;
  // kad skladište nije dostupno, forma radi kao ranije.
  const POSLATO_KLJUC = "pakum_poslato";
  const POSLATO_ROK_MS = 7 * 24 * 60 * 60 * 1000;
  /** @returns {Record<string, number>} */
  const procitajPoslato = () => {
    try {
      const zapis = JSON.parse(window.localStorage.getItem(POSLATO_KLJUC) || "{}");
      return zapis && typeof zapis === "object" ? zapis : {};
    } catch {
      return {};
    }
  };
  /** @param {string} formId @param {string} telefon */
  const vecPoslato = (formId, telefon) => {
    const broj = domaciBroj(telefon);
    if (!broj) return false;
    const kad = procitajPoslato()[`${formId}:${broj}`];
    return typeof kad === "number" && Date.now() - kad < POSLATO_ROK_MS;
  };
  /** @param {string} formId @param {string} telefon */
  const zapamtiPoslato = (formId, telefon) => {
    const broj = domaciBroj(telefon);
    if (!broj) return;
    try {
      const sada = Date.now();
      const zapis = procitajPoslato();
      for (const kljuc of Object.keys(zapis)) if (!(sada - zapis[kljuc] < POSLATO_ROK_MS)) delete zapis[kljuc];
      zapis[`${formId}:${broj}`] = sada;
      window.localStorage.setItem(POSLATO_KLJUC, JSON.stringify(zapis));
    } catch {
      /* bez pamćenja — sledeća prijava prolazi kao ranije */
    }
  };
  const BIZOMS_LEAD_URL = "https://bizdb.46.224.193.209.sslip.io/functions/v1/pakum-lead";

  // ---- Izvor prijave (Lazar 23.09.2026) ----
  // Pamti odakle je posetilac došao: klik sa Google oglasa (gclid/gbraid/wbraid), Facebook
  // (fbclid), utm_* iz sufiksa oglasa, ulazna strana i spoljni sajt sa kog je stigao.
  // Čuva se u localStorage 90 dana. Dolazak sa oznakom oglasa uvek preuzima zapis (važi
  // poslednji označen klik); dolazak sa spoljnog sajta menja samo zapis bez oznake; inače
  // ostaje sačuvani. Ide SAMO u kopiju za BizOMS (fulfilment_leads.raw.izvor) — sus.rs
  // dobija isto telo kao ranije.
  const IZVOR_KLJUC = "pakum_izvor";
  const IZVOR_ROK_MS = 90 * 24 * 60 * 60 * 1000;
  const IZVOR_BUDUCNOST_MS = 24 * 60 * 60 * 1000;
  const IZVOR_MAKS = 300;
  const IZVOR_PARAMETRI = [
    "gclid",
    "gbraid",
    "wbraid",
    "fbclid",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
  ];
  const IZVOR_POLJA = [...IZVOR_PARAMETRI, "landing", "referrer", "vreme"];
  // Funkcija pakum-lead odbija telo duže od 20.000 znakova; izvor nikad ne sme da obori prijavu.
  const BIZOMS_TELO_MAKS = 19000;
  const KONTROLNI_ZNACI = /[\u0000-\u001F\u007F]/g;

  /**
   * Tekst bez kontrolnih znakova, bez razmaka na krajevima, najviše IZVOR_MAKS znakova.
   * Skraćivanje ne ostavlja pola emodžija (usamljen surogat baza ne prima u jsonb).
   * @param {unknown} vrednost
   * @returns {string}
   */
  const ocistiIzvor = (vrednost) =>
    typeof vrednost === "string"
      ? vrednost
          .replace(KONTROLNI_ZNACI, "")
          .trim()
          .slice(0, IZVOR_MAKS)
          .replace(/[\uD800-\uDBFF]$/, "")
      : "";

  /**
   * Parametri oglasa iz adrese strane (samo poznati ključevi, očišćeni i skraćeni).
   * @param {string} search
   * @returns {Record<string, string>}
   */
  const parametriOglasa = (search) => {
    /** @type {Record<string, string>} */
    const nadjeno = {};
    const parametri = new URLSearchParams(search || "");
    for (const kljuc of IZVOR_PARAMETRI) {
      const vrednost = ocistiIzvor(parametri.get(kljuc));
      if (vrednost) nadjeno[kljuc] = vrednost;
    }
    return nadjeno;
  };

  /**
   * Spoljni referrer kao „host/putanja“ (bez upita i heša). Prazno za isti sajt
   * (i sa www. i bez njega) ili neispravnu adresu.
   * @param {string} referrer
   * @param {string} host hostname ove strane
   * @returns {string}
   */
  const spoljniReferrer = (referrer, host) => {
    if (!referrer) return "";
    let adresa;
    try {
      adresa = new URL(referrer);
    } catch {
      return "";
    }
    if (!adresa.hostname) return "";
    /** @param {string} ime */
    const bezWww = (ime) => ime.toLowerCase().replace(/^www\./, "");
    if (host && bezWww(adresa.hostname) === bezWww(host)) return "";
    return ocistiIzvor(adresa.hostname + adresa.pathname);
  };

  /**
   * Sačuvan zapis izvora: samo poznata polja, očišćena. null ako je neispravan, bez
   * vremena, stariji od 90 dana ili iz budućnosti (više od dan, zbog pomerenog sata).
   * @param {string | null} tekst
   * @param {number} sada
   * @returns {Record<string, string> | null}
   */
  const procitajIzvor = (tekst, sada) => {
    if (!tekst) return null;
    let sirovo;
    try {
      sirovo = JSON.parse(tekst);
    } catch {
      return null;
    }
    if (!sirovo || typeof sirovo !== "object" || Array.isArray(sirovo)) return null;
    /** @type {Record<string, string>} */
    const zapis = {};
    for (const kljuc of IZVOR_POLJA) {
      const vrednost = ocistiIzvor(sirovo[kljuc]);
      if (vrednost) zapis[kljuc] = vrednost;
    }
    const vreme = Date.parse(zapis.vreme || "");
    if (!Number.isFinite(vreme)) return null;
    if (sada - vreme >= IZVOR_ROK_MS || vreme - sada > IZVOR_BUDUCNOST_MS) return null;
    return zapis;
  };

  /**
   * Koji izvor važi posle ove posete i da li ga treba upisati.
   * @param {{ search: string, putanja: string, referrer: string, host: string, sacuvano: string | null, sada: number }} ulaz
   * @returns {{ zapis: Record<string, string>, upisi: boolean }}
   */
  const izracunajIzvor = ({ search, putanja, referrer, host, sacuvano, sada }) => {
    const oglas = parametriOglasa(search);
    /** @type {Record<string, string>} */
    const poseta = { ...oglas };
    const landing = ocistiIzvor(`${putanja || ""}${search || ""}`);
    if (landing) poseta.landing = landing;
    const spolja = spoljniReferrer(referrer, host);
    if (spolja) poseta.referrer = spolja;
    poseta.vreme = new Date(sada).toISOString();
    const prethodni = procitajIzvor(sacuvano, sada);
    // Facebook/Instagram dodaje fbclid i na neplaćene objave i link u bio-u — takav dolazak ne briše sačuvan klik sa Google oglasa
    const samoFbclid = Object.keys(oglas).every((kljuc) => kljuc === "fbclid");
    const googleKlik = !!prethodni && ["gclid", "gbraid", "wbraid"].some((kljuc) => kljuc in prethodni);
    if (Object.keys(oglas).length && !(samoFbclid && googleKlik)) return { zapis: poseta, upisi: true };
    if (Object.keys(oglas).length) return { zapis: prethodni, upisi: false };
    const prethodniOznacen = !!prethodni && IZVOR_PARAMETRI.some((kljuc) => kljuc in prethodni);
    if (prethodni && (!spolja || prethodniOznacen)) return { zapis: prethodni, upisi: false };
    return { zapis: poseta, upisi: true };
  };

  /**
   * Telo kopije za BizOMS: isti podaci kao za sus.rs plus „izvor“. Bez izvora (samo vreme)
   * ili kad bi telo prešlo granicu funkcije pakum-lead ide isto telo kao za sus.rs.
   * @param {Record<string, string>} data
   * @param {Record<string, string>} izvor
   * @param {string} osnovno telo za sus.rs
   * @returns {string}
   */
  const teloZaBizoms = (data, izvor, osnovno) => {
    if (!Object.keys(izvor).some((kljuc) => kljuc !== "vreme")) return osnovno;
    const telo = JSON.stringify({ ...data, izvor });
    return telo.length > BIZOMS_TELO_MAKS ? osnovno : telo;
  };

  /**
   * Beleži izvor pri svakom učitavanju strane. Blokiran ili pun localStorage (privatni
   * režim) ne sme da smeta formi: tada važi samo ova poseta.
   * @returns {Record<string, string>}
   */
  const zabeleziIzvor = () => {
    /** @type {Storage | null} */
    let skladiste = null;
    /** @type {string | null} */
    let sacuvano = null;
    try {
      skladiste = window.localStorage;
      sacuvano = skladiste.getItem(IZVOR_KLJUC);
    } catch {
      skladiste = null;
      sacuvano = null;
    }
    const lokacija = window.location;
    const { zapis, upisi } = izracunajIzvor({
      search: (lokacija && lokacija.search) || "",
      putanja: (lokacija && lokacija.pathname) || "",
      referrer: document.referrer || "",
      host: (lokacija && lokacija.hostname) || "",
      sacuvano,
      sada: Date.now(),
    });
    if (upisi && skladiste) {
      try {
        skladiste.setItem(IZVOR_KLJUC, JSON.stringify(zapis));
      } catch {
        /* skladište je puno ili blokirano; izvor ove posete i dalje ide uz prijavu */
      }
    }
    return zapis;
  };

  /** @type {Record<string, string>} */
  let izvorPosete = {};
  try {
    izvorPosete = zabeleziIzvor();
  } catch {
    izvorPosete = {};
  }

  /**
   * @typedef {Object} LeadSpec
   * @property {string} formId
   * @property {string} statusId
   * @property {string} fallbackId
   * @property {(value: (id: string) => string, form: HTMLFormElement) => { data: Record<string, string>, subject: string, lines: string[] }} build
   */

  /** @param {LeadSpec} spec */
  const bindLeadForm = (spec) => {
    const form = document.getElementById(spec.formId);
    const submit = form?.querySelector('button[type="submit"]');
    const status = document.getElementById(spec.statusId);
    const fallback = document.getElementById(spec.fallbackId);
    if (
      !(form instanceof HTMLFormElement) ||
      !(submit instanceof HTMLButtonElement) ||
      !status ||
      !(fallback instanceof HTMLAnchorElement)
    )
      return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled || !form.reportValidity()) return;
      /** @param {string} id */
      const value = (id) => {
        const field = form.querySelector(`#${id}`);
        return field instanceof HTMLInputElement ||
          field instanceof HTMLSelectElement ||
          field instanceof HTMLTextAreaElement
          ? field.value.trim()
          : "";
      };
      const { data, subject, lines } = spec.build(value, form);
      if (data.web) return;
      // Blokirani brojevi (Lazar 30.11.2026: „stavi da ne može više taj broj"): ista osoba je poslala
      // 15 prijava misleći da poručuje robu. Ništa se ne šalje (ni sus.rs, ni BizOMS, ni Meta Lead),
      // posetilac samo vidi da je prijava primljena.
      // Isto i za ponovljenu prijavu sa istog broja na istoj formi u roku od 7 dana (vecPoslato).
      if (blokiranTelefon(data.telefon) || vecPoslato(spec.formId, data.telefon)) {
        status.textContent = "Vašu prijavu smo već primili. Javićemo Vam se.";
        submit.disabled = true;
        submit.textContent = "Prijava je primljena";
        return;
      }
      const firma = jeFirma(data);
      submit.disabled = true;
      submit.textContent = "Šaljemo zahtev…";
      status.textContent = "Slanje je u toku.";
      fallback.hidden = true;
      // Animacija pakovanja (animacije.js). Ukras — nikad ne sme da obori slanje,
      // pa je svaki poziv u try/catch i radi samo ako je skript učitan.
      /** @type {{ pokreni?: (d: Record<string, string>) => void, uspeh?: () => Promise<void>, greska?: () => void } | null} */
      const paket =
        typeof window !== "undefined" ? /** @type {any} */ (window).PakumPaket || null : null;
      if (paket && typeof paket.pokreni === "function") {
        try {
          paket.pokreni(data);
        } catch {
          /* bez animacije, slanje ide dalje */
        }
      }
      // Forma sa engleskog sajta (data-lang="en"): u Slacku i BizOMS-u se vidi „EN:" ispred brenda, a kad
      // brenda nema (naslovna od 30.11) ispred imena/firme. Posle animacije, da nalepnica nosi čisto ime.
      if (form.dataset && form.dataset.lang === "en") {
        if (data.brend) data.brend = `EN: ${data.brend}`;
        else if (data.firma) data.firma = `EN: ${data.firma}`;
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const request = {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
          signal: controller.signal,
        };
        const primary = fetch(PRIMARY_URL, request);
        // Kopija u BizOMS (sa izvorom prijave). Dopunska: ne menja ishod slanja.
        try {
          const bizomsBody = teloZaBizoms(data, izvorPosete, request.body);
          fetch(BIZOMS_LEAD_URL, { ...request, body: bizomsBody, keepalive: true }).catch(() => {});
        } catch {
          /* kopija u BizOMS nije uspela; glavni kanal odlučuje */
        }
        const response = await primary;
        if (!response.ok) throw new Error("Slanje nije potvrđeno");
        // Paket „odlazi" pa tek onda otvaramo potvrdu; bez animacije je trenutno.
        if (paket && typeof paket.uspeh === "function") {
          try {
            await paket.uspeh();
          } catch {
            /* animacija nije uspela — potvrda svejedno ide */
          }
        }
        zapamtiPoslato(spec.formId, data.telefon);
        // Engleska verzija forme nosi data-thanks="/en/thank-you/". ?p=f = prijava liči na firmu → strana
        // potvrde javlja Meti „Lead"; ?p=o = ostale (Meta dobija samo „PrijavaBezFirme").
        window.location.assign(`${(form.dataset && form.dataset.thanks) || "/hvala/"}?p=${firma ? "f" : "o"}`);
      } catch {
        if (paket && typeof paket.greska === "function") {
          try {
            paket.greska();
          } catch {
            /* sloj će nestati sa stranicom */
          }
        }
        status.textContent =
          "Nismo dobili potvrdu da je zahtev primljen. Podaci su sačuvani u formi. Pokušajte ponovo ili ih pošaljite emailom.";
        fallback.href = `mailto:info@pakum.rs?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
        fallback.hidden = false;
        submit.disabled = false;
        submit.textContent = "Pokušaj ponovo";
      } finally {
        clearTimeout(timeout);
      }
    });
  };

  // Sajt koji nije adresa ni @profil: umesto opšte poruke pregledača („match the requested format")
  // kupac vidi šta tačno da upiše (tekst je u title atributu polja, sr ili en).
  for (const id of ["sajt", "q-sajt"]) {
    const polje = document.getElementById(id);
    if (!(polje instanceof HTMLInputElement) || typeof polje.setCustomValidity !== "function") continue;
    const proveri = () => {
      polje.setCustomValidity("");
      if (polje.validity && polje.validity.patternMismatch) polje.setCustomValidity(polje.title);
    };
    polje.addEventListener("input", proveri);
    polje.addEventListener("invalid", proveri);
  }

  // Zahtev za ponudu (naslovna). Lazar 30.11.2026: pet polja (ime i prezime ili firma, telefon, email,
  // vrsta robe, okvirni broj paketa), link sajta nije obavezan. „Dodatni podaci" (SKU, komadi, dimenzije,
  // težina, vrednost) idu u napomenu, da ugovor sa sus.rs i BizOMS ostane isti. „Ime i prezime / Naziv
  // firme" ide i u ime i u firmu: BizOMS traži firmu ili brend, sus.rs ime ili brend.
  bindLeadForm({
    formId: "prijava",
    statusId: "form-status",
    fallbackId: "email-fallback",
    build: (value, form) => {
      const en = Boolean(form && form.dataset && form.dataset.lang === "en");
      /** @type {Array<[string, string]>} */
      const dodatnaPolja = [
        ["sku", "Broj različitih proizvoda (SKU)"],
        ["komada", "Ukupan broj komada za skladištenje"],
        ["dimenzije", "Okvirne dimenzije"],
        ["tezina", "Prosečna težina (kg)"],
        ["vrednost", `Prosečna vrednost (${en ? "EUR" : "RSD"})`],
      ];
      const dodatno = dodatnaPolja
        .map(([id, natpis]) => [natpis, value(id).replace(/[\s.]+$/, "")])
        .filter(([, unos]) => unos)
        .map(([natpis, unos]) => `${natpis}: ${unos}.`);
      const ime = value("ime");
      const data = {
        brend: "",
        sajt: urediSajt(value("sajt")),
        proizvod: value("proizvod"),
        paketi: value("paketi"),
        interes: "",
        firma: ime,
        pib: "",
        ime,
        telefon: value("telefon"),
        email: value("email"),
        poruka: dodatno.join(" "),
        web: value("web"),
      };
      return {
        data,
        subject: `Ponuda — ${data.ime}`,
        lines: [
          "Zahtev za ponudu — fulfilment.rs",
          "",
          `Ime i prezime / firma: ${data.ime}`,
          `Telefon: ${data.telefon}`,
          `Email: ${data.email}`,
          `Vrsta robe: ${data.proizvod}`,
          `Paketa mesečno: ${data.paketi}`,
          `Sajt: ${data.sajt}`,
          `Dodatni podaci: ${data.poruka}`,
        ],
      };
    },
  });

  // Upitnik u četiri koraka (/zahtev-za-ponudu): ista polja ka serveru kao i
  // forma sa naslovne; dodatna pitanja (izvor, gde je roba, kada počinje) idu
  // u napomenu, da ugovor sa API-jem ostane nepromenjen.
  bindLeadForm({
    formId: "ponuda",
    statusId: "ponuda-status",
    fallbackId: "ponuda-fallback",
    build: (value) => {
      const izvor = value("q-izvor");
      const roba = value("q-roba");
      const pocetak = value("q-pocetak");
      const napomena = value("q-poruka");
      const dodatno = [
        roba ? `Roba je sada: ${roba}.` : "",
        pocetak ? `Početak saradnje: ${pocetak}.` : "",
        izvor ? `Za nas su čuli preko: ${izvor}.` : "",
        "Popunjeno kroz upitnik u četiri koraka.",
      ].filter(Boolean);
      const data = {
        brend: value("q-brend"),
        sajt: urediSajt(value("q-sajt")),
        proizvod: value("q-proizvod"),
        paketi: value("q-paketi"),
        interes: value("q-interes"),
        firma: value("q-firma"),
        pib: value("q-pib"),
        ime: value("q-ime"),
        telefon: value("q-telefon"),
        email: value("q-email"),
        poruka: [napomena, ...dodatno].filter(Boolean).join(" "),
        web: value("q-web"),
      };
      return {
        data,
        subject: `Ponuda — ${data.brend}`,
        lines: [
          "Zahtev za ponudu (upitnik u četiri koraka) — fulfilment.rs",
          "",
          `Ime: ${data.ime}`,
          `Telefon: ${data.telefon}`,
          `Email: ${data.email}`,
          `Firma: ${data.firma}`,
          `PIB: ${data.pib}`,
          `Brend: ${data.brend}`,
          `Proizvod: ${data.proizvod}`,
          `Sajt: ${data.sajt}`,
          `Paketa mesečno: ${data.paketi}`,
          `Usluge: ${data.interes}`,
          `Napomena: ${data.poruka}`,
        ],
      };
    },
  });

  // Partnerski program (/partnerski-program): ista polja ka serveru, mapirana da Slack poruka bude jasna.
  bindLeadForm({
    formId: "partner",
    statusId: "partner-status",
    fallbackId: "partner-fallback",
    build: (value) => {
      const naziv = value("p-naziv");
      const kanal = value("p-kanal");
      const doseg = value("p-doseg");
      const nacin = value("p-nacin");
      const poruka = value("p-poruka");
      const data = {
        brend: `PARTNER: ${naziv}`,
        sajt: value("p-link"),
        proizvod: value("p-proizvodi"),
        paketi: "",
        interes: `Partnerski program — ${nacin}`,
        firma: value("p-firma"),
        pib: "",
        ime: value("p-ime"),
        telefon: value("p-telefon"),
        email: value("p-email"),
        poruka: [`Kanal: ${kanal}.`, `Doseg: ${doseg}.`, poruka].filter(Boolean).join(" "),
        web: value("p-web"),
      };
      return {
        data,
        subject: `Partnerski program — ${naziv}`,
        lines: [
          "Prijava za partnerski program — fulfilment.rs",
          "",
          `Sajt/profil: ${naziv}`,
          `Link: ${data.sajt}`,
          `Kanal: ${kanal}`,
          `Doseg: ${doseg}`,
          `Način saradnje: ${nacin}`,
          `Proizvodi: ${data.proizvod}`,
          `Firma: ${data.firma}`,
          `Ime: ${data.ime}`,
          `Telefon: ${data.telefon}`,
          `Email: ${data.email}`,
          `Napomena: ${poruka}`,
        ],
      };
    },
  });

  // Vrednost skripte browser odbacuje; testovi (vm.runInNewContext) je koriste da
  // provere čistu logiku izvora bez DOM-a.
  return {
    izvor: {
      KLJUC: IZVOR_KLJUC,
      ROK_MS: IZVOR_ROK_MS,
      parametriOglasa,
      spoljniReferrer,
      procitajIzvor,
      izracunajIzvor,
      teloZaBizoms,
    },
    jeFirma,
  };
})();
