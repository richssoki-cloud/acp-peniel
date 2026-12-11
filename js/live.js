/* =========================================================
   ACP — COMPTE À REBOURS, ALERTE SONORE, DIRECT, LANGUE
   ========================================================= */
(function () {
    "use strict";
    if (!window.ACP) return;
    const A = window.ACP;
    const LS = A.LS;
    const t = (k) => A.t(k);
    const pad = A.pad;

    /* ---------- Son : cloche synthétisée (aucun fichier audio) ---------- */
    let ctx = null;
    let master = null;

    function unlockAudio() {
        try {
            if (!ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return false;
                ctx = new AC();
                master = ctx.createGain();
                master.gain.value = 0.9;
                master.connect(ctx.destination);
            }
            if (ctx.state !== "running") ctx.resume();
            return true;
        } catch (e) { return false; }
    }

    function audioRunning() { return !!ctx && ctx.state === "running"; }

    function strike(at, base) {
        // Partiels d'une cloche : rapport de fréquences et volumes décroissants
        const partials = [[0.5, 0.5], [1, 1], [1.19, 0.6], [1.56, 0.45], [2, 0.5], [2.66, 0.25], [4.1, 0.12]];
        partials.forEach(([ratio, vol]) => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = "sine";
            o.frequency.value = base * ratio;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.28 * vol, at + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 2.6 / Math.max(ratio, 0.8));
            o.connect(g);
            g.connect(master);
            o.start(at);
            o.stop(at + 3);
        });
    }

    function playBell(times) {
        if (!unlockAudio()) return false;
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.value = 0.9;
        const start = ctx.currentTime + 0.05;
        for (let i = 0; i < (times || 3); i++) strike(start + i * 1.7, 392);
        return true;
    }

    function stopBell() {
        if (!ctx || !master) return;
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }

    /* ---------- Notification système ---------- */
    async function systemNotify(title, body) {
        if (!("Notification" in window) || Notification.permission !== "granted") return;
        const opts = {
            body, icon: "icons/icon-192.png", badge: "icons/icon-192.png",
            vibrate: [300, 150, 300, 150, 600], tag: "acp-service", renotify: true, requireInteraction: true,
            data: { url: "direct.html" },
        };
        try {
            if ("serviceWorker" in navigator) {
                const reg = await navigator.serviceWorker.getRegistration();
                if (reg) { await reg.showNotification(title, opts); return; }
            }
            new Notification(title, opts);
        } catch (e) { /* ignoré */ }
    }

    /* ---------- Préférences ---------- */
    let enabled = LS.get("acp_alert") === "1";
    let lead = Number(LS.get("acp_lead") || 0);

    /* ---------- Paroisse choisie pour le compte à rebours ---------- */
    function countdownParishes() {
        return A.parishes().filter((p) => (A.SITE.services || []).some((s) => s.countdown && (s.parish === p.id || s.parish === "all")));
    }
    let parish = LS.get("acp_parish");
    (function fixParish() {
        const ids = countdownParishes().map((p) => p.id);
        if (!ids.includes(parish)) parish = ids.includes((A.SITE.church || {}).defaultParish) ? A.SITE.church.defaultParish : (ids[0] || "");
    })();
    const nextService = () => A.occurrences({ onlyCountdown: true, parish })[0];

    /* ---------- Formats ---------- */
    function churchWhen(o) {
        const d = new Date(o.start + A.TZ_OFF * 60000);
        const fmt = new Intl.DateTimeFormat(A.locale(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
        const txt = fmt.format(d);
        const end = o.item && o.item.end ? " – " + o.item.end : "";
        return txt.charAt(0).toUpperCase() + txt.slice(1) + " · " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + end;
    }

    function localWhen(o) {
        const localOffset = -new Date(o.start).getTimezoneOffset();
        if (localOffset === A.TZ_OFF) return "";
        return new Intl.DateTimeFormat(A.locale(), { weekday: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(o.start));
    }

    /* ---------- Compte à rebours ---------- */
    const instances = [];

    function mount() {
        instances.length = 0;
        document.querySelectorAll("[data-countdown]").forEach((host) => {
            host.setAttribute("data-i18n-skip", "");
            host.innerHTML =
                '<div class="countdown-card">' +
                '<div class="countdown-info">' +
                '<span class="countdown-label">' + t("nextService") + "</span>" +
                '<h3 class="countdown-title">—</h3>' +
                '<p class="countdown-when"></p>' +
                '<p class="countdown-local"></p>' +
                "</div>" +
                '<div class="countdown-digits" role="timer" aria-live="off">' +
                ["d", "h", "m", "s"].map((u) =>
                    '<div class="cd-box"><strong data-u="' + u + '">00</strong><span>' + t(u) + "</span></div>").join("") +
                "</div>" +
                '<div class="countdown-progress"></div>' +
                '<div class="countdown-actions">' +
                '<button type="button" class="btn btn-primary alert-toggle"></button>' +
                (countdownParishes().length > 1
                    ? '<label class="alert-lead parish-pick">' + t("parish") + ' <select>' +
                      countdownParishes().map((p) => '<option value="' + A.esc(p.id) + '">' + A.esc(p.name) + "</option>").join("") + "</select></label>"
                    : "") +
                '<label class="alert-lead alert-lead-time">' + t("remind") + ' <select>' +
                '<option value="0">' + t("atStart") + "</option>" +
                '<option value="10">' + t("min10") + "</option>" +
                '<option value="30">' + t("min30") + "</option></select></label>" +
                '<button type="button" class="countdown-link test-sound">' + t("test") + "</button>" +
                '<button type="button" class="countdown-link" data-ics="">' + t("addCal") + "</button>" +
                '<a class="btn btn-live" href="direct.html" hidden>' + t("joinLive") + "</a>" +
                "</div>" +
                '<p class="alert-hint" role="status"></p>' +
                "</div>";

            const root = host.querySelector(".countdown-card");
            const inst = {
                root,
                title: root.querySelector(".countdown-title"),
                when: root.querySelector(".countdown-when"),
                local: root.querySelector(".countdown-local"),
                digits: root.querySelector(".countdown-digits"),
                progress: root.querySelector(".countdown-progress"),
                toggle: root.querySelector(".alert-toggle"),
                select: root.querySelector(".alert-lead-time select"),
                pick: root.querySelector(".parish-pick select"),
                hint: root.querySelector(".alert-hint"),
                live: root.querySelector(".btn-live"),
                cal: root.querySelector("[data-ics]"),
                units: {},
            };
            root.querySelectorAll("[data-u]").forEach((n) => { inst.units[n.dataset.u] = n; });
            inst.select.value = String(lead);

            if (inst.pick) {
                inst.pick.value = parish;
                inst.pick.addEventListener("change", () => {
                    parish = inst.pick.value;
                    LS.set("acp_parish", parish);
                    instances.forEach((i) => { if (i.pick) i.pick.value = parish; });
                    tick();
                });
            }
            inst.toggle.addEventListener("click", toggleAlert);
            inst.select.addEventListener("change", () => {
                lead = Number(inst.select.value);
                LS.set("acp_lead", String(lead));
                instances.forEach((i) => (i.select.value = String(lead)));
            });
            root.querySelector(".test-sound").addEventListener("click", () => { playBell(1); });
            instances.push(inst);
        });
        tick();
    }

    async function toggleAlert() {
        if (!enabled) {
            unlockAudio();
            playBell(1);
            enabled = true;                       // actif tout de suite, même si la permission tarde
            LS.set("acp_alert", "1");
            tick();
            if ("Notification" in window && Notification.permission === "default") {
                try { await Notification.requestPermission(); } catch (e) { /* ignoré */ }
            }
        } else {
            enabled = false;
            stopBell();
        }
        LS.set("acp_alert", enabled ? "1" : "0");
        tick();
    }

    function digits(ms) {
        const s = Math.max(0, Math.floor(ms / 1000));
        return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
    }

    function update(inst, cur, now, live) {
        // bouton d'alerte
        inst.toggle.textContent = enabled ? t("alertOn") : t("alertOff");
        inst.toggle.classList.toggle("is-on", enabled);

        // aide
        let hint = "";
        if (enabled) {
            hint = t("keepOpen");
            if (!audioRunning()) hint += " " + t("lockedHint");
            if ("Notification" in window && Notification.permission === "denied") hint += " " + t("denied");
        }
        inst.hint.textContent = hint;

        // direct
        const onDirectPage = /direct\.html$/.test(location.pathname);
        inst.live.hidden = !(live.on && !onDirectPage);

        if (!cur) {
            inst.title.textContent = t("toConfirm");
            inst.when.textContent = "";
            inst.local.textContent = "";
            inst.digits.hidden = true;
            inst.cal.hidden = true;
            inst.progress.textContent = "";
            return;
        }

        inst.title.textContent = A.L(cur.item.title) + (A.parishName(cur.item.parish) ? " · " + A.parishName(cur.item.parish) : "");
        inst.when.textContent = churchWhen(cur) + " (" + t("churchTime") + ")";
        const lw = localWhen(cur);
        inst.local.textContent = lw ? t("yourTime") + " : " + lw : "";
        inst.cal.hidden = false;
        inst.cal.dataset.ics = (cur.kind === "service" ? "svc:" : "evt:") + cur.id;

        if (now >= cur.start) {
            inst.digits.hidden = true;
            inst.progress.textContent = "● " + t("inProgress");
            inst.progress.classList.add("on");
        } else {
            inst.digits.hidden = false;
            inst.progress.textContent = "";
            inst.progress.classList.remove("on");
            const dg = digits(cur.start - now);
            inst.units.d.textContent = pad(dg.d);
            inst.units.h.textContent = pad(dg.h);
            inst.units.m.textContent = pad(dg.m);
            inst.units.s.textContent = pad(dg.s);
        }
    }

    /* ---------- Alerte : au moment prévu ---------- */
    function checkAlert(cur, now) {
        if (!enabled || !cur) return;
        const key = "acp_fired_" + cur.id + "_" + cur.start + "_" + lead;
        if (LS.get(key)) return;
        const fireAt = cur.start - lead * 60000;
        if (now >= fireAt && now < cur.start + 15 * 60000) {
            LS.set(key, "1");
            fireAlert(cur);
        }
    }

    function fireAlert(cur) {
        const name = A.L(cur.item.title) + (A.parishName(cur.item.parish) ? " (" + A.parishName(cur.item.parish) + ")" : "");
        playBell(3);
        if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 600]);
        systemNotify(t("alertTitle"), name + " " + t("alertBody"));
        showToast(name);
    }

    function showToast(name) {
        const old = document.querySelector(".alert-toast");
        if (old) old.remove();
        const live = A.liveState();
        const el = document.createElement("div");
        el.className = "alert-toast";
        el.setAttribute("role", "alertdialog");
        el.setAttribute("aria-label", t("alertTitle"));
        el.innerHTML =
            '<div class="alert-toast-bell">🔔</div>' +
            "<div><strong>" + A.esc(t("alertTitle")) + "</strong><p>" + A.esc(name + " " + t("alertBody")) + "</p></div>" +
            '<div class="alert-toast-actions">' +
            (live.on ? '<a class="btn btn-live" href="direct.html">' + t("joinLive") + "</a>" : "") +
            '<button type="button" class="alert-toast-close">' + t("close") + "</button></div>";
        document.body.appendChild(el);
        el.querySelector(".alert-toast-close").addEventListener("click", () => { stopBell(); el.remove(); });
    }

    /* ---------- Bannière « direct » ---------- */
    function updateBanner(live) {
        let bar = document.querySelector(".live-bar");
        const onDirect = /direct\.html$/.test(location.pathname);
        if (live.on && !onDirect) {
            if (!bar) {
                bar = document.createElement("a");
                bar.className = "live-bar";
                bar.href = "direct.html";
                document.body.insertBefore(bar, document.body.firstChild);
            }
            bar.textContent = t("liveBar");
        } else if (bar) {
            bar.remove();
        }
        document.querySelectorAll(".nav-live").forEach((n) => n.classList.toggle("is-live", live.on));
    }

    /* ---------- Boucle ---------- */
    let lastLiveOn = null;
    function tick() {
        const now = Date.now();
        const cur = nextService();
        const live = A.liveState();
        instances.forEach((i) => update(i, cur, now, live));
        checkAlert(cur, now);
        updateBanner(live);
        if (lastLiveOn !== null && lastLiveOn !== live.on) {
            document.dispatchEvent(new CustomEvent("acp:live-changed"));
        }
        lastLiveOn = live.on;
    }

    // Redéverrouille le son au premier toucher (politique des navigateurs)
    ["pointerdown", "keydown", "touchstart"].forEach((evt) =>
        document.addEventListener(evt, () => { if (enabled) { unlockAudio(); } }, { once: false, passive: true })
    );

    // Boutons de langue
    document.addEventListener("click", (e) => {
        const b = e.target.closest("[data-lang-btn]");
        if (b) A.setLang(b.dataset.langBtn);
    });

    document.addEventListener("acp:rendered", mount);
    document.addEventListener("acp:live-changed", () => {
        document.querySelectorAll('[data-render="live-player"]').length && A.refresh();
    });

    setInterval(tick, 1000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
})();
