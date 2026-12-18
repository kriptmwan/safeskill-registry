// Actions shared with other agent websites through the action bridge.
// Only public catalog reads are shared, to any caller origin. Writes and
// quarantine stay on this site's own page, with the visitor confirming there.
import { App } from "../script.js";

class BridgeActions {
  static registerActions(actions) {
    actions.register({
      name: "get_registry_state",
      description: "Read the public SafeSkill catalog with risk scores and verdicts. Changes nothing.",
      effect: "read", availability: "bridge", callerOrigins: ["*"],
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });
    actions.register({
      name: "audit_skill",
      description: "Audit one public catalog skill by id: score, verdict, findings, advice. Never installs or runs anything.",
      effect: "read", availability: "bridge", callerOrigins: ["*"],
      inputSchema: { type: "object", additionalProperties: false, required: ["id"],
        properties: { id: { type: "string", enum: App.page.catalogIds() } } },
      execute: (args) => App.page.auditSkill(args.id),
    });
    actions.register({
      name: "audit_manifest_text",
      description: "Heuristically scan manifest or README text for dangerous patterns. Text only; never executes it.",
      effect: "read", availability: "bridge", callerOrigins: ["*"],
      inputSchema: { type: "object", additionalProperties: false, required: ["text"],
        properties: { text: { type: "string", maxLength: 20000 } } },
      execute: (args) => App.page.auditManifestText(args.text),
    });
  }
}
export const registerActions = BridgeActions.registerActions;
