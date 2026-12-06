-- UNARA 1.5.26 reviewed team activation schema.
-- Baseline: da888c544d5c1ffdad0dac29a8f844116e3c0bdc plus live Edge v2.
-- Additive contracts: no alteration to legacy invitations, users or active grants.
-- Apply through the recorded Supabase migration; no invitations or user changes in this schema.
BEGIN;

CREATE TABLE unara_v1_internal.team_activation_intents (
 email text PRIMARY KEY CHECK(email=lower(btrim(email)) AND char_length(email)<=254
  AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 role text NOT NULL CHECK(role IN('admin','overview')),
 state text NOT NULL CHECK(state IN('approved','cancelled','applied')),
 revision integer NOT NULL CHECK(revision>0),
 base_access_revision integer NOT NULL CHECK(base_access_revision>=0),
 approved_by uuid NOT NULL REFERENCES auth.users(id),
 approved_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 applied_user_id uuid REFERENCES auth.users(id),
 applied_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 CHECK((state='applied')=(applied_user_id IS NOT NULL AND applied_at IS NOT NULL))
);
CREATE TABLE unara_v1_internal.team_activation_completions (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 source_request_id uuid REFERENCES unara_v1_internal.team_invites(request_id),
 session_id uuid NOT NULL,
 completed_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 last_verified_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
-- Only a service-side delivery adapter may record an official expiry snapshot.
-- No default duration: a send lease is not an invitation's expiration.
CREATE TABLE unara_v1_internal.team_activation_deliveries (
 request_id uuid PRIMARY KEY REFERENCES unara_v1_internal.team_invites(request_id),
 sent_at timestamptz NOT NULL,
 expires_at timestamptz NOT NULL CHECK(expires_at>sent_at),
 policy_reference text NOT NULL CHECK(char_length(policy_reference) BETWEEN 1 AND 200
  AND policy_reference !~ '[[:cntrl:]]'),
 recorded_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE TABLE unara_v1_internal.team_activation_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id uuid NOT NULL REFERENCES auth.users(id),
 email text NOT NULL,
 action text NOT NULL CHECK(action IN('intent_approved','intent_cancelled','intent_applied')),
 before_value jsonb,
 after_value jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE TABLE unara_v1_internal.team_activation_requests (
 actor_id uuid NOT NULL REFERENCES auth.users(id),
 request_id uuid NOT NULL,
 payload jsonb NOT NULL,
 response jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 PRIMARY KEY(actor_id,request_id)
);


-- Foreign-key lookups not already covered by the primary-key leading columns.
CREATE INDEX team_activation_intents_approved_by_idx
 ON unara_v1_internal.team_activation_intents(approved_by);
CREATE INDEX team_activation_intents_applied_user_id_idx
 ON unara_v1_internal.team_activation_intents(applied_user_id);
CREATE INDEX team_activation_completions_source_request_id_idx
 ON unara_v1_internal.team_activation_completions(source_request_id);
CREATE INDEX team_activation_audit_actor_id_idx
 ON unara_v1_internal.team_activation_audit(actor_id);
-- completions(user_id), deliveries(request_id) and requests(actor_id,request_id)
-- already have primary-key indexes covering their respective foreign keys.

ALTER TABLE unara_v1_internal.team_activation_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE unara_v1_internal.team_activation_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE unara_v1_internal.team_activation_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE unara_v1_internal.team_activation_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE unara_v1_internal.team_activation_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unara_v1_internal.team_activation_intents,
 unara_v1_internal.team_activation_completions,
 unara_v1_internal.team_activation_deliveries,
 unara_v1_internal.team_activation_audit,
 unara_v1_internal.team_activation_requests FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION unara_v1_internal.activation_email(p_email text) RETURNS text
 LANGUAGE plpgsql IMMUTABLE SET search_path='pg_catalog' AS $$
DECLARE e text:=lower(btrim(p_email));
BEGIN
 IF e IS NULL OR char_length(e)>254 OR e ~ '[[:cntrl:]]'
  OR e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
 THEN RAISE EXCEPTION 'Revisa el correo.' USING ERRCODE='22023'; END IF;
 RETURN e;
END $$;

CREATE FUNCTION unara_v1_internal.activation_account_ready(p_user_id uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='pg_catalog' AS $$
 SELECT EXISTS(
  SELECT 1 FROM auth.users u WHERE u.id=p_user_id
   AND u.email_confirmed_at IS NOT NULL AND NOT coalesce(u.is_anonymous,true)
   AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until<=statement_timestamp())
   AND coalesce(u.encrypted_password,'')<>''
   AND EXISTS(SELECT 1 FROM auth.mfa_factors f
    WHERE f.user_id=u.id AND f.factor_type='totp' AND f.status='verified')
 )
$$;


CREATE FUNCTION unara_v1_internal.activation_managed(p_user_id uuid,p_email text) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='pg_catalog' AS $$
 SELECT EXISTS(SELECT 1 FROM unara_v1_internal.team_invites v
  WHERE v.user_id=p_user_id OR v.email=p_email)
  OR EXISTS(SELECT 1 FROM unara_v1_internal.team_activation_intents i WHERE i.email=p_email)
$$;

CREATE FUNCTION unara_v1_internal.activation_lock_session(
 p_expected_actor uuid,p_expected_session uuid,p_admin boolean
) RETURNS timestamptz
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $$
DECLARE
 locked_user auth.users%ROWTYPE;locked_session auth.sessions%ROWTYPE;
 v_clock timestamptz;v_deadline timestamptz;v_token_end timestamptz;
BEGIN
 -- Caller must first acquire the shared advisory lock. Lock order is always
 -- advisory -> actor Auth user -> session -> factor -> optional Admin grant.
 IF p_expected_actor IS NULL OR p_expected_session IS NULL OR p_admin IS NULL
  OR unara_v1_internal.overview_actor() IS DISTINCT FROM p_expected_actor
  OR (auth.jwt()->>'session_id')::uuid IS DISTINCT FROM p_expected_session
  OR auth.jwt()->>'aal' IS DISTINCT FROM 'aal2'
 THEN RAISE EXCEPTION 'La sesión cambió. Inicia sesión de nuevo.' USING ERRCODE='42501'; END IF;
 SELECT * INTO locked_user FROM auth.users WHERE id=p_expected_actor FOR SHARE;
 IF NOT FOUND OR locked_user.email_confirmed_at IS NULL
  OR coalesce(locked_user.is_anonymous,true) OR locked_user.deleted_at IS NOT NULL
 THEN RAISE EXCEPTION 'La cuenta dejó de estar disponible.' USING ERRCODE='42501'; END IF;
 SELECT * INTO locked_session FROM auth.sessions
  WHERE id=p_expected_session AND user_id=p_expected_actor FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'La sesión dejó de estar vigente.' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM auth.mfa_factors
  WHERE user_id=p_expected_actor AND factor_type='totp' AND status='verified' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Verifica tu autenticador antes de continuar.' USING ERRCODE='42501'; END IF;
 v_clock:=clock_timestamp();
 IF locked_session.created_at IS NULL OR locked_session.created_at>v_clock
  OR (locked_user.banned_until IS NOT NULL AND locked_user.banned_until>v_clock)
  OR (CASE WHEN (auth.jwt()->>'exp') ~ '^[0-9]{1,12}$' THEN true ELSE false END) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'La sesión venció o la cuenta cambió.' USING ERRCODE='42501'; END IF;
 v_token_end:=to_timestamp((auth.jwt()->>'exp')::double precision);
 v_deadline:=least(locked_session.created_at+interval '12 hours',
  coalesce(locked_session.not_after,locked_session.created_at+interval '12 hours'),v_token_end);
 -- statement_timestamp does not advance while waiting for locks. Use the
 -- actual wall clock at the mutation boundary in addition to legacy helpers.
 IF clock_timestamp()>=v_deadline THEN
  RAISE EXCEPTION 'La sesión venció. Inicia sesión de nuevo.' USING ERRCODE='42501'; END IF;
 IF p_admin THEN
  PERFORM unara_v1_internal.require_admin();
  PERFORM 1 FROM public.unara_v1_admins WHERE user_id=p_expected_actor AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'La autorización Admin dejó de estar vigente.' USING ERRCODE='42501'; END IF;
 END IF;
 IF clock_timestamp()>=v_deadline THEN
  RAISE EXCEPTION 'La sesión venció. Inicia sesión de nuevo.' USING ERRCODE='42501'; END IF;
 RETURN v_deadline;
END $$;

CREATE FUNCTION unara_v1_internal.activation_row(p_email text) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='pg_catalog' AS $$
DECLARE
 e text:=unara_v1_internal.activation_email(p_email);
 u auth.users%ROWTYPE; i unara_v1_internal.team_activation_intents%ROWTYPE;
 v unara_v1_internal.team_invites%ROWTYPE;
 d unara_v1_internal.team_activation_deliveries%ROWTYPE;
 t jsonb; done boolean:=false; pwd boolean:=false; mfa boolean:=false;
 ready boolean:=false; effective boolean:=false; st text; reason text;
BEGIN
 IF (SELECT count(*) FROM auth.users WHERE lower(email)=e)>1 THEN RAISE EXCEPTION 'El correo requiere revisión de identidad.' USING ERRCODE='22023'; END IF;
 SELECT * INTO u FROM auth.users WHERE lower(email)=e ORDER BY id LIMIT 1;
 SELECT * INTO i FROM unara_v1_internal.team_activation_intents WHERE email=e;
 SELECT * INTO v FROM unara_v1_internal.team_invites WHERE email=e OR user_id=u.id
  ORDER BY (email=e) DESC,created_at DESC,request_id LIMIT 1;
 IF v.request_id IS NOT NULL THEN
  SELECT * INTO d FROM unara_v1_internal.team_activation_deliveries WHERE request_id=v.request_id;
 END IF;
 IF u.id IS NOT NULL THEN
  t:=unara_v1_internal.team_member_dto(u.id);
  pwd:=coalesce(u.encrypted_password,'')<>'';
  mfa:=EXISTS(SELECT 1 FROM auth.mfa_factors f WHERE f.user_id=u.id AND f.factor_type='totp' AND f.status='verified');
  done:=EXISTS(SELECT 1 FROM unara_v1_internal.team_activation_completions c WHERE c.user_id=u.id);
  ready:=unara_v1_internal.activation_account_ready(u.id);
  effective:=coalesce((t->>'active')::boolean,false);
 END IF;
 -- Status describes evidence. "confirmed" alone never means active.
 IF coalesce(t->>'account_status','') IN('blocked','client') THEN st:='error';reason:='account_unavailable';
 ELSIF effective AND ready AND (done OR NOT unara_v1_internal.activation_managed(u.id,e)) THEN st:='active';reason:=NULL;
 ELSIF v.state='needs_review' THEN st:='error';reason:='delivery_needs_review';
 ELSIF u.email_confirmed_at IS NULL AND d.expires_at IS NOT NULL AND d.expires_at<=statement_timestamp()
  THEN st:='expired';reason:='official_invitation_expired';
 ELSIF v.state='sent' AND NOT (done AND ready) THEN st:='invited';reason:='activation_incomplete';
 ELSE st:='pending';reason:=CASE WHEN done AND ready THEN 'awaiting_admin_access'
  WHEN i.state='cancelled' THEN 'intent_cancelled' ELSE 'invitation_not_sent' END; END IF;
 RETURN jsonb_build_object(
  'email',e,'user_id',u.id,'display_name',t->'display_name',
  'state',st,'reason',reason,
  'account_status',coalesce(t->>'account_status','missing'),
  'steps',jsonb_build_object('email_confirmed',u.email_confirmed_at IS NOT NULL,
   'password_ready',pwd,'mfa_ready',mfa,'completion_recorded',done),
  'access',jsonb_build_object('role',t->'role','active',effective,'revision',coalesce((t->>'revision')::integer,0)),
  'intent',CASE WHEN i.email IS NULL THEN NULL ELSE jsonb_build_object('role',i.role,'state',i.state,
   'revision',i.revision,'base_access_revision',i.base_access_revision,
   'approved_at',i.approved_at,'applied_at',i.applied_at) END,
  'invitation',CASE WHEN v.request_id IS NULL THEN NULL ELSE jsonb_build_object(
   'state',v.state,'invited_at',u.invited_at,'expires_at',d.expires_at,
   'expiry_verified',d.request_id IS NOT NULL,'error_code',v.error_code) END,
  'project_assignment_supported',false);
END $$;

CREATE FUNCTION unara_v1_internal.activation_list() RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='pg_catalog' AS $$
DECLARE actor uuid:=unara_v1_internal.settings_actor(); result jsonb;
BEGIN
 PERFORM unara_v1_internal.require_admin();
 WITH ids AS (
  SELECT user_id FROM public.unara_v1_admins
  UNION SELECT user_id FROM unara_v1_internal.overview_staff
  UNION SELECT user_id FROM unara_v1_internal.team_member_records
  UNION SELECT p.user_id FROM unara_reporting_data.profiles p
   JOIN unara_private.staff_eligibility f ON f.user_id=p.user_id
 ), emails AS (
  SELECT lower(u.email) AS email FROM ids JOIN auth.users u ON u.id=ids.user_id WHERE u.email IS NOT NULL
  UNION SELECT email FROM unara_v1_internal.team_invites
  UNION SELECT email FROM unara_v1_internal.team_activation_intents
 )
 SELECT coalesce(jsonb_agg(unara_v1_internal.activation_row(email) ORDER BY email),'[]'::jsonb)
 INTO result FROM emails;
 RETURN jsonb_build_object('schema_version',1,'rows',result,'roles',jsonb_build_array('overview','admin'),
  'project_assignment_supported',false,'server_now',statement_timestamp());
END $$;

CREATE FUNCTION unara_v1_internal.activation_request_status(p_request_id uuid) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='pg_catalog' AS $$
DECLARE
 actor uuid:=unara_v1_internal.settings_actor();
 receipt unara_v1_internal.team_activation_requests%ROWTYPE;
 e text;operation text;v_clock timestamptz:=clock_timestamp();
BEGIN
 PERFORM unara_v1_internal.require_admin();
 IF p_request_id IS NULL THEN RAISE EXCEPTION 'Falta la referencia de la solicitud.' USING ERRCODE='22023'; END IF;
 -- A read-only check uses the current actor and live session without acquiring
 -- the mutation/advisory or Auth row locks, and cannot observe uncommitted receipts.
 IF NOT EXISTS(SELECT 1 FROM auth.sessions se
  WHERE se.id=(auth.jwt()->>'session_id')::uuid AND se.user_id=actor
   AND se.created_at IS NOT NULL AND se.created_at<=v_clock
   AND v_clock<least(se.created_at+interval '12 hours',coalesce(se.not_after,se.created_at+interval '12 hours')))
  OR (CASE WHEN (auth.jwt()->>'exp') ~ '^[0-9]{1,12}$'
   THEN (auth.jwt()->>'exp')::bigint>extract(epoch FROM v_clock) ELSE false END) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'La sesión venció. Inicia sesión de nuevo.' USING ERRCODE='42501'; END IF;
 SELECT * INTO receipt FROM unara_v1_internal.team_activation_requests
  WHERE actor_id=actor AND request_id=p_request_id;
 IF NOT FOUND THEN RETURN jsonb_build_object('schema_version',1,'found',false,
  'email',NULL,'action',NULL,'current',NULL); END IF;
 e:=unara_v1_internal.activation_email(receipt.payload->>'email');
 operation:=receipt.payload->>'action';
 IF operation IS NULL OR operation NOT IN('intent_set','intent_apply') THEN
  RAISE EXCEPTION 'La referencia requiere revisión.' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('schema_version',1,'found',true,'email',e,
  'action',operation,'current',unara_v1_internal.activation_row(e));
END $$;

CREATE FUNCTION unara_v1_internal.activation_intent_set(
 p_request_id uuid,p_email text,p_role text,p_approved boolean,p_expected_revision integer
) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $$
DECLARE
 actor uuid:=unara_v1_internal.settings_actor();sid uuid:=(auth.jwt()->>'session_id')::uuid;e text:=unara_v1_internal.activation_email(p_email);
 old unara_v1_internal.team_activation_intents%ROWTYPE;
 receipt unara_v1_internal.team_activation_requests%ROWTYPE;
 u auth.users%ROWTYPE; t jsonb; before_value jsonb; result jsonb; payload jsonb;
BEGIN
 PERFORM unara_v1_internal.require_admin();
 IF p_request_id IS NULL OR p_role IS NULL OR p_role NOT IN('overview','admin')
  OR p_approved IS NULL OR p_expected_revision IS NULL OR p_expected_revision<0 OR p_expected_revision>=2147483647
 THEN RAISE EXCEPTION 'Revisa la decisión de acceso.' USING ERRCODE='22023'; END IF;
 payload:=jsonb_build_object('action','intent_set','email',e,'role',p_role,'approved',p_approved,'expected_revision',p_expected_revision);
 PERFORM pg_advisory_xact_lock(1979650132,1514);
 PERFORM unara_v1_internal.activation_lock_session(actor,sid,true);
 SELECT * INTO receipt FROM unara_v1_internal.team_activation_requests
  WHERE actor_id=actor AND request_id=p_request_id;
 IF FOUND THEN
  IF receipt.payload<>payload THEN RAISE EXCEPTION 'La solicitud cambió.' USING ERRCODE='40001'; END IF;
  RETURN receipt.response;
 END IF;
 IF (SELECT count(*) FROM auth.users WHERE lower(email)=e)>1 THEN RAISE EXCEPTION 'El correo requiere revisión de identidad.' USING ERRCODE='22023'; END IF;
 SELECT * INTO u FROM auth.users WHERE lower(email)=e ORDER BY id LIMIT 1 FOR SHARE;
 IF u.id=actor THEN RAISE EXCEPTION 'No puedes aprobar tus propios permisos.' USING ERRCODE='42501'; END IF;
 IF u.id IS NOT NULL THEN
  t:=unara_v1_internal.team_member_dto(u.id);
  IF t->>'account_status' IN('client','blocked') OR coalesce((t->>'active')::boolean,false)
   THEN RAISE EXCEPTION 'Administra el acceso de esta cuenta desde su fila vigente.' USING ERRCODE='22023'; END IF;
 END IF;
 SELECT * INTO old FROM unara_v1_internal.team_activation_intents WHERE email=e FOR UPDATE;
 IF coalesce(old.revision,0)<>p_expected_revision OR old.state='applied'
  THEN RAISE EXCEPTION 'La decisión cambió. Actualiza antes de continuar.' USING ERRCODE='40001'; END IF;
 before_value:=CASE WHEN old.email IS NULL THEN NULL ELSE to_jsonb(old) END;
 PERFORM unara_v1_internal.activation_lock_session(actor,sid,true);
 INSERT INTO unara_v1_internal.team_activation_intents(email,role,state,revision,base_access_revision,approved_by)
 VALUES(e,p_role,CASE WHEN p_approved THEN 'approved' ELSE 'cancelled' END,1,coalesce((t->>'revision')::integer,0),actor)
 ON CONFLICT(email) DO UPDATE SET role=EXCLUDED.role,state=EXCLUDED.state,
  revision=team_activation_intents.revision+1,base_access_revision=EXCLUDED.base_access_revision,
  approved_by=actor,approved_at=statement_timestamp(),updated_at=statement_timestamp();
 result:=unara_v1_internal.activation_row(e);
 INSERT INTO unara_v1_internal.team_activation_audit(actor_id,email,action,before_value,after_value)
 VALUES(actor,e,CASE WHEN p_approved THEN 'intent_approved' ELSE 'intent_cancelled' END,before_value,result->'intent');
 INSERT INTO unara_v1_internal.team_activation_requests(actor_id,request_id,payload,response)
 VALUES(actor,p_request_id,payload,result);
 RETURN result;
END $$;

CREATE FUNCTION unara_v1_internal.activation_complete() RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $$
DECLARE
 actor uuid:=unara_v1_internal.overview_actor();e text;verified_email text;source uuid;
 sid uuid:=(auth.jwt()->>'session_id')::uuid;t jsonb;
BEGIN
 IF auth.jwt()->>'aal' IS DISTINCT FROM 'aal2' OR NOT unara_v1_internal.activation_account_ready(actor)
 THEN RAISE EXCEPTION 'Completa tu contraseña y autenticador antes de continuar.' USING ERRCODE='42501'; END IF;
 SELECT lower(email) INTO e FROM auth.users WHERE id=actor;
 -- No Auth row lock is held while waiting for the shared portal mutation lock.
 PERFORM pg_advisory_xact_lock(1979650132,1514);
 PERFORM unara_v1_internal.activation_lock_session(actor,sid,false);
 SELECT lower(email) INTO verified_email FROM auth.users WHERE id=actor FOR SHARE;
 IF verified_email IS DISTINCT FROM e OR NOT unara_v1_internal.activation_account_ready(actor) THEN
  RAISE EXCEPTION 'La identidad o preparación de la cuenta cambió.' USING ERRCODE='42501'; END IF;
 t:=unara_v1_internal.team_member_dto(actor);
 IF t->>'account_status' IN('client','blocked') THEN
  RAISE EXCEPTION 'La cuenta requiere revisión de acceso.' USING ERRCODE='42501'; END IF;
 -- An uncertain send never becomes valid merely because an intent exists.
 IF EXISTS(SELECT 1 FROM unara_v1_internal.team_invites
  WHERE (email=e OR user_id=actor) AND state<>'sent') THEN
  RAISE EXCEPTION 'La invitación requiere revisión antes de finalizar.' USING ERRCODE='42501'; END IF;
 SELECT request_id INTO source FROM unara_v1_internal.team_invites
  WHERE email=e AND user_id=actor AND state='sent';
 IF NOT unara_v1_internal.activation_managed(actor,e)
  AND coalesce((t->>'active')::boolean,false) THEN
  -- Only truly unmanaged historical active staff use this read-only path.
  t:=unara_v1_internal.activation_row(e);
  RETURN jsonb_build_object('schema_version',1,'email',e,'state',t->'state',
   'steps',t->'steps','access_active',true,'message','Tu acceso está activo.');
 END IF;
 IF source IS NULL AND NOT EXISTS(SELECT 1 FROM unara_v1_internal.team_activation_intents
  WHERE email=e AND state='approved') THEN
  RAISE EXCEPTION 'No hay un alta autorizada para esta cuenta.' USING ERRCODE='42501'; END IF;
 -- Revalidate at the write boundary too; the helper holds the real Auth
 -- user/session/factor rows and checks clock_timestamp, not a pre-lock snapshot.
 PERFORM unara_v1_internal.activation_lock_session(actor,sid,false);
 IF NOT unara_v1_internal.activation_account_ready(actor) THEN
  RAISE EXCEPTION 'Completa tu contraseña y autenticador antes de continuar.' USING ERRCODE='42501'; END IF;
 INSERT INTO unara_v1_internal.team_activation_completions(user_id,source_request_id,session_id)
 VALUES(actor,source,sid)
 ON CONFLICT(user_id) DO NOTHING;
 -- Completion never changes a role, grant, client membership or project assignment.
 t:=unara_v1_internal.activation_row(e);
 RETURN jsonb_build_object('schema_version',1,'email',e,'state',t->'state',
  'steps',t->'steps','access_active',(t->'access'->>'active')::boolean,
  'message',CASE WHEN t->>'state'='active' THEN 'Tu acceso está activo.'
   ELSE 'Tu alta está terminada. Un administrador debe habilitar tu acceso.' END);
END $$;

CREATE FUNCTION unara_v1_internal.activation_intent_apply(
 p_request_id uuid,p_email text,p_expected_revision integer
) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $$
DECLARE
 actor uuid:=unara_v1_internal.settings_actor();sid uuid:=(auth.jwt()->>'session_id')::uuid;e text:=unara_v1_internal.activation_email(p_email);
 i unara_v1_internal.team_activation_intents%ROWTYPE;
 receipt unara_v1_internal.team_activation_requests%ROWTYPE;
 target uuid;payload jsonb;result jsonb;before_value jsonb;ack jsonb;
BEGIN
 PERFORM unara_v1_internal.require_admin();
 IF p_request_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision<1 OR p_expected_revision>=2147483647
 THEN RAISE EXCEPTION 'Revisa la solicitud de activación.' USING ERRCODE='22023'; END IF;
 payload:=jsonb_build_object('action','intent_apply','email',e,'expected_revision',p_expected_revision);
 PERFORM pg_advisory_xact_lock(1979650132,1514);
 PERFORM unara_v1_internal.activation_lock_session(actor,sid,true);
 SELECT * INTO receipt FROM unara_v1_internal.team_activation_requests WHERE actor_id=actor AND request_id=p_request_id;
 IF FOUND THEN
  IF receipt.payload<>payload THEN RAISE EXCEPTION 'La solicitud cambió.' USING ERRCODE='40001'; END IF;
  RETURN receipt.response;
 END IF;
 SELECT * INTO i FROM unara_v1_internal.team_activation_intents WHERE email=e FOR UPDATE;
 IF i.email IS NULL OR i.revision<>p_expected_revision OR i.state<>'approved'
 THEN RAISE EXCEPTION 'La decisión cambió. Actualiza antes de continuar.' USING ERRCODE='40001'; END IF;
 IF (SELECT count(*) FROM auth.users WHERE lower(email)=e)>1 THEN RAISE EXCEPTION 'El correo requiere revisión de identidad.' USING ERRCODE='22023'; END IF;
 SELECT id INTO target FROM auth.users WHERE lower(email)=e ORDER BY id LIMIT 1 FOR SHARE;
 IF target IS NULL OR target=actor OR NOT unara_v1_internal.activation_account_ready(target)
  OR NOT EXISTS(SELECT 1 FROM unara_v1_internal.team_activation_completions WHERE user_id=target)
 THEN RAISE EXCEPTION 'La persona debe terminar primero contraseña y MFA.' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.unara_v1_admins a JOIN auth.users u ON u.id=a.user_id
  WHERE a.user_id=i.approved_by AND a.active AND u.email_confirmed_at IS NOT NULL
   AND NOT coalesce(u.is_anonymous,true) AND u.deleted_at IS NULL
   AND (u.banned_until IS NULL OR u.banned_until<=statement_timestamp()))
 THEN RAISE EXCEPTION 'La aprobación original dejó de estar vigente.' USING ERRCODE='42501'; END IF;
 before_value:=to_jsonb(i);
 -- Existing server authority owns role validation, revision conflict handling,
 -- inactive tombstones and team_access_audit. No direct grant-table writes here.
 PERFORM 1 FROM auth.mfa_factors WHERE user_id=target AND factor_type='totp' AND status='verified' FOR SHARE;
 IF NOT FOUND OR NOT unara_v1_internal.activation_account_ready(target) THEN
  RAISE EXCEPTION 'La persona debe terminar primero contraseña y MFA.' USING ERRCODE='42501'; END IF;
 PERFORM unara_v1_internal.activation_lock_session(actor,sid,true);
 ack:=unara_v1_internal.team_set(target,i.role,true,i.base_access_revision);
 -- A lock inside the existing authority must not commit a grant after expiry.
 PERFORM unara_v1_internal.activation_lock_session(actor,sid,true);
 UPDATE unara_v1_internal.team_activation_intents SET state='applied',applied_user_id=target,
  applied_at=statement_timestamp(),updated_at=statement_timestamp(),revision=revision+1 WHERE email=e;
 result:=unara_v1_internal.activation_row(e);
 IF result->>'state'<>'active' OR ack->>'role'<>i.role OR (ack->>'active')::boolean IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'No se pudo confirmar la activación.' USING ERRCODE='40001'; END IF;
 INSERT INTO unara_v1_internal.team_activation_audit(actor_id,email,action,before_value,after_value)
 VALUES(actor,e,'intent_applied',before_value,result->'intent');
 INSERT INTO unara_v1_internal.team_activation_requests(actor_id,request_id,payload,response)
 VALUES(actor,p_request_id,payload,result);
 RETURN result;
END $$;

CREATE FUNCTION unara_v1_settings_server.activation_delivery_record(
 p_request_id uuid,p_sent_at timestamptz,p_expires_at timestamptz,p_policy_reference text
) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $$
DECLARE r unara_v1_internal.team_invites%ROWTYPE;prior unara_v1_internal.team_activation_deliveries%ROWTYPE;
BEGIN
 IF p_request_id IS NULL OR p_sent_at IS NULL OR p_expires_at IS NULL OR p_expires_at<=p_sent_at
  OR p_policy_reference IS NULL OR char_length(p_policy_reference) NOT BETWEEN 1 AND 200
  OR p_policy_reference ~ '[[:cntrl:]]'
 THEN RAISE EXCEPTION 'Faltan metadatos oficiales de expiración.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(1979650132,1514);
 SELECT * INTO r FROM unara_v1_internal.team_invites WHERE request_id=p_request_id FOR SHARE;
 IF r.state IS DISTINCT FROM 'sent' OR NOT EXISTS(SELECT 1 FROM auth.users u
  WHERE u.id=r.user_id AND lower(u.email)=r.email AND u.confirmation_sent_at=p_sent_at AND u.invited_at IS NOT NULL)
 THEN RAISE EXCEPTION 'No corresponde a una invitación confirmada.' USING ERRCODE='22023'; END IF;
 SELECT * INTO prior FROM unara_v1_internal.team_activation_deliveries WHERE request_id=p_request_id;
 IF FOUND THEN
  IF prior.sent_at<>p_sent_at OR prior.expires_at<>p_expires_at OR prior.policy_reference<>p_policy_reference
   THEN RAISE EXCEPTION 'Los metadatos oficiales ya están registrados.' USING ERRCODE='40001'; END IF;
  RETURN;
 END IF;
 INSERT INTO unara_v1_internal.team_activation_deliveries(request_id,sent_at,expires_at,policy_reference)
 VALUES(p_request_id,p_sent_at,p_expires_at,p_policy_reference);
END $$;


-- Preserve the legacy API and behavior for accounts outside managed activation.
-- Managed invitations/intents cannot bypass completion through the old UI/RPC.
CREATE OR REPLACE FUNCTION unara_v1_internal.team_set(
 p_user_id uuid,p_role text,p_active boolean,p_expected_revision integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $$
DECLARE actor uuid:=unara_v1_internal.settings_actor();
 r unara_v1_internal.team_member_records%ROWTYPE;b jsonb;d jsonb;e text;
BEGIN
 PERFORM unara_v1_internal.require_admin();
 IF p_user_id IS NULL OR p_user_id=actor THEN RAISE EXCEPTION 'No puedes modificar tus propios permisos.' USING ERRCODE='42501';END IF;
 IF p_role IS NULL OR p_role NOT IN('admin','overview') OR p_active IS NULL OR p_expected_revision IS NULL OR p_expected_revision<0 OR p_expected_revision>=2147483647 THEN RAISE EXCEPTION 'Revisa el rol y la revisión de acceso.' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(1979650132,1514);
 PERFORM unara_v1_internal.require_admin();
 SELECT lower(email) INTO e FROM auth.users WHERE id=p_user_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'La cuenta no está disponible.' USING ERRCODE='22023';END IF;
 SELECT * INTO r FROM unara_v1_internal.team_member_records WHERE user_id=p_user_id FOR UPDATE;
 IF coalesce(r.revision,0)<>p_expected_revision THEN RAISE EXCEPTION 'El acceso cambió. Actualiza antes de continuar.' USING ERRCODE='40001';END IF;
 b:=unara_v1_internal.team_member_dto(p_user_id);
 IF b->>'account_status'<>'confirmed' THEN RAISE EXCEPTION 'La cuenta requiere revisión antes de cambiar su acceso.' USING ERRCODE='22023';END IF;
 IF p_active AND unara_v1_internal.activation_managed(p_user_id,e) AND (
  NOT unara_v1_internal.activation_account_ready(p_user_id)
  OR NOT EXISTS(SELECT 1 FROM unara_v1_internal.team_activation_completions WHERE user_id=p_user_id)
 ) THEN RAISE EXCEPTION 'La persona debe terminar primero contraseña y MFA.' USING ERRCODE='42501';END IF;
 IF r.user_id IS NOT NULL AND r.role=p_role AND r.active=p_active THEN RETURN b;END IF;
 INSERT INTO unara_v1_internal.overview_staff(user_id,active) VALUES(p_user_id,p_role='overview' AND p_active)
 ON CONFLICT(user_id) DO UPDATE SET active=EXCLUDED.active;
 IF p_role='admin' OR EXISTS(SELECT 1 FROM public.unara_v1_admins WHERE user_id=p_user_id) THEN
  INSERT INTO public.unara_v1_admins(user_id,active) VALUES(p_user_id,p_role='admin' AND p_active)
  ON CONFLICT(user_id) DO UPDATE SET active=EXCLUDED.active;
 END IF;
 INSERT INTO unara_v1_internal.team_member_records(user_id,role,active,revision,updated_by)
 VALUES(p_user_id,p_role,p_active,1,actor)
 ON CONFLICT(user_id) DO UPDATE SET role=EXCLUDED.role,active=EXCLUDED.active,revision=team_member_records.revision+1,updated_by=actor,updated_at=statement_timestamp();
 d:=unara_v1_internal.team_member_dto(p_user_id);
 INSERT INTO unara_v1_internal.team_access_audit(actor_id,user_id,before_value,after_value) VALUES(actor,p_user_id,b,d);
 RETURN d;
END $$;

CREATE FUNCTION public.unara_v1_team_activation_list() RETURNS jsonb
 LANGUAGE sql STABLE SET search_path='pg_catalog'
 AS $$SELECT unara_v1_internal.activation_list()$$;
CREATE FUNCTION public.unara_v1_team_activation_request_status(p_request_id uuid) RETURNS jsonb
 LANGUAGE sql STABLE SET search_path='pg_catalog'
 AS $$SELECT unara_v1_internal.activation_request_status(p_request_id)$$;
CREATE FUNCTION public.unara_v1_team_activation_intent_set(
 p_request_id uuid,p_email text,p_role text,p_approved boolean,p_expected_revision integer
) RETURNS jsonb LANGUAGE sql SET search_path='pg_catalog'
 AS $$SELECT unara_v1_internal.activation_intent_set(p_request_id,p_email,p_role,p_approved,p_expected_revision)$$;
CREATE FUNCTION public.unara_v1_team_activation_complete() RETURNS jsonb
 LANGUAGE sql SET search_path='pg_catalog'
 AS $$SELECT unara_v1_internal.activation_complete()$$;
CREATE FUNCTION public.unara_v1_team_activation_intent_apply(
 p_request_id uuid,p_email text,p_expected_revision integer
) RETURNS jsonb LANGUAGE sql SET search_path='pg_catalog'
 AS $$SELECT unara_v1_internal.activation_intent_apply(p_request_id,p_email,p_expected_revision)$$;
CREATE FUNCTION public.unara_v1_team_activation_delivery_record(
 p_request_id uuid,p_sent_at timestamptz,p_expires_at timestamptz,p_policy_reference text
) RETURNS void LANGUAGE sql SET search_path='pg_catalog'
 AS $$SELECT unara_v1_settings_server.activation_delivery_record(p_request_id,p_sent_at,p_expires_at,p_policy_reference)$$;

REVOKE ALL ON FUNCTION unara_v1_internal.activation_email(text),
 unara_v1_internal.activation_account_ready(uuid),unara_v1_internal.activation_managed(uuid,text),
 unara_v1_internal.activation_lock_session(uuid,uuid,boolean),unara_v1_internal.activation_row(text),
 unara_v1_internal.activation_list(),
 unara_v1_internal.activation_request_status(uuid),
 unara_v1_internal.activation_intent_set(uuid,text,text,boolean,integer),
 unara_v1_internal.activation_complete(),
 unara_v1_internal.activation_intent_apply(uuid,text,integer),
 unara_v1_settings_server.activation_delivery_record(uuid,timestamptz,timestamptz,text)
 FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.unara_v1_team_activation_list(),
 public.unara_v1_team_activation_request_status(uuid),
 public.unara_v1_team_activation_intent_set(uuid,text,text,boolean,integer),
 public.unara_v1_team_activation_complete(),
 public.unara_v1_team_activation_intent_apply(uuid,text,integer),
 public.unara_v1_team_activation_delivery_record(uuid,timestamptz,timestamptz,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA unara_v1_internal TO authenticated;
GRANT EXECUTE ON FUNCTION unara_v1_internal.activation_list(),
 unara_v1_internal.activation_request_status(uuid),
 unara_v1_internal.activation_intent_set(uuid,text,text,boolean,integer),
 unara_v1_internal.activation_complete(),
 unara_v1_internal.activation_intent_apply(uuid,text,integer)
 TO authenticated;
GRANT EXECUTE ON FUNCTION public.unara_v1_team_activation_list(),
 public.unara_v1_team_activation_request_status(uuid),
 public.unara_v1_team_activation_intent_set(uuid,text,text,boolean,integer),
 public.unara_v1_team_activation_complete(),
 public.unara_v1_team_activation_intent_apply(uuid,text,integer)
 TO authenticated;
GRANT USAGE ON SCHEMA unara_v1_settings_server TO service_role;
GRANT EXECUTE ON FUNCTION unara_v1_settings_server.activation_delivery_record(uuid,timestamptz,timestamptz,text),
 public.unara_v1_team_activation_delivery_record(uuid,timestamptz,timestamptz,text)
 TO service_role;

-- No invitation dispatch, Auth mutation, public signup, membership migration,
-- backfill, company grant, project grant or change to existing active accounts.
COMMIT;
