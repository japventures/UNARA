# Portal 1.5.27 frontend review candidate

Base: 244ae625194b2275a576b695c08523cdc5ce0652. No main merge, invitation,
credential change, invoice, billing connection or fabricated log was performed
while preparing this candidate.

## Integration

- New bootstrap/app/portal and activate.html/index.html point to this generation.
- Existing emailed invitation formats remain handled by the pinned 1.5.25
  parser. Password setup uses controller 322af35: update password, one password
  grant, same identity/new session proof and verified password AMR before setup
  completion. Resume hints accept booleans; they confer no authority.
- Equipo replacement invitations use the reviewed Edge v3 protocol. The opaque
  request UUID is persisted before the explicit send. Uncertain outcomes expose
  status only; there is no automatic resend. Existing users and initial ledgers
  are preserved. Only server preflight may enable a replacement.
- Overview is labeled as read-only progress across all companies and active
  projects. It does not expose company files, EIN/SSN or financial details.
- Website normalization is shared by the form and Settings data adapter.
  Bare domains become HTTPS; credentials, other schemes, embedded whitespace and
  backslashes are rejected. The 500-character limit applies after normalization.
  Valid stored URL spelling is preserved on reads to avoid false revision errors.
- US labels use the reviewed six-module terminology candidate. Project forms
  resolve their local client-picker; remaining dependencies are pinned.
- The generic project upload form shows a default document metadata title:
  CLIENTCODE_COMPANY_DOCUMENT_YYYY-MM-DD. There is no global canonical client
  code in the current workspace API, so the explicit PRJ-<12 hex> fallback is used.
  Company comes from the selected service, or GEN for no service. The ordinary
  upload adapter reads project/service context again before accepting a suggested
  title. Manual titles are preserved. Original file_name and object_path handling
  are unchanged. Specialized upload forms retain their explicit existing titles.
- Amplify Daily Logs integrates the reviewed data/view with a context-bound
  controller: explicit project/service, stable new row ID, CAS revisions, saved
  draft on conflict, opaque pending-operation metadata and read confirmation.
  It creates no service automatically. It is available to the current Admin
  authority only, with no inferred staff write permission.
- Vision Accounts billing shows planned entity Vision Accounts LLC, account
  label Ingresos UNARA and USD with status pending connection. Invoice issuance
  is disabled; no Mercury request is made.
- Gmail, Calendar and notifications remain deferred; their Settings entries are
  disabled rather than suggesting an active connection.

## Verification and limits

27 JavaScript modules passed V8 syntax-only compilation of their bodies after
removing static import/export declarations. No compiled function was invoked.
Static relative-import/resource resolution against the canonical tree plus this
candidate found 0 missing paths. This does not replace module loading or
functional acceptance. An execution environment was unavailable to this child,
so Node --check and browser acceptance were not run here.

Root must review the coordinated SQL/Edge deployments and this candidate,
verify the published portal, then perform the separately authorized real app
invitation action once per recipient. Never consume a recipient's link or
choose their password/MFA. Inbox delivery is distinct from provider acceptance.
