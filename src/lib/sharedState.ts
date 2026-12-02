import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Estado salvo no Supabase (tabela app_shared_state) para que todos os usuários vejam
 * as mesmas alterações. O localStorage continua como cópia local (carregamento rápido
 * e funcionamento offline). Se ainda não houver nada no banco, o que estiver salvo
 * no navegador é enviado na primeira vez (migração dos dados antigos).
 */
export function useSharedState<T>(
  key: string,
  initial: () => T,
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
      } else if (localStorage.getItem(key) !== null) {
        // Primeira vez: sobe os dados que estavam só neste navegador
        setState((s) => {
          save(key, s);
          lastSynced.current = JSON.stringify(s);
          return s;
        });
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
