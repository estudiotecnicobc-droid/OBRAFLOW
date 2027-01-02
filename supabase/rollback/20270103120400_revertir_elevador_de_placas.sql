DELETE FROM public.resources WHERE organization_id IS NULL AND code = 'OF-E-ELP';
DELETE FROM supabase_migrations.schema_migrations WHERE version = '20270103120400';
