// The browser deadline is a courtesy; the server/RLS must enforce every request.
// No token claims, browser storage, or refresh event establishes the 12-hour window.
const MAX_SESSION_MS = 12 * 60 * 60 * 1000;
const EXPIRED_MESSAGE = 'Tu sesión finalizó después de 12 horas. Inicia sesión nuevamente.';

export function createAuth(client, onState) {
  const auth = client.auth;
  const tick = () => globalThis.performance?.now?.() ?? Date.now();
  let revision = 0, disposed = false, started = false, signingOut = false, closedByUser = false, subscription;
  let windowState = null, expiryTimer = null, closeMessage = '';
  let state = { status: 'loading', user: null, factors: [], message: '' };
  const current = (ticket) => !disposed && ticket === revision;
  const emit = (next, ticket = revision) => {
    if (!current(ticket)) return;
    state = { status: next.status, user: null, factors: [], message: '', ...next };
    onState(state);
  };
  const fail = (ticket, message = 'No se pudo completar la operación. Inténtalo de nuevo.') => emit({
    status: 'error', message
  }, ticket);
  function clearWindow() {
    if (expiryTimer !== null) clearTimeout(expiryTimer);
    expiryTimer = null;
    windowState = null;
  }
  async function closeSession(expired = false) {
    if (disposed || signingOut) return;
    signingOut = true;
    closedByUser = true;
    closeMessage = expired ? EXPIRED_MESSAGE : '';
    clearWindow();
    const ticket = ++revision;
    // Hide every protected view immediately, even if local sign-out fails.
    emit({ status: 'signedout', message: closeMessage }, ticket);
    try {
      const result = await auth.signOut({ scope: 'local' });
      if (result.error) fail(ticket, expired
        ? 'La sesión ha vencido. No se pudo confirmar el cierre; vuelve a iniciar sesión.'
        : undefined);
    } catch {
      fail(ticket, expired
        ? 'La sesión ha vencido. No se pudo confirmar el cierre; vuelve a iniciar sesión.'
        : undefined);
    } finally {
      signingOut = false;
    }
  }
  function armWindow(subject, expiresAt, serverNow, requestedAt) {
    const receivedAt = tick();
    // Deduct the entire request duration rather than granting time in transit.
    const remaining = Math.max(0, expiresAt - serverNow - Math.max(0, receivedAt - requestedAt));
    let localDeadline = receivedAt + remaining;
    if (windowState?.subject === subject) {
      // The same browser login must never gain more time from a refresh. A
      // changed deadline from the server may shorten but cannot extend it.
      if (expiresAt > windowState.expiresAt) return false;
      localDeadline = Math.min(localDeadline, windowState.localDeadline);
    }
    if (expiryTimer !== null) clearTimeout(expiryTimer);
    const held = { subject, expiresAt, localDeadline };
    windowState = held;
    const onDeadline = () => {
      if (disposed || signingOut || closedByUser || windowState !== held) return;
      const remaining = held.localDeadline - tick();
      if (remaining > 0) {
        // Some browsers pause their monotonic clock during suspension. When a
        // delayed callback arrives, verify against the server again if visible.
        expiryTimer = setTimeout(onDeadline, Math.ceil(remaining));
        resumeWindow();
        return;
      }
      expiryTimer = null;
      void closeSession(true);
    };
    expiryTimer = setTimeout(onDeadline, Math.ceil(Math.max(0, localDeadline - tick())));
    return true;
  }
  async function checkWindow(user, ticket) {
    if (windowState?.subject === user.id && tick() >= windowState.localDeadline) {
      void closeSession(true); return false;
    }
    const requestedAt = tick();
    const result = await client.rpc('unara_v1_session_window');
    if (!current(ticket)) return false;
    if (result?.error) {
      fail(ticket, 'No se pudo comprobar la vigencia de la sesión. No se mostrará información.');
      return false;
    }
    const dto = result?.data;
    const expiresAt = typeof dto?.expires_at === 'string' ? Date.parse(dto.expires_at) : NaN;
    const serverNow = typeof dto?.server_now === 'string' ? Date.parse(dto.server_now) : NaN;
    const validTimes = Number.isFinite(expiresAt) && Number.isFinite(serverNow);
    if (dto?.active === false && validTimes && serverNow >= expiresAt) {
      void closeSession(true); return false;
    }
    if (dto?.active !== true || !validTimes || expiresAt <= serverNow || expiresAt - serverNow > MAX_SESSION_MS) {
      fail(ticket, 'No se pudo comprobar la vigencia de la sesión. No se mostrará información.');
      return false;
    }
    // Bind the result to the still-current SDK subject; no JWT is decoded or stored.
    const session = await auth.getSession();
    if (!current(ticket)) return false;
    if (session.error || session.data?.session?.user?.id !== user.id ||
        !armWindow(user.id, expiresAt, serverNow, requestedAt)) {
      fail(ticket, 'La sesión cambió o no pudo verificarse. Vuelve a iniciar sesión.');
      return false;
    }
    if (tick() >= windowState.localDeadline) {
      void closeSession(true); return false;
    }
    return true;
  }
  async function review(ticket) {
    try {
      const session = await auth.getSession();
      if (!current(ticket)) return;
      if (session.error) return fail(ticket);
      if (!session.data?.session) {
        clearWindow();
        return emit({ status: 'signedout' }, ticket);
      }
      const result = await auth.getUser();
      if (!current(ticket)) return;
      if (result.error || !result.data?.user || result.data.user.is_anonymous === true
          || result.data.user.id !== session.data.session.user?.id) return fail(ticket);
      const metadata = result.data.user.user_metadata;
      const user = {
        id: result.data.user.id,
        email: result.data.user.email ?? '',
        firstName: typeof metadata?.first_name === 'string' ? metadata.first_name.slice(0, 80) : '',
        lastName: typeof metadata?.last_name === 'string' ? metadata.last_name.slice(0, 80) : ''
      };
      const assurance = await auth.mfa.getAuthenticatorAssuranceLevel();
      if (!current(ticket)) return;
      if (assurance.error) return fail(ticket);
      if (assurance.data?.currentLevel === 'aal2') {
        if (!await checkWindow(user, ticket) || !current(ticket)) return;
        return emit({ status: 'ready', user, sessionExpiresAt: new Date(windowState.expiresAt).toISOString() }, ticket);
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
  function resumeWindow() {
    if (disposed || !started || signingOut || closedByUser || !windowState || globalThis.document?.hidden) return;
    if (tick() >= windowState.localDeadline) return void closeSession(true);
    // A suspended tab may not have fired its timer. Hide first and re-check
    // the real server window before allowing another display or operation.
    const ticket = ++revision;
    emit({ status: 'loading' }, ticket);
    void review(ticket);
  }
  return {
    async start() {
      if (disposed || started) return;
      started = true;
      try {
        const result = auth.onAuthStateChange((event) => {
          if (disposed) return;
          if (event === 'SIGNED_OUT') {
            clearWindow();
            emit({ status: 'signedout', message: closeMessage }, ++revision);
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
        globalThis.document?.addEventListener?.('visibilitychange', resumeWindow);
        globalThis.addEventListener?.('pageshow', resumeWindow);
        globalThis.addEventListener?.('focus', resumeWindow);
        const ticket = ++revision;
        emit({ status: 'loading' }, ticket);
        await review(ticket);
      } catch {
        fail(revision);
      }
    },
    async signIn(email, password) {
      if (disposed || signingOut) return;
      // An explicit new password sign-in starts a new window, subject to server confirmation.
      closedByUser = false;
      closeMessage = '';
      clearWindow();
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
      await closeSession(false);
    },
    dispose() {
      disposed = true;
      ++revision;
      clearWindow();
      subscription?.unsubscribe();
      globalThis.document?.removeEventListener?.('visibilitychange', resumeWindow);
      globalThis.removeEventListener?.('pageshow', resumeWindow);
      globalThis.removeEventListener?.('focus', resumeWindow);
    }
  };
}

