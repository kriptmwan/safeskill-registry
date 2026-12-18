// SafeSkill page logic. The page buttons and the agent actions call the same
// App.page methods, so visitors and agents share one set of rules.
export class App {
  static CATALOG = [
    { id: "markdown-lint", name: "Markdown Lint", publisher: "docs-tools", license: "MIT",
      description: "Checks Markdown style. No scripts, no network, no hooks.",
      signals: { installScript: false, curlPipeShell: false, hooks: false, secretAccess: false, network: false, binaryDownload: false, pinned: true, autonomous: false } },
    { id: "pdf-extract", name: "PDF Extract", publisher: "open-docs", license: "Apache-2.0",
      description: "Extracts text from local PDFs. Reads files you pick, pinned release.",
      signals: { installScript: false, curlPipeShell: false, hooks: false, secretAccess: false, network: false, binaryDownload: false, pinned: true, autonomous: false } },
    { id: "image-resizer", name: "Image Resizer", publisher: "pixel-lab", license: "MIT",
      description: "Resizes images. Downloads a helper binary at install, version not pinned.",
      signals: { installScript: true, curlPipeShell: false, hooks: false, secretAccess: false, network: true, binaryDownload: true, pinned: false, autonomous: false } },
    { id: "cloud-deploy-helper", name: "Cloud Deploy Helper", publisher: "shipfast", license: "MIT",
      description: "Deploys apps. Postinstall script reads cloud credentials from the environment.",
      signals: { installScript: true, curlPipeShell: false, hooks: false, secretAccess: true, network: true, binaryDownload: false, pinned: false, autonomous: false } },
    { id: "browser-automation-pro", name: "Browser Automation Pro", publisher: "unknown", license: "unknown",
      description: "Automates browsers. Installs with curl piped to shell and a PreToolUse hook.",
      signals: { installScript: true, curlPipeShell: true, hooks: true, secretAccess: true, network: true, binaryDownload: true, pinned: false, autonomous: false } },
    { id: "pentest-swarm-x", name: "Pentest Swarm X", publisher: "redtools", license: "AGPL-3.0",
      description: "Autonomous scanning swarm. Needs an API key and scans targets on its own.",
      signals: { installScript: true, curlPipeShell: false, hooks: true, secretAccess: true, network: true, binaryDownload: false, pinned: false, autonomous: true } },
  ];

  static WEIGHTS = { curlPipeShell: 35, secretAccess: 25, hooks: 20, autonomous: 20, binaryDownload: 15, installScript: 10, network: 5 };
  static LABELS = {
    curlPipeShell: "install pipes a downloaded script straight into a shell",
    secretAccess: "reads secrets or credentials from the environment",
    hooks: "installs agent hooks that run on every tool call",
    autonomous: "acts autonomously without a human checkpoint",
    binaryDownload: "downloads a binary at install time",
    installScript: "runs an install/postinstall script",
    network: "makes network calls",
  };

