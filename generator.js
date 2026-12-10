// -------------------------- Glazbeni generator - funkcije -------------------------

// Funkcija koja vraća frekvenciju u Hz za zadani MIDI broj
function frekvencijaIzMidi(n) {
    return 440 * Math.pow(2, (n - 69) / 12);
}

// Preslikavanje rednog broja stupnja (jer su u lancu stanja stupnjevi) u MIDI broj, prima redni broj stupnja k, toniku (MIDI broj) i ljestvicu (niz intervala u polustepenima)
// k mod 7 je ton unutar oktave, floor(k/7) je broj oktava iznad tonike
function midiIzStupnja(k, tonika, ljestvica) {
    const m = ljestvica.length;
    return tonika + ljestvica[k % m] + 12 * Math.floor(k / m);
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

// Funkcija koja vraća novo sjeme za LCG: cijeli broj iz [0, M)
function novoSjeme() {
    return Math.floor(Math.random() * M);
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

// Funkcija koja svaki redak matrice dijeli njegovim zbrojem, tako da retci zbrajaju 1 (postanu vjerojatnosti), 
// baca grešku ako je zbroj retka 0 (ne može se normalizirati)
function normalizirajRetke(matrica) {
    return matrica.map((redak, i) => {
        const zbroj = redak.reduce((a, b) => a + b, 0);
        if (!(zbroj > 0)) {
            throw new Error(`Redak ${i} ima zbroj ${zbroj}, nije ga moguće normalizirati.`);
        }
        return redak.map(x => x / zbroj);
    });
}

// -------------------------- Jednolika matrica -------------------------
// Funkcija koja vraća jednoliku matricu: svaki ton jednako je vjerojatan, neovisno o trenutnom (slučajni tonovi)
function jednolikaMatrica(brojStanja) {
    return Array.from({ length: brojStanja }, () => new Array(brojStanja).fill(1 / brojStanja));
}

// -------------------------- Matrica iz glazbenih pravila -------------------------

// Ručno zadana matrica prijelaza iz Donahue (2026.), Principles of Computer Music, odjeljak 14.1.
// Stanja su bijele tipke od C4 do G5 (stupnjevi od 0 do 11 C-dura). Redak je trenutni ton, stupac sljedeći.
// Pravila: melodija najčešće ide na susjedni ton, ponekad skoči malo dalje, a H teži prema C (posljednji ton prema tonici).
const DONAHUEOVA_MATRICA = [
//    C4   D4   E4   F4   G4   A4   H4   C5   D5   E5   F5   G5
    [0.0, 0.4, 0.3, 0.0, 0.2, 0.0, 0.0, 0.1, 0.0, 0.0, 0.0, 0.0],  // C4
    [0.4, 0.0, 0.4, 0.1, 0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],  // D4
    [0.2, 0.3, 0.0, 0.3, 0.2, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],  // E4
    [0.0, 0.1, 0.5, 0.0, 0.3, 0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],  // F4
    [0.0, 0.0, 0.2, 0.2, 0.1, 0.3, 0.0, 0.2, 0.0, 0.0, 0.0, 0.0],  // G4
    [0.0, 0.0, 0.0, 0.1, 0.4, 0.0, 0.3, 0.2, 0.0, 0.0, 0.0, 0.0],  // A4
    [0.0, 0.0, 0.0, 0.0, 0.1, 0.2, 0.0, 0.7, 0.0, 0.0, 0.0, 0.0],  // H4
    [0.0, 0.0, 0.0, 0.0, 0.2, 0.0, 0.3, 0.1, 0.3, 0.1, 0.0, 0.0],  // C5
    [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.1, 0.4, 0.0, 0.4, 0.1, 0.0],  // D5
    [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.2, 0.3, 0.0, 0.3, 0.2],  // E5
    [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.2, 0.6, 0.0, 0.2],  // F5
    [0.0, 0.0, 0.0, 0.0, 0.2, 0.0, 0.0, 0.2, 0.0, 0.3, 0.3, 0.0],  // G5
];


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

// Funkcija koja svakom elementu matrice dodaje alfa (aditivno izglađivanje; za alfa = 1 to je Laplaceovo), tako da nijedan prijelaz ne dobije vjerojatnost 0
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
        throw new Error(`Alfa mora biti nenegativan broj, a dobiveno je ${alfa}.`);
    }
    const brojevi = melodije
        .map(melodija => prebrojiPrijelaze(melodija, brojStanja))
        .reduce(zbrojiMatrice);
    return normalizirajRetke(izgladiMatricu(brojevi, alfa));
}


