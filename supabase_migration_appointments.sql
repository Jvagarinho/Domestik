-- Domestik - MIGRAÇÃO: agendamento de compromissos (domestik_appointments)
-- Para base de dados EXISTENTE (a que já tem utilizadores registados).
-- Idempotente: pode ser executada mais do que uma vez no SQL Editor do Supabase.
--
-- Regras de acesso (a RLS é a fronteira real, não o frontend):
--   - admin    -> vê, cria, edita e apaga TODOS os compromissos da instância
--   - cliente  -> vê/cria/edita/apaga apenas os seus, e só para o cliente
--                 que lhe está associado; NUNCA pode marcar "confirmed"
--   - viewer sem cliente associado -> não vê nem cria nada

-- 1) Tabela
CREATE TABLE IF NOT EXISTS public.domestik_appointments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  time TEXT CHECK (time IS NULL OR time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  client_id UUID NOT NULL REFERENCES public.domestik_clients(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Colunas que possam faltar numa tabela criada por uma versão anterior
ALTER TABLE public.domestik_appointments ADD COLUMN IF NOT EXISTS date DATE;
ALTER TABLE public.domestik_appointments ADD COLUMN IF NOT EXISTS time TEXT;
ALTER TABLE public.domestik_appointments ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.domestik_appointments ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.domestik_appointments ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';
ALTER TABLE public.domestik_appointments ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.domestik_clients(id) ON DELETE CASCADE;
ALTER TABLE public.domestik_appointments ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid();
ALTER TABLE public.domestik_appointments ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 2) Restrições (os nomes são os que o Postgres gera na criação da tabela)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'domestik_appointments_time_check') THEN
    ALTER TABLE public.domestik_appointments
      ADD CONSTRAINT domestik_appointments_time_check
      CHECK (time IS NULL OR time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'domestik_appointments_title_check') THEN
    ALTER TABLE public.domestik_appointments
      ADD CONSTRAINT domestik_appointments_title_check
      CHECK (char_length(title) BETWEEN 2 AND 120);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'domestik_appointments_notes_check') THEN
    ALTER TABLE public.domestik_appointments
      ADD CONSTRAINT domestik_appointments_notes_check
      CHECK (notes IS NULL OR char_length(notes) <= 500);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'domestik_appointments_status_check') THEN
    ALTER TABLE public.domestik_appointments
      ADD CONSTRAINT domestik_appointments_status_check
      CHECK (status IN ('pending', 'confirmed', 'cancelled'));
  END IF;
END $$;

-- 3) RLS + políticas
ALTER TABLE public.domestik_appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all access" ON public.domestik_appointments;
DROP POLICY IF EXISTS "View own appointments, all as admin" ON public.domestik_appointments;
DROP POLICY IF EXISTS "Insert own appointments" ON public.domestik_appointments;
DROP POLICY IF EXISTS "Update own appointments" ON public.domestik_appointments;
DROP POLICY IF EXISTS "Delete own appointments" ON public.domestik_appointments;

-- Leitura: o admin vê todos; cada conta vê apenas os seus
CREATE POLICY "View own appointments, all as admin"
ON public.domestik_appointments FOR SELECT
TO authenticated
USING (public.is_admin_user() OR auth.uid() = user_id);

-- Escrita: o admin em qualquer registo; uma conta normal só nos próprios e
-- só para o cliente que lhe está associado
CREATE POLICY "Insert own appointments"
ON public.domestik_appointments FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin_user()
  OR (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.domestik_clients c
      WHERE c.id = client_id AND c.user_id = auth.uid()
    )
  )
);

CREATE POLICY "Update own appointments"
ON public.domestik_appointments FOR UPDATE
TO authenticated
USING (public.is_admin_user() OR auth.uid() = user_id)
WITH CHECK (
  public.is_admin_user()
  OR (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.domestik_clients c
      WHERE c.id = client_id AND c.user_id = auth.uid()
    )
  )
);

CREATE POLICY "Delete own appointments"
ON public.domestik_appointments FOR DELETE
TO authenticated
USING (public.is_admin_user() OR auth.uid() = user_id);

-- 4) Guarda de estado: só um admin pode passar um compromisso a "confirmed"
CREATE OR REPLACE FUNCTION public.appointment_confirm_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin_user() AND NEW.status = 'confirmed' THEN
    -- Edição de um compromisso já confirmado mantém o estado - só se bloqueia
    -- a TRANSIÇÃO para "confirmed"
    IF TG_OP = 'UPDATE' AND OLD.status = 'confirmed' THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'only admins can confirm appointments';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS appointment_confirm_guard ON public.domestik_appointments;
CREATE TRIGGER appointment_confirm_guard
  BEFORE INSERT OR UPDATE ON public.domestik_appointments
  FOR EACH ROW EXECUTE FUNCTION public.appointment_confirm_guard();

-- 5) Privilégios (a RLS continua a ser a fronteira real; anon não toca aqui)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.domestik_appointments TO authenticated;
REVOKE ALL ON public.domestik_appointments FROM anon;

-- 6) link_client_account(): passa a transferir também os compromissos do
--    cliente para a conta associada (idem ao que já fazia com os serviços)
CREATE OR REPLACE FUNCTION public.link_client_account(
    p_client_id UUID,
    p_account_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_caller UUID := auth.uid();
BEGIN
    IF v_caller IS NULL OR NOT public.is_admin_user() THEN
        RAISE EXCEPTION 'only admins can associate accounts';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.domestik_clients WHERE id = p_client_id) THEN
        RAISE EXCEPTION 'client not found';
    END IF;

    IF p_account_id IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_account_id) THEN
            RAISE EXCEPTION 'account not found';
        END IF;
        -- Uma conta (pessoa) corresponde a no máximo um cliente
        IF EXISTS (
            SELECT 1 FROM public.domestik_clients
            WHERE user_id = p_account_id AND id <> p_client_id
        ) THEN
            RAISE EXCEPTION 'account already associated with another client';
        END IF;
    END IF;

    -- Os serviços e compromissos do cliente seguem a conta (o admin
    -- continua a ver todos)
    UPDATE public.domestik_services
    SET user_id = COALESCE(p_account_id, v_caller)
    WHERE client_id = p_client_id;

    UPDATE public.domestik_appointments
    SET user_id = COALESCE(p_account_id, v_caller)
    WHERE client_id = p_client_id;

    UPDATE public.domestik_clients
    SET user_id = COALESCE(p_account_id, v_caller)
    WHERE id = p_client_id;
END;
$$;

REVOKE ALL ON FUNCTION public.link_client_account(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.link_client_account(UUID, UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.link_client_account(UUID, UUID) TO authenticated;
