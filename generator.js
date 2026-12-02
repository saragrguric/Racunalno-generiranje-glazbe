// -------------------------- Glazbeni generator - funkcije -------------------------

// Funkcija koja vraća frekvenciju u Hz za zadani MIDI broj
function frekvencijaIzMidi(n) {
    return 440 * Math.pow(2, (n - 69) / 12);
}

// Preslikavanje rednog broja stupnja (jer su u lancu stanja stupnjevi) u MIDI broj, prima redni broj stupnja k, toniku (MIDI broj) i ljestvicu (niz intervala u polustepenima)
function midiIzStupnja(k, tonika, ljestvica) {
    const m = ljestvica.length;
    const indeks = ((k % m) + m) % m; // osigurava da je indeks unutar granica ljestvice, zbog negativnih k
    const midiBroj = tonika + ljestvica[indeks] + 12 * Math.floor(k / m);
    return midiBroj;
}

// Generator slučajnih brojeva sa sjemenom (Linear Congruential Generator)
// JavaScriptov Math.random() ne može se postaviti na zadanu početnu vrijednost (sjeme), 
// Tada nema ponovljivosti rezultata, što je problem za testiranje i reprodukciju melodija.
// Zato ćemo koristiti jednostavnu implementaciju linearno kongruentnog generatora 
const A = 1664525, C = 1013904223, M = 2 ** 32; // uobičajene konstante za LCG, poznate iz Numerical Recipes
function LCG(sjeme) {
    let stanje = sjeme;
    return function() {
        stanje = (A * stanje + C) % M;
        return stanje / M;
    };
}

// Funkcija koja odabire sljedeće stanje na temelju vjerojatnosti u retku matrice, gdje je u slučajni broj u [0,1), 
// bira jedan od indeksa retka matrice, onaj za koji je kumulativna vjerojatnost veća od u, a prethodni su manji ili jednaki u
// Jedan korak lanca
function odaberiSljedeceStanje(redakMatrice, u) {
    let zbroj = 0;
    for (let i = 0; i < redakMatrice.length; i++) {
        zbroj += redakMatrice[i];
        if (u < zbroj) {
            return i;
        }
    }
    return redakMatrice.length - 1; // u slučaju da u >= zbroj svih elemenata   
}

// Funkcija koja generira niz indeksa stanja na temelju matrice prijelaza, početnog stanja (indeksa u ljestvici), duljine sekvence i sjemena za generator slučajnih brojeva
// cijela melodija
function generirajNiz(matricaPrijelaza, pocetno, duljina, sjeme) {
    const g = LCG(sjeme);
    let trenutno = pocetno;
    const niz = [trenutno];
    for (let i = 0; i < duljina - 1; i++) {
        const u = g();
        trenutno = odaberiSljedeceStanje(matricaPrijelaza[trenutno], u);
        niz.push(trenutno);
    }
    return niz;
}



// Funkcija koja svaki redak matrice dijeli njegovim zbrojem, tako da retci zbrajaju 1 (postanu vjerojatnosti), 
// baca grešku ako je zbroj retka 0 (ne može se normalizirati)
function normalizirajRetke(matrica) {
    return matrica.map((redak, i) => {
        const zbroj = redak.reduce((a, b) => a + b, 0);
        if (!(zbroj > 0)) {
            throw new Error(`Redak ${i} ima zbroj ${zbroj}: ne mogu ga normalizirati.`);
        }
        return redak.map(x => x / zbroj);
    });
}


// -------------------------- Funkcije za stvaranje matrice iz skupa stvarnih melodija -------------------------

// funkcija koja prima niz indeksa stanja i broj stanja, 
// te vraća matricu brojeva n_ij koji kažu koliko se puta u nizu odmah nakon stanja i pojavilo stanje j
function prebrojiPrijelaze(niz, brojStanja) {
     niz.forEach((stanje, mjesto) => {
        if (!Number.isInteger(stanje) || stanje < 0 || stanje >= brojStanja) {
            throw new Error(`Neispravno stanje ${stanje} na mjestu ${mjesto}: očekujem cijeli broj od 0 do ${brojStanja - 1}.`);
        }
    });

    const matrica = Array.from({ length: brojStanja }, () => new Array(brojStanja).fill(0));
    for (let i = 0; i < niz.length - 1; i++) {
        matrica[niz[i]][niz[i + 1]]++;
    }
    return matrica;
}

