// The browser deadline is a courtesy; the server/RLS must enforce each request.
// The verified SDK session_id distinguishes continuity from a new login. It
// never grants access or establishes the absolute server-issued 12-hour window.
const MAX_SESSION_MS = 12 * 60 * 60 * 1000;
const EXPIRED_MESSAGE = 'Tu sesión finalizó después de 12 horas. Inicia sesión nuevamente.';
const REVIEW_TIMEOUT_MS = 30_000;
const CONTINUITY_TIMEOUT_MS = 10_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createAuth(client, onState) {
  const auth = client.auth;
  const tick = () => globalThis.performance?.now?.() ?? Date.now();
  let revision = 0, disposed = false, started = false, signingOut = false, closedByUser = false, subscription;
  let actionInProgress = null, reviewing = null, reviewingHint = null;
  let scheduledReview = null, scheduledHint = null;
  let windowState = null, expiryTimer = null, closeMessage = '';
  let state = { status: 'loading', user: null, factors: [], message: '' };
  const current = ticket => !disposed && ticket === revision;
  const emit = (next, ticket = revision) => {
    if (!current(ticket)) return;
    state = { status: next.status, user: null, factors: [], message: '', ...next };
    onState(state);
  };
  const fail = (ticket, message = 'No se pudo completar la operación. Inténtalo de nuevo.') =>
    emit({ status: 'error', message }, ticket);
  function cancelScheduledReview() {
    if (scheduledReview !== null) clearTimeout(scheduledReview);
    scheduledReview = null;
    scheduledHint = null;
  }
  function clearWindow() {
    if (expiryTimer !== null) clearTimeout(expiryTimer);
    expiryTimer = null;
    windowState = null;
  }
  async function closeSession(expired = false) {
    if (disposed || signingOut) return;
    signingOut = true;
    actionInProgress = null;
    closedByUser = true;
    closeMessage = expired ? EXPIRED_MESSAGE : '';
    cancelScheduledReview();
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
  async function verifiedSessionId(subject, ticket) {
    // SDK verifies the JWT signature; no raw token is read, decoded, or stored.
    const result = await auth.getClaims();
    if (!current(ticket)) return null;
    const claims = result?.data?.claims;
    if (result?.error || claims?.sub !== subject || claims?.aal !== 'aal2' ||
        typeof claims.session_id !== 'string' || !UUID.test(claims.session_id)) return null;
    return claims.session_id.toLowerCase();
  }
  function armWindow(subject, sessionId, expiresAt, serverNow, requestedAt) {
    const receivedAt = tick();
    // Deduct the entire request duration; never grant time in transit.
    const remaining = Math.max(0, expiresAt - serverNow - Math.max(0, receivedAt - requestedAt));
    let localDeadline = receivedAt + remaining;
    if (windowState?.sessionId === sessionId) {
      if (windowState.subject !== subject || expiresAt > windowState.expiresAt) return false;
      localDeadline = Math.min(localDeadline, windowState.localDeadline);
    }
    if (expiryTimer !== null) clearTimeout(expiryTimer);
    const held = { subject, sessionId, expiresAt, localDeadline };
    windowState = held;
    const onDeadline = () => {
      if (disposed || signingOut || closedByUser || windowState !== held) return;
      const left = held.localDeadline - tick();
      if (left > 0) {
        // A suspended monotonic clock may delay the timer; verify server window again.
        expiryTimer = setTimeout(onDeadline, Math.ceil(left));
        resumeWindow();
        return;
      }
      expiryTimer = null;
      void closeSession(true);
    };
    expiryTimer = setTimeout(onDeadline, Math.ceil(Math.max(0, localDeadline - tick())));
    return true;
  }
  async function checkWindow(user, sessionId, ticket) {
    if (windowState?.subject === user.id && windowState.sessionId === sessionId &&
        tick() >= windowState.localDeadline) {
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
    // Bind the response to the same still-current signed SDK session even if
    // the token rotated in transit. A different session is not a refresh.
    const session = await auth.getSession();
    if (!current(ticket)) return false;
    if (session.error || session.data?.session?.user?.id !== user.id ||
        await verifiedSessionId(user.id, ticket) !== sessionId) {
      if (current(ticket)) fail(ticket, 'La sesión cambió o no pudo verificarse. Vuelve a iniciar sesión.');
      return false;
    }
    if (!current(ticket)) return false;
    if (dto?.active === false && validTimes && serverNow >= expiresAt) {
      void closeSession(true); return false;
    }
    if (dto?.active !== true || !validTimes || expiresAt <= serverNow || expiresAt - serverNow > MAX_SESSION_MS ||
        !armWindow(user.id, sessionId, expiresAt, serverNow, requestedAt)) {
      fail(ticket, 'No se pudo comprobar la vigencia de la sesión. No se mostrará información.');
      return false;
    }
    if (tick() >= windowState.localDeadline) {
      void closeSession(true); return false;
    }
    return true;
  }
  async function reviewCore(ticket, prior, changed, expectedOwner) {
    if (!current(ticket)) return;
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
      if (result.error || !result.data?.user || result.data.user.is_anonymous === true ||
          result.data.user.id !== session.data.session.user?.id ||
          (expectedOwner !== null && result.data.user.id !== expectedOwner)) return fail(ticket);
      const metadata = result.data.user.user_metadata;
      const user = {
        id: result.data.user.id,
        email: result.data.user.email ?? '',
        firstName: typeof metadata?.first_name === 'string' ? metadata.first_name.slice(0, 80) : '',
        lastName: typeof metadata?.last_name === 'string' ? metadata.last_name.slice(0, 80) : ''
      };
      const assurance = await auth.mfa.getAuthenticatorAssuranceLevel();
      if (!current(ticket)) return;
      if (assurance.error || !['aal1', 'aal2'].includes(assurance.data?.currentLevel)) return fail(ticket);
      const listed = await auth.mfa.listFactors();
      if (!current(ticket)) return;
      if (listed.error || !Array.isArray(listed.data?.totp)) return fail(ticket);
      const factors = listed.data.totp.filter(factor => factor.status === 'verified').map(factor => ({
        id: factor.id, friendly_name: factor.friendly_name || 'Aplicación autenticadora'
      }));
      // A cached AAL2 token is not enough after removal of its verified factor.
      if (assurance.data.currentLevel !== 'aal2' || factors.length === 0) {
        return emit({ status: 'needs_mfa', user, factors, message: factors.length
          ? 'Ingresa el código de tu aplicación autenticadora.'
          : 'Configura el segundo factor fuera de esta aplicación para continuar.' }, ticket);
      }
      const sessionId = await verifiedSessionId(user.id, ticket);
      if (!current(ticket)) return;
      if (!sessionId) return fail(ticket, 'La sesión cambió o no pudo verificarse. Vuelve a iniciar sesión.');
      const same = prior?.subject === user.id && prior.sessionId === sessionId;
      // In a soft review, a different signed identity or session must clear
      // every old-context draft and controller even if the UID is unchanged.
      if (prior && !same) {
        changed = true;
        emit({ status: 'loading', sessionChanged: true }, ticket);
      }
      if (!await checkWindow(user, sessionId, ticket) || !current(ticket)) return;
      return emit({
        status: 'ready', user, sessionExpiresAt: new Date(windowState.expiresAt).toISOString(),
        ...(same && !changed ? { revalidated: true } : changed ? { sessionChanged: true } : {})
      }, ticket);
    } catch {
      fail(ticket);
    }
  }
  async function review(ticket, prior = null, changed = false, hint = null, expectedOwner = null) {
    if (!current(ticket)) return;
    reviewing = ticket;
    reviewingHint = hint;
    let timer;
    try {
      await Promise.race([reviewCore(ticket, prior, changed, expectedOwner), new Promise(resolve => {
        timer = setTimeout(() => {
          if (current(ticket)) {
            fail(++revision, 'No se pudo verificar la sesión a tiempo. Vuelve a iniciar sesión.');
          }
          resolve();
        }, REVIEW_TIMEOUT_MS);
      })]);
    } finally {
      clearTimeout(timer);
      if (reviewing === ticket) {
        reviewing = null;
        reviewingHint = null;
      }
    }
  }
  function requestReview(hard = false, hint = null, alreadyCleared = false) {
    if (disposed || !started || signingOut || closedByUser) return;
    if (actionInProgress) {
      if (!hard || actionInProgress.pendingHard === hint) return;
      // Invalidate the old explicit action immediately; its own network call
      // is never replayed. Verify the fresh SDK session once that call settles.
      actionInProgress.pendingHard = hint;
      cancelScheduledReview();
      emit({ status: 'loading', sessionChanged: true }, ++revision);
      return;
    }
    if (!hard && (scheduledReview !== null || reviewing === revision)) return;
    // Repeated sign-in notifications for one different identity must not
    // repeatedly invalidate that identity's own ongoing verification.
    if (hard && ((scheduledReview !== null && scheduledHint === hint) ||
        (reviewing === revision && reviewingHint === hint && reviewingHint !== null))) return;
    cancelScheduledReview();
    // A strong identity-change hint invalidates prior reads immediately.
    // A benign event waits until its own mask callback to advance revision.
    const queuedRevision = hard && !alreadyCleared ? ++revision : revision;
    const prior = !hard && state.status === 'ready' && windowState &&
      state.user?.id === windowState.subject ? windowState : null;
    scheduledHint = hard ? hint : null;
    // Clear a different identity's protected DOM immediately. This callback
    // only publishes state; all SDK work remains deferred outside Auth's lock.
    if (hard && !alreadyCleared) emit({ status: 'loading', sessionChanged: true }, queuedRevision);
    // Always defer SDK-triggered work outside its synchronous Auth callback.
    scheduledReview = setTimeout(() => {
      scheduledReview = null;
      scheduledHint = null;
      if (!current(queuedRevision) || signingOut || closedByUser) return;
      const ticket = hard ? queuedRevision : ++revision;
      if (prior) {
        emit({ status: 'ready', user: state.user,
          sessionExpiresAt: new Date(prior.expiresAt).toISOString(), revalidating: true }, ticket);
      } else if (!hard) {
        emit({ status: 'loading' }, ticket);
      }
      void review(ticket, prior, hard, hard ? hint : null);
    }, 0);
  }
  function resumeWindow() {
    if (disposed || !started || signingOut || closedByUser || !windowState ||
        globalThis.document?.hidden) return;
    if (tick() >= windowState.localDeadline) return void closeSession(true);
    if (state.status === 'ready' || state.status === 'error') requestReview();
  }
  async function awaitAction(promise) {
    let timer;
    try {
      return await Promise.race([promise, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Tiempo de espera agotado.')), REVIEW_TIMEOUT_MS);
      })]);
    } finally {
      clearTimeout(timer);
    }
  }
  function finishAction(action) {
    if (actionInProgress !== action) return;
    actionInProgress = null;
    if (action.pendingHard !== null) requestReview(true, action.pendingHard, true);
  }
  return {
    async start() {
      if (disposed || started) return;
      started = true;
      try {
        const result = auth.onAuthStateChange((event, session) => {
          if (disposed) return;
          if (event === 'SIGNED_OUT') {
            actionInProgress = null;
            cancelScheduledReview();
            clearWindow();
            emit({ status: 'signedout', message: closeMessage }, ++revision);
            return;
          }
          // Initial restore and explicit password/MFA calls already own their
          // ordinary events, but a different identity interrupts even an action.
          if (signingOut || closedByUser || event === 'INITIAL_SESSION') return;
          const owner = actionInProgress?.owner ?? state.user?.id ?? windowState?.subject;
          const hinted = session?.user?.id;
          const hintedEmail = typeof session?.user?.email === 'string'
            ? session.user.email.trim().toLowerCase() : '';
          const hard = Boolean(owner && hinted && hinted !== owner) ||
            Boolean(actionInProgress?.email && hintedEmail && hintedEmail !== actionInProgress.email) ||
            event === 'PASSWORD_RECOVERY';
          if (actionInProgress && !hard) return;
          if (event === 'TOKEN_REFRESHED' && state.status === 'needs_mfa' && !hard) return;
          requestReview(hard, hard ? (hinted || event) : null);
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
      if (disposed || signingOut || actionInProgress) return;
      const action = { owner: null, email: email.trim().toLowerCase(), pendingHard: null };
      actionInProgress = action;
      // An explicit new password sign-in starts a new window, subject to
      // actual server checks, never to a refreshed token or stored deadline.
      closedByUser = false;
      closeMessage = '';
      cancelScheduledReview();
      clearWindow();
      const ticket = ++revision;
      emit({ status: 'loading', sessionChanged: true }, ticket);
      try {
        const result = await awaitAction(auth.signInWithPassword({ email: email.trim(), password }));
        if (!current(ticket)) return;
        if (result.error || !result.data?.user?.id) return fail(ticket);
        action.owner = result.data.user.id;
        await review(ticket, null, true, null, action.owner);
      } catch {
        fail(ticket);
      } finally {
        finishAction(action);
      }
    },
    async verify(factorId, code) {
      if (disposed || signingOut || actionInProgress) return;
      if (state.status !== 'needs_mfa' || !state.factors.some(factor => factor.id === factorId)) return;
      if (!/^\d{6}$/.test(code)) return emit({ ...state, message: 'Introduce seis dígitos.' });
      const pending = state;
      const action = { owner: pending.user.id, email: null, pendingHard: null };
      actionInProgress = action;
      cancelScheduledReview();
      const ticket = ++revision;
      emit({ status: 'loading' }, ticket);
      try {
        const result = await awaitAction(auth.mfa.challengeAndVerify({ factorId, code }));
        if (!current(ticket)) return;
        if (result.error) return emit({ ...pending, message: 'No se pudo confirmar el código. Inténtalo nuevamente.' }, ticket);
        await review(ticket, null, false, null, action.owner);
      } catch {
        fail(ticket);
      } finally {
        finishAction(action);
      }
    },
    // The host separately verifies actual role/data access under its privacy
    // mask. This is a final continuity check, not another grant or deadline.
    async confirmContinuity() {
      const held = windowState, ticket = revision;
      // Let an already queued mask callback own the next host generation.
      if (scheduledReview !== null) {
        await new Promise(resolve => setTimeout(resolve, 0));
        return false;
      }
      if (!held || disposed || signingOut || closedByUser || state.status !== 'ready' ||
          state.revalidating || state.user?.id !== held.subject || tick() >= held.localDeadline) return false;
      let timer;
      try {
        const sessionId = await Promise.race([verifiedSessionId(held.subject, ticket), new Promise(resolve => {
          timer = setTimeout(() => resolve(null), CONTINUITY_TIMEOUT_MS);
        })]);
        if (scheduledReview !== null) {
          await new Promise(resolve => setTimeout(resolve, 0));
          return false;
        }
        return current(ticket) && windowState === held && state.status === 'ready' && !state.revalidating &&
          sessionId === held.sessionId && tick() < held.localDeadline;
      } catch {
        return false;
      } finally {
        clearTimeout(timer);
      }
    },
    async signOut() {
      await closeSession(false);
    },
    dispose() {
      disposed = true;
      ++revision;
      cancelScheduledReview();
      clearWindow();
      subscription?.unsubscribe();
      globalThis.document?.removeEventListener?.('visibilitychange', resumeWindow);
      globalThis.removeEventListener?.('pageshow', resumeWindow);
      globalThis.removeEventListener?.('focus', resumeWindow);
    }
  };
}
