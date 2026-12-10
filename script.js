/* Označava u bočnom izborniku odjeljak koji je trenutno na ekranu. */
const poveznice = [...document.querySelectorAll(".bok li a")];

const promatrac = new IntersectionObserver((unosi) => {
  for (const unos of unosi) {
    if (!unos.isIntersecting) continue;
    for (const a of poveznice) a.removeAttribute("aria-current");
    const aktivna = poveznice.find((a) => a.hash === "#" + unos.target.id);
    if (aktivna) {
      aktivna.setAttribute("aria-current", "true");
      aktivna.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
}, { rootMargin: "-10% 0px -80% 0px" });

document.querySelectorAll("main section").forEach((s) => promatrac.observe(s));

// Gumbi za slušanje: svaki gumb pokreće jednu vrstu sviranja (pokreni u zvuk.js).
// postavke je funkcija koja u trenutku klika pročita kontrole na stranici (red, napetost, k i n).
// U svakom trenutku svira najviše jedan gumb; klik na drugi gumb prvo zaustavi onaj koji svira.
const GUMBI_ZA_SLUSANJE = [
    { id: 'gumb-slucajno', vrsta: 'slucajno', natpis: '▶ Poslušaj slučajne tonove' },
    { id: 'gumb-pravila',  vrsta: 'pravila',  natpis: '▶ Poslušaj lanac iz pravila' },
    { id: 'gumb-melodije', vrsta: 'melodije', natpis: '▶ Poslušaj lanac naučen iz melodija' },
    { id: 'gumb-visi-red', vrsta: 'visi-red', natpis: '▶ Poslušaj lanac višeg reda',
      postavke: () => ({ red: Number(document.getElementById('izbor-reda').value) }) },
    { id: 'gumb-ritam',    vrsta: 'ritam',    natpis: '▶ Poslušaj lanac s euklidskim ritmom' },
    { id: 'gumb-isprobaj-ritam', vrsta: 'samo-ritam', natpis: '▶ Poslušaj ritam',
      postavke: () => procitajRitam() },
    { id: 'gumb-napetost', vrsta: 'napetost', natpis: '▶ Poslušaj',
      postavke: () => ({ napetost: Number(document.getElementById('klizac-napetosti').value) }) },
];

let gumbKojiSvira = null;   // podaci o gumbu koji trenutno svira (ili null)

function vratiNatpis(podaci) {
    document.getElementById(podaci.id).textContent = podaci.natpis;
}

function zaustaviSviranje() {
    if (gumbKojiSvira !== null) {
        zaustavi();
        vratiNatpis(gumbKojiSvira);
        gumbKojiSvira = null;
    }
}

function pokreniGumb(podaci) {
    const postavke = podaci.postavke ? podaci.postavke() : {};
    if (postavke === null) return;   // neispravan unos (npr. k > n)
    pokreni(podaci.vrsta, postavke);
    document.getElementById(podaci.id).textContent = '■ Zaustavi';
    gumbKojiSvira = podaci;
}

for (const podaci of GUMBI_ZA_SLUSANJE) {
    const gumb = document.getElementById(podaci.id);
    if (!gumb) continue;   // gumb nije na stranici
    gumb.addEventListener('click', () => {
        const istiGumb = (gumbKojiSvira === podaci);
        zaustaviSviranje();
        if (!istiGumb) pokreniGumb(podaci);
    });
}

// Ako se promijeni kontrola gumba koji upravo svira, svirka se ponovno pokrene s novim postavkama
function ponovnoAkoSvira(idGumba) {
    if (gumbKojiSvira !== null && gumbKojiSvira.id === idGumba) {
        const podaci = gumbKojiSvira;
        zaustaviSviranje();
        pokreniGumb(podaci);
    }
}

// Lanci višeg reda: promjena reda dok svira
const izborReda = document.getElementById('izbor-reda');
if (izborReda) izborReda.addEventListener('change', () => ponovnoAkoSvira('gumb-visi-red'));

// Napetost: klizač mijenja napetost odmah, dok glazba svira
const klizac = document.getElementById('klizac-napetosti');
if (klizac) {
    klizac.addEventListener('input', () => {
        const tau = Number(klizac.value);
        document.getElementById('vrijednost-napetosti').textContent = tau.toFixed(2).replace('.', ',');
        postaviNapetost(tau);
    });
}

// Isprobavanje euklidskog ritma: pročita k i n, ispiše ritam znakovima x i . (ili poruku o grešci)
function procitajRitam() {
    const k = Number(document.getElementById('ritam-k').value);
    const n = Number(document.getElementById('ritam-n').value);
    const ispis = document.getElementById('ritam-ispis');
    try {
        ispis.textContent = euklidskiRitam(k, n).map(b => (b ? 'x' : '.')).join('');
        ispis.classList.remove('greska');
        return { k, n };
    } catch (greska) {
        ispis.textContent = 'k mora biti cijeli broj od 0 do n';
        ispis.classList.add('greska');
        return null;
    }
}

for (const polje of ['ritam-k', 'ritam-n']) {
    const el = document.getElementById(polje);
    if (el) el.addEventListener('input', () => { procitajRitam(); ponovnoAkoSvira('gumb-isprobaj-ritam'); });
}
for (const gumb of document.querySelectorAll('.izbor-ritma')) {
    gumb.addEventListener('click', () => {
        document.getElementById('ritam-k').value = gumb.dataset.k;
        document.getElementById('ritam-n').value = gumb.dataset.n;
        procitajRitam();
        ponovnoAkoSvira('gumb-isprobaj-ritam');
    });
}

// Prikaz jednog odjeljka: vidi se samo odjeljak odabran u izborniku, ostali su skriveni.
// Poveznica unutar teksta (npr. na izvor u Literaturi) otvara odjeljak u kojem je cilj.
const odjeljci = [...document.querySelectorAll("main section")];

function prikaziOdjeljak() {
    const cilj = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    const odjeljak = (cilj && cilj.closest("main section")) || odjeljci[0];
    for (const s of odjeljci) s.hidden = (s !== odjeljak);
    for (const a of poveznice) {
        if (a.hash === "#" + odjeljak.id) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
    }
    if (cilj) cilj.scrollIntoView();
    else window.scrollTo(0, 0);
}

window.addEventListener("hashchange", prikaziOdjeljak);
prikaziOdjeljak();
