/* =========================================================
   ASSEMBLÉE CHRÉTIENNE PENIEL — SCRIPT PRINCIPAL
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    /* ---------- CONTENU DYNAMIQUE + LANGUE ---------- */
    if (window.ACP) ACP.init();

    /* ---------- MENU MOBILE ---------- */
    const menuBtn = document.getElementById("menuBtn");
    const navbar = document.querySelector(".navbar");

    if (menuBtn && navbar) {
        menuBtn.setAttribute("aria-label", "Ouvrir le menu");
        menuBtn.setAttribute("aria-expanded", "false");

        const setMenu = (open) => {
            navbar.classList.toggle("show", open);
            menuBtn.setAttribute("aria-expanded", String(open));
            menuBtn.textContent = open ? "✕" : "☰";
        };

        menuBtn.addEventListener("click", () => {
            setMenu(!navbar.classList.contains("show"));
        });

        navbar.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => setMenu(false));
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") setMenu(false);
        });
    }


    /* ---------- IMAGES MANQUANTES : visuel de remplacement ---------- */
    const placeholder =
        "data:image/svg+xml;utf8," +
        encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">' +
            '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="#071b35"/><stop offset="1" stop-color="#0d2d52"/>' +
            '</linearGradient></defs>' +
            '<rect width="800" height="600" fill="url(#g)"/>' +
            '<text x="400" y="330" font-size="130" text-anchor="middle" fill="#d4af37" ' +
            'font-family="Arial,sans-serif">✝</text></svg>'
        );

    document.querySelectorAll("img").forEach((img) => {
        img.addEventListener("error", () => {
            if (img.dataset.fallback) return;
            img.dataset.fallback = "1";
            img.src = placeholder;
        });
        if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) {
            img.dispatchEvent(new Event("error"));
        }
    });


    /* ---------- ANIMATION À L'APPARITION ---------- */
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if ("IntersectionObserver" in window && !reduceMotion) {
        const targets = document.querySelectorAll(
            "body > section:not(.hero):not(.page-hero), main > section:not(.page-hero), .about-card, .parish-card, .ministry, .event-card, .vision-card, " +
            ".value-card, .organization-card, .weekly-card, .special-event, .sermon-card, " +
            ".news-card, .ministry-large, .parish-contact-card"
        );

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );

        targets.forEach((el) => {
            if (el.getBoundingClientRect().top < window.innerHeight) return;
            el.classList.add("scroll-animation");
            observer.observe(el);
        });
    }


    /* ---------- EFFET SUR LES BOUTONS ---------- */
    document.querySelectorAll(".btn").forEach((btn) => {
        btn.addEventListener("mousedown", () => btn.classList.add("clicked"));
        ["mouseup", "mouseleave"].forEach((evt) =>
            btn.addEventListener(evt, () => btn.classList.remove("clicked"))
        );
    });


    /* ---------- OUTIL : FILTRE PAR CATÉGORIE ---------- */
    function setupFilter(buttonSelector, itemSelector, emptyId) {
        const buttons = document.querySelectorAll(buttonSelector);
        if (!buttons.length) return null;

        const state = { category: "all", query: "" };

        const apply = () => {
            let visible = 0;
            document.querySelectorAll(itemSelector).forEach((item) => {
                const cat = item.dataset.category || "";
                const text = item.textContent.toLowerCase();
                const okCat = state.category === "all" || cat.split(" ").includes(state.category);
                const okText = !state.query || text.includes(state.query);
                const show = okCat && okText;
                item.classList.toggle("is-hidden", !show);
                if (show) visible++;
            });
            const empty = emptyId && document.getElementById(emptyId);
            if (empty) empty.classList.toggle("show", visible === 0);
        };

        buttons.forEach((btn) => {
            btn.addEventListener("click", () => {
                buttons.forEach((b) => b.classList.remove("active"));
                btn.classList.add("active");
                state.category = btn.dataset.filter || "all";
                apply();
            });
        });

        // après un changement de langue, on réapplique le filtre courant
        document.addEventListener("acp:rendered", apply);

        return {
            setQuery(q) {
                state.query = q.trim().toLowerCase();
                apply();
            },
        };
    }

    // Programmes : filtre par catégorie ET par paroisse
    (function () {
        const catBtns = document.querySelectorAll(".filter-btn[data-filter]");
        const parBtns = document.querySelectorAll(".filter-btn[data-parish]");
        if (!catBtns.length) return;
        const state = { cat: "all", parish: "all" };

        const apply = () => {
            let visible = 0;
            document.querySelectorAll(".weekly-card, .special-event").forEach((item) => {
                const okCat = state.cat === "all" || (item.dataset.category || "").split(" ").includes(state.cat);
                const p = item.dataset.parish;
                const okPar = state.parish === "all" || !p || p === "all" || p === state.parish;
                const show = okCat && okPar;
                item.classList.toggle("is-hidden", !show);
                if (show) visible++;
            });
            const empty = document.getElementById("programEmpty");
            if (empty) empty.classList.toggle("show", visible === 0);
        };

        const bind = (btns, key, attr) => btns.forEach((btn) => btn.addEventListener("click", () => {
            btns.forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            state[key] = btn.dataset[attr] || "all";
            apply();
        }));
        bind(catBtns, "cat", "filter");
        bind(parBtns, "parish", "parish");
        document.addEventListener("acp:rendered", apply);
    })();

    // Actualités (filtre + recherche)
    const newsFilter = setupFilter(".news-filter", ".news-card", "newsEmpty");
    const newsSearch = document.querySelector(".news-search input");
    if (newsFilter && newsSearch) {
        newsSearch.addEventListener("input", () => newsFilter.setQuery(newsSearch.value));
        newsSearch.closest("form, div")?.addEventListener("submit", (e) => e.preventDefault());
    }

    // Prédications (recherche)
    const sermonSearchBox = document.querySelector(".sermon-search-box");
    if (sermonSearchBox) {
        const input = sermonSearchBox.querySelector("input");
        const empty = document.getElementById("sermonEmpty");

        const run = () => {
            const q = input.value.trim().toLowerCase();
            let visible = 0;
            document.querySelectorAll(".sermon-card, .library-item").forEach((item) => {
                const show = !q || item.textContent.toLowerCase().includes(q);
                item.classList.toggle("is-hidden", !show);
                if (show) visible++;
            });
            if (empty) empty.classList.toggle("show", visible === 0);
        };

        input.addEventListener("input", run);
        sermonSearchBox.addEventListener("submit", (e) => {
            e.preventDefault();
            run();
        });
        sermonSearchBox.querySelector("button")?.addEventListener("click", (e) => {
            e.preventDefault();
            run();
        });
    }

    // Galerie (filtre)
    setupFilter(".gallery-filter", ".gallery-item", null);


    /* ---------- GALERIE : VISIONNEUSE ---------- */
    const modal = document.getElementById("galleryModal");

    if (modal) {
        const modalImg = modal.querySelector("img");
        const caption = modal.querySelector(".modal-caption");
        const closeBtn = modal.querySelector(".modal-close");
        const prevBtn = modal.querySelector(".modal-prev");
        const nextBtn = modal.querySelector(".modal-next");
        let current = 0;

        const visibleItems = () =>
            Array.from(document.querySelectorAll(".gallery-item")).filter(
                (el) => !el.classList.contains("is-hidden")
            );

        const show = (index) => {
            const list = visibleItems();
            if (!list.length) return;
            current = (index + list.length) % list.length;
            const item = list[current];
            const img = item.querySelector("img");
            modalImg.src = img.src;
            modalImg.alt = img.alt;
            const title = item.querySelector(".gallery-overlay h3");
            caption.textContent = title ? title.textContent : img.alt;
        };

        const open = (item) => {
            const idx = visibleItems().indexOf(item);
            show(idx < 0 ? 0 : idx);
            modal.classList.add("show");
            document.body.style.overflow = "hidden";
            closeBtn.focus();
        };

        const close = () => {
            modal.classList.remove("show");
            document.body.style.overflow = "";
        };

        document.querySelectorAll(".gallery-item").forEach((item) => {
            item.setAttribute("tabindex", "0");
            item.setAttribute("role", "button");
            item.addEventListener("click", () => open(item));
            item.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    open(item);
                }
            });
        });

        closeBtn.addEventListener("click", close);
        prevBtn.addEventListener("click", () => show(current - 1));
        nextBtn.addEventListener("click", () => show(current + 1));
        modal.addEventListener("click", (e) => {
            if (e.target === modal) close();
        });

        document.addEventListener("keydown", (e) => {
            if (!modal.classList.contains("show")) return;
            if (e.key === "Escape") close();
            if (e.key === "ArrowLeft") show(current - 1);
            if (e.key === "ArrowRight") show(current + 1);
        });
    }


    /* ---------- CONTACT : FORMULAIRE ---------- */
    const contactForm = document.getElementById("contactForm");

    if (contactForm) {
        const message = document.getElementById("formMessage");

        contactForm.addEventListener("submit", (e) => {
            e.preventDefault();

            if (!contactForm.checkValidity()) {
                contactForm.reportValidity();
                return;
            }

            // TODO : brancher ici un service d'envoi (Formspree, EmailJS, PHP…)
            // Pour l'instant, le message est simplement confirmé à l'écran.
            const name = contactForm.querySelector("[name='prenom']")?.value.trim() || "";
            message.textContent =
                "Merci" + (name ? " " + name : "") +
                " ! Votre message a bien été pris en compte. Nous vous répondrons bientôt.";
            message.classList.add("show");
            contactForm.reset();
        });
    }

    // Liens provisoires (href="#") : pas de saut en haut de page
    document.querySelectorAll('a[href="#"]').forEach((a) => {
        a.addEventListener("click", (e) => e.preventDefault());
    });

    // Bouton « Voir l'itinéraire » des paroisses
    document.querySelectorAll(".location-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const place = btn.dataset.place || "Matadi, Kongo Central";
            const url =
                "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(place);
            window.open(url, "_blank", "noopener");
        });
    });


    /* ---------- ABONNEMENT NEWSLETTER ---------- */
    const subscribe = document.querySelector(".subscribe-form");

    if (subscribe) {
        subscribe.addEventListener("submit", (e) => {
            e.preventDefault();
            const input = subscribe.querySelector("input");
            const btn = subscribe.querySelector("button");
            if (!input.checkValidity()) {
                input.reportValidity();
                return;
            }
            // TODO : brancher un service d'envoi pour enregistrer l'adresse.
            btn.textContent = "Merci ✓";
            input.value = "";
            setTimeout(() => (btn.textContent = "S'abonner"), 3000);
        });
    }

});
