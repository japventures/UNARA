# UNARA 1.5.26 — activation contracts (review candidate)

This candidate is based on commit da888c544d5c1ffdad0dac29a8f844116e3c0bdc.
It has not been applied to Supabase or deployed. It changes no account, invitation,
permission or project merely by existing on this branch. The 1.5.25 legacy-link
repair is intentionally outside this candidate.

## Evidence and scope

The published stack already uses official Supabase Auth invitations, password
setup and TOTP. The live team-invites Edge function is v2, and the existing
database invitation ledger has UNIQUE(email), a request UUID, CAS revisions and
a single email-producing call with no retry. Preserve all of that.

Team roles in the current authoritative backend are admin (global) and overview
(global read-only Overview). Project-specific staff grants are not integrated
with this portal version. The older unara_api.project_access_* subsystem uses
different authorities, role names and a project admission registry.
public.unara_v1_project_members identifies clients. Neither is a safe substitute
for a staff project control. This contract returns
project_assignment_supported:false and accepts no project_id input.

The SQL is in docs/candidates/1.5.26/team-activation.sql, rather than the migrations
directory, because it is a review candidate and has not been generated/applied as
a Supabase CLI migration. On approval, generate the migration through the CLI,
review the SQL against the current schema, then apply with the coordinated UI.

## Ordinary authenticated RPCs

All calls use the existing publishable-key client and current ordinary session.
No service key, Auth token/hash, link or password enters these DTOs.

- unara_v1_team_activation_list() -> List
- unara_v1_team_activation_request_status(p_request_id:uuid) -> RequestStatus
- unara_v1_team_activation_intent_set(
  p_request_id:uuid, p_email:text, p_role:'overview'|'admin',
  p_approved:boolean, p_expected_revision:integer
  ) -> Row
- unara_v1_team_activation_complete() -> Completion
- unara_v1_team_activation_intent_apply(
  p_request_id:uuid, p_email:text, p_expected_revision:integer
  ) -> Row

List, request_status, intent_set and intent_apply require the existing live Admin authority,
confirmed identity, aal2 and the server's current 12-hour session window.
complete derives its own user from Auth; it never accepts a user/email/role
argument and never grants permissions.

p_request_id is a fresh frontend UUID for that mutation, not the email-dispatch
request UUID. It is bound to actor and exact operation payload. Reusing it with
different content is a conflict. A transport timeout does not authorize a retry
with a new UUID: reload the authoritative list and preserve the same operation.

List (exact keys):

~~~json
{
  "schema_version": 1,
  "rows": [],
  "roles": ["overview", "admin"],
  "project_assignment_supported": false,
  "server_now": "ISO timestamp"
}
~~~

Row (exact keys; nullable values are actual nulls):

~~~json
{
  "email": "normalized email",
  "user_id": "uuid or null",
  "display_name": "string or null",
  "state": "pending | invited | active | error | expired",
  "reason": "string or null",
  "account_status": "missing | pending | confirmed | blocked | client",
  "steps": {
    "email_confirmed": false,
    "password_ready": false,
    "mfa_ready": false,
    "completion_recorded": false
  },
  "access": {
    "role": "overview | admin | null",
    "active": false,
    "revision": 0
  },
  "intent": null,
  "invitation": null,
  "project_assignment_supported": false
}
~~~

Non-null intent has exactly:
role ('overview'|'admin'), state ('approved'|'cancelled'|'applied'),
revision (positive integer), base_access_revision (nonnegative integer),
approved_at (ISO timestamp), applied_at (ISO timestamp|null).

Non-null invitation has exactly:
state ('prepared'|'sending'|'sent'|'needs_review'), invited_at (ISO timestamp|null),
expires_at (ISO timestamp|null), expiry_verified (boolean),
error_code (string|null). No request UUID or credential is exposed by this
projection; the existing dispatch status API owns its own request receipt.

RequestStatus (exact keys):

~~~json
{
  "schema_version": 1,
  "found": false,
  "email": null,
  "action": null,
  "current": null
}
~~~

This RPC is read-only and restricted to the actual Admin's own committed request
receipt (actor_id + p_request_id). A UUID owned by another actor is indistinguishable
from an absent receipt. When found:true, email is normalized, action is
'intent_set'|'intent_apply', and current is the current authoritative Row.
It never returns the stored historical response, creates a receipt, retries a
mutation or dispatches an email.

For an uncertain mutation the frontend keeps its UUID and original payload.
It reloads the list and queries status. A matching found:true receipt allows
the UI to confirm the current projection and clear the block. found:false is
not proof of rollback: keep the block and offer an explicit confirmation of the
SAME operation with the SAME UUID and payload. Never retry automatically or
substitute a fresh UUID.

Completion (exact keys):

~~~json
{
  "schema_version": 1,
  "email": "normalized current user's email",
  "state": "pending | invited | active | error | expired",
  "steps": {
    "email_confirmed": true,
    "password_ready": true,
    "mfa_ready": true,
    "completion_recorded": true
  },
  "access_active": false,
  "message": "Tu alta está terminada. Un administrador debe habilitar tu acceso."
}
~~~

The true/false values above illustrate a completed managed invitation; always
validate the actual booleans and server state. Legacy active staff with no
managed invitation/intent can call complete to inspect readiness: it returns
active/access_active:true without writing a completion or changing grants.

## State semantics

- pending: no accepted send yet, or setup completed and Admin activation pending.
- invited: the service accepted the send and setup is not finished.
- active: an actual active backend role exists AND the account has confirmed
  email, a nonempty encrypted password and a verified TOTP factor. Managed
  invitations/intents also require a server completion record; historical active
  users with no managed invitation/intent retain their existing access.
