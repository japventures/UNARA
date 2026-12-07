# Portal 1.5.32 Integraciones hub

Base: ed9af3a5f641486b06078d18f22cf3d557a9d0ac (published 1.5.31).

- Settings Integraciones is enabled and opens an initial catalog with no provider or company selected.
- Mis conexiones contains Gmail and Google Drive, defaulting to personal future authorization. Root verified production has no Google/Drive transport or connection tables. The cards and detail pages explicitly show pending setup, explain the planned consent boundary and link only to the official setup guidance supplied for this task. There is no fake OAuth/Connect action, callback URL, credential field or Google-login reuse.
- Admin-only Conexiones de empresa contains Mercury and OpenAI API (GPT). Root verified there is no OpenAI transport; its guide explains a dedicated UNARA API project/server credential, distinct from a ChatGPT account. No key is captured in the browser or chat.
- Mercury management uses the same single existing VA and NR controller instances in the hub detail. The company selector is built from actual allowed company navigation and starts empty. Only VA/NR have existing transport; other companies truthfully show unavailable setup.
- Exact current-owner/Admin/provider/company predicates gate controller context. Every provider/detail/company/back transition resets generations, so a late response cannot become current after leaving/re-entering the same view. NR reset preserves its existing owner-scoped durable pending CAS reference; no second instance or mutation replay is introduced.
- No provider read occurs on hub render/browse. Verify and account lookup remain explicit existing actions; the NR account setter still changes only the UNARA binding with its original revision/uncertainty safeguards.
- Existing legacy company settings continue to use the same controllers. Calendar and notifications remain deferred. Team PR67 and its blocked backend are unchanged.
- The complete published1.5.31 Auth/session continuity implementation and barriers are pinned unchanged. New navigation checks authChecking, all controller busy contexts include it, and central render/focus handling preserves the existing continuity rules. Hub rerenders restore the selected control by its stable Settings key.

Public frontend only. No SQL, database/policy changes, OAuth callback, key storage, bank operation, email, invitation, Auth mutation, provider call or test record was performed by this child. Verification is syntax-only compilation without invocation, static import/resource resolution and source review. Root owns published-byte and actual browser acceptance.
