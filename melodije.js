// Melodije za učenje matrice (javna domena), zapisane kao stupnjevi ljestvice C-dura:
// (sve su iz jedne zbirke s poznatim izvorom, vidi komentar ispod)
// 0 = C4, 1 = D4, ..., 7 = C5, 14 = C6.
const MELODIJE = [
    // --- Melodije iz zbirke: A. Moffat, Our Old Nursery Rhymes (London: Augener, 1911),
    //     Project Gutenberg #61009, https://www.gutenberg.org/ebooks/61009 (MusicXML datoteke).
    //     Uzete su note gornjeg crtovlja (glas pjesme), bez akorda pratnje; vezane note brojene su jednom.
    //     Transponirano u C-dur. Humpty Dumpty i Polly put the kettle on izostavljene su jer izlaze iz raspona C4–G5.
    { naziv: "Mary had a little lamb (Moffatova inačica)",
      stupnjevi: [7, 7, 3, 4, 8, 7, 6, 5, 4, 4, 5, 7, 10, 9, 7, 6,
                  4, 7, 7, 3, 4, 8, 7, 6, 5, 4, 4, 5, 7, 10, 9, 3,
                  2, 6, 6, 5, 4, 5, 6, 7, 8, 7, 6, 6, 9, 11, 10, 8,
                  2, 1, 4, 7, 7, 3, 4, 8, 7, 6, 5, 4, 4, 5, 10, 8,
                  6, 3, 2] },
    { naziv: "Twinkle, twinkle, little star (Moffatova inačica)",
      stupnjevi: [7, 7, 6, 7, 5, 5, 4, 9, 7, 10, 8, 7, 6, 7, 7, 7,
                  6, 7, 5, 5, 4, 9, 7, 10, 8, 7, 6, 7, 7, 7, 6, 7,
                  8, 7, 6, 7, 7, 6, 7, 8, 7, 6, 7, 7, 6, 7, 5, 5,
                  4, 9, 7, 10, 8, 7, 6, 7] },
    { naziv: "Yankee Doodle",
      stupnjevi: [7, 7, 8, 9, 7, 7, 6, 4, 7, 7, 8, 9, 7, 6, 4, 7,
                  7, 8, 9, 10, 9, 8, 7, 6, 4, 3, 3, 2, 2, 5, 6, 5,
                  4, 5, 6, 7, 4, 5, 4, 3, 2, 5, 6, 5, 4, 5, 6, 7,
                  8, 9, 7, 8, 6, 2, 2] },
    { naziv: "Here we go round the mulberry bush",
      stupnjevi: [7, 7, 7, 7, 9, 11, 9, 7, 7, 8, 8, 8, 7, 6, 5, 4,
                  7, 7, 7, 7, 9, 11, 9, 7, 7, 7, 8, 8, 4, 5, 6, 7,
                  7] },
    { naziv: "Three blind mice",
      stupnjevi: [2, 1, 0, 4, 3, 3, 2, 4, 7, 7, 6, 5, 6, 7, 4, 4,
                  4, 7, 7, 7, 6, 5, 6, 7, 4, 4, 4, 7, 7, 7, 6, 5,
                  6, 7, 4, 4, 4, 3, 2, 1, 0] },
    { naziv: "Jack and Jill",
      stupnjevi: [9, 9, 9, 9, 9, 9, 9, 9, 10, 10, 10, 10, 11, 9, 9, 9,
                  9, 9, 10, 10, 10, 10, 9, 8, 7, 6, 7, 7] },
];
