CREATE OR REPLACE FUNCTION public.member_delete_group_check(p_user_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_root jsonb; v_members jsonb := '[]'; v_blockers jsonb := '[]'; v_check jsonb; v_b text; v_related jsonb := '{}'; v_r record; v_token text; v_users uuid[];
BEGIN
 v_root := public.member_delete_check(p_user_id);
 IF NOT COALESCE((v_root->>'found')::boolean,false) THEN RETURN v_root; END IF;
 WITH RECURSIVE tree AS (
 SELECT id,user_id,member_code,sponsor_id,placement_parent_id FROM mlm_members WHERE user_id=p_user_id
 UNION
 SELECT m.id,m.user_id,m.member_code,m.sponsor_id,m.placement_parent_id FROM mlm_members m JOIN tree t ON m.sponsor_id=t.id OR m.placement_parent_id=t.id
 ) SELECT array_agg(DISTINCT user_id), md5(COALESCE(string_agg(concat_ws(':',id,user_id,member_code,sponsor_id,placement_parent_id),'|' ORDER BY id),p_user_id::text)) INTO v_users,v_token FROM tree;
 v_users := COALESCE(v_users,ARRAY[p_user_id]);
 FOR v_r IN SELECT unnest(v_users) AS user_id ORDER BY 1 LOOP
  v_check := public.member_delete_check(v_r.user_id);
  v_members := v_members || jsonb_build_array(jsonb_build_object('user_id',v_r.user_id,'member_code',v_check->>'member_code','full_name',v_check->>'full_name','status',v_check->>'status'));
  FOR v_b IN SELECT value FROM jsonb_array_elements_text(v_check->'blockers') LOOP
   IF v_b !~ '^[0-9]+ member\(s\) are (sponsored by this ID|placed directly under this ID in the team tree)$' THEN
    v_blockers := v_blockers || jsonb_build_array(COALESCE(v_check->>'member_code',v_r.user_id::text)||': '||v_b);
   END IF;
  END LOOP;
  FOR v_b IN SELECT key FROM jsonb_each(v_check->'related') LOOP
   v_related := jsonb_set(v_related,ARRAY[v_b],to_jsonb(COALESCE((v_related->>v_b)::bigint,0)+(v_check->'related'->>v_b)::bigint));
  END LOOP;
 END LOOP;
 RETURN v_root || jsonb_build_object('members',v_members,'member_count',cardinality(v_users),'group_token',v_token,'blockers',v_blockers,'related',v_related);
END; $$;
CREATE OR REPLACE FUNCTION public.purge_member_group(p_user_id uuid,p_admin_id uuid,p_confirm text,p_group_token text,p_reason text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_check jsonb; v_users uuid[]; v_t text; v_n bigint; v_removed jsonb := '{}';
BEGIN
 IF p_admin_id IS NULL OR NOT (public.has_role(p_admin_id,'admin') OR public.has_role(p_admin_id,'super_admin')) THEN RAISE EXCEPTION 'Admin access required'; END IF;
 LOCK TABLE public.mlm_members,public.profiles,public.user_roles,public.service_centers,public.epins IN SHARE ROW EXCLUSIVE MODE;
 FOREACH v_t IN ARRAY public.member_delete_tables() LOOP
  IF to_regclass('public.'||quote_ident(v_t)) IS NOT NULL THEN EXECUTE format('LOCK TABLE public.%I IN SHARE ROW EXCLUSIVE MODE',v_t); END IF;
 END LOOP;
 v_check := public.member_delete_group_check(p_user_id);
 IF NOT COALESCE((v_check->>'found')::boolean,false) THEN RAISE EXCEPTION 'Member not found'; END IF;
 IF p_group_token IS NULL OR p_group_token IS DISTINCT FROM v_check->>'group_token' THEN RAISE EXCEPTION 'The affected group changed. Search again and review all Member IDs'; END IF;
 SELECT array_agg((value->>'user_id')::uuid) INTO v_users FROM jsonb_array_elements(v_check->'members');
 IF p_admin_id=ANY(v_users) THEN RAISE EXCEPTION 'You cannot delete your own account or a group containing it'; END IF;
 IF jsonb_array_length(v_check->'blockers')>0 THEN RAISE EXCEPTION 'Deletion blocked: %',v_check->'blockers'; END IF;
 IF upper(regexp_replace(COALESCE(p_confirm,''),'\s','','g'))<>COALESCE(v_check->>'member_code','DELETE') THEN RAISE EXCEPTION 'The typed Member ID does not match'; END IF;
 FOREACH v_t IN ARRAY public.member_delete_tables() LOOP
  IF to_regclass('public.'||quote_ident(v_t)) IS NOT NULL THEN
   EXECUTE format('DELETE FROM public.%I WHERE user_id = ANY($1)',v_t) USING v_users;
   GET DIAGNOSTICS v_n=ROW_COUNT; IF v_n>0 THEN v_removed:=v_removed||jsonb_build_object(v_t,v_n); END IF;
  END IF;
 END LOOP;
 DELETE FROM public.mlm_members WHERE user_id=ANY(v_users); GET DIAGNOSTICS v_n=ROW_COUNT;
 v_removed:=v_removed||jsonb_build_object('mlm_members',v_n);
 DELETE FROM public.user_roles WHERE user_id=ANY(v_users);
 DELETE FROM public.profiles WHERE user_id=ANY(v_users); GET DIAGNOSTICS v_n=ROW_COUNT;
 v_removed:=v_removed||jsonb_build_object('profiles',v_n);
 INSERT INTO public.admin_activity_logs(admin_id,target_user_id,action,details) VALUES(p_admin_id,p_user_id,'permanent_delete_member_group',jsonb_build_object('member_code',v_check->>'member_code','members',v_check->'members','reason',p_reason,'removed',v_removed,'restorable',false));
 RETURN jsonb_build_object('ok',true,'members',v_check->'members','removed',v_removed,'member_code',v_check->>'member_code');
END; $$;
REVOKE ALL ON FUNCTION public.member_delete_group_check(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.purge_member_group(uuid,uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.member_delete_group_check(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_member_group(uuid,uuid,text,text,text) TO service_role;