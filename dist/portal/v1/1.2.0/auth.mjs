export function createAuth(client, onState) {
  const auth = client.auth;
  let revision = 0, disposed = false, started = false, signingOut = false, closedByUser = false, subscription;
  let state = { status: 'loading', user: null, factors: [], message: '' };
  const current = (ticket) => !disposed && ticket === revision;
  const emit = (next, ticket = revision) => {
    if (!current(ticket)) return;
    state = { status: next.status, user: null, factors: [], message: '', ...next };
    onState(state);
  };
  const fail = (ticket) => emit({
    status: 'error', message: 'No se pudo completar la operación. Inténtalo de nuevo.'
  }, ticket);
  async function review(ticket) {
    try {
      const session = await auth.getSession();
      if (!current(ticket)) return;
      if (session.error) return fail(ticket);
      if (!session.data?.session) return emit({ status: 'signedout' }, ticket);
      const result = await auth.getUser();
      if (!current(ticket)) return;
      if (result.error || !result.data?.user || result.data.user.is_anonymous === true
          || result.data.user.id !== session.data.session.user?.id) return fail(ticket);
      const user = { id: result.data.user.id, email: result.data.user.email ?? '' };
      const assurance = await auth.mfa.getAuthenticatorAssuranceLevel();
      if (!current(ticket)) return;
      if (assurance.error) return fail(ticket);
      if (assurance.data?.currentLevel === 'aal2') {
        return emit({ status: 'ready', user }, ticket);
      }
      if (assurance.data?.currentLevel !== 'aal1') return fail(ticket);
      const listed = await auth.mfa.listFactors();
      if (!current(ticket)) return;
      if (listed.error) return fail(ticket);
      const factors = (listed.data?.totp ?? [])
        .filter((factor) => factor.status === 'verified')
        .map((factor) => ({
          id: factor.id, friendly_name: factor.friendly_name || 'Aplicación autenticadora'
        }));
      emit({ status: 'needs_mfa', user, factors, message: factors.length
        ? 'Ingresa el código de tu aplicación autenticadora.'
        : 'Configura el segundo factor fuera de esta aplicación para continuar.' }, ticket);
    } catch {
      fail(ticket);
    }
  }
  return {
    async start() {
      if (disposed || started) return;
      started = true;
      try {
        const result = auth.onAuthStateChange((event) => {
          if (disposed) return;
          if (event === 'SIGNED_OUT') {
            emit({ status: 'signedout' }, ++revision);
          } else if (!signingOut && !closedByUser) {
            const ticket = ++revision;
            queueMicrotask(() => {
              if (!current(ticket)) return;
              emit({ status: 'loading' }, ticket);
              void review(ticket);
            });
          }
        });
        subscription = result.data.subscription;
        const ticket = ++revision;
        emit({ status: 'loading' }, ticket);
        await review(ticket);
      } catch {
        fail(revision);
      }
    },
    async signIn(email, password) {
      if (disposed || signingOut) return;
      closedByUser = false;
      const ticket = ++revision;
      emit({ status: 'loading' }, ticket);
      try {
        const result = await auth.signInWithPassword({ email: email.trim(), password });
        if (!current(ticket)) return;
        if (result.error) return fail(ticket);
        await review(ticket);
      } catch {
        fail(ticket);
      }
    },
    async verify(factorId, code) {
      if (disposed || signingOut) return;
      if (state.status !== 'needs_mfa' || !state.factors.some((factor) => factor.id === factorId)) return;
      if (!/^\d{6}$/.test(code)) return emit({ ...state, message: 'Introduce seis dígitos.' });
      const pending = state;
      const ticket = ++revision;
      emit({ status: 'loading' }, ticket);
      try {
        const result = await auth.mfa.challengeAndVerify({ factorId, code });
        if (!current(ticket)) return;
        if (result.error) return emit({ ...pending,
          message: 'No se pudo confirmar el código. Inténtalo nuevamente.' }, ticket);
        await review(ticket);
      } catch {
        fail(ticket);
      }
    },
    async signOut() {
      if (disposed || signingOut) return;
      signingOut = true;
      closedByUser = true;
      const ticket = ++revision;
      emit({ status: 'signedout' }, ticket);
      try {
        const result = await auth.signOut({ scope: 'local' });
        if (result.error) fail(ticket);
      } catch {
        fail(ticket);
      } finally {
        signingOut = false;
      }
    },
    dispose() {
      disposed = true;
      ++revision;
      subscription?.unsubscribe();
    }
  };
}
