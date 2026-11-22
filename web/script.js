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
