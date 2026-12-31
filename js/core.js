/* =========================================================
   ACP — CŒUR : données, langues, rendu dynamique, agenda
   ========================================================= */
(function () {
    "use strict";

    /* ---------- stockage sûr ---------- */
    const LS = {
        get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
        set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignoré */ } },
    };

    /* ---------- aperçu depuis l'admin (?preview=1) ---------- */
    if (/[?&]preview=1/.test(location.search)) {
        const draft = LS.get("acp_draft");
        if (draft) {
            try { window.SITE = JSON.parse(draft); } catch (e) { /* brouillon invalide */ }
        }
    }

    const SITE = window.SITE || {};
    const church = SITE.church || {};
    const TZ_OFF = typeof church.tzOffset === "number" ? church.tzOffset : 60; // minutes (Matadi = UTC+1)

    /* ---------- langue ---------- */
    const LANGS = ["fr", "en"];
    let lang = LS.get("acp_lang");
    if (!LANGS.includes(lang)) lang = "fr";

    /* ---------- textes de l'interface (générés par JS) ---------- */
    const UI = {
        fr: {
            toConfirm: "Horaire à confirmer", dateSoon: "Date à venir", soon: "Bientôt disponible",
            nextService: "PROCHAIN CULTE", inProgress: "Le culte est en cours",
            d: "jours", h: "heures", m: "minutes", s: "secondes",
            alertOff: "🔔 Activer l'alerte sonore", alertOn: "🔕 Alerte activée — désactiver",
            remind: "Prévenir", atStart: "à l'heure du culte", min10: "10 min avant", min30: "30 min avant",
            test: "🔊 Tester le son", addCal: "📅 Ajouter à mon agenda", gcal: "Google Agenda",
            watchLive: "🔴 Suivre le direct", joinLive: "🔴 Rejoindre le direct",
            churchTime: "heure de Matadi", yourTime: "Chez vous", lockedHint: "Touchez l'écran une fois pour activer le son de l'alerte.",
            keepOpen: "Gardez cette page ouverte pour recevoir l'alerte.", denied: "Notifications bloquées : seule l'alerte sonore fonctionnera.",
            alertTitle: "C'est l'heure du culte !", alertBody: "commence maintenant. Que Dieu vous bénisse !",
            liveBar: "🔴 Culte en direct — Regarder maintenant", close: "Fermer",
            listen: "Écouter", watch: "Regarder", share: "Partager", linkCopied: "Lien copié ✓",
            download: "Télécharger (PDF)", read: "Lire en ligne", latest: "DERNIER BULLETIN", noFile: "PDF bientôt disponible",
            calAll: "📅 Télécharger tout l'agenda (.ics)", calOne: "📅 Agenda", rejoin: "Rejoindre ce ministère",
            readMore: "En savoir plus →", featured: "À LA UNE", noLive: "Aucun direct pour le moment.",
            liveWaiting: "Le direct démarrera ici dès que le culte commencera.", openLive: "Ouvrir le direct dans un nouvel onglet",
            iosTip: "Sur iPhone : touchez le bouton Partager, puis « Sur l'écran d'accueil ».",
            emptyBull: "Aucun bulletin pour le moment.", series: "SÉRIE",
            parish: "Paroisse", allParishes: "Toutes les paroisses", video: "Vidéo", audio: "Audio", week: "Programme de la semaine",
        },
        en: {
            toConfirm: "Time to be confirmed", dateSoon: "Date coming soon", soon: "Coming soon",
            nextService: "NEXT SERVICE", inProgress: "The service is in progress",
            d: "days", h: "hours", m: "minutes", s: "seconds",
            alertOff: "🔔 Turn on sound alert", alertOn: "🔕 Alert on — turn off",
            remind: "Remind me", atStart: "at service time", min10: "10 min before", min30: "30 min before",
            test: "🔊 Test the sound", addCal: "📅 Add to my calendar", gcal: "Google Calendar",
            watchLive: "🔴 Watch live", joinLive: "🔴 Join the live stream",
            churchTime: "Matadi time", yourTime: "Your time", lockedHint: "Tap the screen once to enable the alert sound.",
            keepOpen: "Keep this page open to receive the alert.", denied: "Notifications are blocked: only the sound alert will work.",
            alertTitle: "It's service time!", alertBody: "is starting now. God bless you!",
            liveBar: "🔴 Live service — Watch now", close: "Close",
            listen: "Listen", watch: "Watch", share: "Share", linkCopied: "Link copied ✓",
            download: "Download (PDF)", read: "Read online", latest: "LATEST BULLETIN", noFile: "PDF coming soon",
            calAll: "📅 Download the full calendar (.ics)", calOne: "📅 Calendar", rejoin: "Join this ministry",
            readMore: "Read more →", featured: "FEATURED", noLive: "No live stream right now.",
            liveWaiting: "The live stream will start here as soon as the service begins.", openLive: "Open the live stream in a new tab",
            iosTip: "On iPhone: tap the Share button, then “Add to Home Screen”.",
            emptyBull: "No bulletin yet.", series: "SERIES",
            parish: "Parish", allParishes: "All parishes", video: "Video", audio: "Audio", week: "Weekly schedule",
        },
    };

    const CATS = {
        fr: { culte: "CULTE", priere: "PRIÈRE", enseignement: "ENSEIGNEMENT", jeunesse: "JEUNESSE", enfants: "ENFANTS", evenement: "ÉVÉNEMENT", annonce: "ANNONCE", vie: "VIE DE L'ÉGLISE", serviteurs: "NUIT DE SERVITEURS" },
        en: { culte: "SERVICE", priere: "PRAYER", enseignement: "TEACHING", jeunesse: "YOUTH", enfants: "CHILDREN", evenement: "EVENT", annonce: "ANNOUNCEMENT", vie: "CHURCH LIFE", serviteurs: "SERVANTS' NIGHT" },
    };

    const t = (k) => (UI[lang] && UI[lang][k]) || UI.fr[k] || k;
    const cat = (k) => (CATS[lang] && CATS[lang][k]) || (CATS.fr[k] || String(k || "").toUpperCase());

    /* ---------- utilitaires ---------- */
    const esc = (s) =>
        String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
            ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    // Texte bilingue {fr,en} ou simple chaîne
    const L = (v) => {
        if (v == null) return "";
        if (typeof v === "string") return v;
        return v[lang] || v.fr || v.en || "";
    };

    const locale = () => (lang === "en" ? "en-GB" : "fr-FR");
    const pad = (n) => String(n).padStart(2, "0");

    function dayName(d, style) {
        // 2023-01-01 est un dimanche
        return new Intl.DateTimeFormat(locale(), { weekday: style || "long", timeZone: "UTC" })
            .format(new Date(Date.UTC(2023, 0, 1 + Number(d))));
    }

    function fmtDate(iso, opts) {
        if (!iso) return "";
        const [y, m, d] = iso.split("-").map(Number);
        return new Intl.DateTimeFormat(locale(), Object.assign({ day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }, opts || {}))
            .format(new Date(Date.UTC(y, m - 1, d)));
    }

    const todayISO = () => {
        const w = new Date(Date.now() + TZ_OFF * 60000);
        return w.getUTCFullYear() + "-" + pad(w.getUTCMonth() + 1) + "-" + pad(w.getUTCDate());
    };

    /* ---------- paroisses, horaires ---------- */
    const parishes = () => SITE.parishes || [];
    const parishName = (id) => { const p = parishes().find((x) => x.id === id); return p ? p.name : ""; };
    const placeOf = (it) => [parishName(it.parish), it.place].filter(Boolean).join(" — ") || "";

    function svcDuration(s) {
        if (s.time && s.end) {
            const [a, b] = s.time.split(":").map(Number), [c, d] = s.end.split(":").map(Number);
            let m = (c * 60 + d) - (a * 60 + b);
            if (m <= 0) m += 1440;
            return m;
        }
        return Number(s.duration) || 120;
    }

    function timeRange(s) {
        if (s.time) return s.end ? s.time + " – " + s.end : s.time;
        return L(s.timeText) || t("toConfirm");
    }

    const capital = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    const dayOrder = (d) => (Number(d) + 6) % 7;   // lundi d'abord

    function ytId(url) {
        const m = String(url || "").match(/(?:youtu\.be\/|[?&]v=|youtube\.com\/(?:live|shorts|embed)\/)([\w-]{6,})/);
        return m ? m[1] : "";
    }
    function sermonKind(s) {
        if (s.type === "audio" || s.type === "video") return s.type;
        const u = String(s.url || "");
        if (/\.(mp3|m4a|wav|ogg|aac)(\?|$)/i.test(u)) return "audio";
        return "video";
    }
    function safeMediaURL(value, folder, extensions) {
        const raw = String(value || "").trim();
        if (!raw) return "";
        const ext = "\\.(" + extensions.join("|") + ")(?:[?#].*)?$";
        if (folder && new RegExp("^" + folder + "/[a-z0-9_./-]+" + ext, "i").test(raw) && !raw.includes("..")) return raw;
        try { const u = new URL(raw); return u.protocol === "https:" && new RegExp(ext, "i").test(u.pathname) ? u.href : ""; }
        catch (e) { return ""; }
    }

    function sermonImage(s) {
        if (s.image) return safeMediaURL(s.image, "images", ["jpg", "jpeg", "png", "webp"]) || "images/predication1.jpg";
        const id = ytId(s.url);
        return id ? "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg" : "images/predication1.jpg";
    }

    function scheduleList(pid) {
        return (SITE.services || [])
            .filter((s) => s.parish === pid || s.parish === "all")
            .sort((a, b) => dayOrder(a.day) - dayOrder(b.day) || String(a.time || "99").localeCompare(String(b.time || "99")));
    }

    /* ---------- prochaines occurrences (heure du pays de l'église) ---------- */
    // Retourne [{id, kind, title, place, start, end, item}] triées, non terminées.
    function occurrences(opts) {
        opts = opts || {};
        const now = opts.now || Date.now();
        const list = [];

        (SITE.services || []).forEach((s) => {
            if (!s.time || s.day === "" || s.day == null) return;
            if (opts.onlyCountdown && !s.countdown) return;
            if (opts.onlyLive && !s.live) return;
            if (opts.parish && s.parish && s.parish !== "all" && s.parish !== opts.parish) return;
            const [hh, mm] = s.time.split(":").map(Number);
            const dur = svcDuration(s) * 60000;
            const base = new Date(now + TZ_OFF * 60000);
            for (let i = -1; i <= 7; i++) {
                const dt = new Date(base.getTime());
                dt.setUTCDate(dt.getUTCDate() + i);
                if (dt.getUTCDay() !== Number(s.day)) continue;
                const wall = Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate(), hh, mm);
                const start = wall - TZ_OFF * 60000;
                if (start + dur > now) list.push({ id: s.id, kind: "service", item: s, start, end: start + dur });
            }
        });

        (SITE.events || []).forEach((e) => {
            if (!e.date || !e.time) return;
            if (opts.onlyCountdown && !e.countdown) return;
            const [y, m, d] = e.date.split("-").map(Number);
            const [hh, mm] = e.time.split(":").map(Number);
            const start = Date.UTC(y, m - 1, d, hh, mm) - TZ_OFF * 60000;
            const dur = 150 * 60000;
            if (start + dur > now) list.push({ id: e.id, kind: "event", item: e, start, end: start + dur });
        });

        list.sort((a, b) => a.start - b.start);
        return list;
    }

    function inWindow(o, now) { return o && o.start <= (now || Date.now()) && (now || Date.now()) < o.end; }

    /* ---------- direct (live) ---------- */
    function liveState() {
        const live = SITE.live || {};
        const now = Date.now();
        const cur = occurrences({ onlyLive: true })[0];
        const inService = cur && inWindow(cur, now);
        const url = safeLiveURL((live.url || "").trim());
        const on = !!url && (!!live.active || (live.auto !== false && !!inService));
        return { on, url, inService: !!inService, title: L(live.title) || t("watchLive") };
    }

    function safeLiveURL(value) {
        try {
            const u = new URL(String(value || ""));
            const host = u.hostname.toLowerCase().replace(/^www\./, "");
            const allowed = ["youtube.com", "youtu.be", "facebook.com", "fb.watch", "tiktok.com", "instagram.com"];
            return u.protocol === "https:" && allowed.some((d) => host === d || host.endsWith("." + d)) ? u.href : "";
        } catch (e) { return ""; }
    }

    function embedUrl(value) {
        const safe = safeLiveURL(value);
        if (!safe) return "";
        let u;
        try { u = new URL(safe); } catch (e) { return ""; }
        const host = u.hostname.toLowerCase().replace(/^www\./, "");
        let m;
        if (host === "youtu.be") m = u.pathname.match(/^\/([\w-]{6,})/);
        else if (host === "youtube.com") m = u.pathname.match(/^\/(?:live|shorts|embed)\/([\w-]{6,})/);
        if (m) return "https://www.youtube.com/embed/" + m[1] + "?autoplay=1&rel=0";
        if (host === "youtube.com") {
            const id = u.searchParams.get("v");
            if (id && /^[\w-]{6,}$/.test(id)) return "https://www.youtube.com/embed/" + id + "?autoplay=1&rel=0";
        }
        if (host === "facebook.com" || host === "fb.watch") {
            return "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(safe) + "&show_text=false&autoplay=true";
        }
        return "";
    }

    /* ---------- AGENDA (.ics / Google Agenda) ---------- */
    const ICS_DAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
    const icsEsc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

    function fold(line) {
        const out = [];
        while (line.length > 74) { out.push(line.slice(0, 74)); line = " " + line.slice(74); }
        out.push(line);
        return out.join("\r\n");
    }

    function offStr() {
        const sign = TZ_OFF >= 0 ? "+" : "-";
        const a = Math.abs(TZ_OFF);
        return sign + pad(Math.floor(a / 60)) + pad(a % 60);
    }

    const wallStamp = (ms) => {          // ms UTC réel -> "YYYYMMDDTHHMMSS" en heure de l'église
        const d = new Date(ms + TZ_OFF * 60000);
        return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + "00";
    };
    const utcStamp = (ms) => {
        const d = new Date(ms);
        return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z";
    };

    function vevent(entry) {
        // entry: occurrence (service ou event)
        const it = entry.item;
        const lines = ["BEGIN:VEVENT", "UID:" + entry.id + "@acp-peniel", "DTSTAMP:" + utcStamp(Date.now())];
        if (entry.allDay) {
            const [y, m, d] = it.date.split("-").map(Number);
            const nx = new Date(Date.UTC(y, m - 1, d + 1));
            lines.push("DTSTART;VALUE=DATE:" + y + pad(m) + pad(d));
            lines.push("DTEND;VALUE=DATE:" + nx.getUTCFullYear() + pad(nx.getUTCMonth() + 1) + pad(nx.getUTCDate()));
        } else {
            lines.push("DTSTART;TZID=Africa/Kinshasa:" + wallStamp(entry.start));
            lines.push("DTEND;TZID=Africa/Kinshasa:" + wallStamp(entry.end));
            if (entry.kind === "service") lines.push("RRULE:FREQ=WEEKLY;BYDAY=" + ICS_DAY[Number(it.day)]);
        }
        lines.push("SUMMARY:" + icsEsc(L(it.title) + (parishName(it.parish) ? " (" + parishName(it.parish) + ")" : "") + " — " + (church.name || "ACP")));
        if (L(it.text)) lines.push("DESCRIPTION:" + icsEsc(L(it.text)));
        const loc = [placeOf(it), church.city].filter(Boolean).join(", ");
        if (loc) lines.push("LOCATION:" + icsEsc(loc));
        lines.push("END:VEVENT");
        return lines;
    }

    function buildICS(entries) {
        const head = [
            "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Assemblee Chretienne Peniel//Site//FR",
            "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:" + icsEsc(church.name || "ACP Peniel"),
            "BEGIN:VTIMEZONE", "TZID:Africa/Kinshasa", "BEGIN:STANDARD", "DTSTART:19700101T000000",
            "TZOFFSETFROM:" + offStr(), "TZOFFSETTO:" + offStr(), "TZNAME:WAT", "END:STANDARD", "END:VTIMEZONE",
        ];
        let body = [];
        entries.forEach((e) => { body = body.concat(vevent(e)); });
        return head.concat(body, ["END:VCALENDAR"]).map(fold).join("\r\n");
    }

    function download(filename, text, mime) {
        const blob = new Blob([text], { type: mime || "text/calendar;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }

    function entryFor(ref) {
        // ref : "svc:ID" | "evt:ID"
        const [type, id] = ref.split(":");
        if (type === "svc") {
            const o = occurrences().find((x) => x.kind === "service" && x.id === id);
            return o || null;
        }
        const e = (SITE.events || []).find((x) => x.id === id);
        if (!e || !e.date) return null;
        if (e.time) return occurrences().find((x) => x.kind === "event" && x.id === id) || null;
        return { id: e.id, kind: "event", item: e, allDay: true };
    }

    function allEntries() {
        const list = [];
        (SITE.services || []).forEach((s) => {
            const o = occurrences().find((x) => x.kind === "service" && x.id === s.id);
            if (o) list.push(o);
        });
        (SITE.events || []).forEach((e) => {
            if (!e.date) return;
            if (e.time) { const o = occurrences().find((x) => x.kind === "event" && x.id === e.id); if (o) list.push(o); }
            else list.push({ id: e.id, kind: "event", item: e, allDay: true });
        });
        return list;
    }

    function gcalUrl(entry) {
        const it = entry.item;
        let dates;
        if (entry.allDay) {
            const [y, m, d] = it.date.split("-").map(Number);
            const nx = new Date(Date.UTC(y, m - 1, d + 1));
            dates = y + pad(m) + pad(d) + "/" + nx.getUTCFullYear() + pad(nx.getUTCMonth() + 1) + pad(nx.getUTCDate());
        } else {
            dates = wallStamp(entry.start) + "/" + wallStamp(entry.end);
        }
        const p = new URLSearchParams({
            action: "TEMPLATE",
            text: L(it.title) + " — " + (church.name || "ACP"),
            dates,
            details: L(it.text),
            location: [placeOf(it), church.city].filter(Boolean).join(", "),
        });
        if (!entry.allDay) p.set("ctz", "Africa/Kinshasa");
        let url = "https://calendar.google.com/calendar/render?" + p.toString();
        if (entry.kind === "service" && !entry.allDay) url += "&recur=" + encodeURIComponent("RRULE:FREQ=WEEKLY;BYDAY=" + ICS_DAY[Number(it.day)]);
        return url;
    }

    document.addEventListener("click", (e) => {
        const one = e.target.closest("[data-ics]");
        if (one) {
            e.preventDefault();
            if (one.dataset.ics === "all") {
                const list = allEntries();
                if (list.length) download("agenda-acp-peniel.ics", buildICS(list));
                return;
            }
            const entry = entryFor(one.dataset.ics);
            if (entry) download("acp-" + entry.id + ".ics", buildICS([entry]));
            return;
        }
        const g = e.target.closest("[data-gcal]");
        if (g) {
            e.preventDefault();
            const entry = entryFor(g.dataset.gcal);
            if (entry) window.open(gcalUrl(entry), "_blank", "noopener");
        }
    });

    /* ---------- FORMULAIRE DE CONTACT ---------- */
    function initContactForm() {
        const form = document.querySelector("#contactForm");
        if (!form || form.dataset.acpBound === "1") return;
        form.dataset.acpBound = "1";
        form.addEventListener("submit", (event) => {
            event.preventDefault();
            const messageBox = document.querySelector("#formMessage");
            const actions = document.querySelector("#contactDeliveryActions");
            const whatsappButton = document.querySelector("#sendContactWhatsApp");
            const emailButton = document.querySelector("#sendContactEmail");
            const values = Object.fromEntries(new FormData(form).entries());
            const required = ["prenom", "nom", "email", "sujet", "message"];
            const missing = required.some((key) => !String(values[key] || "").trim());
            const emailValid = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(String(values.email || "").trim());
            const consent = form.querySelector('input[type="checkbox"][required]');
            if (missing || !emailValid || (consent && !consent.checked)) {
                if (messageBox) messageBox.textContent = "Vérifiez les champs obligatoires, votre adresse e-mail et votre consentement.";
                const invalid = form.querySelector(":invalid");
                if (invalid) invalid.focus();
                return;
            }
            const lines = [
                "Message envoyé depuis le site ACP Peniel",
                "Nom : " + String(values.prenom).trim() + " " + String(values.nom).trim(),
                "E-mail : " + String(values.email).trim(),
                "Téléphone : " + String(values.telephone || "Non renseigné").trim(),
                "Sujet : " + String(values.sujet).trim(),
                "",
                String(values.message).trim()
            ];
            const body = lines.join("\\n");
            const phone = String(church.whatsapp || "").replace(/\\D/g, "");
            const email = String(church.email || "").trim();
            const wa = phone.length >= 8 ? "https://wa.me/" + phone + "?text=" + encodeURIComponent(body) : "";
            const mail = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)
                ? "mailto:" + email + "?subject=" + encodeURIComponent("Contact ACP Peniel — " + String(values.sujet).trim()) + "&body=" + encodeURIComponent(body)
                : "";
            if (whatsappButton) {
                whatsappButton.hidden = !wa;
                if (wa) whatsappButton.href = wa;
                else whatsappButton.removeAttribute("href");
            }
            if (emailButton) {
                emailButton.hidden = !mail;
                if (mail) emailButton.href = mail;
                else emailButton.removeAttribute("href");
            }
            if (actions) actions.hidden = !(wa || mail);
            if (messageBox) messageBox.textContent = wa || mail
                ? "Votre message est prêt. Choisissez le moyen de transmission ci-dessous."
                : "Le formulaire est prêt, mais aucun WhatsApp ou e-mail valide n'est configuré dans l'administration.";
            if (actions) actions.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
    }

    /* ---------- RENDU DYNAMIQUE ---------- */
    const $$ = (sel) => document.querySelectorAll(sel);

    function calButtons(ref, withGoogle) {
        return '<div class="cal-actions">' +
            '<button type="button" class="cal-mini" data-ics="' + esc(ref) + '">' + t("calOne") + " .ics</button>" +
            (withGoogle ? '<button type="button" class="cal-mini" data-gcal="' + esc(ref) + '">' + t("gcal") + "</button>" : "") +
            "</div>";
    }

    function renderWeekly() {
        $$('[data-render="weekly"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            const order = parishes().map((p) => p.id);
            const list = (SITE.services || []).slice().sort((x, y) =>
                order.indexOf(x.parish) - order.indexOf(y.parish) || dayOrder(x.day) - dayOrder(y.day) || String(x.time || "99").localeCompare(String(y.time || "99")));
            box.innerHTML = list.map((s) =>
                '<article class="weekly-card" data-category="' + esc(s.category) + '" data-parish="' + esc(s.parish || "all") + '">' +
                '<div class="day-icon">' + esc(dayName(s.day, "short").replace(".", "").toUpperCase()) + "</div>" +
                '<div class="weekly-content"><span>' + esc(cat(s.category) + (parishName(s.parish) ? " · " + parishName(s.parish).toUpperCase() : "")) + "</span>" +
                "<h3>" + esc(L(s.title)) + "</h3>" + (L(s.text) ? "<p>" + esc(L(s.text)) + "</p>" : "") +
                '<div class="program-meta"><span>🕘 ' + esc(timeRange(s)) + "</span>" +
                (s.place ? "<span>📍 " + esc(s.place) + "</span>" : "") + "</div>" +
                (s.time ? calButtons("svc:" + s.id, true) : "") +
                "</div></article>"
            ).join("");
        });
    }

    function renderEvents() {
        $$('[data-render="events"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            const today = todayISO();
            const list = (SITE.events || [])
                .filter((e) => !e.date || e.date >= today)
                .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
            box.innerHTML = list.map((e) =>
                '<article class="special-event" data-category="' + esc(e.category || "evenement") + '">' +
                '<div class="event-month">' + (e.date ? esc(fmtDate(e.date, { day: "numeric", month: "short", year: "numeric" })) : esc(t("dateSoon"))) + "</div>" +
                '<div class="special-event-content"><span>' + esc(cat(e.category || "evenement")) + "</span>" +
                "<h3>" + esc(L(e.title)) + "</h3><p>" + esc(L(e.text)) + "</p>" +
                "<div>" + (e.time ? "🕘 " + esc(e.time) + " &nbsp; " : "") + (e.place ? "📍 " + esc(e.place) : "") + "</div>" +
                (e.date ? calButtons("evt:" + e.id, true) : "") +
                "</div></article>"
            ).join("");
        });
        $$('[data-render="calendar-actions"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            box.innerHTML = '<button type="button" class="btn btn-primary" data-ics="all">' + t("calAll") + "</button>";
        });
    }

    function renderHomeEvents() {
        $$('[data-render="home-events"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            const next = occurrences().slice(0, 3);
            if (!next.length) { box.innerHTML = ""; return; }
            box.innerHTML = next.map((o) => {
                const d = new Date(o.start + TZ_OFF * 60000);
                const it = o.item;
                return '<article class="event-card"><div class="event-date">' +
                    "<strong>" + esc(dayName(d.getUTCDay(), "short").replace(".", "").toUpperCase()) + "</strong>" +
                    "<span>" + pad(d.getUTCDate()) + "</span></div><div>" +
                    "<h3>" + esc(L(it.title)) + "</h3>" +
                    "<p>🕘 " + esc(o.kind === "service" ? timeRange(it) : pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes())) + "</p>" +
                    (placeOf(it) ? "<small>📍 " + esc(placeOf(it)) + "</small>" : "") + "</div></article>";
            }).join("");
        });
    }

    function renderNews() {
        const list = (SITE.news || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        const feat = list.find((n) => n.featured) || list[0];

        $$('[data-render="news-featured"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            if (!feat) { box.innerHTML = ""; return; }
            box.innerHTML =
                '<div class="featured-news-container">' +
                '<div class="featured-news-image"><img src="' + esc(safeMediaURL(feat.image, "images", ["jpg", "jpeg", "png", "webp"]) || "images/actu-une.jpg") + '" alt="' + esc(L(feat.title)) + '"><span>' + t("featured") + "</span></div>" +
                '<div class="featured-news-content"><span class="news-category">' + esc(cat(feat.category)) + "</span>" +
                "<h2>" + esc(L(feat.title)) + "</h2><p>" + esc(L(feat.text)) + "</p>" +
                '<div class="news-meta"><span>📅 ' + esc(feat.date ? fmtDate(feat.date) : t("dateSoon")) + "</span></div></div></div>";
        });

        $$('[data-render="news-grid"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            box.innerHTML = list.filter((n) => n !== feat).map((n) =>
                '<article class="news-card" data-category="' + esc(n.category) + '">' +
                '<div class="news-image"><img src="' + esc(safeMediaURL(n.image, "images", ["jpg", "jpeg", "png", "webp"]) || "images/actu1.jpg") + '" alt="' + esc(L(n.title)) + '"><span>' + esc(cat(n.category)) + "</span></div>" +
                '<div class="news-content"><span class="news-date">' + esc(n.date ? fmtDate(n.date) : t("dateSoon")) + "</span>" +
                "<h3>" + esc(L(n.title)) + "</h3><p>" + esc(L(n.text)) + "</p></div></article>"
            ).join("");
        });
    }

    function sermonPlayAttrs(s) {
        return s.url ? ' data-play="' + esc(s.id) + '"' : " disabled";
    }

    function renderSermons() {
        const all = (SITE.sermons || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        $$('[data-render="sermons"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            box.innerHTML = all.slice(0, 6).map((s) =>
                '<article class="sermon-card">' +
                '<div class="sermon-cover"><img src="' + esc(sermonImage(s)) + '" alt="' + esc(L(s.title)) + '">' +
                '<span class="sermon-type">' + (sermonKind(s) === "video" ? t("video") : t("audio")) + "</span>" +
                '<button type="button" class="play-sermon" aria-label="' + esc(L(s.title)) + '"' + sermonPlayAttrs(s) + ">▶</button></div>" +
                '<div class="sermon-content"><span class="sermon-category">' + esc(L(s.category)) + "</span>" +
                "<h3>" + esc(L(s.title)) + "</h3><p>" + esc(L(s.text)) + "</p>" +
                '<div class="sermon-meta">' + (s.speaker ? "<span>🎤 " + esc(s.speaker) + "</span>" : "") +
                "<span>📅 " + esc(s.date ? fmtDate(s.date) : t("dateSoon")) + "</span></div>" +
                '<div class="sermon-actions"><button type="button" class="listen-btn"' + sermonPlayAttrs(s) + ">" + (s.url ? (sermonKind(s) === "video" ? t("watch") : t("listen")) : t("soon")) + "</button>" +
                '<button type="button" class="share-btn" data-share="' + esc(s.id) + '">' + t("share") + "</button></div></div></article>"
            ).join("");
        });

        $$('[data-render="library"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            const rest = all.slice(6);
            const sec = box.closest("section");
            if (sec) sec.hidden = !rest.length;
            box.innerHTML = rest.map((s) =>
                '<div class="library-item"><div class="library-icon">' + (sermonKind(s) === "video" ? "🎬" : "🎧") + "</div>" +
                '<div class="library-info"><span>' + esc(L(s.category)) + "</span><h3>" + esc(L(s.title)) + "</h3>" +
                "<p>" + esc(s.date ? fmtDate(s.date) : t("dateSoon")) + (s.speaker ? " — " + esc(s.speaker) : "") + "</p></div>" +
                '<button type="button"' + sermonPlayAttrs(s) + ">" + (s.url ? t("listen") : t("soon")) + "</button></div>"
            ).join("");
        });
    }

    function renderBulletins() {
        const list = (SITE.bulletins || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        const card = (b, big) => {
            const file = safeMediaURL(b.file, "bulletins", ["pdf"]);
            const btns = file
                ? '<a class="btn btn-primary" href="' + esc(file) + '" download>' + t("download") + "</a>" +
                  '<a class="btn btn-secondary bulletin-read" href="' + esc(file) + '" target="_blank" rel="noopener">' + t("read") + "</a>"
                : '<span class="bulletin-soon">' + t("noFile") + "</span>";
            return '<article class="bulletin-card' + (big ? " bulletin-latest" : "") + '">' +
                '<div class="bulletin-icon">📰</div><div class="bulletin-body">' +
                "<span>" + (big ? t("latest") : esc(b.date ? fmtDate(b.date) : t("dateSoon"))) + "</span>" +
                "<h3>" + esc(L(b.title)) + "</h3>" +
                (big ? '<small>' + esc(b.date ? fmtDate(b.date) : t("dateSoon")) + "</small>" : "") +
                "<p>" + esc(L(b.summary)) + '</p><div class="bulletin-actions">' + btns + "</div></div></article>";
        };
        $$('[data-render="bulletin-latest"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            box.innerHTML = list[0] ? card(list[0], true) : '<p class="no-results show">' + t("emptyBull") + "</p>";
        });
        $$('[data-render="bulletin-list"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            const rest = list.slice(1);
            const sec = box.closest("section");
            if (sec) sec.hidden = !rest.length;
            box.innerHTML = rest.map((b) => card(b, false)).join("");
        });
    }

    function renderLivePlayer() {
        $$('[data-render="live-player"]').forEach((box) => {
            box.setAttribute("data-i18n-skip", "");
            const st = liveState();
            const emb = embedUrl(st.url);
            if (st.on && emb) {
                box.innerHTML = '<div class="live-frame"><iframe src="' + esc(emb) +
                    '" title="' + esc(st.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>' +
                    '<p class="live-note"><a href="' + esc(st.url) + '" target="_blank" rel="noopener">' + t("openLive") + "</a></p>";
            } else if (st.on) {
                box.innerHTML = '<div class="live-empty"><div class="live-dot"></div><h3>' + esc(st.title) +
                    '</h3><a class="btn btn-primary" href="' + esc(st.url) + '" target="_blank" rel="noopener">' + t("watchLive") + "</a></div>";
            } else {
                box.innerHTML = '<div class="live-empty"><div class="live-dot off"></div><h3>' + t("noLive") + "</h3><p>" + t("liveWaiting") + "</p></div>";
            }
        });
    }

    /* ---------- contenus administrés : départements, serviteurs, galerie ---------- */
    function safeContentImage(value) {
        const raw = String(value || "").trim();
        if (!raw) return "";
        if (/^(images|icons)\/[a-z0-9_./-]+\.(?:jpe?g|png|webp)$/i.test(raw) && !raw.includes("..")) return raw;
        try { const u = new URL(raw); return u.protocol === "https:" ? u.href : ""; }
        catch (e) { return ""; }
    }

    const servantsSlideshowTimers = new WeakMap();

    function renderManagedPeople() {
        $$('[data-render="departments"]').forEach((box) => {
            const list = (SITE.departments || []).filter((x) => x && x.name);
            box.classList.remove("department-slideshow");
            box.innerHTML = list.map((x) => {
                const img = safeContentImage(x.photo);
                return '<article class="managed-card">' + (img ? '<img src="' + esc(img) + '" alt="' + esc(x.name) + '" loading="lazy">' : '<div class="managed-card-placeholder">✝</div>') +
                    '<div><span>DÉPARTEMENT</span><h3>' + esc(x.name) + '</h3>' + (x.leader ? '<p><b>Responsable :</b> ' + esc(x.leader) + '</p>' : '') + (L(x.description) ? '<p>' + esc(L(x.description)) + '</p>' : '') + '</div></article>';
            }).join("");
            const section = box.closest('[data-managed-section="departments"]');
            if (section) section.hidden = list.length === 0;
        });
        $$('[data-render="servants"]').forEach((box) => {
            const list = (SITE.servants || []).filter((x) => x && x.name).slice().sort((a,b) => Number(a.order || 0) - Number(b.order || 0));
            box.classList.remove("servants-slideshow");
            box.innerHTML = list.map((x) => {
                const img = safeContentImage(x.photo);
                return '<article class="managed-card servant-card">' + (img ? '<img src="' + esc(img) + '" alt="Portrait de ' + esc(x.name) + '" loading="eager">' : '<div class="managed-card-placeholder">♙</div>') +
                    '<div><h3>' + esc(x.name) + '</h3>' + (x.role ? '<span>' + esc(x.role) + '</span>' : '') + (x.department ? '<p>' + esc(x.department) + '</p>' : '') + (L(x.bio) ? '<p>' + esc(L(x.bio)) + '</p>' : '') + '</div></article>';
            }).join("");
            const section = box.closest('[data-managed-section="servants"]');
            if (section) section.hidden = list.length === 0;
            if (list.length > 1) {
                box.classList.add("servants-slideshow");
                const slides = Array.from(box.querySelectorAll(".servant-card"));
                slides.forEach((slide, index) => {
                    slide.classList.toggle("is-active", index === 0);
                    slide.setAttribute("aria-hidden", String(index !== 0));
                });
                if (servantsSlideshowTimers.has(box)) clearInterval(servantsSlideshowTimers.get(box));
                let current = 0;
                const timer = setInterval(() => {
                    if (document.hidden) return;
                    slides[current].classList.remove("is-active");
                    slides[current].setAttribute("aria-hidden", "true");
                    current = (current + 1) % slides.length;
                    slides[current].classList.add("is-active");
                    slides[current].setAttribute("aria-hidden", "false");
                }, 4500);
                servantsSlideshowTimers.set(box, timer);
            }
        });
    }

    let homeGalleryTimer = null;
    function renderHomeGallerySlideshow() {
        const gallery = document.querySelector(".gallery .gallery-grid");
        if (!gallery) return;
        const items = Array.from(gallery.querySelectorAll(".gallery-item"));
        if (items.length < 2) return;
        gallery.classList.add("home-gallery-slideshow");
        items.forEach((item, index) => {
            item.classList.toggle("is-active", index === 0);
            item.setAttribute("aria-hidden", String(index !== 0));
        });
        if (homeGalleryTimer) clearInterval(homeGalleryTimer);
        let current = 0;
        homeGalleryTimer = setInterval(() => {
            if (document.hidden) return;
            items[current].classList.remove("is-active");
            items[current].setAttribute("aria-hidden", "true");
            current = (current + 1) % items.length;
            items[current].classList.add("is-active");
            items[current].setAttribute("aria-hidden", "false");
        }, 4500);
    }

    function renderManagedGallery() {
        $$('[data-render="gallery-admin"]').forEach((box) => {
            const list = (SITE.gallery || []).filter((x) => x && x.image).slice().sort((a,b) => (b.date || "").localeCompare(a.date || ""));
            box.innerHTML = list.map((x) => {
                const img = safeContentImage(x.image);
                if (!img) return "";
                return '<article class="managed-gallery-card"><img src="' + esc(img) + '" alt="' + esc(L(x.title) || "Photo ACP Peniel") + '" loading="lazy"><div><h3>' + esc(L(x.title)) + '</h3>' + (L(x.description) ? '<p>' + esc(L(x.description)) + '</p>' : '') + (x.date ? '<small>' + esc(fmtDate(x.date)) + '</small>' : '') + '</div></article>';
            }).join("");
        });
    }

    /* ---------- liaison simple : data-c / data-p / data-k ---------- */
    function bindData() {
        // Coordonnées de l'église : <span data-c="phone">…</span>
        $$("[data-c]").forEach((el) => {
            const raw = church[el.dataset.c];
            const v = raw == null ? "" : String(raw).trim();
            // Toujours refléter la valeur centrale, y compris lorsqu'elle a été vidée.
            el.textContent = v;
            el.removeAttribute("data-i18n-skip-missing");
            el.setAttribute("data-i18n-skip", "");
        });
        // Liens de contact et réseaux sociaux : supprimer les anciens href si le champ est vide/invalide.
        $$("[data-c-href]").forEach((el) => {
            const k = el.dataset.cHref;
            const raw = church[k] == null ? "" : String(church[k]).trim();
            let href = "";
            if (k === "whatsapp") {
                const number = raw.replace(/\D/g, "");
                if (number.length >= 8) href = "https://wa.me/" + number;
            } else if (k === "phone") {
                const number = raw.replace(/[^\d+]/g, "");
                if (number.replace(/\D/g, "").length >= 6) href = "tel:" + number;
            } else if (k === "email") {
                if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) href = "mailto:" + raw;
            } else if (["facebook", "youtube", "instagram", "tiktok"].includes(k)) {
                href = safeLiveURL(raw);
            }
            if (!href) {
                el.removeAttribute("href");
                el.removeAttribute("target");
                el.removeAttribute("rel");
                el.setAttribute("aria-disabled", "true");
                return;
            }
            el.setAttribute("href", href);
            el.removeAttribute("aria-disabled");
            if (/^https?:/.test(href)) {
                el.setAttribute("target", "_blank");
                el.setAttribute("rel", "noopener noreferrer");
            } else {
                el.removeAttribute("target");
                el.removeAttribute("rel");
            }
        });
        // Vision annuelle : valeurs administrables depuis le tableau de bord.
        const vision = SITE.vision || {};
        document.querySelectorAll("[data-vision]").forEach((el) => {
            const key = el.dataset.vision;
            const value = vision[key];
            const rendered = value && typeof value === "object" ? L(value) : (value == null ? "" : String(value));
            el.textContent = rendered;
        });
        const visionSection = document.querySelector("[data-annual-vision]");
        if (visionSection) {
            const hasVision = ["year", "title", "text", "reference"].some((key) => {
                const value = vision[key];
                return value && (typeof value === "object" ? (value.fr || value.en) : String(value).trim());
            });
            visionSection.hidden = !hasVision;
        }
        // Paroisses : <span data-p="safari.address">
        $$("[data-p]").forEach((el) => {
            const [id, field] = el.dataset.p.split(".");
            const p = (SITE.parishes || []).find((x) => x.id === id);
            if (p && p[field]) { el.textContent = p[field]; el.setAttribute("data-i18n-skip", ""); return; }
            if (field === "hours") {
                const list = scheduleList(id);
                if (list.length) {
                    el.textContent = list.map((s) => capital(dayName(s.day, "short").replace(".", "")) + " " +
                        (s.time ? timeRange(s) : (L(s.timeText).split("—")[0].trim() || t("toConfirm")))).join(" · ");
                    el.setAttribute("data-i18n-skip", "");
                }
            }
        });
        // Heure du culte dominical de chaque paroisse
        $$("[data-p-sunday]").forEach((el) => {
            const s = scheduleList(el.dataset.pSunday).find((x) => Number(x.day) === 0 && x.category === "culte");
            if (s) { el.textContent = timeRange(s); el.setAttribute("data-i18n-skip", ""); }
        });
        // Programme complet de la semaine d'une paroisse
        $$("[data-p-schedule]").forEach((el) => {
            const list = scheduleList(el.dataset.pSchedule);
            if (!list.length) return;
            el.innerHTML = list.map((s) => "<b>" + esc(capital(dayName(s.day, "long"))) + "</b> : " + esc(timeRange(s)) + " — " + esc(L(s.title))).join("<br>");
            el.setAttribute("data-i18n-skip", "");
        });
        // Verset
        const v = SITE.verse;
        if (v) {
            $$("[data-verse-text]").forEach((el) => { el.textContent = "« " + L(v.text) + " »"; el.setAttribute("data-i18n-skip", ""); });
            $$("[data-verse-ref]").forEach((el) => { el.textContent = L(v.ref); el.setAttribute("data-i18n-skip", ""); });
        }
    }

    // Textes modifiables depuis l'admin : <p data-k="home.hero">
    function applyTextOverrides() {
        const texts = SITE.texts || {};
        $$("[data-k]").forEach((el) => {
            const key = el.dataset.k;
            const o = texts[key] || key.split(".").reduce((value, part) => value && value[part], texts);
            const val = o && typeof o === "object" ? (o[lang] || "") : "";
            if (val) {
                if (el.__orig === undefined) el.__orig = el.innerHTML;
                el.textContent = val;
                el.setAttribute("data-t-over", "1");
            }
        });
    }

    /* ---------- LECTEUR (prédications) ---------- */
    let playerEl = null;
    function openPlayer(s) {
        if (!s || !s.url) return;
        const rawUrl = s.url.trim();
        const emb = embedUrl(rawUrl);
        const url = safeMediaURL(rawUrl, "videos", ["mp3", "m4a", "wav", "ogg", "aac", "mp4", "webm"]);
        let inner = "";
        if (!emb && !url) return;
        if (emb) {
            inner = '<div class="live-frame"><iframe src="' + esc(emb) + '" title="' + esc(L(s.title)) + '" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe></div>';
        } else if (/\.(mp3|m4a|wav|ogg|aac)(\?|$)/i.test(url)) {
            inner = '<audio controls autoplay src="' + esc(url) + '"></audio>';
        } else if (/\.(mp4|webm)(\?|$)/i.test(url)) {
            inner = '<video controls autoplay playsinline src="' + esc(url) + '"></video>';
        } else {
            const external = safeLiveURL(rawUrl);
            if (external) window.open(external, "_blank", "noopener,noreferrer");
            return;
        }
        if (!playerEl) {
            playerEl = document.createElement("div");
            playerEl.className = "player-modal";
            playerEl.setAttribute("role", "dialog");
            playerEl.setAttribute("aria-modal", "true");
            playerEl.addEventListener("click", (e) => { if (e.target === playerEl || e.target.closest(".player-close")) closePlayer(); });
            document.body.appendChild(playerEl);
        }
        playerEl.innerHTML = '<div class="player-box"><button type="button" class="player-close" aria-label="' + t("close") + '">✕</button>' +
            "<h3>" + esc(L(s.title)) + "</h3>" + inner + "</div>";
        playerEl.classList.add("show");
    }
    function closePlayer() {
        if (!playerEl) return;
        playerEl.classList.remove("show");
        playerEl.innerHTML = "";
    }
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePlayer(); });

    document.addEventListener("click", async (e) => {
        const play = e.target.closest("[data-play]");
        if (play) {
            openPlayer((SITE.sermons || []).find((x) => x.id === play.dataset.play));
            return;
        }
        const sh = e.target.closest("[data-share]");
        if (sh) {
            const s = (SITE.sermons || []).find((x) => x.id === sh.dataset.share);
            const data = { title: (s ? L(s.title) : "") + " — " + (church.name || "ACP"), url: location.href };
            try {
                if (navigator.share) await navigator.share(data);
                else if (navigator.clipboard) {
                    await navigator.clipboard.writeText(data.url);
                    const old = sh.textContent;
                    sh.textContent = t("linkCopied");
                    setTimeout(() => (sh.textContent = old), 2000);
                }
            } catch (err) { /* partage annulé */ }
        }
    });

    /* ---------- TRADUCTION DES TEXTES STATIQUES ---------- */
    const INLINE = new Set(["STRONG", "EM", "B", "I", "BR"]);
    const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "IFRAME", "TEXTAREA", "SELECT-NEVER"]);
    const norm = (s) => String(s).replace(/\s+/g, " ").trim();
    let changed = [];     // pour pouvoir revenir au français
    const ATTRS = ["placeholder", "alt", "aria-label", "title"];

    function restoreFR() {
        changed.forEach((c) => {
            if (c.type === "html") c.el.innerHTML = c.fr;
            else if (c.type === "text") c.node.nodeValue = c.fr;
            else if (c.type === "attr") c.el.setAttribute(c.attr, c.fr);
        });
        changed = [];
        $$("[data-k]").forEach((el) => {
            if (el.__orig !== undefined && el.getAttribute("data-t-over")) {
                el.innerHTML = el.__orig;
                el.removeAttribute("data-t-over");
            }
        });
    }

    function isUnit(el) {
        if (!norm(el.textContent)) return false;
        for (const c of el.children) {
            if (!INLINE.has(c.tagName)) return false;
            for (const cc of c.children) { if (!INLINE.has(cc.tagName)) return false; }
        }
        return true;
    }

    function translateTree(root, dict) {
        (function visit(el) {
            if (SKIP.has(el.tagName.toUpperCase()) || el.hasAttribute("data-i18n-skip") || el.hasAttribute("data-t-over")) return;

            ATTRS.forEach((a) => {
                if (el.hasAttribute(a)) {
                    const v = el.getAttribute(a);
                    const en = dict[norm(v)];
                    if (en) { changed.push({ type: "attr", el, attr: a, fr: v }); el.setAttribute(a, en); }
                }
            });

            if (el.children.length === 0 && !el.textContent.trim()) return;

            if (isUnit(el)) {
                const en = dict[norm(el.textContent)];
                if (en) {
                    changed.push({ type: "html", el, fr: el.innerHTML });
                    el.innerHTML = en;
                }
                return;
            }

            el.childNodes.forEach((n) => {
                if (n.nodeType === 1) visit(n);
                else if (n.nodeType === 3 && n.nodeValue.trim()) {
                    const en = dict[norm(n.nodeValue)];
                    if (en) {
                        const lead = n.nodeValue.match(/^\s*/)[0];
                        const trail = n.nodeValue.match(/\s*$/)[0];
                        changed.push({ type: "text", node: n, fr: n.nodeValue });
                        n.nodeValue = lead + en + trail;
                    }
                }
            });
        })(root);
    }

    function applyStatic() {
        restoreFR();
        const dict = (window.ACP_I18N && window.ACP_I18N[lang]) || null;
        if (dict) translateTree(document.body, dict);

        // titre + description de la page
        if (document.documentElement.__frTitle === undefined) {
            document.documentElement.__frTitle = document.title;
            const md = document.querySelector('meta[name="description"]');
            document.documentElement.__frDesc = md ? md.getAttribute("content") : "";
        }
        const fr = document.documentElement.__frTitle;
        const suffix = " | " + (church.name || "Assemblée Chrétienne Peniel");
        const left = fr.split(" | ")[0];
        const right = fr.indexOf(" | ") > -1 ? fr.slice(fr.indexOf(" | ")) : "";
        if (lang !== "fr" && dict && dict[norm(left)]) document.title = dict[norm(left)] + right;
        else document.title = fr;
        const md = document.querySelector('meta[name="description"]');
        if (md) {
            const d = document.documentElement.__frDesc;
            md.setAttribute("content", lang !== "fr" && dict && dict[norm(d)] ? dict[norm(d)] : d);
        }
        void suffix;

        applyTextOverrides();
        document.documentElement.setAttribute("lang", lang);
        $$("[data-lang-btn]").forEach((b) => {
            b.classList.toggle("active", b.dataset.langBtn === lang);
            b.setAttribute("aria-pressed", String(b.dataset.langBtn === lang));
        });
    }

    function renderAll() {
        renderWeekly();
        renderEvents();
        renderHomeEvents();
        renderNews();
        renderSermons();
        renderBulletins();
        renderLivePlayer();
        renderManagedPeople();
        renderManagedGallery();
        renderHomeGallerySlideshow();
        bindData();
    }

    function setLang(l) {
        if (!LANGS.includes(l) || l === lang) return;
        lang = l;
        LS.set("acp_lang", lang);
        refresh();
    }

    function refresh() {
        renderAll();
        applyStatic();
        document.dispatchEvent(new CustomEvent("acp:rendered", { detail: { lang } }));
    }

    function init() {
        initContactForm();
        refresh();
    }

    window.ACP = {
        SITE, LS, t, L, cat, esc, fmtDate, dayName, pad,
        get lang() { return lang; },
        TZ_OFF, occurrences, liveState, parishes, parishName, placeOf, timeRange, embedUrl, setLang, refresh, init, locale,
        buildICS, download, entryFor, gcalUrl,
    };
})();