- error: account blocked/client conflict, or delivery requires review.
- expired: email is still unconfirmed and a recorded official expiration passed.

Possible reason values:
null, account_unavailable, delivery_needs_review,
official_invitation_expired, activation_incomplete, awaiting_admin_access,
intent_cancelled, invitation_not_sent.

confirmed account_status only means the email was confirmed. Do not translate it
to Active. access.active reports the existing role grant separately from the
state/steps. completion_recorded may be false for working historical accounts;
do not revoke their established access or force a password change for a test.

## Permissions workflow

1. Admin looks up the exact normalized email using the current lookup.
2. For a new or inactive eligible user, Admin selects Overview or Admin and
   explicitly saves an intent (intent_set; expected revision 0 initially).
   The intention is private/audited and grants no access.
3. Admin explicitly invokes the existing invitation UI only when an invitation
   is authorized. Saving an intent does not dispatch email. Keep the existing
   anti-duplicate ledger and dispatch receipt unchanged.
4. The recipient follows the individual official link, accepts it, sets their
   own password and completes TOTP. The activation UI calls complete after the
   successful MFA challenge.
5. complete revalidates the real Auth user, confirmed email, nonempty stored
   password, verified TOTP factor, aal2 and the actual live session. The user
   must be linked to a sent invitation or an approved intent. Any uncertain,
   prepared or sending ledger entry blocks finalization even if an intent exists;
   the send must first be reconciled. A truly existing account with no ledger
   can finish under its explicit Admin-approved intent. It records one
   completion per user and returns the pending/active state; it makes no grant.
6. Admin reloads the list and clicks Habilitar acceso for the approved intent.
   intent_apply checks completion and readiness again, the intent revision,
   the existing access revision and the original approver's ongoing authority.
   It then delegates to the existing audited team_set authority and records
   application of the intent.
7. User may press Consultar acceso (same idempotent complete call); show Entrar
   only after the server confirms access_active and state active.

Existing active accounts continue using their existing role editor. Pending
invited accounts cannot bypass completion through the old team_set RPC: the
candidate preserves that function's signature and adds a readiness/completion
guard for users managed by any invitation ledger entry (matched by user ID
or normalized email, in any state) or intent table only. That same predicate
controls active state and eligibility for the legacy read-only path.
No automated self-promotion or background role grant occurs. New mutation RPCs
revalidate the expected actor/session after acquiring the shared advisory lock.
The common private helper locks Auth user, session and verified factor in a
consistent order, checks the actual clock against the 12-hour window and JWT
expiry, and revalidates near the write. No pre-lock readiness is treated as a
permanent authorization decision.

intent_set with p_approved:false cancels an unapplied intention only. It neither
revokes an already applied role nor sends/cancels a Supabase email. Applied
intentions cannot be edited; use the existing audited team role editor for
subsequent changes. No self changes are allowed.

## Expiration metadata (service only)

unara_v1_team_activation_delivery_record(
 p_request_id:uuid, p_sent_at:timestamptz, p_expires_at:timestamptz,
 p_policy_reference:text
) -> void

This RPC is callable only by service_role, not authenticated/anon. It matches a
sent ledger entry to auth.users.confirmation_sent_at and the invited identity,
then records immutable delivery metadata. It is idempotent only for identical
values. policy_reference is an audit reference, never a key/token.

The timestamp must be the actual Auth confirmation_sent_at. The TTL must come
from the verified official Email OTP configuration at the moment of send.
A five-minute send lease, guessed default or frontend clock is not a TTL.
Root verified the current Supabase Email provider setting as 3600 seconds on
2026-12-06 at approximately 05:00 UTC. Any historical annotation needs its own
reviewed reference. The separate reviewed-expiry-annotation.sql candidate
  prepares metadata only for the two explicitly reviewed existing deliveries;
  it has not been executed and changes no Auth account or email.

Before showing verified expiry for future sends, the service-side send adapter
must record this metadata using a configuration snapshot known to match Auth.
If that record is absent, return expires_at:null/expiry_verified:false and label
expiration as unverified rather than manufacturing an expired state. Failure
to record metadata must never trigger another invitation send.

## Frontend integration order

1. Create 1.5.26 data/presentation modules alongside existing immutable versions.
2. The team panel loads the new list contract; keep existing send transport.
   One compact row shows user, state, actual role/access, setup steps and
   planned role. Show only actions supported by server evidence.
3. Show explicit Save planned access, Cancel approval, and Habilitar acceso.
   Disable Habilitar until completed setup/approved intent, including stale
   revisions and in-progress mutation handling. A stale result is discarded if
   owner/session/view changed, matching the existing adapter behavior.
4. Apply the candidate schema and the coordinated activation complete call.
   Do not apply the managed-account team_set guard without that call available.
5. After password and MFA, Finalizar alta calls complete. Show the server's
   pending-Admin message; never fall back to normal login as if setup failed.
   Consultar acceso is read/idempotent completion; Entrar is an explicit action.
6. Verify the published route and existing accounts. Any real recipient test
   requires permission and their own action; never consume a recipient link or
   set their password/MFA.

## Required review and live acceptance

This branch contains no executed functional tests and no claim of production
readiness. No account, email, credential, grant or database was changed.

Before deployment:
- Review the candidate SQL against current live definitions and owner/grants.
- Confirm all new private tables have RLS and no direct browser grants.
- Run database advisors and appropriate static syntax/contract checks.
- Verify list/intents under actual Admin and denial for non-Admin.
- Verify valid recipient setup through their own authorized link; verify
  expired/consumed handling without exposing token bodies in logs/UI.
- Verify no grant before completion, actual grant after explicit Admin apply,
  revoked approver and revision conflicts, and no duplicate delivery.
- Verify legacy Admin readiness inspection changes neither password nor MFA.