// -------------------------- Lanci višeg reda -------------------------
// Red lanca je broj prethodnih tonova o kojima ovisi sljedeći ton: red 1 je obični Markovljev lanac,
// red 2 gleda zadnja dva tona, red 3 zadnja tri. Stanje lanca je tada niz od `red` tonova (kontekst).
// Kontekst zapisujemo kao tekst "7,7,11", a za svaki kontekst pamtimo koliko se puta nakon njega pojavio koji ton.

// Funkcija koja za zadani red prebroji, za svaki kontekst od `red` uzastopnih stanja,
// koliko se puta nakon njega pojavilo svako stanje. Vraća Map: kontekst -> niz brojeva duljine brojStanja
function prebrojiKontekste(melodije, red, brojStanja) {
    const brojevi = new Map();
    for (const melodija of melodije) {
        for (let i = red; i < melodija.length; i++) {
            const kontekst = melodija.slice(i - red, i).join(',');
            if (!brojevi.has(kontekst)) {
                brojevi.set(kontekst, new Array(brojStanja).fill(0));
            }
            brojevi.get(kontekst)[melodija[i]]++;
        }
    }
    return brojevi;
}

// Funkcija koja iz melodija gradi model za sve redove od 2 do najveciRed
// (red 1 je obična izglađena matrica iz matricaIzMelodija, ona služi kao zadnja rezerva)
function modelIzMelodija(melodije, brojStanja, najveciRed, alfa) {
    const tablice = [];
    for (let red = 2; red <= najveciRed; red++) {
        tablice[red] = prebrojiKontekste(melodije, red, brojStanja);
    }
    return { tablice, matrica1: matricaIzMelodija(melodije, brojStanja, alfa) };
}

// Funkcija koja bira sljedeći ton za zadanu povijest (niz dosad odsviranih stanja) i red.
// Ako se kontekst od `red` tonova u melodijama nikad nije pojavio, povlačimo se na kraći kontekst (red - 1, ...),
// a na kraju na obični lanac reda 1. Tako generiranje nikad ne zapne.
function sljedeceStanjeReda(model, povijest, red, u) {
    for (let r = Math.min(red, povijest.length); r >= 2; r--) {
        const kontekst = povijest.slice(povijest.length - r).join(',');
        const brojevi = model.tablice[r].get(kontekst);
        if (brojevi) {
            const zbroj = brojevi.reduce((a, b) => a + b, 0);
            return odaberiSljedeceStanje(brojevi.map(x => x / zbroj), u);
        }
    }
    return odaberiSljedeceStanje(model.matrica1[povijest[povijest.length - 1]], u);
}

// -------------------------- Euklidski ritmovi -------------------------
// Funkcija koja vraća euklidski ritam E(k, n): niz od n nula i jedinica s k jedinica raspoređenih što ravnomjernije.
// Na mjestu j je udarac (1) ako i samo ako je (j * k) mod n < k; to je isti skup kao {⌈i·n/k⌉ : i = 0, ..., k-1} (lema 1 na stranici).
function euklidskiRitam(k, n) {
    if (!Number.isInteger(n) || n < 1) {
        throw new Error(`Broj koraka n mora biti prirodan broj, a ovdje je ${n}.`);
    }
    if (!Number.isInteger(k) || k < 0 || k > n) {
        throw new Error(`Broj udaraca k mora biti cijeli broj od 0 do ${n}, a ovdje je ${k}.`);
    }
    const ritam = [];
    for (let j = 0; j < n; j++) {
        ritam.push((j * k) % n < k ? 1 : 0);
    }
    return ritam;
}

// -------------------------- Napetost --------------------------
// Funkcija koja miješa dva retka matrica prijelaza: redak matrice P(tau) = (1 - tau) P1 + tau P2.
// Za tau = 0 vraća redak1, za tau = 1 redak2; zbroj ostaje 1 jer su oba retka vjerojatnosti.
function pomijesajRetke(redak1, redak2, tau) {
    return redak1.map((p, j) => (1 - tau) * p + tau * redak2[j]);
}


//--------------------------- Izvoz funkcija za korištenje u drugim modulima -------------------------
if (typeof module !== 'undefined') {
    module.exports = { frekvencijaIzMidi, midiIzStupnja, LCG, novoSjeme, odaberiSljedeceStanje, normalizirajRetke, jednolikaMatrica, DONAHUEOVA_MATRICA, prebrojiPrijelaze, izgladiMatricu, zbrojiMatrice, matricaIzMelodija, pomijesajRetke, prebrojiKontekste, modelIzMelodija, sljedeceStanjeReda, euklidskiRitam };
}
