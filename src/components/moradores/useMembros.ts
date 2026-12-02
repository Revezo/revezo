import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { Membro, listarMembros } from '@/services/membros';

/**
 * Moradores da moradia, recarregados sempre que a tela volta a ficar visível.
 * `membros` é null enquanto a primeira carga não chega.
 */
export function useMembros(moradiaId: string | undefined) {
  const [membros, setMembros] = useState<Membro[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // Devolve a limpeza que descarta a resposta se a tela sair antes dela chegar
  const carregar = useCallback(() => {
    if (!moradiaId) return;
    let ativo = true;
    listarMembros(moradiaId)
      .then((lista) => {
        if (!ativo) return;
        setMembros(lista);
        setErro(null);
      })
      .catch(() => {
        if (ativo) setErro('Não foi possível carregar os moradores.');
      });
    return () => {
      ativo = false;
    };
  }, [moradiaId]);

  useFocusEffect(carregar);

  /** Busca de novo (ex.: depois de salvar uma mudança). */
  const recarregar = useCallback(() => {
    carregar();
  }, [carregar]);

  return { membros, erro, recarregar };
}
