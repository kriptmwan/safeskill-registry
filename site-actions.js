import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_registry_state",
      description: "Read the SafeSkill catalog with deterministic risk scores and verdicts, the watchlist, quarantined skills, and state version. Call before answering about any skill, and again in each turn that needs current state.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });
    actions.register({
      name: "audit_skill",
      description: "Audit one catalog skill by id. Returns score 0-100, verdict SAFE/CAUTION/BLOCK, findings with point deductions, and advice. Never installs or runs anything.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["id"],
        properties: { id: { type: "string", enum: App.page.catalogIds(), description: "Skill id from website_get_registry_state." } } },
      execute: (args) => App.page.auditSkill(args.id),
    });
    actions.register({
      name: "audit_manifest_text",
      description: "Heuristically scan pasted manifest or README text for dangerous patterns such as curl piped to shell, hooks, secret access, autonomous behavior, binary downloads and install scripts. Text only; never executes it.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["text"],
        properties: { text: { type: "string", maxLength: 20000, description: "Manifest or README text the visitor pasted." } } },
      execute: (args) => App.page.auditManifestText(args.text),
    });
    actions.register({
      name: "add_to_watchlist",
      description: "Add a catalog skill to the visitor's watchlist on this page. Only when the visitor asks.",
      effect: "write",
      inputSchema: { type: "object", additionalProperties: false, required: ["id"],
        properties: { id: { type: "string", enum: App.page.catalogIds() } } },
      execute: (args) => App.page.addToWatchlist(args.id),
    });
    actions.register({
      name: "quarantine_skill",
      description: "Quarantine a catalog skill for this browser tab. Irreversible here; the browser asks the visitor to confirm. First call website_get_registry_state in the same turn and pass its version as expectedVersion.",
      effect: "irreversible",
      inputSchema: { type: "object", additionalProperties: false, required: ["id", "expectedVersion"],
        properties: { id: { type: "string", enum: App.page.catalogIds() },
          expectedVersion: { type: "integer", minimum: 0, description: "Latest state version from website_get_registry_state." } } },
      execute: (args) => App.page.quarantineSkill(args),
    });
  }
}
export const registerActions = SiteActions.registerActions;
