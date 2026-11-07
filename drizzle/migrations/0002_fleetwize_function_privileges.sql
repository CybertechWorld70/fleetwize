-- Access helpers are used inside policies, so signed-in users need EXECUTE; nobody signed-out does.
REVOKE ALL ON FUNCTION public.is_active_user(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_system_admin(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.facility_role_of(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_facility_access(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_facility_role(uuid, uuid, public.facility_role[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_view_user(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_user(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_system_admin(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.facility_role_of(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_facility_access(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_facility_role(uuid, uuid, public.facility_role[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_view_user(uuid, uuid) TO authenticated, service_role;

-- Trigger-only functions: never callable directly.
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_profile_fields() FROM PUBLIC, anon, authenticated;
