/* ACP — ADMIN : édite window.SITE puis exporte data/site.js */
(function () {
  "use strict";
  const KEY = "acp_draft";
  const $ = (s) => document.querySelector(s);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const original = clone(window.SITE || {});
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)) || clone(original); } catch (e) { data = clone(original); }
  let tab = "church";
  let adminUser = null;
  let saveTimer = null;
  let remoteReady = false;
  const supabaseClient = window.ACP_SUPABASE;

  const CATS = [["culte","Culte"],["priere","Prière"],["enseignement","Enseignement"],["jeunesse","Jeunesse"],["enfants","Enfants"],["serviteurs","Nuit de serviteurs"],["evenement","Événement"]];
  const PARISHES = () => (data.parishes || []).map((p) => [p.id, p.name]).concat([["all", "Toutes les paroisses"]]);
  const NEWSCATS = [["annonce","Annonce"],["evenement","Événement"],["vie","Vie de l'église"]];
  const DAYS = [[0,"Dimanche"],[1,"Lundi"],[2,"Mardi"],[3,"Mercredi"],[4,"Jeudi"],[5,"Vendredi"],[6,"Samedi"]];

  const SCHEMA = {
    church: { label: "Église", type: "obj", help: "Coordonnées affichées dans le pied de page, la page Contact et les liens réseaux.", fields: [
      ["name","Nom","text"],["city","Ville / région","text"],["address","Adresse","text"],["phone","Téléphone","text"],["email","E-mail","text"],
      ["whatsapp","WhatsApp (avec indicatif, ex. 243812345678)","text"],["facebook","Lien Facebook","url"],["youtube","Lien YouTube","url"],["instagram","Lien Instagram","url"],["tiktok","Lien TikTok","url"],
      ["defaultParish","Paroisse proposée par défaut dans le compte à rebours","sel",PARISHES],["tzOffset","Décalage horaire en minutes (Matadi = 60)","number"]] },
    vision: { label: "Vision annuelle", type: "obj", help: "Cette vision sera affichée sur la page d'accueil. Tu peux modifier l'année, le thème, le texte et la référence biblique ici.", fields: [
      ["year","Année","text"],["title","Thème / intitulé","bi"],["text","Présentation de la vision","bit"],["reference","Référence biblique","bi"]] },
    parishes: { label: "Paroisses", type: "list", noAdd: true, help: "Adresse, horaires, responsable et téléphone de chaque paroisse.", title: (x) => x.name, fields: [
      ["name","Nom","text"],["address","Adresse","text"],["hours","Horaires du culte","text"],["leader","Responsable","text"],["phone","Téléphone","text"]] },
    services: { label: "Cultes", type: "list", dup: true, help: "Horaires de chaque paroisse. Pour un nouveau culte : « Dupliquer » un existant, puis change la paroisse, le jour et l'heure. Si l'heure n'est pas fixe (ex. nuit de serviteurs), laisse l'heure vide et écris le texte à afficher. « Compte à rebours » = culte proposé avec l'alerte sonore ; « Direct » = culte diffusé en direct.", title: (x) => (bi(x.title) || "Nouveau") + " — " + (((data.parishes || []).find((p) => p.id === x.parish) || {}).name || "Toutes") + " (" + (DAYS.find((d) => d[0] === Number(x.day)) || [, ""])[1] + ")", blank: () => ({ id: uid(), parish: "safari", category: "priere", day: 2, time: "", end: "", timeText: { fr: "", en: "" }, countdown: false, live: false, place: "", title: { fr: "", en: "" }, text: { fr: "", en: "" } }), fields: [
      ["title","Titre","bi"],["parish","Paroisse","sel",PARISHES],["day","Jour","sel",DAYS],["time","Heure de début","time"],["end","Heure de fin","time"],
      ["timeText","Texte si pas d'heure précise (ex. « Nuit »)","bi"],["category","Catégorie","sel",CATS],["text","Description (facultatif)","bit"],["place","Lieu précis (facultatif)","text"],
      ["countdown","Proposer ce culte dans le compte à rebours et l'alerte sonore","chk"],["live","Ce culte est diffusé en direct","chk"]] },
    events: { label: "Événements", type: "list", help: "Événements spéciaux. Sans date, ils s'affichent « Date à venir ».", title: (x) => bi(x.title) || "Nouveau", blank: () => ({ id: uid(), category: "evenement", date: "", time: "", place: "", countdown: false, title: { fr: "", en: "" }, text: { fr: "", en: "" } }), fields: [
      ["title","Titre","bi"],["text","Description","bit"],["date","Date","date"],["time","Heure","time"],["place","Lieu","text"],["category","Catégorie","sel",CATS],["countdown","Utiliser pour le compte à rebours","chk"]] },
    news: { label: "Actualités", type: "list", help: "Articles. Un seul peut être « à la une ».", title: (x) => bi(x.title) || "Nouveau", blank: () => ({ id: uid(), category: "annonce", date: new Date().toISOString().slice(0,10), featured: false, image: "", title: { fr: "", en: "" }, text: { fr: "", en: "" } }), fields: [
      ["title","Titre","bi"],["text","Texte","bit"],["date","Date","date"],["category","Catégorie","sel",NEWSCATS],["image","Image (ex. images/actu1.jpg)","text"],["featured","À la une","chk"]] },
    sermons: { label: "Prédications", type: "list", dup: true, help: "AJOUTER UNE VIDÉO : 1) publie la vidéo sur YouTube (ou Facebook), 2) copie son lien, 3) touche « ＋ Ajouter », écris le titre et colle le lien dans « Lien ». La vignette se met toute seule. Pour un audio ou une petite vidéo hébergée sur ton site : envoie le fichier dans le dossier videos/ puis écris videos/nom.mp4 (ou .mp3). Sans lien, le bouton affiche « Bientôt ».", title: (x) => bi(x.title) || "Nouvelle prédication", blank: () => ({ id: uid(), date: new Date().toISOString().slice(0,10), type: "auto", url: "", image: "", speaker: "", category: { fr: "", en: "" }, title: { fr: "", en: "" }, text: { fr: "", en: "" } }), fields: [
      ["title","Titre","bi"],["url","Lien de la vidéo ou de l'audio (YouTube, Facebook, videos/nom.mp4, .mp3)","url"],["text","Résumé","bit"],["category","Thème","bi"],["speaker","Orateur","text"],["date","Date","date"],["type","Type","sel",[["auto","Automatique"],["video","Vidéo"],["audio","Audio"]]],["image","Image de vignette (facultatif, ex. images/predication1.jpg)","text"]] },
    bulletins: { label: "Bulletins", type: "list", help: "Le plus récent est mis en avant. Mets le PDF dans le dossier bulletins/ de l'hébergement.", title: (x) => bi(x.title) || "Nouveau", blank: () => ({ id: uid(), date: new Date().toISOString().slice(0,10), file: "", title: { fr: "", en: "" }, summary: { fr: "", en: "" } }), fields: [
      ["title","Titre","bi"],["summary","Résumé","bit"],["date","Date","date"],["file","Fichier PDF (ex. bulletins/2026-11-01.pdf)","text"]] },
    servants: { label: "Serviteurs", type: "list", help: "Présente les serviteurs et responsables de l'église. Les photos peuvent être téléversées dans le stockage sécurisé.", title: (x) => x.name || "Nouveau serviteur", blank: () => ({ id: uid(), name: "", role: "", department: "", bio: { fr: "", en: "" }, photo: "", order: 0 }), fields: [
      ["name","Nom complet","text"],["role","Fonction / responsabilité","text"],["department","Département","text"],["bio","Présentation","bit"],["photo","Photo de profil","media"],["order","Ordre d'affichage","number"]] },
    departments: { label: "Départements", type: "list", help: "Organise les départements et associe leurs responsables.", title: (x) => x.name || "Nouveau département", blank: () => ({ id: uid(), name: "", leader: "", description: { fr: "", en: "" }, photo: "" }), fields: [
      ["name","Nom du département","text"],["leader","Responsable","text"],["description","Présentation","bit"],["photo","Photo / logo","media"]] },
    gallery: { label: "Galerie photos", type: "list", help: "Ajoute les photos des cultes, activités et événements.", title: (x) => bi(x.title) || "Photo", blank: () => ({ id: uid(), title: { fr: "", en: "" }, description: { fr: "", en: "" }, image: "", date: new Date().toISOString().slice(0,10), category: "vie" }), fields: [
      ["title","Titre","bi"],["description","Description","bit"],["image","Photo","media"],["date","Date","date"],["category","Catégorie","text"]] },
    live: { label: "Direct", type: "obj", help: "Colle le lien YouTube ou Facebook du direct. Le bandeau rouge « En direct » apparaît tout seul pendant le culte du compte à rebours, ou quand tu coches « Direct en cours ».", fields: [
      ["url","Lien du direct (YouTube / Facebook)","url"],["active","Direct en cours (force l'affichage)","chk"],["auto","Afficher automatiquement pendant l'heure du culte","chk"],["title","Titre","bi"]] },
    verse: { label: "Verset", type: "obj", help: "Verset affiché sur l'accueil.", fields: [["text","Verset","bit"],["ref","Référence","bi"]] },
    texts: { label: "Textes", type: "texts", help: "Remplace un texte fixe du site. Laisse vide pour garder le texte d'origine." },
  };

  const TEXTKEYS = [
    ["home.hero","Accueil — phrase sous le titre"],["home.cta","Accueil — invitation en bas de page"],["footer.tagline","Pied de page — slogan"],
    ["about.long.1","À propos — paragraphe 1"],["about.long.2","À propos — paragraphe 2"],["history.1","Histoire — paragraphe 1"],["history.2","Histoire — paragraphe 2"],
  ];

  function uid() { return "id" + Math.random().toString(36).slice(2, 8); }

  // Les anciennes versions stockaient parfois "home.hero" sous forme imbriquée.
  // On les lit sans les supprimer, puis on écrit les nouvelles valeurs à plat.
  function getTextValue(key) {
    const texts = data.texts || {};
    if (texts[key] && typeof texts[key] === "object") return texts[key];
    return key.split(".").reduce((value, part) => value && value[part], texts) || {};
  }

  function normalizeTextData() {
    data.texts = data.texts || {};
    TEXTKEYS.forEach(([key]) => {
      const current = data.texts[key];
      const nested = key.split(".").reduce((value, part) => value && value[part], data.texts);
      if ((!current || typeof current !== "object") && nested && typeof nested === "object") {
        data.texts[key] = clone(nested);
      }
    });
  }

  async function loadTrafficStats() {
    const ids = ["statVisitorsTotal", "statVisitorsToday", "statVisitorsNow"];
    if (!supabaseClient || !adminUser) return;
    const { data: stats, error } = await supabaseClient.rpc("get_site_traffic_stats");
    if (error) {
      ids.forEach((id) => { const el = $("#" + id); if (el) el.textContent = "—"; });
      const note = $("#trafficNote");
      if (note) note.textContent = "Statistiques à activer : exécute une fois supabase/analytics.sql dans Supabase.";
      return;
    }
    const row = Array.isArray(stats) ? stats[0] : stats;
    [["statVisitorsTotal", "total_visitors"], ["statVisitorsToday", "visitors_today"], ["statVisitorsNow", "active_now"]]
      .forEach(([id, key]) => { const el = $("#" + id); if (el) el.textContent = Number(row && row[key] || 0).toLocaleString("fr-FR"); });
    const note = $("#trafficNote");
    if (note) note.textContent = "Visiteurs estimés par session de navigation. « En ligne » = activité durant les 5 dernières minutes.";
  }
  function bi(v) { return v && (v.fr || v.en) || ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c])); }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
    updateOverview();
    if (remoteReady && adminUser) {
      clearTimeout(saveTimer);
      flash("Enregistrement en cours…");
      saveTimer = setTimeout(saveRemote, 800);
    } else {
      flash("Brouillon conservé sur cet appareil");
    }
  }
  let ft; function flash(m) { const s = $("#status"); s.textContent = m; s.classList.add("show"); clearTimeout(ft); ft = setTimeout(() => s.classList.remove("show"), 2600); }

  function updateOverview() {
    const count = (key) => Array.isArray(data[key]) ? data[key].length : 0;
    [["statEvents","events"],["statSermons","sermons"],["statServants","servants"],["statDepartments","departments"]].forEach(([id,key]) => { const el = $("#" + id); if (el) el.textContent = count(key); });
  }

  async function saveRemote() {
    if (!remoteReady || !adminUser) return;
    const { error } = await supabaseClient.from("site_content").upsert({
      id: "main", content: data, updated_at: new Date().toISOString(), updated_by: adminUser.id
    }, { onConflict: "id" });
    if (error) { flash("Échec de synchronisation : " + error.message); return; }
    await supabaseClient.from("admin_audit_logs").insert({ actor_id: adminUser.id, action: "update_site_content", details: { section: tab } });
    flash("Modifications publiées et synchronisées ✓");
  }

  async function uploadMedia(file, path) {
    if (!file || !adminUser || !supabaseClient) return;
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type) || file.size > 5 * 1024 * 1024) {
      flash("Format non autorisé ou fichier supérieur à 5 Mo."); return;
    }
    const safeName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "-").slice(-90);
    const objectPath = adminUser.id + "/" + Date.now() + "-" + safeName;
    const { error } = await supabaseClient.storage.from("church-media").upload(objectPath, file, { contentType: file.type, upsert: false });
    if (error) { flash("Téléversement impossible : " + error.message); return; }
    const { data: publicData } = supabaseClient.storage.from("church-media").getPublicUrl(objectPath);
    setPath(path, null, publicData.publicUrl);
    save(); render();
    flash("Photo téléversée ✓");
  }

  async function startAdmin() {
    try {
    const login = $("#adminLogin"), shell = $("#adminShell");
    const message = $("#loginMessage");
    if (!supabaseClient) {
      login.hidden = false; shell.hidden = true;
      message.textContent = "Backend non configuré. Complète js/supabase-config.js et exécute supabase/schema.sql.";
      return;
    }
    const { data: sessionData } = await supabaseClient.auth.getSession();
    let user = sessionData.session && sessionData.session.user;
    if (user) {
      const { data: role, error } = await supabaseClient.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
      if (error || !role || !["admin","editor"].includes(role.role)) user = null;
    }
    if (!user) {
      await supabaseClient.auth.signOut();
      login.hidden = false; shell.hidden = true;
      return;
    }
    adminUser = user;
    const { data: row, error: contentError } = await supabaseClient.from("site_content").select("content").eq("id", "main").maybeSingle();
    if (contentError) { login.hidden = false; shell.hidden = true; message.textContent = "Lecture impossible : " + contentError.message; return; }
    if (row && row.content && Object.keys(row.content).length) data = Object.assign(clone(original), row.content);
    else {
      const { error: seedError } = await supabaseClient.from("site_content").upsert({ id: "main", content: data, updated_by: user.id }, { onConflict: "id" });
      if (seedError) { login.hidden = false; shell.hidden = true; message.textContent = "Initialisation impossible : " + seedError.message; return; }
    }
    normalizeTextData();
    remoteReady = true;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
    login.hidden = true; shell.hidden = false;
    $("#adminIdentity").textContent = user.email || "Administrateur";
    const status = $("#backendStatus"); status.textContent = "● Base centrale connectée"; status.classList.add("online");
    updateOverview(); render();
    loadTrafficStats();
    } catch (error) {
      const login = $("#adminLogin"), shell = $("#adminShell"), message = $("#loginMessage");
      login.hidden = false; shell.hidden = true;
      message.textContent = "Service indisponible : " + (error && error.message ? error.message : "vérifie ta connexion et la configuration Supabase.");
    }
  }

  $("#adminLoginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = $("#loginMessage");
    message.textContent = "Connexion…";
    if (!supabaseClient) { message.textContent = "Configure d'abord Supabase."; return; }
    const email = $("#adminEmail").value.trim();
    const password = $("#adminPassword").value;
    try {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) { message.textContent = "Connexion refusée : " + error.message; return; }
      await startAdmin();
    } catch (error) {
      message.textContent = "Connexion impossible : " + (error && error.message ? error.message : "vérifie ta connexion.");
    }
  });
  $("#btnLogout").addEventListener("click", async () => { remoteReady = false; adminUser = null; await supabaseClient.auth.signOut(); window.location.reload(); });
  document.addEventListener("change", (event) => {
    const input = event.target.closest("[data-upload-path]");
    if (input && input.files && input.files[0]) uploadMedia(input.files[0], input.dataset.uploadPath);
  });

  function field(f, obj, path) {
    const [k, label, type, optsRaw] = f;
    const opts = typeof optsRaw === "function" ? optsRaw() : optsRaw;
    const id = "f_" + path.replace(/\W/g, "_") + "_" + k;
    const a = ' data-path="' + esc(path + "." + k) + '"';
    if (type === "bi" || type === "bit") {
      const v = obj[k] || {};
      const tag = (lng, ph) => type === "bit"
        ? '<textarea' + a + ' data-lang="' + lng + '" aria-label="' + esc(label) + ' ' + ph + '">' + esc(v[lng] || "") + "</textarea>"
        : '<input type="text"' + a + ' data-lang="' + lng + '" value="' + esc(v[lng] || "") + '" aria-label="' + esc(label) + " " + ph + '">';
      return '<div class="fld"><label>' + esc(label) + '</label><div class="bi"><div><small>🇫🇷 Français</small>' + tag("fr", "FR") + '</div><div><small>🇬🇧 English</small>' + tag("en", "EN") + "</div></div></div>";
    }
    if (type === "media") return '<div class="fld"><label for="' + id + '">' + esc(label) + '</label><input id="' + id + '" type="url"' + a + ' value="' + esc(obj[k] || "") + '" placeholder="URL de la photo après téléversement" readonly><input type="file" accept="image/jpeg,image/png,image/webp" data-upload-path="' + esc(path + "." + k) + '" aria-label="Téléverser ' + esc(label) + '"><small class="hint">Images JPG, PNG ou WebP — 5 Mo maximum.</small></div>';
    if (type === "chk") return '<div class="fld"><label class="chk"><input type="checkbox"' + a + (obj[k] ? " checked" : "") + "> " + esc(label) + "</label></div>";
    if (type === "sel") return '<div class="fld"><label for="' + id + '">' + esc(label) + '</label><select id="' + id + '"' + a + ">" + opts.map(([val, t]) => '<option value="' + val + '"' + (String(obj[k]) === String(val) ? " selected" : "") + ">" + esc(t) + "</option>").join("") + "</select></div>";
    return '<div class="fld"><label for="' + id + '">' + esc(label) + '</label><input id="' + id + '" type="' + type + '"' + a + ' value="' + esc(obj[k]) + '"></div>';
  }

  function render() {
    $("#tabs").innerHTML = Object.keys(SCHEMA).map((k) => '<button type="button" data-tab="' + k + '" class="' + (k === tab ? "on" : "") + '">' + SCHEMA[k].label + "</button>").join("");
    const S = SCHEMA[tab];
    let h = "<h2>" + S.label + '</h2><p class="adm-help">' + S.help + "</p>";
    if (S.type === "obj") {
      data[tab] = data[tab] || {};
      h += '<div class="card">' + S.fields.map((f) => field(f, data[tab], tab)).join("") + "</div>";
    } else if (S.type === "list") {
      data[tab] = data[tab] || [];
      if (!S.noAdd) h += '<button type="button" class="add" data-add="1">＋ Ajouter</button><br><br>';
      h += data[tab].map((it, i) =>
        '<div class="card"><div class="card-head"><strong>' + esc(S.title(it)) + "</strong><span>" +
        (S.dup ? '<button type="button" class="del dup" data-dup="' + i + '">Dupliquer</button> &nbsp; ' : "") +
        (S.noAdd ? "" : '<button type="button" class="del" data-del="' + i + '">Supprimer</button>') + "</span></div>" +
        S.fields.map((f) => field(f, it, tab + "." + i)).join("") + "</div>").join("");
      if (!S.noAdd) h += '<button type="button" class="add" data-add="1">＋ Ajouter</button>';
    } else {
      data.texts = data.texts || {};
      h += TEXTKEYS.map(([k, l]) => {
        const v = getTextValue(k);
        return '<div class="card"><div class="fld"><label>' + esc(l) + '</label><div class="bi">' +
          '<div><small>🇫🇷 Français</small><textarea data-path="texts.' + k + '" data-lang="fr">' + esc(v.fr || "") + "</textarea></div>" +
          '<div><small>🇬🇧 English</small><textarea data-path="texts.' + k + '" data-lang="en">' + esc(v.en || "") + "</textarea></div></div></div></div>";
      }).join("");
    }
    $("#panel").innerHTML = h;
  }

  function setPath(path, lang, value) {
    if (path.indexOf("texts.") === 0) {
      const key = path.slice(6);
      data.texts = data.texts || {};
      if (lang) {
        if (!data.texts[key] || typeof data.texts[key] !== "object") data.texts[key] = {};
        data.texts[key][lang] = value;
      } else data.texts[key] = value;
      return;
    }
    const parts = path.split(".");
    let o = data;
    for (let i = 0; i < parts.length - 1; i++) { if (o[parts[i]] == null) o[parts[i]] = {}; o = o[parts[i]]; }
    const last = parts[parts.length - 1];
    if (lang) { if (typeof o[last] !== "object" || o[last] == null) o[last] = {}; o[last][lang] = value; }
    else o[last] = value;
  }

  document.addEventListener("input", (e) => {
    const el = e.target.closest("[data-path]"); if (!el) return;
    let v = el.type === "checkbox" ? el.checked : el.value;
    if (el.type === "number") v = v === "" ? "" : Number(v);
    if (el.tagName === "SELECT" && /\.day$/.test(el.dataset.path)) v = Number(v);
    setPath(el.dataset.path, el.dataset.lang || null, v);
    // une seule actualité « à la une »
    if (/\.featured$/.test(el.dataset.path) && v) { data.news.forEach((n, i) => { if (("news." + i + ".featured") !== el.dataset.path) n.featured = false; }); render(); }
    save();
  });

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tab]");
    if (t) { tab = t.dataset.tab; render(); window.scrollTo(0, 0); return; }
    if (e.target.closest("[data-add]")) { data[tab].unshift(SCHEMA[tab].blank()); save(); render(); window.scrollTo(0, 0); return; }
    const du = e.target.closest("[data-dup]");
    if (du) { const c = clone(data[tab][Number(du.dataset.dup)]); c.id = uid(); data[tab].splice(Number(du.dataset.dup) + 1, 0, c); save(); render(); return; }
    const d = e.target.closest("[data-del]");
    if (d && confirm("Supprimer cet élément ?")) { data[tab].splice(Number(d.dataset.del), 1); save(); render(); }
  });

  function fileText() {
    return "/* Généré par admin.html le " + new Date().toLocaleString("fr-FR") + " */\nwindow.SITE = " + JSON.stringify(data, null, 2) + ";\n";
  }

  $("#btnDownload").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([fileText()], { type: "text/javascript" }));
    a.download = "site.js"; document.body.appendChild(a); a.click(); a.remove();
    flash("site.js téléchargé — remplace data/site.js sur ton hébergement.");
  });
  $("#btnPreview").addEventListener("click", () => { save(); window.open("index.html?preview=1", "_blank", "noopener,noreferrer"); });
  $("#btnReset").addEventListener("click", () => {
    if (confirm("Effacer toutes les modifications non publiées ?")) { try { localStorage.removeItem(KEY); } catch (e) {} data = clone(original); render(); flash("Modifications annulées."); }
  });
  $("#fileImport").addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const m = String(r.result).match(/window\.SITE\s*=\s*([\s\S]*?);?\s*$/);
        data = JSON.parse(m ? m[1] : r.result); save(); render(); flash("Fichier chargé ✓");
      } catch (err) { alert("Fichier illisible : " + err.message); }
    };
    r.readAsText(f);
  });

  updateOverview();
  startAdmin();
})();
