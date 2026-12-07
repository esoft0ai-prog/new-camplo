# Camplo Pricing Spec — V2

**Status:** Authoritative. Supersedes all earlier pricing references.
**Prices:** USD, monthly billing. Annual billing coming soon.
**Structure:** Three plans. Starter, Watchtower, Agency.

---

## THE PRICING PHILOSOPHY

Every plan gives the operator the complete Camplo product. The restriction is scale — how many campaigns you run, how large your team is, how many tools you connect — not which features you can access.

An operator on Starter is not a second-class user. They have the full product. They just haven't grown past the plan limits yet. When they do, the upgrade is natural. Not "I want a feature I don't have." But "I've outgrown this plan."

- **Starter:** Full Camplo. For operators running up to 3 active campaigns with a team of up to 3.
- **Watchtower:** Full Camplo, unlimited. For operators who have grown past Starter's limits.
- **Agency:** Watchtower for multiple clients. Sub-accounts and white label.

---

## PLAN LIMITS — PRECISE DEFINITIONS

| Limit | Starter — $97 | Watchtower — $247 | Agency — $597 |
|---|---|---|---|
| Active campaigns | 3 | Unlimited | Unlimited |
| Registered deployments | 5 | Unlimited | Unlimited |
| Team seats | 3 | Unlimited | Unlimited |
| Connected integrations | 3 | Unlimited | Unlimited |
| Client sub-accounts | — | — | Unlimited |
| White labelling | — | — | Included |

**Additional deployments on Starter:** $15/month each beyond the 5 included.

### Definition of each limit

**Active campaigns — 3 on Starter**
Three campaigns in active status at any time. Archived campaigns do not count toward the limit. Operators can archive and retain full campaign history without consuming a slot. Archiving frees the slot for a new campaign.

**Registered deployments — 5 on Starter**
Five deployment slots — each registered hosted page occupies one slot. Updating or redeploying an existing page does not consume an additional slot. A deployment slot is consumed when a new page is registered, not when an existing page is changed. Deregistering a deployment frees the slot.

**Team seats — 3 on Starter**
Three seats including the account owner. Owner plus two additional members. Invited members who have not yet accepted do not permanently consume a seat, but a seat is reserved while an invitation is pending. Removing a member frees their seat immediately.

**Connected integrations — 3 on Starter**
Three connected integration instances. Counted per account or workspace connected, not per integration type. Connecting two separate CRM accounts consumes two slots. Reconnecting or refreshing an existing integration does not consume an additional slot.

### When a limit is reached
- The operator can view and manage all existing resources
- The operator cannot create additional resources beyond the limit
- No data is deleted, no integrations are disconnected, no campaigns are disabled
- An upgrade prompt is shown
- Lead visibility and ownership timers continue working regardless

---

## CORE — Included on every paid plan, no exceptions

**Campaign operations:**
- Campaign creation and management
- ZIP page upload and hosting
- Custom domain via CNAME
- Per-deployment HMAC-signed inbound webhook
- Lead ingestion from any HTTP source
- Webhook health monitoring

**Lead accountability:**
- Binary lead state: NOT_RESPONDED / RESPONDED (permanent — never resets)
- Dual ownership timers per lead (Time Waiting for Owner + Time Under Ownership)
- Path A + B lead ownership (self-claim and assignment)
- Magic link acknowledgment from mobile browser
- Lead Dossier (full attribution, permanent audit trail)
- Audit trail per lead (immutable, permanent)

**Intelligence — all plans:**
- AI Intelligence Panel
- Morning Intelligence Brief
- AI Chat — conversational intelligence, ask questions about your campaigns
- Campaign Health Pulse
- 72-Hour Early Warning system
- UTM capture and attribution
- Page performance benchmarking vs account average
- Budget tracker and CPL calculation + threshold alerting
- Speed-to-Lead Score in nav bar
- Win celebration signals in AI feed
- Intelligence depth selector (Economy / Standard / Deep / Frontier)
- Level 1 (Alert narrative) and Level 2 (Tactical) recommendations
- **Hindsight campaign memory — all plans.** Camplo retains every campaign's events, outcomes, and patterns from the first day. This history informs intelligence on every plan.
- **Campaign Retrospective — all paid plans.** Generated when a campaign is completed and available as a downloadable branded PDF.

