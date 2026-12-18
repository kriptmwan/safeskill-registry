# SafeSkill Registry

An open agentic website that audits agent skills for hidden dangerous scripts
**before** you install them. Built for the Open Agentic Web Challenge
(Cognizant / Devpost, deadline 11 Jan 2027 16:00 UTC).

## What it does
- Catalog of skills with deterministic risk scores (0–100) and verdicts
  SAFE / CAUTION / BLOCK. Signals: curl-piped-to-shell, secret access, agent
  hooks, autonomous behavior, binary downloads, install scripts, network
  calls, unpinned versions.
- Paste-a-manifest text scan (heuristics, browser-only, never executes).
- Watchlist (write) and quarantine (irreversible in-tab, visitor confirms).
- Two-agent network: `safeskill_assistant` (front) delegates deep explanations
  to `risk_analyst`. Grounded in `website_*` site actions only.
- Other agent websites can call this network and use its public audit reads
  through `bridge/bridge-actions.js` (`callerOrigins: ["*"]`, reads only).

## Open agentic web files
- `agent-manifest.json` — networks, front agent, router, peer policy, actions
- `safeskill.network.json` — resolved data-only network (built from
  `safeskill.hocon`; never edit by hand)
- `runtime/` — reference browser runtime, copied unchanged from
  cognizant-ai-labs/agentic-web (Apache-2.0, see `runtime/LICENSE.txt`)
- `links.json`, `agent-mcp.json`, `.well-known/`, `bridge/` — discovery/bridge
- BYOK: visitors use their own LLM key (default router: hosted Otari,
  model `alibaba/qwen3.8-flash`). The host pays nothing for model calls.

## Run locally
```sh
node <agentic-web>/skills/agentify-website/scripts/serve_site.mjs . --port 8091
# open http://127.0.0.1:8091/
```

## Verify
```sh
node <agentic-web>/skills/agentify-website/scripts/build_network.mjs safeskill.hocon --manifest agent-manifest.json --check
node --test "tests/*.test.mjs"
node <agentic-web>/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8091/safeskill
node <agentic-web>/conformance/check_site.mjs https://<your-host>/   # after HTTPS deploy
```

## Deploy (free static hosting)
Any HTTPS static host that sends `Access-Control-Allow-Origin: *` on the
public agent files (GitHub Pages does). Keep the site free and working until
judging ends (18 Jan 2027).

## Honest limits
Demo catalog entries are fictional. Scores are heuristics, not a safety
guarantee. SafeSkill never installs or runs a skill, cannot verify publisher
identity, and cannot scan private repositories.

Site code: MIT. Runtime: Apache-2.0 (upstream).
