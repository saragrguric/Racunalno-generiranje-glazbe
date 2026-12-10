// -------------------------- Zvuk (Web Audio): radi samo u pregledniku -------------------------

const TONIKA_MIDI = 60;                 // C4
const LJESTVICA_DUR = [0, 2, 4, 5, 7, 9, 11];
const BROJ_STANJA = 12;                 // stupnjevi od C4 (0) do G5 (11), kao u Donahueovoj matrici
const POCETNO_STANJE = 7;               // C5
const GLASNOCA = 0.2;                   // glasnoća tona melodije
const GLASNOCA_BUBNJA = 0.6;            // najveća glasnoća bubnja
const TRAJANJE_NAPADA = 0.02;           // sekunde
const RAZMAK_TONOVA = 0.32;             // sekunde između početka dva tona kad svira bez ritma
const ZAKAZIVANJE_UNAPRIJED = 0.25;     // koliko sekundi unaprijed naručujemo tonove
const PROVJERA_SVAKIH_MS = 50;          // koliko često provjeravamo treba li naručiti nove tonove
const VRIJEME_UTISAVANJA = 0.03;        // vremenska konstanta utišavanja pri zaustavljanju (sekunde)
const ALFA_IZGLADIVANJA = 0.01;         // izglađivanje pri učenju matrice iz melodija
const NAJVECI_RED = 3;                  // najveći red lanca višeg reda
const KORAKA_U_TAKTU = 16;              // jedan korak je šesnaestinka takta
const RITAM_MELODIJE = euklidskiRitam(7, KORAKA_U_TAKTU);   // x..x.x.x..x.x.x.
const RITAM_BUBNJA = euklidskiRitam(4, KORAKA_U_TAKTU);     // x...x...x...x...  udarac na svaku četvrtinku
const TEMPO_RITMA = 90;                 // udaraca u minuti za gumb u poglavlju Ritam
const TEMPO_MIRNO = 60;                 // tempo za napetost 0 (Prechtl, tablica 4.1)
const TEMPO_NAPETO = 120;               // tempo za napetost 1 (Prechtl, tablica 4.1)
const JEDNOLIKA = jednolikaMatrica(BROJ_STANJA);

// Stanje svirača: mijenja se dok svira
let kontekst = null;                    // zvučni sustav preglednika, stvara se na prvi klik
let glavnoPojacalo = null;              // zajednička glasnoća svih tonova jedne svirke
let satZakazivanja = null;              // identifikator ponavljane provjere (setInterval)
let sljedeciPocetak = 0;                // trenutak na satu zvuka u kojem počinje sljedeći ton ili korak
let slucajniBroj = null;                // funkcija koja vraća sljedeći slučajni broj iz [0, 1)
let trenutnoStanje = POCETNO_STANJE;
let matricaPrijelaza = null;            // matrica lanca prvog reda
let model = null;                       // tablice za lanac višeg reda (null ako se ne koristi)
let red = 1;                            // red lanca višeg reda
let povijest = [];                      // zadnji odsvirani tonovi (za lanac višeg reda)
let ritamMelodije = null;               // niz nula i jedinica ili null (tonovi u jednakim razmacima)
let ritamBubnja = null;                 // niz nula i jedinica ili null (bez bubnja)
let napetost = null;                    // broj od 0 do 1 ili null (bez napetosti)
let korak = 0;                          // redni broj koraka od početka svirke

// Funkcija koja naručuje jedan ton na satu zvuka: oscilator preko pojačala s ovojnicom (napad, pa eksponencijalno utišavanje)
function zakaziTon(kontekst, izlaz, frekvencija, pocetak, trajanje) {
    const oscilator = kontekst.createOscillator();
    const pojacalo = kontekst.createGain();
    oscilator.type = 'triangle';
    oscilator.frequency.value = frekvencija;
    pojacalo.gain.setValueAtTime(0, pocetak);
    pojacalo.gain.linearRampToValueAtTime(GLASNOCA, pocetak + TRAJANJE_NAPADA);
    pojacalo.gain.exponentialRampToValueAtTime(0.0001, pocetak + trajanje);
    oscilator.connect(pojacalo);
    pojacalo.connect(izlaz);
    oscilator.start(pocetak);
    oscilator.stop(pocetak + trajanje);
}

// Funkcija koja naručuje jedan udarac bubnja: sinusni val kojem frekvencija brzo pada sa 150 na 40 Hz
function zakaziBubanj(pocetak, glasnoca) {
    const oscilator = kontekst.createOscillator();
    const pojacalo = kontekst.createGain();
    oscilator.type = 'sine';
    oscilator.frequency.setValueAtTime(150, pocetak);
    oscilator.frequency.exponentialRampToValueAtTime(40, pocetak + 0.15);
    pojacalo.gain.setValueAtTime(glasnoca, pocetak);
    pojacalo.gain.exponentialRampToValueAtTime(0.0001, pocetak + 0.3);
    oscilator.connect(pojacalo);
    pojacalo.connect(glavnoPojacalo);
    oscilator.start(pocetak);
    oscilator.stop(pocetak + 0.3);
}

// Funkcija koja bira sljedeće stanje lanca: lanac višeg reda, ili redak matrice (kod napetosti pomiješan s jednolikim)
function sljedeceStanje() {
    const u = slucajniBroj();
    if (model !== null) {
        return sljedeceStanjeReda(model, povijest, red, u);
    }
    let redak = matricaPrijelaza[trenutnoStanje];
    if (napetost !== null) {
        redak = pomijesajRetke(redak, JEDNOLIKA[trenutnoStanje], napetost);   // P(tau) = (1 - tau) P1 + tau P2
    }
    return odaberiSljedeceStanje(redak, u);
}