**Team and operations:**
- Team invitation and role management
- Campaign notes and lead notes (permanent, 2-hour edit window)
- Daily Digest email
- Telegram integration (notifications and acknowledgment)
- Campaign Logs
- Team Notes
- Personal Dashboard / My Performance
- Client read-only shareable link per campaign
- Super Admin panel

**Connected tools:**
- Up to plan limit (3 on Starter, unlimited on Watchtower/Agency)

**LLM credits:**
- Monthly Camplo-funded AI credit allowance (see LLM Allocation Spec V1)
- Top-up available when monthly credits are exhausted
- BYOK available as voluntary override or as alternative when exhausted

---

## STARTER — $97/month

**One sentence:** The complete Camplo experience for operators running up to 3 active campaigns with a team of up to 3.

**Limits:** 3 active campaigns · 5 registered deployments · 3 seats · 3 connected integrations

**Every Core feature is included.** No capability is withheld on Starter. The upgrade is about scale, not features.

**The natural upgrade trigger:** The operator hits a limit — 3 campaigns, 3 seats, or 3 integrations. When their operation has grown beyond those numbers, they upgrade to Watchtower. The upgrade is not about wanting a feature. It is about outgrowing the plan.

---

## WATCHTOWER — $247/month

**One sentence:** Full Camplo, unlimited — plus intelligence that reasons more deeply across your campaign history.

**Limits:** None. Unlimited campaigns, deployments, seats, connected integrations.

**Everything in Starter, plus:**
- Unlimited connected tools
- Cross-tool ownership monitoring (watches lead lifecycle across every connected tool after ownership is taken)
- Team response pattern intelligence
- **Level 3 (Diagnostic) recommendations** — multi-source root cause analysis, reasons across all connected signals
- **Level 4 (Strategic) recommendations** — cross-campaign, long-horizon intelligence
- **Competitor page monitoring (up to 5 URLs)** — *coming soon*
- **Campaign brief and asset library** — *coming soon*

**The distinction from Starter:**
Hindsight runs on all plans. What Watchtower adds is Level 3 and Level 4 recommendations — intelligence that actively reasons across the accumulated history, diagnoses root causes, and makes strategic cross-campaign observations. A Starter operator's intelligence is informed by current campaign signals. A Watchtower operator's intelligence reasons across all of their campaign history and all of their connected tools simultaneously.

---

## AGENCY — $597/month *(V2 — not in v1 scope)*

**One sentence:** Watchtower for operators running campaigns for multiple clients, under their own brand.

**Everything in Watchtower, plus:**
- White label (Camplo runs under the agency's branding)
- Unlimited client sub-accounts (each client gets their own isolated workspace)
- One login manages all client workspaces

*Mark as coming soon at launch. Do not show pricing card until V2 ships unless clearly labelled.*

---

## UPGRADE PATH

| From | To | What triggers it |
|---|---|---|
| Starter → Watchtower | $97 → $247 | Hit 3 campaigns, 3 seats, or 3 integrations. Or need Level 3/4 intelligence, unlimited tools, or cross-tool ownership monitoring. |
| Watchtower → Agency | $247 → $597 | Running campaigns for multiple clients and need sub-accounts and white label. |

---

## PRICING PAGE — What the public sees

Two cards at launch (Agency as coming soon). Price and one line each. No feature lists.

| Starter | Watchtower |
|---|---|
| $97/month | $247/month |
| The complete Camplo experience. 3 campaigns, 3 seats, 3 connected tools. | Everything in Starter, unlimited. Plus deeper intelligence across all your tools and campaign history. |

Agency: coming soon at $597/month — your brand, their workspace.

**Notes below the cards:**
- Annual billing coming soon. Pay yearly, save two months.
- Additional deployments on Starter: $15/month each.

---

## OPEN DECISIONS

| # | Decision | Status |
|---|---|---|
| 1 | Annual billing discount | Confirmed coming soon. Discount figure TBD. |
| 2 | Agency launch timing | V2 only. Coming soon at launch. |
| 3 | LLM credit amounts per plan | See LLM Allocation Spec V1. Confirm before build. |
| 4 | Top-up credit bundle pricing | Set at Camplo's discretion. Must cover DeepSeek cost plus margin. |

---

*End of Camplo Pricing Spec V2.*
*Read alongside: Camplo_LLM_Allocation_Spec_V1.md, Camplo_Build_Spec_Consolidated.md, Camplo_Marketing_Site_Spec_V6.md*
