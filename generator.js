// Funkcija koja vraća frekvenciju u Hz za zadani MIDI broj
function frekvencijaIzMidi(n) {
    return 440 * Math.pow(2, (n - 69) / 12);
}

// Preslikavanje rednog broja stupnja u MIDI broj
function midiIzStupnja(k, tonika, ljestvica) {
    const m = ljestvica.length;
    const indeks = ((k % m) + m) % m; // osigurava da je indeks unutar granica ljestvice, zbog negativnih k
    const midiBroj = tonika + ljestvica[indeks] + 12 * Math.floor(k / m);
    return midiBroj;
}

// JavaScriptov Math.random() ne može se postaviti na zadanu početnu vrijednost (sjeme), pa ćemo koristiti jednostavnu implementaciju linearno kongruentnog generatora (randomGenerator) za ponovljivost rezultata
const A = 1664525, C = 1013904223, M = 2 ** 32;
function LCG(sjeme) {
    let stanje = sjeme;
    return function() {
        stanje = (A * stanje + C) % M;
        return stanje / M;
    };
}

// Funkcija koja odabire sljedeće stanje na temelju vjerojatnosti u retku matrice, gdje je u slučajni broj u [0,1); bira jedan od indeksa retka matrice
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


module.exports = { frekvencijaIzMidi, midiIzStupnja, LCG, odaberiSljedeceStanje, generirajNiz, prebrojiPrijelaze };