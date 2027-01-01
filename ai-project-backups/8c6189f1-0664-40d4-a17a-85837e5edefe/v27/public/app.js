(() => {
  const cfg = window.PHOONEX_REAL_ESTATE_CONFIG || {};
  const $ = id => document.getElementById(id);
  const loginPanel = $("login-panel"), appPanel = $("app-panel");
  const loginForm = $("login-form"), leadForm = $("lead-form");
  let client = null, session = null, profile = null, leads = [], agents = [];

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[char]));
  }
  function setMessage(id, message, isError = false) {
    const node = $(id); node.textContent = message || ""; node.classList.toggle("error", isError);
  }
  function apiUrl(path) { return String(cfg.apiBaseUrl || "").replace(/\/$/, "") + path; }
  async function api(path, options = {}) {
    if (!session?.access_token) throw new Error("Your session has expired. Please sign in again.");
    const response = await fetch(apiUrl(path), {
      ...options,
      headers: { "Content-Type":"application/json", Authorization:"Bearer " + session.access_token, ...(options.headers || {}) }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "Request failed (" + response.status + ")");
    return body;
  }
  function showApp() { loginPanel.hidden = true; appPanel.hidden = false; }
  function showLogin() { appPanel.hidden = true; loginPanel.hidden = false; }

  async function loadAgents() {
    if (!["admin","manager"].includes(profile.role)) return;
    agents = await api("/api/agents");
    $("assignee-label").hidden = false;
    $("assigned-agent").innerHTML = '<option value="">Unassigned</option>' + agents.map(agent =>
      '<option value="' + escapeHtml(agent.id) + '">' + escapeHtml(agent.email) + '</option>').join("");
  }
  function renderLeads() {
    const query = $("search-input").value.trim().toLowerCase();
    const visible = leads.filter(lead => (lead.name + " " + lead.email).toLowerCase().includes(query));
    $("total-count").textContent = String(leads.length);
    $("new-count").textContent = String(leads.filter(x => x.status === "new").length);
    $("qualified-count").textContent = String(leads.filter(x => x.status === "qualified").length);
    const host = $("lead-list");
    if (!visible.length) { host.innerHTML = '<p class="muted">No leads match this view.</p>'; return; }
    host.innerHTML = visible.map(lead => {
      const canAssign = ["admin","manager"].includes(profile.role);
      const statusOptions = ["new","contacted","qualified","lost"].map(status =>
        '<option value="' + status + '"' + (lead.status === status ? " selected" : "") + '>' + status + '</option>').join("");
      const agentOptions = '<option value="">Unassigned</option>' + agents.map(agent =>
        '<option value="' + escapeHtml(agent.id) + '"' + (lead.assigned_agent === agent.id ? " selected" : "") + '>' + escapeHtml(agent.email) + '</option>').join("");
      return '<article class="lead-card" data-lead-id="' + escapeHtml(lead.id) + '">' +
        '<div class="lead-main"><div><strong>' + escapeHtml(lead.name) + '</strong><div class="lead-meta">' + escapeHtml(lead.email) + ' · ' + escapeHtml(lead.phone) + '</div><div class="lead-meta">' + escapeHtml(lead.location) + ' · Budget ' + escapeHtml(lead.budget) + '</div></div>' +
        '<span class="status ' + escapeHtml(lead.status) + '">' + escapeHtml(lead.status) + '</span></div>' +
        '<div class="lead-controls"><select data-action="status" aria-label="Update lead status">' + statusOptions + '</select>' +
        (canAssign ? '<select data-action="assignee" aria-label="Assign sales agent">' + agentOptions + '</select>' : '') +
        '<button type="button" class="button-secondary" data-action="save">Save changes</button></div></article>';
    }).join("");
  }
  async function refreshLeads() {
    setMessage("global-message", "Loading leads…");
    leads = await api("/api/leads");
    renderLeads();
    setMessage("global-message", "Showing " + leads.length + " lead(s) available to your role.");
  }
  async function boot() {
    const { data } = await client.auth.getSession();
    session = data.session;
    if (!session) { showLogin(); return; }
    try {
      profile = await api("/api/profile");
      $("user-role").textContent = profile.role.replace("_"," ");
      $("user-email").textContent = profile.email;
      showApp();
      await loadAgents();
      await refreshLeads();
    } catch (error) {
      setMessage("login-error", error.message, true);
      await client.auth.signOut();
      session = null;
      showLogin();
    }
  }

  async function init() {
    if (!window.supabase?.createClient || !cfg.supabaseUrl || !cfg.supabaseAnonKey || cfg.supabaseUrl.includes("YOUR_PROJECT") || cfg.supabaseAnonKey.includes("YOUR_SUPABASE")) {
      setMessage("login-error", "Set the Supabase URL and publishable/anon key in public/config.js before using this dashboard.", true);
      return;
    }
    if (!cfg.apiBaseUrl || cfg.apiBaseUrl.includes("localhost")) {
      setMessage("login-error", "Set apiBaseUrl in public/config.js to your deployed backend URL before using this dashboard.", true);
      // Localhost is allowed for development; do not block it.
    }
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true }
    });
    loginForm.addEventListener("submit", async event => {
      event.preventDefault(); setMessage("login-error", "");
      const button = loginForm.querySelector("button"); button.disabled = true;
      try {
        const { data, error } = await client.auth.signInWithPassword({
          email:$("login-email").value.trim(), password:$("login-password").value
        });
        if (error) throw error;
        session = data.session; await boot();
      } catch (error) { setMessage("login-error", error.message, true); }
      finally { button.disabled = false; }
    });
    $("logout-button").addEventListener("click", async () => { await client.auth.signOut(); session = null; profile = null; showLogin(); });
    $("refresh-button").addEventListener("click", () => refreshLeads().catch(error => setMessage("global-message", error.message, true)));
    $("search-input").addEventListener("input", renderLeads);
    leadForm.addEventListener("submit", async event => {
      event.preventDefault(); setMessage("form-message", "");
      const button = leadForm.querySelector("button"); button.disabled = true;
      const form = new FormData(leadForm);
      const payload = Object.fromEntries(["name","email","phone","location"].map(key => [key, String(form.get(key) || "").trim()]));
      payload.budget = Number(form.get("budget"));
      if (["admin","manager"].includes(profile.role)) payload.assigned_agent = form.get("assigned_agent") || null;
      try {
        await api("/api/leads", { method:"POST", body:JSON.stringify(payload) });
        leadForm.reset(); setMessage("form-message", "Lead saved.");
        await refreshLeads();
      } catch (error) { setMessage("form-message", error.message, true); }
      finally { button.disabled = false; }
    });
    $("lead-list").addEventListener("click", async event => {
      const button = event.target.closest('button[data-action="save"]');
      if (!button) return;
      const card = button.closest("[data-lead-id]");
      const status = card.querySelector('[data-action="status"]').value;
      const payload = { status };
      const assignee = card.querySelector('[data-action="assignee"]');
      if (assignee) payload.assigned_agent = assignee.value || null;
      button.disabled = true;
      try {
        await api("/api/leads/" + encodeURIComponent(card.dataset.leadId), { method:"PUT", body:JSON.stringify(payload) });
        setMessage("global-message", "Lead updated.");
        await refreshLeads();
      } catch (error) { setMessage("global-message", error.message, true); }
      finally { button.disabled = false; }
    });
    client.auth.onAuthStateChange((_event, nextSession) => {
      if (!nextSession) { session = null; profile = null; showLogin(); }
      else session = nextSession;
    });
    await boot();
  }
  document.addEventListener("DOMContentLoaded", () => init().catch(error => setMessage("login-error", error.message, true)));
})();
