
/* ACP PENIEL — VALIDATION ET CHANGEMENT DU MOT DE PASSE */
(function () {
  "use strict";

  const config = window.ACP_SUPABASE_CONFIG || {};
  const form = document.querySelector("#recoveryForm");
  const message = document.querySelector("#recoveryMessage");

  if (!window.supabase || !config.url || !config.anonKey) {
    message.textContent = "Service de récupération indisponible.";
    return;
  }

  const client = window.supabase.createClient(
    config.url,
    config.anonKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );

  let authorized = false;
  let processing = false;

  function showRecovery() {
    if (authorized) return;
    authorized = true;
    form.hidden = false;
    message.textContent = "Lien vérifié. Tu peux choisir ton nouveau mot de passe.";
  }

  client.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      showRecovery();
    }
  });

  async function verifySession() {
    try {
      const { data, error } = await client.auth.getSession();

      if (error) throw error;

      const isRecoveryLink =
        new URLSearchParams(location.hash.slice(1)).get("type") === "recovery";

      if (data.session && isRecoveryLink) {
        showRecovery();
        return;
      }

      if (!authorized) {
        message.textContent =
          "Lien invalide ou expiré. Retourne à la connexion et demande un nouveau lien.";
      }
    } catch (error) {
      message.textContent =
        "Impossible de vérifier le lien. Demande une nouvelle récupération.";
    }
  }

  verifySession();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!authorized || processing) return;

    const password = document.querySelector("#newPassword").value;
    const confirmation = document.querySelector("#confirmPassword").value;

    if (password.length < 12) {
      message.textContent =
        "Le mot de passe doit contenir au moins 12 caractères.";
      return;
    }

    if (password !== confirmation) {
      message.textContent = "Les deux mots de passe ne correspondent pas.";
      return;
    }

    processing = true;
    const button = form.querySelector("button");
    button.disabled = true;
    message.textContent = "Modification sécurisée en cours…";

    try {
      const { error } = await client.auth.updateUser({
        password: password
      });

      if (error) throw error;

      await client.auth.signOut();

      form.hidden = true;
      message.textContent =
        "Mot de passe modifié avec succès. Tu peux maintenant te connecter.";

      setTimeout(() => {
        location.replace("admin.html");
      }, 2500);

    } catch (error) {
      message.textContent =
        "Échec de la modification. Le lien peut avoir expiré. Demande-en un nouveau.";
      console.error("ACP Password Update:", error.message);
      button.disabled = false;
    } finally {
      processing = false;
    }
  });
})();
