-- Revierte 20261205100100_admin_panel_rpc.sql (el panel /admin deja de mostrar datos).
drop function if exists public.admin_overview();
drop function if exists public.admin_list_users();
drop function if exists public.admin_list_organizations();
drop function if exists public.admin_health();
drop function if exists public.admin_catalog_activity(date);
