-- Domestik - MIGRAÇÃO: roles reais (admin / viewer)
-- Para base de dados EXISTENTE (a que já tem utilizadores registados).
-- Idempotente: pode ser executada mais do que uma vez no SQL Editor do Supabase.

-- 1) email nos perfis: necessário ao painel de administração, porque a
--    tabela auth.users não é legível pelos utilizadores autenticados.
ALTER TABLE public.domestik_profiles ADD COLUMN IF NOT EXISTS email TEXT;

-- 2) Backfill dos utilizadores existentes.
--    Mantêm-se TODOS como admin (era o comportamento anterior desta app -
--    assim ninguém fica de fora). Contas novas passam a entrar como viewer.
--    Para rebaixar contas de teste, use o painel "Users" após a migração.
INSERT INTO public.domestik_profiles (id, is_admin, email)
SELECT u.id, TRUE, u.email
FROM auth.users u
ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;

-- 3) Função auxiliar: o utilizador autenticado atual é admin?
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT p.is_admin FROM public.domestik_profiles p WHERE p.id = auth.uid()),
    FALSE
  );
$$;

-- 4) Trigger de signup: primeiro utilizador = admin, restantes = viewer
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.domestik_profiles (id, is_admin, email)
  VALUES (
    new.id,
    NOT EXISTS (SELECT 1 FROM public.domestik_profiles),
    new.email
  )
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- 5) RLS
ALTER TABLE public.domestik_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.domestik_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.domestik_services ENABLE ROW LEVEL SECURITY;

-- PROFILES: leitura própria para todos + leitura total para admins;
-- escrita só em OUTRAS contas e só por admins.
DROP POLICY IF EXISTS "Users can view their own profile" ON public.domestik_profiles;
CREATE POLICY "Users can view their own profile"
ON public.domestik_profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.domestik_profiles;
CREATE POLICY "Admins can view all profiles"
ON public.domestik_profiles FOR SELECT
TO authenticated
USING (public.is_admin_user());

DROP POLICY IF EXISTS "Admins can update other profiles" ON public.domestik_profiles;
CREATE POLICY "Admins can update other profiles"
ON public.domestik_profiles FOR UPDATE
TO authenticated
USING (public.is_admin_user() AND auth.uid() <> id)
WITH CHECK (public.is_admin_user() AND auth.uid() <> id);

-- CLIENTS: cada um lê os seus; o admin (dono da instância) lê e escreve em todos.
DROP POLICY IF EXISTS "Allow all access" ON public.domestik_clients;
DROP POLICY IF EXISTS "Allow authenticated select on clients" ON public.domestik_clients;
DROP POLICY IF EXISTS "Allow admin all on clients" ON public.domestik_clients;
DROP POLICY IF EXISTS "Users can only access their own clients" ON public.domestik_clients;
-- Policies anteriores (mantidos os drops para a migração ser idempotente)
DROP POLICY IF EXISTS "Users can view their own clients" ON public.domestik_clients;
DROP POLICY IF EXISTS "Admins can insert their own clients" ON public.domestik_clients;
DROP POLICY IF EXISTS "Admins can update their own clients" ON public.domestik_clients;
DROP POLICY IF EXISTS "Admins can delete their own clients" ON public.domestik_clients;
DROP POLICY IF EXISTS "View own clients, all as admin" ON public.domestik_clients;
DROP POLICY IF EXISTS "Admins can insert any client" ON public.domestik_clients;
DROP POLICY IF EXISTS "Admins can update any client" ON public.domestik_clients;
DROP POLICY IF EXISTS "Admins can delete any client" ON public.domestik_clients;

CREATE POLICY "View own clients, all as admin"
ON public.domestik_clients FOR SELECT
TO authenticated
USING (public.is_admin_user() OR auth.uid() = user_id);

CREATE POLICY "Admins can insert any client"
ON public.domestik_clients FOR INSERT
TO authenticated
WITH CHECK (public.is_admin_user());

CREATE POLICY "Admins can update any client"
ON public.domestik_clients FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Admins can delete any client"
ON public.domestik_clients FOR DELETE
TO authenticated
USING (public.is_admin_user());

-- SERVICES: mesmo modelo dos clientes.
DROP POLICY IF EXISTS "Allow all access" ON public.domestik_services;
DROP POLICY IF EXISTS "Allow authenticated select on services" ON public.domestik_services;
DROP POLICY IF EXISTS "Allow admin all on services" ON public.domestik_services;
DROP POLICY IF EXISTS "Users can only access their own services" ON public.domestik_services;
DROP POLICY IF EXISTS "Users can view their own services" ON public.domestik_services;
DROP POLICY IF EXISTS "Admins can insert their own services" ON public.domestik_services;
DROP POLICY IF EXISTS "Admins can update their own services" ON public.domestik_services;
DROP POLICY IF EXISTS "Admins can delete their own services" ON public.domestik_services;
DROP POLICY IF EXISTS "View own services, all as admin" ON public.domestik_services;
DROP POLICY IF EXISTS "Admins can insert any service" ON public.domestik_services;
DROP POLICY IF EXISTS "Admins can update any service" ON public.domestik_services;
DROP POLICY IF EXISTS "Admins can delete any service" ON public.domestik_services;

CREATE POLICY "View own services, all as admin"
ON public.domestik_services FOR SELECT
TO authenticated
USING (public.is_admin_user() OR auth.uid() = user_id);

CREATE POLICY "Admins can insert any service"
ON public.domestik_services FOR INSERT
TO authenticated
WITH CHECK (public.is_admin_user());

CREATE POLICY "Admins can update any service"
ON public.domestik_services FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Admins can delete any service"
ON public.domestik_services FOR DELETE
TO authenticated
USING (public.is_admin_user());
