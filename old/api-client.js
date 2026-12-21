(() => {
  const tokenKey = "zonamedica-api-token";
  const sessionKey = "zonamedica-api-session";
  let token = sessionStorage.getItem(tokenKey) || "";
  let session = null;
  let latestState = null;
  let onStateChange = () => {};
  let onStatusChange = () => {};
  let pollTimer = null;
  let isPolling = false;
  let sites = [];

  const modal = document.createElement("section");
  modal.className = "turnero-login";
  modal.hidden = true;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "turnero-login-title");
  modal.innerHTML = `
    <form class="turnero-login-card" id="turnero-login-form">
      <img src="./assets/zonamedica-logo.png" alt="Zonamedica IPS">
      <h1 id="turnero-login-title">Conectar al turnero</h1>
      <p>Selecciona tu sede e inicia sesión para ver sus turnos.</p>
      <label for="turnero-site">Sede</label>
      <select id="turnero-site" required></select>
      <label for="turnero-username">Usuario</label>
      <input id="turnero-username" name="username" autocomplete="username" required maxlength="80">
      <label for="turnero-password">Contraseña</label>
      <input id="turnero-password" name="password" type="password" autocomplete="current-password" required maxlength="200">
      <p class="turnero-login-error" id="turnero-login-error" role="alert"></p>
      <button type="submit" id="turnero-login-submit">Ingresar</button>
    </form>`;

  const statusControl = document.createElement("button");
  statusControl.className = "turnero-api-status";
  statusControl.type = "button";
  statusControl.hidden = true;

  const style = document.createElement("style");
  style.textContent = `
    .turnero-login[hidden], .turnero-api-status[hidden] { display: none; }
    .turnero-login { position: fixed; inset: 0; z-index: 99999; display: grid; place-items: center; padding: 20px; background: rgba(15, 27, 38, .82); backdrop-filter: blur(5px); font-family: Arial, sans-serif; }
    .turnero-login-card { box-sizing: border-box; display: grid; gap: 10px; width: min(100%, 410px); padding: 28px; border-radius: 18px; background: #fff; color: #172b3a; box-shadow: 0 20px 70px rgba(0,0,0,.32); }
    .turnero-login-card img { width: 170px; max-height: 65px; object-fit: contain; object-position: left center; }
    .turnero-login-card h1 { margin: 4px 0 0; font-size: 24px; }
    .turnero-login-card p { margin: 0 0 8px; color: #526170; line-height: 1.45; }
    .turnero-login-card label { font-size: 13px; font-weight: 700; }
    .turnero-login-card input, .turnero-login-card select { box-sizing: border-box; width: 100%; min-height: 44px; padding: 10px 12px; border: 1px solid #cbd5dc; border-radius: 8px; background: #fff; color: #172b3a; font: inherit; }
    .turnero-login-card button { min-height: 46px; border: 0; border-radius: 8px; background: #087c78; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .turnero-login-card button:disabled { opacity: .65; cursor: wait; }
    .turnero-login-error { min-height: 18px; color: #a32121 !important; font-size: 13px; }
    .turnero-api-status { position: fixed; z-index: 1000; left: 12px; bottom: 12px; max-width: min(360px, calc(100vw - 24px)); padding: 8px 12px; border: 1px solid rgba(255,255,255,.65); border-radius: 20px; background: #173c48; color: #fff; font: 12px Arial, sans-serif; box-shadow: 0 3px 14px rgba(0,0,0,.18); cursor: pointer; }
    .turnero-api-status[data-state="error"] { background: #8d2929; }
    .turnero-api-status[data-state="loading"] { background: #72531c; }
  `;
  document.head.append(style);
  document.body.append(modal, statusControl);

  function showStatus(message, kind = "ready") {
    statusControl.textContent = message;
    statusControl.dataset.state = kind;
    statusControl.hidden = false;
    onStatusChange(message, kind);
  }

  function showLogin(message = "") {
    window.clearInterval(pollTimer);
    token = "";
    session = null;
    sessionStorage.removeItem(tokenKey);
    sessionStorage.removeItem(sessionKey);
    modal.hidden = false;
    statusControl.hidden = true;
    modal.querySelector("#turnero-login-error").textContent = message;
    modal.querySelector("#turnero-username").focus();
  }

  async function request(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...options.headers };
    if (token) headers.Authorization = `Bearer ${token}`;
    let response;
    try {
      response = await fetch(`/api${path}`, { ...options, headers, cache: "no-store" });
    } catch {
      throw new Error("No se pudo conectar con el servidor del turnero. Verifica Internet e inténtalo de nuevo.");
    }
    if (response.status === 401) {
      if (path === "/login") {
        let detail = "Sede, usuario o contraseña incorrectos.";
        try {
          const body = await response.json();
          if (typeof body.detail === "string") detail = body.detail;
        } catch {
          // Keep the sign-in message when the server does not return JSON.
        }
        throw new Error(detail);
      }
      showLogin("Tu sesión venció o no es válida. Inicia sesión nuevamente.");
      throw new Error("La sesión venció. Inicia sesión nuevamente.");
    }
    if (!response.ok) {
      let detail = `Error del servidor (${response.status}).`;
      try {
        const body = await response.json();
        if (typeof body.detail === "string") detail = body.detail;
      } catch {
        // Keep the HTTP status message when the server does not return JSON.
      }
      throw new Error(detail);
    }
    if (response.status === 204) return null;
    return response.json();
  }

  function publishState(state) {
    if (latestState && JSON.stringify(latestState) === JSON.stringify(state)) return;
    latestState = state;
    onStateChange(state);
  }

  async function poll() {
    if (isPolling || !token) return;
    isPolling = true;
    try {
      const state = await request("/state");
      publishState(state);
      showStatus(`Conectado · ${session.site_name} · Cambiar sede`, "ready");
    } catch (error) {
      if (token) showStatus(error.message, "error");
    } finally {
      isPolling = false;
    }
  }

  async function start(onUpdate, onStatus) {
    onStateChange = onUpdate;
    onStatusChange = onStatus || (() => {});
    try {
      sites = await request("/sites");
      const select = modal.querySelector("#turnero-site");
      select.replaceChildren(...sites.map((site) => {
        const option = document.createElement("option");
        option.value = site.id;
        option.textContent = site.name;
        return option;
      }));
      if (!sites.length) throw new Error("No hay sedes configuradas en el servidor.");
    } catch (error) {
      showLogin(error.message);
      return;
    }

    const storedSession = sessionStorage.getItem(sessionKey);
    if (token && storedSession) {
      try {
        session = JSON.parse(storedSession);
        const state = await request("/state");
        modal.hidden = true;
        publishState(state);
        showStatus(`Conectado · ${session.site_name} · Cambiar sede`, "ready");
        pollTimer = window.setInterval(poll, 1200);
        return;
      } catch (error) {
        if (!modal.hidden) return;
        showStatus(error.message, "error");
      }
    }
    showLogin();
  }

  modal.querySelector("#turnero-login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("#turnero-login-submit");
    const errorLabel = form.querySelector("#turnero-login-error");
    button.disabled = true;
    errorLabel.textContent = "";
    try {
      const result = await request("/login", {
        method: "POST",
        body: JSON.stringify({
          site_id: form.querySelector("#turnero-site").value,
          username: form.querySelector("#turnero-username").value.trim(),
          password: form.querySelector("#turnero-password").value
        })
      });
      token = result.token;
      session = result;
      sessionStorage.setItem(tokenKey, token);
      sessionStorage.setItem(sessionKey, JSON.stringify(session));
      form.querySelector("#turnero-password").value = "";
      modal.hidden = true;
      const state = await request("/state");
      publishState(state);
      showStatus(`Conectado · ${session.site_name} · Cambiar sede`, "ready");
      window.clearInterval(pollTimer);
      pollTimer = window.setInterval(poll, 1200);
    } catch (error) {
      errorLabel.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  statusControl.addEventListener("click", async () => {
    if (!token) return showLogin();
    const shouldSwitch = window.confirm("¿Cerrar esta sesión para ingresar a otra sede?");
    if (!shouldSwitch) return;
    let message = "";
    try {
      await request("/logout", { method: "POST" });
    } catch (error) {
      message = `No se pudo confirmar el cierre de sesión: ${error.message}`;
    }
    showLogin(message);
  });

  window.TurneroAPI = {
    start,
    get state() {
      return latestState;
    },
    async addPatient(patient) {
      const result = await request("/patients", { method: "POST", body: JSON.stringify(patient) });
      publishState(result.state);
      return result.patient;
    },
    async callNext() {
      publishState(await request("/calls/next", { method: "POST" }));
    },
    async repeatCall() {
      publishState(await request("/calls/repeat", { method: "POST" }));
    },
    async resetTurner() {
      publishState(await request("/reset", { method: "POST" }));
    }
  };
})();
