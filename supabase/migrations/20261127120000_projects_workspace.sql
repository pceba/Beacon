-- Espacio de Proyectos estilo Notion + conectores MCP/Webhook
-- Idempotente y protegido por RLS (user_id = auth.uid()).

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  summary text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'done', 'archived')),
  accent text NOT NULL DEFAULT '#0E121A',
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'doc' CHECK (kind IN ('doc', 'task', 'link', 'intake')),
  title text NOT NULL,
  content text,
  url text,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'claude', 'webhook', 'github', 'notion', 'web')),
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'doing', 'done')),
  tags text[] NOT NULL DEFAULT '{}',
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projects_user_idx ON public.projects(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS project_items_user_proj_idx ON public.project_items(user_id, project_id, updated_at DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lifepp_owner ON public.projects;
CREATE POLICY lifepp_owner ON public.projects
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS lifepp_owner ON public.project_items;
CREATE POLICY lifepp_owner ON public.project_items
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Funciones MCP / Webhook para IAs y servicios externos

CREATE OR REPLACE FUNCTION public.mcp_list_projects(p_token text, p_status text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid;
  v_tz text;
BEGIN
  SELECT user_id, tz INTO v_user, v_tz FROM public._mcp_auth(p_token);
  IF v_user IS NULL THEN RAISE EXCEPTION 'invalid token'; END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'title', p.title,
          'summary', p.summary,
          'status', p.status,
          'pinned', p.pinned,
          'updated_at', p.updated_at,
          'items_count', (SELECT count(*) FROM public.project_items i WHERE i.project_id = p.id AND i.user_id = v_user)
        )
        ORDER BY p.pinned DESC, p.updated_at DESC
      )
      FROM public.projects p
      WHERE p.user_id = v_user
        AND (p_status IS NULL OR p.status = p_status)
    ),
    '[]'::jsonb
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.mcp_get_project(p_token text, p_project_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid;
  v_tz text;
  v_proj jsonb;
BEGIN
  SELECT user_id, tz INTO v_user, v_tz FROM public._mcp_auth(p_token);
  IF v_user IS NULL THEN RAISE EXCEPTION 'invalid token'; END IF;

  SELECT jsonb_build_object(
    'id', p.id,
    'title', p.title,
    'summary', p.summary,
    'status', p.status,
    'pinned', p.pinned,
    'updated_at', p.updated_at,
    'items', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', i.id,
            'kind', i.kind,
            'title', i.title,
            'content', i.content,
            'url', i.url,
            'source', i.source,
            'status', i.status,
            'tags', i.tags,
            'pinned', i.pinned,
            'updated_at', i.updated_at
          )
          ORDER BY i.pinned DESC, i.updated_at DESC
        )
        FROM public.project_items i
        WHERE i.project_id = p.id AND i.user_id = v_user
      ),
      '[]'::jsonb
    )
  )
  INTO v_proj
  FROM public.projects p
  WHERE p.id = p_project_id AND p.user_id = v_user;

  IF v_proj IS NULL THEN RAISE EXCEPTION 'project not found'; END IF;
  RETURN v_proj;
END;
$$;

CREATE OR REPLACE FUNCTION public.mcp_create_project(
  p_token text,
  p_title text,
  p_summary text DEFAULT NULL,
  p_status text DEFAULT 'active'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid;
  v_tz text;
  v_row public.projects%ROWTYPE;
BEGIN
  SELECT user_id, tz INTO v_user, v_tz FROM public._mcp_auth(p_token);
  IF v_user IS NULL THEN RAISE EXCEPTION 'invalid token'; END IF;
  IF p_title IS NULL OR char_length(trim(p_title)) = 0 OR char_length(p_title) > 120 THEN
    RAISE EXCEPTION 'invalid title';
  END IF;
  IF p_status NOT IN ('active', 'paused', 'done', 'archived') THEN
    RAISE EXCEPTION 'invalid status';
  END IF;

  INSERT INTO public.projects(user_id, title, summary, status)
  VALUES (v_user, trim(p_title), NULLIF(trim(COALESCE(p_summary, '')), ''), p_status)
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.mcp_add_project_item(
  p_token text,
  p_project_id uuid DEFAULT NULL,
  p_kind text DEFAULT 'intake',
  p_title text DEFAULT '',
  p_content text DEFAULT NULL,
  p_url text DEFAULT NULL,
  p_source text DEFAULT 'claude',
  p_tags text[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid;
  v_tz text;
  v_row public.project_items%ROWTYPE;
BEGIN
  SELECT user_id, tz INTO v_user, v_tz FROM public._mcp_auth(p_token);
  IF v_user IS NULL THEN RAISE EXCEPTION 'invalid token'; END IF;
  IF p_title IS NULL OR char_length(trim(p_title)) = 0 OR char_length(p_title) > 200 THEN
    RAISE EXCEPTION 'invalid title';
  END IF;
  IF p_kind NOT IN ('doc', 'task', 'link', 'intake') THEN
    RAISE EXCEPTION 'invalid kind';
  END IF;
  IF p_source NOT IN ('manual', 'claude', 'webhook', 'github', 'notion', 'web') THEN
    RAISE EXCEPTION 'invalid source';
  END IF;
  IF p_project_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.projects WHERE id = p_project_id AND user_id = v_user) THEN
      RAISE EXCEPTION 'project not found';
    END IF;
  END IF;

  INSERT INTO public.project_items(user_id, project_id, kind, title, content, url, source, tags)
  VALUES (
    v_user,
    p_project_id,
    p_kind,
    trim(p_title),
    NULLIF(trim(COALESCE(p_content, '')), ''),
    NULLIF(trim(COALESCE(p_url, '')), ''),
    p_source,
    COALESCE(p_tags, '{}')
  )
  RETURNING * INTO v_row;

  IF p_project_id IS NOT NULL THEN
    UPDATE public.projects SET updated_at = now() WHERE id = p_project_id AND user_id = v_user;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.mcp_list_projects(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mcp_list_projects(text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.mcp_get_project(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mcp_get_project(text, uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.mcp_create_project(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mcp_create_project(text, text, text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.mcp_add_project_item(text, uuid, text, text, text, text, text, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mcp_add_project_item(text, uuid, text, text, text, text, text, text[]) TO anon, authenticated;
