import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Estado salvo no Supabase (tabela app_shared_state) para que todos os usuários vejam
 * as mesmas alterações. O localStorage continua como cópia local (carregamento rápido
 * e funcionamento offline). Enquanto ninguém tiver salvo nada no banco, todos veem
 * o valor padrão (`defaults`); dados antigos que estavam só no navegador não são enviados.
 */
export function useSharedState<T>(
  key: string,
  initial: () => T,
  defaults: () => T,
  transform: (value: T) => T = (v) => v,
) {
  const [state, setState] = useState<T>(initial);
  const loaded = useRef(false);
  const lastSynced = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("app_shared_state")
        .select("value")
        .eq("key", key)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        console.warn(`Erro ao carregar "${key}" do Supabase:`, error);
        return; // não sobrescreve o banco se a leitura falhou
      }
      loaded.current = true;
      if (data) {
        const remote = transform(data.value as T);
        lastSynced.current = JSON.stringify(data.value);
        setState(remote);
      } else {
        // Nada salvo no banco ainda: todos começam do padrão
        const d = defaults();
        lastSynced.current = JSON.stringify(d);
        setState(d);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const json = JSON.stringify(state);
    localStorage.setItem(key, json);
    if (!loaded.current || json === lastSynced.current) return;
    lastSynced.current = json;
    save(key, state);
  }, [key, state]);

  return [state, setState] as const;
}

async function save(key: string, value: unknown) {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("app_shared_state")
    .upsert({ key, value, updated_at: new Date().toISOString(), updated_by: user?.id ?? null });
  if (error) console.warn(`Erro ao salvar "${key}" no Supabase:`, error);
}