// Funkcija koja naručuje trenutni ton melodije i prelazi u sljedeće stanje
function zakaziTonMelodije(pocetak, trajanje) {
    const midiBroj = midiIzStupnja(trenutnoStanje, TONIKA_MIDI, LJESTVICA_DUR);
    zakaziTon(kontekst, glavnoPojacalo, frekvencijaIzMidi(midiBroj), pocetak, trajanje);
    trenutnoStanje = sljedeceStanje();
    povijest.push(trenutnoStanje);
    if (povijest.length > NAJVECI_RED) {
        povijest.shift();
    }
}

// Funkcija koja vraća trajanje jednog koraka (šesnaestinke) u sekundama; kod napetosti tempo je 60 + 60 tau
function trajanjeKoraka() {
    const tempo = (napetost === null) ? TEMPO_RITMA : (1 - napetost) * TEMPO_MIRNO + napetost * TEMPO_NAPETO;
    return 60 / (4 * tempo);
}

// Funkcija koja naručuje sve tonove čiji početak pada u sljedećih ZAKAZIVANJE_UNAPRIJED sekundi
function zakaziDoSada() {
    while (sljedeciPocetak < kontekst.currentTime + ZAKAZIVANJE_UNAPRIJED) {
        if (ritamMelodije === null && ritamBubnja === null) {
            // bez ritma: tonovi u jednakim razmacima
            zakaziTonMelodije(sljedeciPocetak, RAZMAK_TONOVA);
            sljedeciPocetak += RAZMAK_TONOVA;
        } else {
            // s ritmom: u svakom koraku svira svaka dionica koja u svom ritmu ima 1
            const trajanje = trajanjeKoraka();
            if (ritamMelodije !== null && ritamMelodije[korak % ritamMelodije.length] === 1) {
                zakaziTonMelodije(sljedeciPocetak, 2 * trajanje);
            }
            if (ritamBubnja !== null && ritamBubnja[korak % ritamBubnja.length] === 1) {
                const glasnoca = (napetost === null) ? GLASNOCA_BUBNJA : napetost * GLASNOCA_BUBNJA;
                zakaziBubanj(sljedeciPocetak, glasnoca + 0.0001);   // exponentialRamp ne smije krenuti od 0
            }
            korak++;
            sljedeciPocetak += trajanje;
        }
    }
}

// Funkcija koja pokreće sviranje zadane vrste: 'slucajno', 'pravila', 'melodije', 'visi-red', 'ritam', 'napetost' ili 'samo-ritam'.
// postavke: { red } za 'visi-red', { napetost } za 'napetost', { k, n } za 'samo-ritam'
function pokreni(vrsta, postavke = {}) {
    if (kontekst === null) {
        kontekst = new AudioContext();  // tek na klik zbog pravila preglednika
    }
    glavnoPojacalo = kontekst.createGain();
    glavnoPojacalo.connect(kontekst.destination);
    slucajniBroj = LCG(novoSjeme());

    // zadano: lanac iz pravila, prvi red, bez ritma, bez napetosti
    matricaPrijelaza = DONAHUEOVA_MATRICA;
    model = null;
    ritamMelodije = null;
    ritamBubnja = null;
    napetost = null;
    korak = 0;

    if (vrsta === 'slucajno') {
        matricaPrijelaza = JEDNOLIKA;
    } else if (vrsta === 'melodije') {
        matricaPrijelaza = matricaIzMelodija(MELODIJE.map(m => m.stupnjevi), BROJ_STANJA, ALFA_IZGLADIVANJA);
    } else if (vrsta === 'visi-red') {
        model = modelIzMelodija(MELODIJE.map(m => m.stupnjevi), BROJ_STANJA, NAJVECI_RED, ALFA_IZGLADIVANJA);
        red = postavke.red;
    } else if (vrsta === 'ritam') {
        ritamMelodije = RITAM_MELODIJE;
        ritamBubnja = RITAM_BUBNJA;
    } else if (vrsta === 'napetost') {
        ritamMelodije = RITAM_MELODIJE;
        ritamBubnja = RITAM_BUBNJA;
        napetost = postavke.napetost;
    } else if (vrsta === 'samo-ritam') {
        ritamBubnja = euklidskiRitam(postavke.k, postavke.n);
    }

    // kod slučajnih tonova i prvi ton je slučajan, inače lanac kreće od C5
    trenutnoStanje = (vrsta === 'slucajno') ? odaberiSljedeceStanje(JEDNOLIKA[0], slucajniBroj()) : POCETNO_STANJE;
    povijest = [trenutnoStanje];
    sljedeciPocetak = kontekst.currentTime + 0.1;

    zakaziDoSada();
    satZakazivanja = setInterval(zakaziDoSada, PROVJERA_SVAKIH_MS);
}

// Funkcija koja mijenja napetost dok glazba svira (poziva je klizač)
function postaviNapetost(tau) {
    if (napetost !== null) {
        napetost = tau;
    }
}

// Funkcija koja zaustavlja sviranje: prestaje naručivati nove tonove i glatko utišava već naručene
function zaustavi() {
    clearInterval(satZakazivanja);
    satZakazivanja = null;
    glavnoPojacalo.gain.setTargetAtTime(0, kontekst.currentTime, VRIJEME_UTISAVANJA);
}
