(() => {
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = () => matchMedia("(max-width: 860px)").matches;

  // barre du haut : fond plein dès qu'on quitte l'ouverture
  const barre = document.querySelector(".barre");
  const majBarre = () => barre.classList.toggle("pleine", scrollY > 40);
  addEventListener("scroll", majBarre, { passive: true }); majBarre();

  // l'ouverture : une seule prise en deux fichiers. L'approche se joue une fois ; sa dernière image est la première du tour,
  // qui prend le relais sans coupure et tourne en boucle. Hors de l'écran, tout se met en pause.
  const fa = document.getElementById("film-approche"), ft = document.getElementById("film-tour");
  // téléphone : quatre images verticales nettes qui s'enchaînent, pas de vidéo recadrée
  const portrait = document.getElementById("portrait");
  // téléphone : la même animation, rendue au format vertical ; les images fixes restent en secours
  if (mobile() && portrait && !calme) {
    const va = document.getElementById("v-approche"), vt = document.getElementById("v-tour"), vues = [...portrait.querySelectorAll("img")];
    let k = 0, diapo = null;
    const images = () => { if (diapo) return; diapo = setInterval(() => { if (document.hidden) return; vues[k].classList.remove("actif"); k = (k + 1) % vues.length; vues[k].classList.add("actif"); }, 3800); };
    va.src = va.dataset.src; vt.src = vt.dataset.src; vt.preload = "auto";
    let enTour = false;
    va.addEventListener("playing", () => portrait.classList.add("film"), { once: true });
    va.addEventListener("ended", () => { enTour = true; vt.currentTime = 0; vt.hidden = false; vt.play().catch(() => {}); requestAnimationFrame(() => requestAnimationFrame(() => { va.hidden = true; })); });
    va.addEventListener("error", images); vt.addEventListener("error", images);
    va.play().catch(images);
    new IntersectionObserver(es => es.forEach(e => { const v = enTour ? vt : va; e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }), { threshold: 0.05 }).observe(portrait);
  }
  if (!calme && !mobile()) {
    const suf = ".mp4";
    fa.src = fa.dataset.src + suf; ft.src = ft.dataset.src + suf; ft.preload = "auto";
    let enTour = false;
    const relais = () => { if (enTour) return; enTour = true; ft.currentTime = 0; ft.hidden = false; ft.play().catch(() => {}); requestAnimationFrame(() => requestAnimationFrame(() => { fa.hidden = true; })); };
    fa.addEventListener("ended", relais);
    fa.play().catch(() => { fa.hidden = true; });
    new IntersectionObserver(es => es.forEach(e => { const v = enTour ? ft : fa; e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }), { threshold: 0.05 }).observe(document.querySelector(".ouverture"));
  }

  // envoi des formulaires : Netlify Forms quand le site est en ligne ; sinon (ou en cas d'échec) l'e-mail ou le SMS tout prêts
  const envoyer = async f => {
    if (!/^https?:$/.test(location.protocol) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return false;
    try {
      const r = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(f)).toString() });
      return r.ok;
    } catch { return false; }
  };

  // questionnaire en 3 étapes
  const form = document.getElementById("questionnaire"), coeur = document.getElementById("coeur");
  const etapesQ = [...form.querySelectorAll(".etape")];
  const nom = document.getElementById("etape-nom"), onglets = document.getElementById("onglets"), ongB = [...onglets.querySelectorAll("button")], trait = onglets.querySelector(".onglet-trait");
  const suivant = document.getElementById("suivant"), retour = document.getElementById("retour");
  const erreur = document.getElementById("erreur"), dossier = document.getElementById("dossier");
  let n = 0;
  form.querySelectorAll(".choix").forEach(g => {
    const multi = g.hasAttribute("data-multi");
    g.querySelectorAll("button").forEach(b => {
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        const on = b.getAttribute("aria-pressed") !== "true";
        if (!multi) g.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", String(on));
      });
    });
  });
  function voir(k) {
    onglets.className = "onglets " + (k > n ? "vers-droite" : k < n ? "vers-gauche" : "");
    n = k; etapesQ.forEach((e, i) => e.hidden = i !== n);
    ongB.forEach((b, i) => b.setAttribute("aria-selected", i === n));
    trait.style.left = `${(n / etapesQ.length) * 100}%`; trait.style.right = `${(1 - (n + 1) / etapesQ.length) * 100}%`;
    nom.textContent = `Étape ${n + 1} sur ${etapesQ.length} · ${etapesQ[n].dataset.nom}`;
    retour.style.visibility = n ? "visible" : "hidden";
    suivant.firstElementChild.textContent = n === etapesQ.length - 1 ? "Voir ma demande" : "Continuer";
    erreur.textContent = "";
  }
  function texte() {
    const l = ["Demande de recherche · Signature Auto", ""];
    etapesQ.forEach(e => {
      const lignes = [];
      e.querySelectorAll(".choix").forEach(g => {
        const v = [...g.querySelectorAll('[aria-pressed="true"]')].map(b => b.textContent);
        if (v.length) lignes.push(`${g.dataset.champ} : ${v.join(", ")}`);
      });
      e.querySelectorAll("input, select, textarea").forEach(c => { if (c.value.trim()) lignes.push(`${c.name} : ${c.value.trim()}`); });
      if (e === etapesQ[0] && coeur.getAttribute("aria-pressed") === "true") lignes.push("Coup de cœur : oui");
      if (lignes.length) l.push(e.dataset.nom.toUpperCase(), ...lignes, "");
    });
    return l.join("\n").trim();
  }
  suivant.addEventListener("click", () => {
    if (n < etapesQ.length - 1) { voir(n + 1); form.scrollIntoView({ block: "start", behavior: calme ? "auto" : "smooth" }); return; }
    const prenom = form.elements["Prénom"].value.trim();
    const joindre = form.elements["Téléphone"].value.trim() || form.elements["E-mail"].value.trim();
    if (!prenom || !joindre) { erreur.textContent = !prenom ? "Il nous faut votre prénom." : "Il nous faut un téléphone ou un e-mail."; (!prenom ? form.elements["Prénom"] : form.elements["Téléphone"]).focus(); return; }
    const montrer = async () => {
      const t = texte();
      document.getElementById("demande-complete").value = t;
      const parti = await envoyer(form);
      document.getElementById("dossier-titre").textContent = parti ? "C’est envoyé." : "C’est prêt. Envoyez.";
      dossier.querySelector("p").textContent = parti
        ? `Merci ${prenom}. Achille ou Tom vous rappelle aux heures d’ouverture pour choisir la formule et lancer la recherche. Voici ce que vous nous avez envoyé.`
        : (location.hostname === "localhost" || location.protocol === "file:") ? "Un geste, et c’est parti. Achille ou Tom vous rappelle, on choisit la formule ensemble, et on se met à chercher." : "L’envoi n’est pas passé. Envoyez votre demande par e-mail ou par SMS : elle est déjà écrite.";
      dossier.classList.toggle("envoye", parti);
      document.getElementById("dossier-texte").textContent = t;
      document.getElementById("envoyer-mail").href = `mailto:achille.didier.672@gmail.com?subject=${encodeURIComponent("Demande de recherche · " + prenom)}&body=${encodeURIComponent(t)}`;
      document.getElementById("envoyer-sms").href = `sms:+33749875951?&body=${encodeURIComponent(t)}`;
      etapesQ.forEach(e => e.hidden = true);
      form.querySelector(".navigation-q").hidden = true; onglets.hidden = true; nom.textContent = "Votre demande est prête.";
      suivant.classList.remove("barre-en-cours");
      dossier.hidden = false; dossier.focus();
    };
    if (calme) return montrer();
    suivant.classList.add("barre-en-cours"); setTimeout(montrer, 360);
  });
  retour.addEventListener("click", () => n > 0 && voir(n - 1));
  const rouvrir = () => { dossier.hidden = true; form.querySelector(".navigation-q").hidden = false; onglets.hidden = false; voir(0); };
  document.getElementById("modifier").addEventListener("click", rouvrir);
  ongB.forEach((b, i) => b.addEventListener("click", () => voir(i)));

  // 2. maintenir pour tout effacer : lâché trop tôt, la jauge se vide
  const eff = document.getElementById("effacer"); let minuteur;
  const lacher = () => { clearTimeout(minuteur); eff.classList.remove("tient"); };
  const tenir = () => { eff.classList.add("tient"); minuteur = setTimeout(() => {
    form.reset(); form.querySelectorAll('.choix [aria-pressed="true"], #coeur').forEach(x => x.setAttribute("aria-pressed", "false")); lacher(); rouvrir();
    document.getElementById("modeles").focus({ preventScroll: true });
  }, calme ? 600 : 1150); };
  eff.addEventListener("pointerdown", tenir); ["pointerup", "pointerleave", "pointercancel"].forEach(e => eff.addEventListener(e, lacher));
  eff.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); tenir(); } }); eff.addEventListener("keyup", lacher);

  // 10. le cœur liquide
  coeur.addEventListener("click", () => {
    const on = coeur.getAttribute("aria-pressed") !== "true"; coeur.setAttribute("aria-pressed", on);
    coeur.classList.add("remue"); setTimeout(() => coeur.classList.remove("remue"), 1500);
  });
  document.getElementById("copier").addEventListener("click", async e => {
    try { await navigator.clipboard.writeText(document.getElementById("dossier-texte").textContent); e.target.textContent = "Dossier copié"; }
    catch { e.target.textContent = "Sélectionnez le texte pour le copier"; }
  });
  document.querySelectorAll("[data-formule]").forEach(a => a.addEventListener("click", () => {
    document.getElementById("formule").value = a.dataset.formule;
  }));
  voir(0);

  // la demande commence dans l'ouverture : la voiture d'abord
  document.getElementById("depart").addEventListener("submit", e => {
    e.preventDefault();
    const v = document.getElementById("depart-modele").value.trim();
    if (v) document.getElementById("modeles").value = v;
    voir(0);
    document.getElementById("recherche").scrollIntoView({ behavior: calme ? "auto" : "smooth" });
    setTimeout(() => (v ? form.elements["Budget maximum"] : document.getElementById("modeles")).focus({ preventScroll: true }), calme ? 0 : 700);
  });

  // « Rappelez-moi » : deux champs, puis le SMS part tout prêt
  const rm = document.getElementById("rappel-moi");
  rm.addEventListener("submit", async e => {
    e.preventDefault();
    const p = rm.elements.prenom.value.trim(), t = rm.elements.tel.value.trim(), er = document.getElementById("rappel-erreur");
    if (!p || t.replace(/\D/g, "").length < 9) { er.textContent = !p ? "Votre prénom ?" : "Un numéro où vous joindre ?"; (!p ? rm.elements.prenom : rm.elements.tel).focus(); return; }
    er.textContent = "";
    const ok = document.getElementById("rappel-ok"), bouton = rm.querySelector(".bouton");
    bouton.disabled = true;
    if (await envoyer(rm)) { ok.hidden = false; ok.textContent = `Merci ${p}. Achille ou Tom vous rappelle au ${t} aux heures d’ouverture.`; rm.reset(); bouton.disabled = false; return; }
    bouton.disabled = false;
    const msg = `Bonjour, c'est ${p}. Rappelez-moi au ${t} pour une recherche de voiture.`;
    // sur téléphone, un SMS tout prêt ; sur ordinateur, un e-mail tout prêt (un lien sms: n'y mène nulle part)
    location.href = mobile() ? `sms:+33749875951?&body=${encodeURIComponent(msg)}` : `mailto:achille.didier.672@gmail.com?subject=${encodeURIComponent("Rappel · " + p)}&body=${encodeURIComponent(msg)}`;
    ok.hidden = false;
    ok.textContent = `Votre ${mobile() ? "SMS" : "e-mail"} est prêt : envoyez-le, et Achille ou Tom vous rappelle au ${t} aux heures d’ouverture.`;
  });

  // 1. l'interrupteur écrasé : prix total ou ce qu'on paie aujourd'hui
  const bas = document.getElementById("bascule"), prixP = [...document.querySelectorAll(".prix[data-tout]")], partP = [...document.querySelectorAll(".partage[data-tout]")];
  if (bas) bas.addEventListener("click", () => {
    const auj = bas.getAttribute("aria-checked") !== "true"; bas.classList.add("glisse"); bas.setAttribute("aria-checked", auj);
    setTimeout(() => bas.classList.remove("glisse"), 230);
    prixP.forEach(p => p.classList.add("change"));
    setTimeout(() => { const k = auj ? "auj" : "tout"; prixP.forEach(p => { p.innerHTML = p.dataset[k]; p.classList.remove("change"); }); partP.forEach(p => p.innerHTML = p.dataset[k]); }, calme ? 0 : 240);
  });

  // 3. les boutons magnétiques (souris seulement)
  if (!calme && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll(".bouton:not(.bouton-barre), .tel").forEach(b => {
      if (!b.firstElementChild) b.innerHTML = `<span class="aimant-texte">${b.innerHTML}</span>`;
      b.classList.add("aimant"); const t = b.querySelector(".aimant-texte, span");
      b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        b.style.transform = `translate(${x * 10}px, ${y * 8}px)`; if (t) t.style.transform = `translate(${x * 7}px, ${y * 5}px)`; });
      b.addEventListener("pointerleave", () => { b.style.transform = ""; if (t) t.style.transform = ""; });
    });
  }

  // 5. le chargement qui passe le relais : la lumière balaie le dossier et le fait apparaître
  const fiche = document.querySelector(".fiche");
  if (!calme) {
    fiche.classList.add("attend");
    new IntersectionObserver((es, o) => es.forEach(e => { if (!e.isIntersecting) return; o.disconnect();
      fiche.classList.add("passe"); setTimeout(() => fiche.classList.remove("attend"), 620); setTimeout(() => fiche.classList.remove("passe"), 1300);
    }), { threshold: 0.55 }).observe(fiche);
  }

  // 7. le menu qui sort de son bouton (téléphone)
  const mb = document.getElementById("menu-b"), mp = document.getElementById("menu-p");
  let fermeT;
  const menu = ouvrir => {
    clearTimeout(fermeT); mb.setAttribute("aria-expanded", ouvrir); mb.classList.add("flou"); setTimeout(() => { mb.textContent = ouvrir ? "Fermer" : "Menu"; mb.classList.remove("flou"); }, calme ? 0 : 140);
    if (ouvrir) { mp.hidden = false; mp.style.setProperty("--ox", `${mp.offsetWidth - mb.offsetWidth / 2}px`); requestAnimationFrame(() => requestAnimationFrame(() => mp.classList.add("deplie"))); }
    else { mp.classList.remove("deplie"); fermeT = setTimeout(() => { mp.hidden = true; }, calme ? 0 : 260); }
  };
  mb.addEventListener("click", () => menu(mp.hidden));
  mp.addEventListener("click", e => e.target.closest("a") && menu(false));
  addEventListener("keydown", e => e.key === "Escape" && !mp.hidden && (menu(false), mb.focus()));

  // 8. la loupe qui se déroule en champ, et filtre les questions
  const lp = document.getElementById("loupe"), lb = document.getElementById("loupe-b"), lq = document.getElementById("faq-q"), vide = document.getElementById("faq-vide");
  const sans = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const filtrer = () => { const q = sans(lq.value.trim()); let vus = 0;
    document.querySelectorAll(".faq details").forEach(d => { const ok = !q || sans(d.textContent).includes(q); d.hidden = !ok; if (ok) vus++; if (q && ok) d.open = true; });
    vide.hidden = vus > 0; };
  lb.addEventListener("click", () => { const o = !lp.classList.contains("ouverte"); lp.classList.toggle("ouverte", o); lb.setAttribute("aria-expanded", o); lq.tabIndex = o ? 0 : -1;
    if (o) lq.focus({ preventScroll: true }); else { lq.value = ""; filtrer(); } });
  lq.addEventListener("input", filtrer);

  // la grande image mène au dossier
  document.querySelector(".bande").addEventListener("click", () => document.getElementById("dossier-type").scrollIntoView({ behavior: calme ? "auto" : "smooth" }));

  // barre d'action du téléphone : cachée sur l'ouverture, les prix, la demande et le contact (ils ont leurs boutons)
  const barreBas = document.querySelector(".appel-fixe");
  const zones = [".ouverture", ".formules-grille", "#recherche", "#contact", ".garantie"].map(s => document.querySelector(s)).filter(Boolean);
  const visibles = new Set();
  // elle s'efface aussi quand on descend pour lire, et revient dès qu'on remonte
  let descend = true, dernierY = scrollY;
  const majBarreBas = () => barreBas.classList.toggle("cache", visibles.size > 0 || descend);
  const io2 = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? visibles.add(e.target) : visibles.delete(e.target)); majBarreBas(); });
  barreBas.classList.add("cache"); zones.forEach(z => io2.observe(z));
  addEventListener("scroll", () => { const y = scrollY; if (Math.abs(y - dernierY) < 12) return; descend = y > dernierY; dernierY = y; majBarreBas(); }, { passive: true });

  // 1. une pulsation pour confirmer : un choix fait, un envoi réussi
  const pulse = el => { el.classList.remove("pulse"); void el.offsetWidth; el.classList.add("pulse"); };
  document.querySelectorAll(".choix button").forEach(b => b.addEventListener("click", () => b.getAttribute("aria-pressed") === "true" && pulse(b)));
  new MutationObserver(() => { const ok = document.getElementById("rappel-ok"); if (!ok.hidden) pulse(ok); }).observe(document.getElementById("rappel-ok"), { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(() => { if (!dossier.hidden) pulse(dossier.querySelector("h3")); }).observe(dossier, { attributes: true, attributeFilter: ["hidden"] });

  // 5. révéler avec un masque : les grandes images s'ouvrent de bas en haut
  if (!calme) {
    const masques = document.querySelectorAll(".bande img, .fiche-photo");
    masques.forEach(m => m.classList.add("masque"));
    const io3 = new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("ouvert-m"); o.unobserve(e.target); } }), { threshold: 0.25 }); masques.forEach(m => io3.observe(m));
  }

  // ouvert maintenant ? (heure de Strasbourg)
  const o = document.getElementById("ouvert");
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  const m = now.getHours() * 60 + now.getMinutes(), j = now.getDay();
  const ouvert = j !== 0 && ((m >= 570 && m < 720) || (m >= 840 && m < 1140));
  o.textContent = ouvert ? "Ouvert en ce moment" : "Fermé en ce moment : écrivez-nous, on rappelle";
  o.classList.toggle("oui", ouvert);

  // apparitions : titre, texte, puis image, section par section
  // sur téléphone, le contenu est là tout de suite : pas d'apparition au défilement (plus rapide, rien d'invisible)
  if (!calme && !mobile()) {
    const cibles = document.querySelectorAll("main section:not(.ouverture) h2, main section:not(.ouverture) > div > p, .etapes li, .fiche, .constat p, .formule, .marche, .personne, .promesse, .faq details, .contact-gros, .contact-infos, .horaires, .bande, .rappel-moi, .garantie h2, .garantie p, .ensuite li, .astuce, .apport li, .compare, .bascule-ligne, .cest-quoi");
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("vu"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    cibles.forEach(c => {
      const sœurs = [...c.parentElement.children];
      c.style.setProperty("--d", `${Math.min(4, sœurs.indexOf(c)) * 80}ms`);
      c.classList.add("monte"); io.observe(c);
    });
    // un saut de défilement (lien du menu, retour en haut) peut passer par-dessus un bloc : tout ce qui est au-dessus de l'écran apparaît aussi
    let attente = false;
    addEventListener("scroll", () => { if (attente) return; attente = true; requestAnimationFrame(() => { attente = false;
      document.querySelectorAll(".monte:not(.vu)").forEach(e => { if (e.getBoundingClientRect().top < innerHeight * 0.95) { e.classList.add("vu"); io.unobserve(e); } }); }); }, { passive: true });
  }
})();
