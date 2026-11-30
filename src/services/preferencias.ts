/**
 * Preferências do usuário guardadas neste aparelho.
 *
 * Por enquanto só ficam salvas: o app ainda não envia notificações nem usa o
 * formato de hora ou o primeiro dia da semana em outras telas.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const CHAVE = 'revezo:preferencias';

export type DiaInicioSemana = 'domingo' | 'segunda';

export interface Preferencias {
  primeiroDiaSemana: DiaInicioSemana;
  formato24h: boolean;
  notificacoes: {
    ativas: boolean;
    lembreteDoDia: boolean;
    prazoChegando: boolean;
    resultadoSorteio: boolean;
    pedidosTroca: boolean;
    avisosMoradia: boolean;
  };
}

const PADRAO: Preferencias = {
  primeiroDiaSemana: 'segunda',
  formato24h: true,
  notificacoes: {
    ativas: true,
    lembreteDoDia: true,
    prazoChegando: true,
    resultadoSorteio: true,
    pedidosTroca: true,
    avisosMoradia: false,
  },
};

async function lerPreferencias(): Promise<Preferencias> {
  try {
    const salvo = await AsyncStorage.getItem(CHAVE);
    if (!salvo) return PADRAO;
    const dados = JSON.parse(salvo) as Partial<Preferencias>;
    // Mescla com o padrão para aceitar preferências novas que ainda não foram salvas
    return {
      ...PADRAO,
      ...dados,
      notificacoes: { ...PADRAO.notificacoes, ...dados.notificacoes },
    };
  } catch {
    return PADRAO;
  }
}

export function usePreferencias() {
  const [preferencias, setPreferencias] = useState<Preferencias>(PADRAO);

  useEffect(() => {
    let ativo = true;
    lerPreferencias().then((lidas) => {
      if (ativo) setPreferencias(lidas);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const atualizar = useCallback(
    (novas: Preferencias) => {
      setPreferencias(novas);
      AsyncStorage.setItem(CHAVE, JSON.stringify(novas)).catch(() => {
        // Se não salvar, a mudança vale só até o app fechar
      });
    },
    [],
  );

  return { preferencias, atualizar };
}