// Funkcija koja svakom elementu matrice dodaje alfa (Laplaceovo izglađivanje), tako da nijedan prijelaz ne dobije vjerojatnost 0
function izgladiMatricu(matrica, alfa) {
    return matrica.map(redak => redak.map(x => x + alfa));
}

// Funkcija koja zbraja dvije matrice istih dimenzija
function zbrojiMatrice(a, b) {
    return a.map((redak, i) => redak.map((x, j) => x + b[i][j]));
}

// Funkcija koja iz više melodija (nizova stanja) procjenjuje matricu prijelaza:
// prebroji prijelaze unutar svake melodije, zbroji ih, izgladi s alfa i normalizira retke
function matricaIzMelodija(melodije, brojStanja, alfa) {
    if (melodije.length === 0) {
        throw new Error("Treba barem jedna melodija.");
    }
    if (!(alfa >= 0)) {
        throw new Error(`Alfa mora biti nenegativan broj, a dobio sam ${alfa}.`);
    }
    const brojevi = melodije
        .map(melodija => prebrojiPrijelaze(melodija, brojStanja))
        .reduce(zbrojiMatrice);
    return normalizirajRetke(izgladiMatricu(brojevi, alfa));
}


// -------------------------- Funkcije za stvaranje matrice iz glazbene teorije -------------------------

// Težine blizine: na udaljenosti d stupnjeva od trenutnog tona težina je TEZINE_BLIZINE[d], veće udaljenosti imaju težinu 0, najveću ima jedan korak od trenutnog tona
const TEZINE_BLIZINE = [1, 4, 2, 1, 0.3];

// Krumhansl i Kessler (1982.): ocjene koliko pojedini stupnjevi dura "pristaju" uz toniku (1. do 7. stupanj), ocjene slušatelja
const PRIVLACNOST_DURA = [6.35, 3.48, 4.38, 4.09, 5.19, 3.66, 2.88];

// Ocjene privlačnosti dižemo na ovu potenciju da tonika jače dominira
const EKSPONENT_PRIVLACNOSTI = 2;

// Koliko puta je vjerojatnije da vodeći ton (zadnji stupanj ljestvice) razriješimo na sljedeću toniku
const FAKTOR_RAZRJESENJA = 3;

// Funkcija koja vraća težinu prijelaza iz stupnja i u stupanj j (težina još nije vjerojatnost), privlacnost je niz ocjena po stupnjevima ljestvice
function tezinaPrijelaza(i, j, privlacnost) {
    const m = privlacnost.length;
    const udaljenost = Math.abs(i - j);
    const blizina = TEZINE_BLIZINE[udaljenost] ?? 0;
    const cilj = privlacnost[j % m] ** EKSPONENT_PRIVLACNOSTI;
    const razrjesenje = (i % m === m - 1 && j === i + 1) ? FAKTOR_RAZRJESENJA : 1;
    return blizina * cilj * razrjesenje;
}

// Funkcija koja gradi matricu prijelaza po glazbenim pravilima (blizina, privlačnost tonova, razrješenje vodećeg tona) za brojStanja uzastopnih stupnjeva ljestvice
function matricaIzPravila(brojStanja, privlacnost = PRIVLACNOST_DURA) {
    if (!Number.isInteger(brojStanja) || brojStanja < 1) {
        throw new Error(`Broj stanja mora biti prirodan broj, a dobio sam ${brojStanja}.`);
    }
    const tezine = Array.from({ length: brojStanja }, (_, i) =>
        Array.from({ length: brojStanja }, (_, j) => tezinaPrijelaza(i, j, privlacnost))
    );
    return normalizirajRetke(tezine);
}

// Funkcija koja vraća novo sjeme za LCG: cijeli broj iz [0, M)]
function novoSjeme() {
    return Math.floor(Math.random() * M);
    // return Date.now() % M; // alternativno, koristi trenutno vrijeme u milisekundama (standardna praksa)
}


//--------------------------- Izvoz funkcija za korištenje u drugim modulima -------------------------
if (typeof module !== 'undefined') {
    module.exports = { frekvencijaIzMidi, midiIzStupnja, LCG, odaberiSljedeceStanje, normalizirajRetke, generirajNiz, tezinaPrijelaza, matricaIzPravila, prebrojiPrijelaze, izgladiMatricu, zbrojiMatrice, matricaIzMelodija };
}
