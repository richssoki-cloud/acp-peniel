/* ACP PENIEL — statistiques de fréquentation anonymisées */
(function () {
  "use strict";
  const cfg = window.ACP_SUPABASE_CONFIG || {};
  if (!window.supabase || !window.supabase.createClient ||
      !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.url || "") ||
      !cfg.anonKey || cfg.anonKey.length < 30) return;

  let visitorId;
  try {
    visitorId = localStorage.getItem("acp_visitor_id");
    if (!visitorId) {
      visitorId = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
            const r = Math.random() * 16 | 0;
            return (c === "x" ? r : (r & 3 | 8)).toString(16);
          });
      localStorage.setItem("acp_visitor_id", visitorId);
    }
  } catch (error) {
    // Sans stockage local, ne pas créer de suivi instable.
    return;
  }

  const client = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  const page = (location.pathname || "/").slice(0, 180);

  client.rpc("record_site_visit", {
    p_visitor_id: visitorId,
    p_page_path: page
  }).then(function (result) {
    if (result.error) console.warn("ACP statistiques indisponibles :", result.error.message);
  }).catch(function (error) {
    console.warn("ACP statistiques indisponibles :", error && error.message ? error.message : error);
  });
})();
