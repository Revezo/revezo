/**
 * Notificações da Home (o sino no topo).
 *
 * Não há coleção própria: as notificações são montadas a partir do que já chega em
 * tempo real para o painel (propostas de troca recebidas, respostas às propostas
 * enviadas e tarefas da semana). O que
 * o morador já viu fica guardado neste aparelho, por moradia, para acender o ponto
 * do sino só quando houver novidade.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { Ciclo, InstanciaTarefa } from '@/types/ciclo';
import { DIAS_SEMANA } from '@/types/tarefa';
import { PropostaTroca } from '@/types/troca';

export type TipoNotificacao =
  | 'troca'
  | 'sorteio'
  | 'respostaAceita'
  | 'respostaRecusada'
  | 'respostaCancelada';

export interface Notificacao {
  id: string;
  tipo: TipoNotificacao;
  titulo: string;
  texto: string;
  data: Date;
  /** Nas de troca e de resposta: a proposta a que ela se refere. */
  trocaId?: string;
}

/** "Louça (ter. 02/12)": o dia diferencia ocorrências da mesma tarefa. */
function tarefaComDia(nome: string, dia: Date | null): string {
  if (!dia) return `"${nome}"`;
  const data = `${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`;
  return `"${nome}" (${DIAS_SEMANA[dia.getDay()].toLowerCase()}. ${data})`;
}

/** "Louça", "Louça e Banheiro", "Louça, Banheiro e mais 2". */
function resumirTarefas(nomes: string[]): string {
  if (nomes.length <= 2) return nomes.join(' e ');
  const resto = nomes.length - 2;
  return `${nomes[0]}, ${nomes[1]} e mais ${resto}`;
}

/**
 * Monta as notificações, da mais nova para a mais antiga:
 *  - uma por proposta de troca pendente recebida (anônima, como na aba Trocas);
 *  - uma por resposta a uma proposta que o morador enviou (aceita, recusada ou cancelada);
 *  - uma do sorteio da semana atual, com as tarefas que ficaram com o morador.
 */
export function montarNotificacoes(
  trocasRecebidas: PropostaTroca[],
  trocasRespondidas: PropostaTroca[],
  semana: Ciclo | null,
  tarefasDaSemana: InstanciaTarefa[],
): Notificacao[] {
  const lista: Notificacao[] = trocasRecebidas.map((troca) => ({
    id: `troca:${troca.id}`,
    tipo: 'troca',
    titulo: 'Pedido de troca',
    texto:
      `Alguém quer trocar ${tarefaComDia(troca.tarefaOrigemNome, troca.tarefaOrigemData)} ` +
      `pela sua tarefa ${tarefaComDia(troca.tarefaSolicitadaNome, troca.tarefaSolicitadaData)}.`,
    data: troca.criadaEm,
    trocaId: troca.id,
  }));

  trocasRespondidas.forEach((troca) => {
    if (!troca.respondidaEm) return;
    const oferecida = tarefaComDia(troca.tarefaOrigemNome, troca.tarefaOrigemData);
    const pedida = tarefaComDia(troca.tarefaSolicitadaNome, troca.tarefaSolicitadaData);
    const proposta = `Sua proposta de trocar ${oferecida} por ${pedida}`;
    const base = { id: `resposta:${troca.id}`, data: troca.respondidaEm, trocaId: troca.id };

    if (troca.status === 'aceita') {
      lista.push({
        ...base,
        tipo: 'respostaAceita',
        titulo: 'Troca aceita',
        texto: `${proposta} foi aceita. Agora ${pedida} é sua.`,
      });
    } else if (troca.status === 'recusada') {
      lista.push({
        ...base,
        tipo: 'respostaRecusada',
        titulo: 'Troca recusada',
        texto: `${proposta} foi recusada.${troca.motivoRecusa ? ` Motivo: ${troca.motivoRecusa}` : ''}`,
      });
    } else if (troca.status === 'cancelada') {
      // Quem finalizou a própria tarefa oferecida foi o próprio morador: não há o que avisar
      const finalizouAOferecida = tarefasDaSemana.some(
        (t) => t.id === troca.instanciaOrigemId && t.status !== 'pendente',
      );
      if (finalizouAOferecida) return;
      lista.push({
        ...base,
        tipo: 'respostaCancelada',
        titulo: 'Troca cancelada',
        texto: `${proposta} foi cancelada: a tarefa pedida foi finalizada antes da resposta.`,
      });
    }
  });

  if (semana) {
    const nomes = [...tarefasDaSemana]
      .sort((a, b) => (a.dataPrevista?.getTime() ?? 0) - (b.dataPrevista?.getTime() ?? 0))
      .map((t) => t.tarefaNome);
    const total = nomes.length;
    lista.push({
      id: `sorteio:${semana.id}`,
      tipo: 'sorteio',
      titulo: 'Sorteio da semana',
      texto:
        total === 0
          ? 'O sorteio saiu e nenhuma tarefa ficou com você nesta semana.'
          : `Você ficou com ${total === 1 ? '1 tarefa' : `${total} tarefas`}: ${resumirTarefas(nomes)}.`,
      // A semana pode ser gerada antes de começar; a notificação vale a partir do que vier depois
      data: new Date(Math.max(semana.geradoEm.getTime(), semana.inicioCiclo.getTime())),
    });
  }

  return lista.sort((a, b) => b.data.getTime() - a.data.getTime());
}

/** "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias" ou "12/03". */
export function tempoRelativo(data: Date, agora: Date): string {
  const minutos = Math.floor((agora.getTime() - data.getTime()) / 60000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias === 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return `${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}`;
}

const PREFIXO_CHAVE = 'revezo:notificacoes-vistas';

/**
 * Até quando o morador já viu as notificações desta moradia (neste aparelho).
 * `vistasAte` é null enquanto lê o que estava salvo; sem nada salvo, tudo conta como novo.
 */
export function useNotificacoesVistas(moradiaId: string | undefined, uid: string | undefined) {
  const chave = moradiaId && uid ? `${PREFIXO_CHAVE}:${moradiaId}:${uid}` : '';
  const [lido, setLido] = useState<{ chave: string; ate: number } | null>(null);

  useEffect(() => {
    if (!chave) return;
    let ativo = true;
    AsyncStorage.getItem(chave)
      .then((salvo) => {
        if (ativo) setLido({ chave, ate: Number(salvo) || 0 });
      })
      .catch(() => {
        if (ativo) setLido({ chave, ate: 0 });
      });
    return () => {
      ativo = false;
    };
  }, [chave]);

  const marcarComoVistas = useCallback(
    (ate: number) => {
      if (!chave) return;
      setLido({ chave, ate });
      AsyncStorage.setItem(chave, String(ate)).catch(() => {
        // Se não salvar, o ponto volta a aparecer na próxima vez que o app abrir
      });
    },
    [chave],
  );

  return { vistasAte: lido?.chave === chave ? lido.ate : null, marcarComoVistas };
}
