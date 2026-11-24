-- Run in Supabase SQL editor before deploying the patch. Existing study_data is unchanged.
BEGIN;
CREATE TABLE IF NOT EXISTS public.study_os_ai_daily (
  user_id uuid NOT NULL,
  day date NOT NULL,
  calls integer NOT NULL DEFAULT 0 CHECK (calls >= 0),
  PRIMARY KEY (user_id, day)
);
CREATE TABLE IF NOT EXISTS public.study_os_ai_total (
  day date PRIMARY KEY,
  calls integer NOT NULL DEFAULT 0 CHECK (calls >= 0)
);
ALTER TABLE public.study_os_ai_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_os_ai_total ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_os_ai_daily, public.study_os_ai_total FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.study_os_consume_ai()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  u uuid := auth.uid();
  d date := (now() AT TIME ZONE 'UTC')::date;
  n integer;
  total integer;
BEGIN
  IF u IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id=u AND email_confirmed_at IS NOT NULL AND NOT is_anonymous) THEN RETURN false; END IF;
  INSERT INTO public.study_os_ai_daily(user_id,day) VALUES(u,d) ON CONFLICT DO NOTHING;
  SELECT calls INTO n FROM public.study_os_ai_daily WHERE user_id=u AND day=d FOR UPDATE;
  IF n >= 10 THEN RETURN false; END IF;
  INSERT INTO public.study_os_ai_total(day) VALUES(d) ON CONFLICT DO NOTHING;
  SELECT calls INTO total FROM public.study_os_ai_total WHERE day=d FOR UPDATE;
  IF total >= 100 THEN RETURN false; END IF;
  UPDATE public.study_os_ai_daily SET calls=calls+1 WHERE user_id=u AND day=d;
  UPDATE public.study_os_ai_total SET calls=calls+1 WHERE day=d;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.study_os_consume_ai() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.study_os_consume_ai() TO authenticated;
COMMIT;
