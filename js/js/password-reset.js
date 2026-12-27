
/* ACP PENIEL — DEMANDE SÉCURISÉE DE RÉINITIALISATION */
(function () {
  "use strict";

  const client = window.ACP_SUPABASE;
  const form = document.querySelector("#adminLoginForm");

  if (!client || !form) return;

  const link = document.createElement("button");
  link.type = "button";
  link.textContent = "Mot de passe oublié ?";
  link.className = "adm-btn ghost";
  link.style.cssText = "width:100%;margin-top:12px;";

  const message = document.querySelector("#loginMessage");
  form.appendChild(link);

  link.addEventListener("click", async function () {
    const email = document.querySelector("#adminEmail").value.trim();

    if (!email) {
      message.textContent = "Saisis d'abord ton adresse e-mail.";
      document.querySelector("#adminEmail").focus();
      return;
    }

    link.disabled = true;
    message.textContent = "Envoi de la demande…";

    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo:
          "https://richssoki-cloud.github.io/acp-peniel/recover.html"
      });

      if (error) throw error;

      message.textContent =
        "Si cette adresse correspond à un compte, un lien de récupération sera envoyé. Vérifie aussi tes courriers indésirables.";
    } catch (error) {
      message.textContent =
        "Impossible d'envoyer la demande. Réessaie plus tard.";
      console.error("ACP Password Recovery:", error.message);
    } finally {
      link.disabled = false;
    }
  });
})();
