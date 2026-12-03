// J.A.R.V.I.S. 410+ Tool Armory Explorer tab for am2Strata Desktop
(() => {
  const ARMORY_API = "http://127.0.0.1:8090";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let activeCat = "";
  let selectedTool = null;
  let initialized = false;

  const view = document.getElementById("view-armory");
  if (!view) return;

  function renderShell() {
    if (initialized) return;
    initialized = true;
    view.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;padding:18px 22px;gap:14px;overflow:hidden;box-sizing:border-box;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <h2 style="margin:0;font-size:19px;display:flex;align-items:center;gap:10px;">
              <span>&#9876;&#65039; J.A.R.V.I.S. Tool Armory</span>
              <span class="st-badge st-badge--generating" id="arm-total-badge">Loading&hellip;</span>
            </h2>
            <p class="muted small" style="margin:4px 0 0;">
              All models on <code>:8088</code> can invoke these tools via <code>armory_search</code> + <code>armory_call</code> in Chat, or test-run any tool directly below.
            </p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <input class="st-input" id="arm-search" placeholder="Search 410+ tools (e.g. pubchem, periodic, sql csv, smart disk, gpu, weather)..." style="width:320px;max-width:52vw;" autocomplete="off" />
            <button type="button" class="st-btn st-btn--secondary" id="arm-sync-btn">&#8635; Sync</button>
          </div>
        </div>

        <div id="arm-offline-banner" hidden style="padding:10px 14px;border-radius:10px;border:1px solid rgba(255,179,0,0.45);background:rgba(255,179,0,0.09);font-size:13px;">
          <strong>jarvisd (:8090) offline:</strong> Live REST runner is paused, but <code>am2Strata Chat</code> still runs all 410+ tools via the built-in <code>armory</code> MCP server! Run <code>G:\\Jarvis\\Start-Jarvis.bat</code> to enable direct 1-click GUI runs.
        </div>

        <div id="arm-cats" style="display:flex;flex-wrap:wrap;gap:6px;max-height:74px;overflow-y:auto;"></div>

        <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:14px;flex:1;min-height:0;">
          <div id="arm-list" style="overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px;"></div>
          <div id="arm-detail" style="border:1px solid var(--st-line,rgba(255,255,255,0.1));border-radius:12px;background:var(--st-surface,#171c23);padding:14px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;">
            <div class="muted">Select any tool on the left to inspect its schema, test-run it, or insert it into Chat.</div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("arm-search").addEventListener("input", () => loadTools());
    document.getElementById("arm-sync-btn").onclick = async () => {
      const btn = document.getElementById("arm-sync-btn");
      btn.disabled = true;
      btn.textContent = "Syncing...";
      try {
        await fetch(`${ARMORY_API}/api/armory/sync`, { method: "POST" });
        await loadCategories();
        await loadTools();
      } catch (e) {
        document.getElementById("arm-offline-banner").hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = "↻ Sync";
      }
    };
  }

  async function loadCategories() {
    const badge = document.getElementById("arm-total-badge");
    const box = document.getElementById("arm-cats");
    const banner = document.getElementById("arm-offline-banner");
    try {
      const r = await fetch(`${ARMORY_API}/api/armory/categories`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      banner.hidden = true;
      badge.textContent = `${d.total_tools} Tools Ready`;

      let html = `<button type="button" class="chip" data-cat="" aria-pressed="${activeCat === ""}">ALL (${d.total_tools})</button>`;
      for (const c of d.categories || []) {
        html += `<button type="button" class="chip" data-cat="${esc(c.category)}" aria-pressed="${activeCat === c.category}">${esc(c.category)} (${c.count})</button>`;
      }
      box.innerHTML = html;
      box.querySelectorAll("[data-cat]").forEach((b) => {
        b.onclick = () => {
          activeCat = b.dataset.cat;
          loadCategories();
          loadTools();
        };
      });
    } catch (e) {
      banner.hidden = false;
      badge.textContent = "MCP Mode Only";
    }
  }

  async function loadTools() {
    const q = (document.getElementById("arm-search")?.value || "").trim();
    const list = document.getElementById("arm-list");
    if (!list) return;
    const params = new URLSearchParams({ q, limit: "40" });
    if (activeCat) params.set("category", activeCat);
    try {
      const r = await fetch(`${ARMORY_API}/api/armory/search?${params}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      const tools = d.tools || [];
      if (!tools.length) {
        list.innerHTML = `<div class="muted" style="padding:12px;">No matching tools found for "${esc(q)}".</div>`;
        return;
      }
      list.innerHTML = tools
        .map((t, idx) => {
          const tierCls = t.risk_tier === "T2" || t.risk_tier === "T3" ? "st-badge--queued" : "st-badge--generating";
          return `
            <div data-tidx="${idx}" style="cursor:pointer;padding:10px 12px;border-radius:10px;border:1px solid var(--st-line,rgba(255,255,255,0.1));background:var(--st-surface,#171c23);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <code style="font-weight:600;font-size:12.5px;color:var(--st-accent,#3DD68C);">${esc(t.tool_id)}</code>
                <span style="display:flex;gap:6px;align-items:center;">
                  <span class="muted small">${esc(t.pack)}/${esc(t.category)}</span>
                  <span class="st-badge ${tierCls}">${esc(t.risk_tier)}</span>
                </span>
              </div>
              <div class="muted small" style="margin-top:4px;line-height:1.4;">${esc(t.description)}</div>
            </div>
          `;
        })
        .join("");

      list.querySelectorAll("[data-tidx]").forEach((el) => {
        el.onclick = () => showToolDetail(tools[Number(el.dataset.tidx)]);
      });
    } catch (e) {
      list.innerHTML = `<div class="muted" style="padding:12px;">Connect <code>jarvisd</code> (<code>G:\\Jarvis\\Start-Jarvis.bat</code>) to browse &amp; test-run tools here, or ask the model in Chat using <code>armory_search</code>.</div>`;
    }
  }

  function showToolDetail(t) {
    selectedTool = t;
    const panel = document.getElementById("arm-detail");
    const props = t.parameters?.properties || {};
    const req = new Set(t.parameters?.required || []);
    const fieldsHtml = Object.entries(props)
      .map(([k, spec]) => {
        const typ = spec?.type || "string";
        const isReq = req.has(k) ? " *" : "";
        return `
          <div class="st-field" style="margin:0;">
            <label class="st-label" for="arm-arg-${esc(k)}">${esc(k)}${isReq} <span class="muted small">(${esc(typ)})</span></label>
            <input class="st-input arm-arg-input" id="arm-arg-${esc(k)}" data-arg="${esc(k)}" data-type="${esc(typ)}" placeholder="${esc(spec?.description || typ)}" />
          </div>
        `;
      })
      .join("");

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <code style="font-size:14px;font-weight:700;color:var(--st-accent,#3DD68C);">${esc(t.tool_id)}</code>
        <span class="st-badge">${esc(t.risk_tier)} &middot; ${esc(t.category)}</span>
      </div>
      <div style="font-size:13px;line-height:1.5;">${esc(t.description)}</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${fieldsHtml || '<div class="muted small">No parameters required.</div>'}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="st-btn st-btn--primary" id="arm-run-btn">&#9654; Run Tool Now</button>
        <button type="button" class="st-btn st-btn--secondary" id="arm-chat-btn">&#128172; Use in Chat</button>
      </div>
      <pre id="arm-output" style="margin:0;padding:10px;border-radius:8px;background:rgba(0,0,0,0.35);border:1px solid var(--st-line,rgba(255,255,255,0.08));font-size:11.5px;white-space:pre-wrap;overflow:auto;max-height:280px;">Output will appear here...</pre>
    `;

    document.getElementById("arm-run-btn").onclick = async () => {
      const args = {};
      panel.querySelectorAll(".arm-arg-input").forEach((inp) => {
        const val = inp.value.trim();
        if (!val) return;
        const typ = inp.dataset.type;
        if (typ === "integer") args[inp.dataset.arg] = parseInt(val, 10);
        else if (typ === "number") args[inp.dataset.arg] = parseFloat(val);
        else if (typ === "boolean") args[inp.dataset.arg] = val.toLowerCase() === "true";
        else if (typ === "array" || typ === "object") {
          try { args[inp.dataset.arg] = JSON.parse(val); } catch { args[inp.dataset.arg] = val; }
        } else {
          args[inp.dataset.arg] = val;
        }
      });
      const out = document.getElementById("arm-output");
      out.textContent = `Running ${selectedTool.tool_id}...`;
      try {
        const r = await fetch(`${ARMORY_API}/api/armory/call`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tool_id: selectedTool.tool_id, arguments: args, auto_approve_t2: true }),
        });
        const d = await r.json();
        out.textContent = JSON.stringify(d.result ?? d, null, 2);
      } catch (e) {
        out.textContent = `Error: ${e.message}`;
      }
    };

    document.getElementById("arm-chat-btn").onclick = () => {
      const inp = document.getElementById("input");
      if (inp) {
        inp.value = `Use armory_call with tool_id "${selectedTool.tool_id}" (${selectedTool.description}) to help me with: `;
        if (typeof window.showTab === "function") window.showTab("chat");
        inp.focus();
      }
    };
  }

  window.armoryTab = (isOpen) => {
    if (!isOpen) return;
    renderShell();
    loadCategories();
    loadTools();
  };
})();
