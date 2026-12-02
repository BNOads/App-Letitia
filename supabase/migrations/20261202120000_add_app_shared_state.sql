-- Dados compartilhados entre todos os usuários do app
-- (produtos de Comissões, campanhas de e-mail e métricas de redes sociais do Marketing).
-- Antes esses dados ficavam salvos só no navegador de quem editava.
CREATE TABLE IF NOT EXISTS public.app_shared_state (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.app_shared_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Equipe acesso total" ON public.app_shared_state;
CREATE POLICY "Equipe acesso total" ON public.app_shared_state
  FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
