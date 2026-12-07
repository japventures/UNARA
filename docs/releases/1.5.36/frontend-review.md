# Teamv2 frontend candidate1.5.36

This Draft rebuilds the frozen Team candidate0c7a582a44a6288d211c75d1559417505de5d53e on production1.5.35, commit e91390e58080bec9dd7de482c90194a5a1ed6b0d. The user authorized Supabase installation and publication; this frontend child only prepares source. Root owns backend/configuration checks, merge and actual publication.

## Preserved behavior

All Team data, controller, view, scoped access and isolated security modules retain the frozen candidate source. The host only changes catalog and project-service imports to their published1.5.35 modules, preserving the week selector and shared duration utility. It retains1.5.31 session continuity, actual client resource/document scope verification and1.5.33 Integrations.

The portal index, activate.html and separate recovery pages point to1.5.36, without rolling the served version back to1.5.34. Existing31 continuity and32 Integrations styles remain pinned; the new Team stylesheet is added.

## Team scope

Users / Teams / Roles / Access and permissions provide the paged platform directory, exact email lookup, per-company assignments, custom profile previews and protected global Super Admin. New managed identities default to No access. Effective capabilities and currently unsupported features remain server-defined.

The authoritative self-access gate precedes legacy business reads. Firm projections stay separate; shared project summaries contain only id/title/status so different client visibility does not break mixed company roles. Journals keep uncertain operation references without automatic mutation retries.

Create and invite retains the official invitation ledger; recipients choose their own password and authenticator. Password recovery and MFA reset require real per-target readiness and explicit confirmation. Recovery uses a separate isolated SDK; held MFA recovery retains its email session through password update, canonical recovery completion and new TOTP verification. It does not use invitation completion.

## Validation

Static-only source checks cover syntax, imports/resources, exact frozen module preservation and production35 duration dependencies. No compiled module was functionally invoked, and no fake records, private functional tests, invitations, resets, user modifications, business writes, SQL or deployments were performed by this child. Private backend source and credentials are excluded.

Backend installation/configuration and actual published acceptance are required before declaring the feature live. PR71 stays Draft until the release owner completes that work. The prior Team67 backend remains separate and uninstalled.
