# Portal 1.5.30 draft review package

Base: 158f094fce5e1d3544394c1eeb0317b63e2846b1. This branch is review-only. Do not merge or publish before the separately reviewed private backend migration is approved and applied. Automatic approval review rejected that production infrastructure action; this frontend does not bypass the block or fall back when its new access RPC is unavailable.

## Product behavior

- Team now uses horizontal Users / Teams / Roles tabs.
- Users has email-only Invite, compact roster and one selected user. Activation checks and replacement-invitation recovery are collapsed and scoped to that person. Global pending receipts remain visible for recovery.
- Teams has seven fixed company teams. Omitted membership means no Team; a present company with null role means Team assigned and Role pending. A user may have different roles in different companies.
- Roles displays actual Viewer/Contributor capabilities. Contributor can update task status within an assigned company only; notes, documents and financial controls are absent.
- Verified existing global Admin rows are merged from the canonical activation read as protected presentation entries. No Admin is inferred from an email, and the company-assignment write controller cannot submit those legacy rows.
- Invitation uses the existing explicit email transport, fresh absence check and durable operation reference, without a role input or old global-role preparation/apply controls. Reissue still depends on authoritative server eligibility. Password/MFA proof is unchanged.
- After validated canonical completion, Entrar al portal is always available. The portal access gate then decides whether the user has a scoped workspace or an authenticated empty shell.
- Self access is read before any legacy business loader. Scoped and empty-shell modes never call the legacy Admin, Overview or client data loaders. An unavailable/error response fails closed; there is no fallback to client access.
- Scoped projection reads contain only assigned-company progress. The widget has no Admin navigation, files, finance, notes or client impersonation controls.
- Assignment CAS operations persist owner, request UUID, target user/revision and sparse full payload before dispatch. Unknown outcomes survive reload; there is no automatic or manual replay. A definitive rejection or canonical target revision advancement settles the operation.
- Contributor task updates also persist owner/company/stage/task/revision/target status across reload, navigation and Auth refresh. The same revision never clears uncertainty; nonoptional tasks cannot become not_applicable.
- All earlier VA/NR Mercury, Daily Logs and other portal behavior remains pinned to immutable published modules for the existing Admin route.

## Verification and deployment boundary

Public code only; private SQL, Edge source, credentials and keys are excluded. Syntax-only compilation and static import/resource checks are recorded with this candidate. Compiled functions were not invoked. Independent source reviews approved the modules; final host integration remains subject to root review.

No Auth mutations, invitations, test users, assignment writes, task writes, mock bank data, private functional tests, SQL, deployment or main-branch changes were performed by this child. Live acceptance requires the backend infrastructure approval and deployment first.

Final integration review follow-up: Team writes remain blocked until canonical activation/Admin metadata is successfully loaded for the current owner. Refresh reloads those details as well as the scoped roster, preventing a temporary editable appearance for protected Admin entries. Independent source review found no other priority blocker; no functional calls were made.
