BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='20s';
CREATE SCHEMA unara_v1_internal;
REVOKE ALL ON SCHEMA unara_v1_internal FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unara_v1_internal TO authenticated;
-- This new schema is not added to the Data API exposed-schema configuration.
-- New Admin-only process decisions. No customer/project/service rows are seeded.
CREATE TABLE unara_v1_internal.process_selections (
 project_id uuid NOT NULL REFERENCES public.unara_v1_projects(id) ON DELETE CASCADE,
 firm_key text NOT NULL CHECK(firm_key IN('vision_accounts','legalkey','northreach','amplify','umber','smartketing','casa_norte')),
 status text NOT NULL CHECK(status IN('undecided','contracted','active')),
 title text NOT NULL CHECK(char_length(btrim(title)) BETWEEN 1 AND 240),
 service_id uuid,
 revision integer NOT NULL DEFAULT 1 CHECK(revision>=1),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(project_id,firm_key),
 FOREIGN KEY(service_id,project_id) REFERENCES public.unara_v1_services(id,project_id),
 CHECK(status<>'active' OR service_id IS NOT NULL)
);
ALTER TABLE unara_v1_internal.process_selections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unara_v1_internal.process_selections FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON unara_v1_internal.process_selections TO authenticated;

CREATE POLICY unara_v1_process_selections_select_admin ON unara_v1_internal.process_selections FOR SELECT TO authenticated USING(
 (SELECT auth.uid()) IS NOT NULL AND (SELECT auth.jwt()->>'aal')='aal2'
 AND (SELECT auth.jwt()->>'is_anonymous')='false'
 AND EXISTS(SELECT 1 FROM public.unara_v1_admins a WHERE a.user_id=(SELECT auth.uid()) AND a.active=true)
);
CREATE POLICY unara_v1_process_selections_insert_admin ON unara_v1_internal.process_selections FOR INSERT TO authenticated WITH CHECK(
 (SELECT auth.uid()) IS NOT NULL AND (SELECT auth.jwt()->>'aal')='aal2'
 AND (SELECT auth.jwt()->>'is_anonymous')='false'
 AND EXISTS(SELECT 1 FROM public.unara_v1_admins a WHERE a.user_id=(SELECT auth.uid()) AND a.active=true)
);
CREATE POLICY unara_v1_process_selections_update_admin ON unara_v1_internal.process_selections FOR UPDATE TO authenticated USING(
 (SELECT auth.uid()) IS NOT NULL AND (SELECT auth.jwt()->>'aal')='aal2'
 AND (SELECT auth.jwt()->>'is_anonymous')='false'
 AND EXISTS(SELECT 1 FROM public.unara_v1_admins a WHERE a.user_id=(SELECT auth.uid()) AND a.active=true)
) WITH CHECK(
 (SELECT auth.uid()) IS NOT NULL AND (SELECT auth.jwt()->>'aal')='aal2'
 AND (SELECT auth.jwt()->>'is_anonymous')='false'
 AND EXISTS(SELECT 1 FROM public.unara_v1_admins a WHERE a.user_id=(SELECT auth.uid()) AND a.active=true)
);

