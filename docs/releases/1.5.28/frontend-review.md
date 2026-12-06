# Portal 1.5.28 status-only candidate

Base: b3d49168b4eb9c1aa1951adb829898d54bc90058.

This increment preserves every 1.5.27 module and changes only the entry point to a new host copy plus the Vision Accounts Mercury status card.

- The new host pins unchanged modules to immutable 1.5.27 paths.
- Only the current Admin in Settings > Empresas > Vision Accounts can invoke the card.
- Render and page load perform no Mercury request. Verificar conexión explicitly calls only the ordinary authenticated status() adapter.
- The adapter is the reviewed source from 5b9a8f0a48163e8f07346acb5bc0b33685e5e340. It is not given a provider token.
- A connected state requires an actual validated read_only response; the card displays only the verified account name and masked last four digits.
- Loading/error/navigation/session changes clear the displayed verified snapshot. Generation, owner and epoch guards discard stale responses.
- No configuration setter, account selector, invoice-list action or issuance handler is wired. Those controls are accurately deferred. Issue invoice remains disabled.
- No financial data or pending configuration is persisted in the browser because this release performs no configuration writes.
- Activation continues to use the complete 1.5.27 entry and controller unchanged.

Verification: syntax-only static compilation and source/import review. No mocks, functional Auth calls, provider calls, credentials, invoices, business writes, emails, main merge or deployment were performed by this candidate. Root must verify the deployed status endpoint and current Admin session before publication.
