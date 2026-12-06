# Portal 1.5.31 focus continuity review

Base: 158f094fce5e1d3544394c1eeb0317b63e2846b1 (published 1.5.29). This release is independent of draft Team PR67 and its uninstalled backend. It contains no SQL, RLS, Storage policy, database hook, invitation or banking changes.

## Cause and behavior

The previous Auth module emitted loading on focus, pageshow, visibility and routine SDK events. The host treated each event as a full authentication transition and disposed views, cleared contexts and restarted business loading.

The reviewed Auth31 module distinguishes an officially verified same UID/session from a replacement login. Its soft revalidating notification only makes the existing outer portal inert with an interaction blocker and a small delayed badge, including its header/navigation. The previously authorized page stays visible; this is not a new data grant. It never authorizes interaction to resume. Only the final verified same-session notification can begin the host's actual access check. User, AAL2, verified factor, current server window and the original absolute12-hour deadline remain enforced. SDK session IDs are continuity identifiers only and never grant access.

The host then verifies canonical Admin status, or canonical global Overview eligibility, or a fresh exact client scope. Client probing uses a dedicated createClientData reader so the mounted reader's approved document map and any in-flight downloads are unchanged. The fingerprint includes authorized project/service/stage/task IDs and relationships, taskShares including requires_client_action/active, and every approved document field (title, filename, media type, size, bucket/path, timestamp, sharing and active state).

A final token-free Auth confirmContinuity check must still succeed before interactions resume. Same-session success retains the exact mounted DOM, navigation, drafts, epoch and write ownership. In-flight callbacks remain current; renders requested while checking are deferred, never replaced by a new login screen. Entry guards and inert content prevent new UI mutations during the check.

A failed check, changed UID/session, missing MFA, changed actual access/scope or an expired window takes the hard clearing path. True replacement sessions discard old contexts/drafts even when the UID is the same. There is no automatic replay of a mutation or extension of session life.

## Verification and limits

The Auth writer ran Node syntax checking on the exact reviewed module. Host/helper/module checks are syntax-only V8 compilation with no invocation, plus static import/resource resolution and independent source review. No mock or private functional tests, synthetic focus/visibility events, Auth mutations, business writes, invitations or bank calls were made by this child. Root owns actual browser acceptance; browser automation must not be described as a demonstrated tab switch unless a real visible focus change occurred.

All earlier Admin, VA/NR Mercury and other modules stay pinned to their immutable published versions. Draft Team PR67 must inherit this continuity design, with its own scoped/shell permission validation, before any future publication.

Targeted cached-visible publication review: gallery UI updates and photo-queue pumping, signature editor notices/results, avatar publication, client download clicks and post-write reload reads/publication now wait on an owner/epoch-bound continuity barrier. This holds results from already dispatched work without replay; hard transitions settle waiters false and discard queued publications. Only final verified unchanged access releases them. New photo/signature/read starts are deferred while checking.

The pinned Work view is not redesigned: its host loadCore read starts and callback-result delivery use the same continuity barrier. Already loaded data/canvas layout may render inside the inert page, as chosen for the usable background-check flow; this does not grant new actions or extend server authority.
