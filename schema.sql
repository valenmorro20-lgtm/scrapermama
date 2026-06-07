-- ============================================================
--  SCRAPER MAMA — Estructura de la tabla en Supabase
--  Ejecutar este SQL en: Supabase Dashboard > SQL Editor
-- ============================================================

-- Crear la tabla principal de leads
CREATE TABLE IF NOT EXISTS public.leads (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  place_id      TEXT        UNIQUE NOT NULL,          -- ID único de Google Places
  name          TEXT        NOT NULL,                  -- Nombre del estudio
  address       TEXT,                                  -- Dirección completa
  phone         TEXT,                                  -- Teléfono (si existe)
  rating        NUMERIC(3,1),                          -- Calificación (ej: 4.5)
  reviews_count INTEGER,                               -- Cantidad de reseñas
  city          TEXT,                                  -- Ciudad donde se buscó
  lat           NUMERIC(12,8),                         -- Latitud
  lng           NUMERIC(12,8),                         -- Longitud
  has_website   BOOLEAN     DEFAULT FALSE,             -- Siempre FALSE (filtro)
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para mejorar rendimiento del dashboard
CREATE INDEX IF NOT EXISTS idx_leads_city        ON public.leads (city);
CREATE INDEX IF NOT EXISTS idx_leads_rating      ON public.leads (rating DESC);
CREATE INDEX IF NOT EXISTS idx_leads_created_at  ON public.leads (created_at DESC);

-- ============================================================
--  Row Level Security (RLS)
--  Habilitamos RLS y creamos una política que permite todo
--  al rol "anon" (usado por la ANON KEY de Supabase)
-- ============================================================
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- Política: permitir lectura pública
CREATE POLICY "Permitir lectura a anon"
  ON public.leads FOR SELECT
  TO anon
  USING (true);

-- Política: permitir inserción pública (el scraper usa la anon key)
CREATE POLICY "Permitir inserción a anon"
  ON public.leads FOR INSERT
  TO anon
  WITH CHECK (true);

-- Política: permitir borrado (para el botón "Limpiar" del dashboard)
CREATE POLICY "Permitir borrado a anon"
  ON public.leads FOR DELETE
  TO anon
  USING (true);

-- ============================================================
--  Realtime — habilitar para actualizaciones en vivo
--  (alternativa al Socket.IO si se quiere usar Supabase Realtime)
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.leads;
