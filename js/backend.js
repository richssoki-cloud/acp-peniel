/* ACP PENIEL — accès public en lecture seule aux contenus publiés */
(function () {
  "use strict";
  const cfg = window.ACP_SUPABASE_CONFIG || {};
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.url || "") &&
    typeof cfg.anonKey === "string" && cfg.anonKey.length > 30 &&
    !cfg.anonKey.includes("REMPLACER");
  if (!configured || !window.supabase || !window.supabase.createClient) {
    window.ACP_BACKEND_STATE = { configured: false, connected: false };
    return;
  }
  const client = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.ACP_SUPABASE = client;
  window.ACP_BACKEND_STATE = { configured: true, connected: false };

  client.from("site_content").select("content, updated_at").eq("id", "main").maybeSingle()
    .then(({ data, error }) => {
      if (error) throw error;
      if (data && data.content && typeof data.content === "object") {
        if (!window.SITE || typeof window.SITE !== "object") window.SITE = {};
        // Préserver la référence church déjà utilisée par core.js.
        const remote = Object.assign({}, data.content);
        if (remote.church && typeof remote.church === "object") {
          if (!window.SITE.church || typeof window.SITE.church !== "object") window.SITE.church = {};
          Object.assign(window.SITE.church, remote.church);
          delete remote.church;
        }
        Object.assign(window.SITE, remote);
        window.ACP_BACKEND_STATE.connected = true;
        window.ACP_BACKEND_STATE.updatedAt = data.updated_at || null;
        if (window.ACP && typeof window.ACP.refresh === "function") window.ACP.refresh();
        window.dispatchEvent(new CustomEvent("acp:content-loaded"));
      }
    })
    .catch((error) => {
      console.warn("ACP : contenu distant indisponible, affichage du contenu local.", error.message || error);
      window.ACP_BACKEND_STATE.error = error.message || "Erreur de connexion";
    });
})();
