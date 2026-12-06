# Required follow-up for draft Team PR67

Do not merge or publish Team PR67 as an older Auth14 host after this focus fix is published. Its private infrastructure approval remains a separate prerequisite; this note does not authorize a backend change.

Before future Team publication, incorporate the approved Auth31 module and the non-destructive revalidation/interaction-blocking flow. Adapt permission continuity to the future canonical self-access modes: compare scoped company memberships/roles/capabilities and preserve the authenticated shell only when its real empty access is unchanged. The legacy Admin/staff/client checks alone do not validate the new scoped/shell modes.

Keep hard clearing on real UID/session/MFA/access changes, the absolute server window, durable unknown-write references, and the rule that unverified self-access never falls back to a broader legacy loader. Re-run source review on that combined host; do not replace it with the pre-Team1.5.31 host or silently return to auth1.5.14.
