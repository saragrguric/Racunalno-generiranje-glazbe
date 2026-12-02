// -------------------------- Zvuk (Web Audio): radi samo u pregledniku -------------------------

const TONIKA_MIDI = 60;                 // C4
const LJESTVICA_DUR = [0, 2, 4, 5, 7, 9, 11];
const BROJ_STANJA = 15;                 // stupnjevi od C4 (0) do C6 (14)
const POCETNO_STANJE = 7;               // C5
const GLASNOCA = 0.2;
const TRAJANJE_NAPADA = 0.02;           // sekunde
const RAZMAK_TONOVA = 0.32;             // sekunde između početka dva tona
const ZAKAZIVANJE_UNAPRIJED = 0.25;     // koliko sekundi unaprijed naručujemo tonove
const PROVJERA_SVAKIH_MS = 50;          // koliko često provjeravamo treba li naručiti nove tonove
const VRIJEME_UTISAVANJA = 0.03;        // vremenska konstanta utišavanja pri zaustavljanju (sekunde)
const ALFA_IZGLADIVANJA = 0.01;                // izglađivanje pri učenju matrice iz melodija (da nijedan prijelaz ne dobije vjerojatnost 0)

// Stanje svirača: mijenja se dok svira
let kontekst = null;                    // zvučni sustav preglednika, stvara se na prvi klik
let glavnoPojacalo = null;              // zajednička glasnoća svih tonova jedne svirke
let satZakazivanja = null;              // identifikator ponavljane provjere (setInterval), timer da ga možemo zaustaviti
let sljedeciPocetak = 0;                // trenutak na satu zvuka u kojem počinje sljedeći ton
let trenutnoStanje = POCETNO_STANJE;
let matricaPrijelaza = null;
let slucajniBroj = null;                // funkcija koja vraća sljedeći slučajni broj iz [0, 1)


// Funkcija koja naručuje jedan ton na satu zvuka: oscilator preko pojačala s ovojnicom (napad, pa eksponencijalno utišavanje)
function zakaziTon(kontekst, izlaz, frekvencija, pocetak, trajanje) {
    const oscilator = kontekst.createOscillator(); // kontekst stvara oscilator koji je izvor vala zadane frekvencije 
    const pojacalo = kontekst.createGain(); // kontekst stvara pojačalo koje kontrolira glasnoću, množi signal faktorom glasnoće koji možemo mijenjati kroz vrijeme
    oscilator.type = 'triangle'; //oblik vala: triangle, sine, square, sawtooth
    oscilator.frequency.value = frekvencija; // frekvencija tona u Hz

    pojacalo.gain.setValueAtTime(0, pocetak); // u trenutku pocetak glasnoća je 0
    pojacalo.gain.linearRampToValueAtTime(GLASNOCA, pocetak + TRAJANJE_NAPADA); // za 20ms linearno do 0,2
    pojacalo.gain.exponentialRampToValueAtTime(0.0001, pocetak + trajanje); // do kraja tona eksponencijalno do 0,0001 - utišavanje (ne smije biti 0 jer eksponencijalna funkcija ne može doseći 0)

    oscilator.connect(pojacalo); // spajanje lanca: oscilator šalje signal u pojačalo
    pojacalo.connect(izlaz); // spajanje lanca: pojačalo šalje signal u izlaz zvuka (zvučnike)
    oscilator.start(pocetak); // početak oscilatora u trenutku pocetak
    oscilator.stop(pocetak + trajanje); // kraj oscilatora u trenutku pocetak + trajanje
}

// Funkcija koja naručuje sve tonove čiji početak pada u sljedećih ZAKAZIVANJE_UNAPRIJED sekundi: svaki put odsvira trenutno stanje, a lanac bira sljedeće
function zakaziDoSada() {
    while (sljedeciPocetak < kontekst.currentTime + ZAKAZIVANJE_UNAPRIJED) {
        const midiBroj = midiIzStupnja(trenutnoStanje, TONIKA_MIDI, LJESTVICA_DUR);
        zakaziTon(kontekst, glavnoPojacalo, frekvencijaIzMidi(midiBroj), sljedeciPocetak, RAZMAK_TONOVA);
        trenutnoStanje = odaberiSljedeceStanje(matricaPrijelaza[trenutnoStanje], slucajniBroj());
        sljedeciPocetak += RAZMAK_TONOVA;
    }
}

// Funkcija koja gradi matricu prijelaza zadane vrste: 'pravila' (iz glazbenih pravila) ili 'melodije' (procjena iz zapisanih melodija)
function napraviMatricu(vrsta) {
    if (vrsta === 'pravila') {
        return matricaIzPravila(BROJ_STANJA);
    }
    if (vrsta === 'melodije') {
        return matricaIzMelodija(MELODIJE.map(melodija => melodija.stupnjevi), BROJ_STANJA, ALFA_IZGLADIVANJA);
    }
    throw new Error(`Nepoznata vrsta matrice: ${vrsta}.`);
}

// Funkcija koja pokreće sviranje: priprema generator sa sjemenom i matricu, pa svakih PROVJERA_SVAKIH_MS ms dosipa nove tonove
// Vraća sjeme koje je korišteno
function pokreni(sjeme = novoSjeme(), vrstaMatrice = 'pravila') {
    if (kontekst === null) {
        kontekst = new AudioContext(); // tek na klik zbog pravila preglednika
    }
    glavnoPojacalo = kontekst.createGain();
    glavnoPojacalo.connect(kontekst.destination);

    matricaPrijelaza = napraviMatricu(vrstaMatrice);
    slucajniBroj = LCG(sjeme);
    trenutnoStanje = POCETNO_STANJE;
    sljedeciPocetak = kontekst.currentTime + 0.1; 

    zakaziDoSada();
    satZakazivanja = setInterval(zakaziDoSada, PROVJERA_SVAKIH_MS);
    return sjeme;
}

// Funkcija koja zaustavlja sviranje: prestaje naručivati nove tonove i glatko utišava već naručene tonove
function zaustavi() {
    clearInterval(satZakazivanja);
    satZakazivanja = null;
    glavnoPojacalo.gain.setTargetAtTime(0, kontekst.currentTime, VRIJEME_UTISAVANJA);
}