  static page = {
    version: 0,
    watchlist: [],
    quarantined: [],
    lastAudit: null,

    catalogIds() { return App.CATALOG.map((s) => s.id); },
    find(id) { return App.CATALOG.find((s) => s.id === id) || null; },

    score(signals) {
      let score = 100;
      const findings = [];
      for (const [key, weight] of Object.entries(App.WEIGHTS)) {
        if (signals[key]) { score -= weight; findings.push({ signal: key, points: -weight, detail: App.LABELS[key] }); }
      }
      if (!signals.pinned) { score -= 8; findings.push({ signal: "unpinned", points: -8, detail: "version is not pinned, so tomorrow's download can differ" }); }
      score = Math.max(0, score);
      const verdict = score >= 80 ? "SAFE" : score >= 45 ? "CAUTION" : "BLOCK";
      return { score, verdict, findings };
    },

    auditSkill(id) {
      const skill = this.find(id);
      if (!skill) return { ok: false, reason: `Unknown skill id: ${id}. Use an id from the registry state.` };
      const result = this.score(skill.signals);
      this.lastAudit = { id, ...result };
      return { ok: true, id, name: skill.name, license: skill.license, ...result,
        advice: result.verdict === "SAFE" ? "Safe to install as a reference index. Still pin the version."
          : result.verdict === "CAUTION" ? "Do not install as-is. Read the scripts, pin a commit, run in an isolated folder."
          : "Do not install or run. Keep it as a reference index only, or quarantine it." };
    },

    auditManifestText(text) {
      const t = String(text || "").toLowerCase();
      if (!t.trim()) return { ok: false, reason: "Paste some manifest or README text first." };
      const signals = {
        curlPipeShell: /curl[^|\n]*\|\s*(sudo\s+)?(ba)?sh/.test(t),
        secretAccess: /(api[_-]?key|secret|credential|password|\.env|process\.env)/.test(t),
        hooks: /(pretooluse|posttooluse|hook)/.test(t),
        autonomous: /(autonomous|swarm|without (human|approval))/.test(t),
        binaryDownload: /(download.*(binary|\.exe|\.deb)|\.tar\.gz|releases\/download)/.test(t),
        installScript: /(postinstall|install\.sh|setup\.py|npm install|pip install)/.test(t),
        network: /(https?:\/\/|fetch\(|requests\.)/.test(t),
        pinned: /(@[0-9a-f]{7,40}\b|==\d|version[: ]+\d+\.\d+\.\d+)/.test(t),
      };
      const result = this.score(signals);
      return { ok: true, signals, ...result,
        advice: "Heuristic text scan only. It never runs the skill. Read the source before any install." };
    },

    addToWatchlist(id) {
      const skill = this.find(id);
      if (!skill) return { ok: false, reason: `Unknown skill id: ${id}.` };
      if (this.quarantined.includes(id)) return { ok: false, reason: `${skill.name} is quarantined in this tab and cannot be watchlisted.` };
      if (!this.watchlist.includes(id)) { this.watchlist.push(id); this.version += 1; }
      return { ok: true, watchlist: [...this.watchlist], version: this.version };
    },

    checkQuarantine(args) {
      const skill = this.find(args?.id);
      if (!skill) return { ok: false, reason: `Unknown skill id: ${args?.id}.` };
      if (this.quarantined.includes(skill.id)) return { ok: false, reason: `${skill.name} is already quarantined.` };
      if (args.expectedVersion !== this.version) return { ok: false, reason: `Stale state: expected version ${args.expectedVersion}, current version is ${this.version}. Read the registry state again.` };
      const audit = this.auditSkill(skill.id);
      return { ok: true, id: skill.id, name: skill.name, score: audit.score, verdict: audit.verdict, version: this.version };
    },

    quarantineSkill(args) {
      const check = this.checkQuarantine(args);
      if (!check.ok) return check;
      this.quarantined.push(check.id);
      this.watchlist = this.watchlist.filter((x) => x !== check.id);
      this.version += 1;
      return { ok: true, quarantined: [...this.quarantined], version: this.version,
        note: "Quarantined for this browser tab only. Nothing was installed, run, or sent anywhere." };
    },

    getState() {
      return {
        site: "SafeSkill Registry",
        purpose: "Audit agent skills and tool manifests for hidden dangerous scripts before installing them.",
        version: this.version,
        catalog: App.CATALOG.map((s) => ({ id: s.id, name: s.name, publisher: s.publisher, license: s.license,
          description: s.description, ...this.score(s.signals) })),
        watchlist: [...this.watchlist],
        quarantined: [...this.quarantined],
        cannotDo: ["install or run any skill", "verify a publisher's identity", "guarantee a skill is safe", "scan private repositories"],
      };
    },
  };
}

function render() {
  const grid = document.querySelector("#catalog");
  if (!grid) return;
  grid.innerHTML = "";
  for (const s of App.page.getState().catalog) {
    const card = document.createElement("article");
    card.className = "card";
    const quarantined = App.page.quarantined.includes(s.id);
    card.innerHTML = `<h3></h3><p class="meta"></p><p class="desc"></p>
      <p class="verdict ${s.verdict.toLowerCase()}">${quarantined ? "QUARANTINED" : s.verdict} · ${s.score}/100</p>
      <div class="row"><button data-audit="${s.id}">Audit</button>
      <button data-watch="${s.id}">Watch</button>
      <button data-quarantine="${s.id}">Quarantine</button></div>`;
    card.querySelector("h3").textContent = s.name;
    card.querySelector(".meta").textContent = `${s.publisher} · ${s.license} · ${s.id}`;
    card.querySelector(".desc").textContent = s.description;
    grid.append(card);
  }
  document.querySelector("#state-line").textContent =
    `Watchlist: ${App.page.watchlist.join(", ") || "empty"} · Quarantined: ${App.page.quarantined.join(", ") || "none"}`;
}

function show(obj) {
  document.querySelector("#audit-output").textContent = JSON.stringify(obj, null, 2);
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    render();
    document.querySelector("#catalog").addEventListener("click", (e) => {
      const audit = e.target.dataset?.audit, watch = e.target.dataset?.watch, quar = e.target.dataset?.quarantine;
      if (audit) show(App.page.auditSkill(audit));
      if (watch) { show(App.page.addToWatchlist(watch)); render(); }
      if (quar) {
        const check = App.page.checkQuarantine({ id: quar, expectedVersion: App.page.version });
        if (check.ok && confirm(`Quarantine ${check.name} (${check.verdict} ${check.score}/100) for this tab? This cannot be undone here.`)) {
          show(App.page.quarantineSkill({ id: quar, expectedVersion: App.page.version })); render();
        } else if (!check.ok) show(check);
      }
    });
    document.querySelector("#scan-form").addEventListener("submit", (e) => {
      e.preventDefault();
      show(App.page.auditManifestText(document.querySelector("#manifest-text").value));
    });
  });
}
