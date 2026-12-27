
/* ACP PENIEL — RÉCUPÉRATION SÉCURISÉE DU MOT DE PASSE */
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

    message.textContent =
      "Lien vérifié. Tu peux choisir ton nouveau mot de passe.";
  }

  // Seul l'événement de récupération autorise le formulaire.
  client.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session) {
      showRecovery();
    }
  });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!authorized || processing) return;

    const password =
      document.querySelector("#newPassword").value;

    const confirmation =
      document.querySelector("#confirmPassword").value;

    if (password.length < 12) {
      message.textContent =
        "Le mot de passe doit contenir au moins 12 caractères.";
      return;
    }

    if (password !== confirmation) {
      message.textContent =
        "Les deux mots de passe ne correspondent pas.";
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

      setTimeout(function () {
        location.replace("admin.html");
      }, 2500);

    } catch (error) {
      console.error("ACP Password Update:", error.message);

      message.textContent =
        "Échec de la modification. Demande un nouveau lien de récupération.";

      button.disabled = false;

    } finally {
      processing = false;
    }
  });

})();
