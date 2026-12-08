-- Domestik - schema completo para instalação NOVA
-- Idempotente: pode ser executado mais do que uma vez no SQL Editor do Supabase.
-- Para atualizar uma base de dados que já existe, use supabase_migration_roles.sql

-- Create clients table
CREATE TABLE IF NOT EXISTS domestik_clients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
  archived BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create services table
CREATE TABLE IF NOT EXISTS domestik_services (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  client_id UUID REFERENCES domestik_clients(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
  time_worked NUMERIC NOT NULL,
  hourly_rate NUMERIC NOT NULL,
  total NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create profiles table
-- email é guardado no signup para o painel de administração (auth.users não é legível)
CREATE TABLE IF NOT EXISTS domestik_profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  is_admin BOOLEAN DEFAULT FALSE,
  email TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
ALTER TABLE domestik_profiles ADD COLUMN IF NOT EXISTS email TEXT;

-- is_admin_user(): devolve TRUE se o utilizador autenticado atual for admin.
-- SECURITY DEFINER evita recursão entre policies que consultam esta função.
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

-- Function to handle new user registration
-- O primeiro utilizador da base de dados torna-se admin (numa instalação nova
-- a tabela está vazia); todos os restantes entram como "viewer" (somente
-- leitura) até um admin os promover no painel Users.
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

-- Trigger to call the function on signup
-- Note: We drop it first to avoid errors if the script is re-run
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Add Row Level Security (RLS)
ALTER TABLE domestik_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE domestik_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE domestik_services ENABLE ROW LEVEL SECURITY;

-- PROFILES POLICIES
-- Leitura: cada um vê o próprio perfil; admins veem todos (painel de gestão).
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

-- Escrita: só admins promovem/rebaixam OUTRAS contas (nunca a própria -
-- impede auto-promoção e o último admin de se remover a si mesmo).
DROP POLICY IF EXISTS "Admins can update other profiles" ON public.domestik_profiles;
CREATE POLICY "Admins can update other profiles"
ON public.domestik_profiles FOR UPDATE
TO authenticated
USING (public.is_admin_user() AND auth.uid() <> id)
WITH CHECK (public.is_admin_user() AND auth.uid() <> id);

-- CLIENTS POLICIES
-- Leitura: cada um vê os próprios registos; o admin (dono da instância, o
--   primeiro a registar-se) vê TODOS - é ele que gere o negócio.
-- Escrita (INSERT/UPDATE/DELETE): apenas admins, em qualquer registo.
DROP POLICY IF EXISTS "Allow all access" ON public.domestik_clients;
DROP POLICY IF EXISTS "Allow authenticated select on clients" ON public.domestik_clients;
DROP POLICY IF EXISTS "Allow admin all on clients" ON public.domestik_clients;
DROP POLICY IF EXISTS "Users can only access their own clients" ON public.domestik_clients;
-- Policies anteriores (mantidas os drops para o script ser idempotente)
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

-- SERVICES POLICIES (mesmo modelo dos clientes)
DROP POLICY IF EXISTS "Allow all access" ON public.domestik_services;
DROP POLICY IF EXISTS "Allow authenticated select on services" ON public.domestik_services;
DROP POLICY IF EXISTS "Allow admin all on services" ON public.domestik_services;
DROP POLICY IF EXISTS "Users can only access their own services" ON public.domestik_services;
-- Policies anteriores (mantidos os drops para o script ser idempotente)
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
