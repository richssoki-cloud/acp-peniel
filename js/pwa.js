/* =========================================================
   ACP — INSTALLATION SUR TÉLÉPHONE (PWA)
   ========================================================= */
(function () {
    "use strict";

    // Service worker (HTTPS ou localhost uniquement)
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
        window.addEventListener("load", () => {
            navigator.serviceWorker.register("sw.js").catch(() => { /* ignoré */ });
        });
    }

    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
    let deferred = null;

    const buttons = () => document.querySelectorAll("[data-install]");
    const show = () => buttons().forEach((b) => { b.hidden = false; });

    window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferred = e;
        if (!standalone) show();
    });

    window.addEventListener("appinstalled", () => {
        deferred = null;
        buttons().forEach((b) => { b.hidden = true; });
    });

    document.addEventListener("DOMContentLoaded", () => {
        if (isIOS && !standalone) show();
    });

    document.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-install]");
        if (!b) return;
        if (deferred) {
            deferred.prompt();
            try { await deferred.userChoice; } catch (err) { /* ignoré */ }
            deferred = null;
            b.hidden = true;
        } else if (isIOS) {
            alert(window.ACP ? ACP.t("iosTip") : "Partager → Sur l'écran d'accueil");
        }
    });
})();
