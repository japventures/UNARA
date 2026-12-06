# Frontend integration candidate — explicit replacement invitations

Base: main 244ae625194b2275a576b695c08523cdc5ce0652 (portal 1.5.26).
No live invitation, account or permission was changed by preparing these files.

## Modules

- createTeamReissueData(client), from team-reissue-data.mjs:
  - eligibility({user_id,email}, ownerId, isCurrent)
  - reissue({request_id,user_id,email,expected_invited_at}, ownerId, isCurrent)
  - status(requestId, ownerId, isCurrent)
- renderTeamReissuePanel({document,rows,eligibilityByUserId,requestState,busy,
  blocked,onCheck,onReissue,onStatus}), from team-reissue-panel.mjs.
- Include team-reissue.css in the coordinated new portal entry.

Use the new Edge actions and exact envelopes agreed with the backend. No method
calls the Auth Admin API directly. No method retries a write.

## Host state and rendering

Keep one owner-scoped state:
{owner,checks:{[userId]:{status,value,message}},requestId,request,
 status,message}, with request/result DTOs from this adapter. Pass checks as
eligibilityByUserId and the other receipt fields as requestState. A requestState
result object may contain the complete successful envelope; otherwise request
contains its request DTO. Use current Admin owner/epoch/settings view/read
generation guards, matching the existing Settings handlers.

Render this panel after the activation panel and before the existing team
invitation controls. Pass the current server activation rows. The panel filters
to exact eligible-preflight candidates: pending account, user_id present, four
setup steps false, access inactive, sent initial invite and approved intent.
It does not require activation_row.state=expired because historical delivery
snapshots may not exist. Only the new server preflight can enable sending.

The panel provides stable data-settings-action values:
reissue-check-<userId>, reissue-send-<userId>, reissue-status. Existing focus
capture/restore can use those values.

## onCheck(input): read only

1. Reject while a reissue UUID has an unresolved outcome.
2. If the previous receipt is terminal sent and the user explicitly chooses a
   different target, retain its audit receipt on the server and clear only this
   tab's old reference/state. Never clear an uncertain/pending reference.
3. Set checks[input.user_id] to loading, render, then call eligibility(input,...).
4. Store its exact owner-scoped response as value/status ready after current
   checks; errors become status error. Never infer eligibility from a date,
   expired badge or previous response for another user.

## onReissue(input): explicit email-producing user action

1. Require the current exact preflight for input.user_id/email, ready=true,
   eligible=true and invited_at equal to input.expected_invited_at.
2. Require no unresolved operation and existing Admin/session/Settings guards.
3. Allocate crypto.randomUUID(). Persist the opaque UUID in sessionStorage
   using an owner-scoped key such as unara-team-reissue-v1:<ownerId>; read it
   back before invoking reissue. If storage fails, do not send.
4. Mark Settings busy and state sending, render, then invoke reissue ONCE with
   that UUID and the exact preflight input.
5. On a confirmed response, store the envelope/receipt, invalidate that user's
   preflight and reload activation/team rows through read-only calls.
   state sent means accepted by the provider, not proof of inbox delivery.
6. On timeout/transport error or a response needing review, retain the same
   UUID, block all additional email-producing actions and expose status only.
   Do not allocate another UUID, rerun reissue, use a direct Supabase dashboard
   invitation or create/delete the account as a workaround.

The panel's own local submitted latch prevents a second click before host
rendering. The server's attempt ledger remains the decisive deduplication
control across tabs and sessions.

## onStatus(requestId): read only

Call status with the stored UUID and current owner/epoch guards. A null request
does not prove a delayed request cannot arrive; retain the UUID and show an
unconfirmed result. sent is a confirmed terminal receipt. prepared/sending and
needs_review remain blocked, with no automatic email retry.

On reopening Equipo, an existing persisted UUID triggers status only. Never
replay reissue from storage. On owner/session changes, clear in-memory DTOs and
read generations; keep references owner scoped. Store no token, activation
link, password, key or QR secret. No UUID needs to be shown to the user.

## Acceptance boundary

No functional tests, provider calls or invitations were run for this candidate.
Root must review the final Edge/SQL contracts, run static syntax checks where an
execution environment is available, publish the coordinated UI, and perform
the explicitly authorized live app action once per recipient. Never consume
their activation links or set passwords/MFA on their behalf.