-- One RPC call is one transaction; all changed decisions and service flags commit together.
-- SECURITY INVOKER retains ordinary RLS on projects, services and selections.
CREATE FUNCTION public.unara_v1_save_process_selections(p_project_id uuid,p_entries jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path=pg_catalog,public
AS $function$
DECLARE
 project_row public.unara_v1_projects%ROWTYPE;
 selection_row unara_v1_internal.process_selections%ROWTYPE;
 service_row public.unara_v1_services%ROWTYPE;
 entry jsonb;
 firm text;
 requested_status text;
 requested_title text;
 expected_revision integer;
 actual_service jsonb;
 chosen_service_id uuid;
 affected integer;
 expected_selection_revision integer;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR coalesce((SELECT auth.jwt()->>'aal'),'')<>'aal2'
 OR coalesce((SELECT auth.jwt()->>'is_anonymous'),'true')<>'false'
 OR NOT EXISTS(SELECT 1 FROM public.unara_v1_admins a WHERE a.user_id=(SELECT auth.uid()) AND a.active=true)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Se requiere administración y segundo factor.'; END IF;

 IF p_entries IS NULL OR jsonb_typeof(p_entries)<>'array' THEN
  RAISE EXCEPTION 'Selecciona los procesos que deseas guardar.';
 END IF;
 IF jsonb_array_length(p_entries)<1 OR jsonb_array_length(p_entries)>7 THEN
  RAISE EXCEPTION 'Selecciona entre uno y siete procesos.';
 END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_entries) j WHERE jsonb_typeof(j)<>'object') THEN
  RAISE EXCEPTION 'La selección de procesos no es válida.';
 END IF;
 IF (SELECT count(DISTINCT j->>'firm_key') FROM jsonb_array_elements(p_entries) j)<>jsonb_array_length(p_entries) THEN
  RAISE EXCEPTION 'Hay empresas duplicadas en la selección.';
 END IF;

 SELECT * INTO project_row FROM public.unara_v1_projects WHERE id=p_project_id FOR UPDATE;
 IF project_row.id IS NULL OR project_row.status IS DISTINCT FROM 'active' THEN
  RAISE EXCEPTION 'El proyecto ya no está disponible.';
 END IF;
 PERFORM s.id FROM public.unara_v1_services s WHERE s.project_id=p_project_id ORDER BY s.firm_key FOR UPDATE;

 FOR entry IN SELECT j FROM jsonb_array_elements(p_entries) j ORDER BY j->>'firm_key' LOOP
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(entry) k WHERE k NOT IN('firm_key','status','title','expected_revision','expected_service'))
  OR NOT(entry ?& ARRAY['firm_key','status','title','expected_revision','expected_service'])
  OR jsonb_typeof(entry->'firm_key')<>'string' OR jsonb_typeof(entry->'status')<>'string'
  OR jsonb_typeof(entry->'title')<>'string' OR jsonb_typeof(entry->'expected_revision')<>'number'
  THEN RAISE EXCEPTION 'Revisa los datos de cada proceso.'; END IF;
  firm=entry->>'firm_key';requested_status=entry->>'status';requested_title=btrim(entry->>'title');
  IF firm NOT IN('vision_accounts','legalkey','northreach','amplify','umber','smartketing','casa_norte')
  OR requested_status NOT IN('undecided','contracted','active') OR char_length(requested_title) NOT BETWEEN 1 AND 240
  OR (entry->>'expected_revision')::numeric NOT BETWEEN 0 AND 2147483647
  OR trunc((entry->>'expected_revision')::numeric)<>(entry->>'expected_revision')::numeric
  THEN RAISE EXCEPTION 'Revisa el estado y nombre de cada proceso.'; END IF;
  expected_revision=(entry->>'expected_revision')::integer;
  SELECT * INTO selection_row FROM unara_v1_internal.process_selections WHERE project_id=p_project_id AND firm_key=firm FOR UPDATE;
  IF coalesce(selection_row.revision,0)<>expected_revision THEN
   RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Los procesos cambiaron. Actualiza y revisa antes de guardar.';
  END IF;
  SELECT * INTO service_row FROM public.unara_v1_services WHERE project_id=p_project_id AND firm_key=firm FOR UPDATE;
  actual_service=CASE WHEN service_row.id IS NULL THEN 'null'::jsonb ELSE jsonb_build_object('id',service_row.id,'title',service_row.title,'active',service_row.active) END;
  IF entry->'expected_service' IS DISTINCT FROM actual_service THEN
   RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='El servicio cambió. Actualiza y revisa antes de guardar.';
  END IF;
  IF selection_row.service_id IS NOT NULL AND selection_row.service_id IS DISTINCT FROM service_row.id THEN
   RAISE EXCEPTION 'El vínculo del servicio requiere revisión.';
  END IF;
  IF firm='casa_norte' AND requested_status IN('contracted','active') AND project_row.disposition IS DISTINCT FROM 'retain' THEN
   RAISE EXCEPTION 'Casa Norte requiere conservar el inmueble antes de contratarlo o activarlo.';
  END IF;
  chosen_service_id=service_row.id;
  IF requested_status='active' THEN
   IF firm='northreach' AND coalesce(project_row.development_route,'') NOT IN('shovel_ready','from_scratch') THEN
    RAISE EXCEPTION 'Define la modalidad Northreach en los datos del proyecto antes de activarlo.';
   END IF;
   IF firm='casa_norte' AND project_row.disposition IS DISTINCT FROM 'retain' THEN
    RAISE EXCEPTION 'Casa Norte requiere conservar el inmueble antes de activarlo.';
   END IF;
   IF service_row.id IS NULL THEN
    chosen_service_id=gen_random_uuid();
    INSERT INTO public.unara_v1_services(id,project_id,firm_key,title,start_month,end_month,active)
    VALUES(chosen_service_id,p_project_id,firm,requested_title,
     CASE firm WHEN 'vision_accounts' THEN 0 WHEN 'northreach' THEN 1.5 ELSE NULL END,
     CASE firm WHEN 'vision_accounts' THEN 2 ELSE NULL END,true);
    GET DIAGNOSTICS affected=ROW_COUNT;
    IF affected<>1 THEN RAISE EXCEPTION 'No se pudo confirmar el servicio creado.'; END IF;
   ELSIF service_row.title IS DISTINCT FROM requested_title OR service_row.active IS DISTINCT FROM true THEN
    UPDATE public.unara_v1_services SET title=requested_title,active=true
    WHERE id=service_row.id AND project_id=p_project_id AND (title IS DISTINCT FROM requested_title OR active IS DISTINCT FROM true);
    GET DIAGNOSTICS affected=ROW_COUNT;
    IF affected<>1 THEN RAISE EXCEPTION 'El servicio cambió durante el guardado.'; END IF;
   END IF;
  ELSIF service_row.id IS NOT NULL AND (service_row.title IS DISTINCT FROM requested_title OR service_row.active IS DISTINCT FROM false) THEN
   UPDATE public.unara_v1_services SET title=requested_title,active=false
   WHERE id=service_row.id AND project_id=p_project_id AND (title IS DISTINCT FROM requested_title OR active IS DISTINCT FROM false);
   GET DIAGNOSTICS affected=ROW_COUNT;
   IF affected<>1 THEN RAISE EXCEPTION 'El servicio cambió durante el guardado.'; END IF;
  END IF;
  expected_selection_revision=coalesce(selection_row.revision,0);
  IF selection_row.project_id IS NULL THEN
   INSERT INTO unara_v1_internal.process_selections(project_id,firm_key,status,title,service_id)
   VALUES(p_project_id,firm,requested_status,requested_title,chosen_service_id);
   GET DIAGNOSTICS affected=ROW_COUNT;
   IF affected<>1 THEN RAISE EXCEPTION 'No se pudo confirmar la selección creada.'; END IF;
   expected_selection_revision=1;
  ELSIF selection_row.status IS DISTINCT FROM requested_status OR selection_row.title IS DISTINCT FROM requested_title OR selection_row.service_id IS DISTINCT FROM chosen_service_id THEN
   UPDATE unara_v1_internal.process_selections SET status=requested_status,title=requested_title,
    service_id=chosen_service_id,revision=revision+1,updated_at=now()
   WHERE project_id=p_project_id AND firm_key=firm
    AND (status IS DISTINCT FROM requested_status OR title IS DISTINCT FROM requested_title OR service_id IS DISTINCT FROM chosen_service_id);
   GET DIAGNOSTICS affected=ROW_COUNT;
   IF affected<>1 THEN RAISE EXCEPTION 'La selección cambió durante el guardado.'; END IF;
   expected_selection_revision=expected_selection_revision+1;
  END IF;
  SELECT * INTO selection_row FROM unara_v1_internal.process_selections WHERE project_id=p_project_id AND firm_key=firm;
  IF selection_row.status IS DISTINCT FROM requested_status OR selection_row.title IS DISTINCT FROM requested_title OR selection_row.service_id IS DISTINCT FROM chosen_service_id OR selection_row.revision IS DISTINCT FROM expected_selection_revision THEN
   RAISE EXCEPTION 'No se pudo confirmar la selección final.';
  END IF;
  IF chosen_service_id IS NOT NULL THEN
   SELECT * INTO service_row FROM public.unara_v1_services WHERE id=chosen_service_id AND project_id=p_project_id AND firm_key=firm;
   IF service_row.id IS NULL OR service_row.title IS DISTINCT FROM requested_title OR service_row.active IS DISTINCT FROM (requested_status='active') THEN
    RAISE EXCEPTION 'No se pudo confirmar el estado final del servicio.';
   END IF;
  ELSIF requested_status='active' THEN RAISE EXCEPTION 'Falta el servicio activo.'; END IF;
 END LOOP;
 RETURN jsonb_build_object('project_id',p_project_id,'selections',(
  SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.firm_key),'[]'::jsonb)
  FROM unara_v1_internal.process_selections s WHERE s.project_id=p_project_id
 ));
END;
$function$;
REVOKE ALL ON FUNCTION public.unara_v1_save_process_selections(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unara_v1_save_process_selections(uuid,jsonb) TO authenticated;

CREATE FUNCTION public.unara_v1_load_process_selections()
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path=pg_catalog,public
AS $read$
BEGIN
 IF (SELECT auth.uid()) IS NULL OR coalesce((SELECT auth.jwt()->>'aal'),'')<>'aal2'
 OR coalesce((SELECT auth.jwt()->>'is_anonymous'),'true')<>'false'
 OR NOT EXISTS(SELECT 1 FROM public.unara_v1_admins a WHERE a.user_id=(SELECT auth.uid()) AND a.active=true)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Se requiere administración y segundo factor.'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.project_id,s.firm_key),'[]'::jsonb) FROM unara_v1_internal.process_selections s);
END;
$read$;
REVOKE ALL ON FUNCTION public.unara_v1_load_process_selections() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unara_v1_load_process_selections() TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
