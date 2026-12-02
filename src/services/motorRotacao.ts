/**
 * Motor do sorteio semanal — lógica pura (sem Firebase), para dar para testar sozinha.
 *
 *  1. Expande cada tarefa nas ocorrências da semana (conforme a frequência).
 *  2. Calcula a carga de cada morador nas últimas 4 semanas (janela móvel).
 *  3. Distribui as ocorrências, da mais pesada para a mais leve, sempre para quem
 *     está com a menor carga naquele momento.
 */

import { MembroParaSorteio } from '../types/ciclo';
import { Tarefa } from '../types/tarefa';

/** Tamanho da janela móvel usada para equilibrar a carga. */
export const SEMANAS_NA_JANELA = 4;

// ---------------------------------------------------------------------------
// Ocorrências da semana
// ---------------------------------------------------------------------------

export interface Ocorrencia {
  tarefaId: string;
  tarefaNome: string;
  tarefaPeso: number;
  /** Dia em que a tarefa deve ser feita (00:00). */
  dataPrevista: Date;
  /** Fim do dia previsto (ou do último dia do prazo da tarefa); passou disso, está atrasada. */
  prazoFim: Date;
  descricao?: string;
}

export function fimDoDia(dia: Date): Date {
  return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 23, 59, 59, 999);
}

function ultimoDiaDoMes(dia: Date): number {
  return new Date(dia.getFullYear(), dia.getMonth() + 1, 0).getDate();
}

/** Quantas vezes a tarefa acontece neste dia. */
function vezesNoDia(tarefa: Tarefa, dia: Date): number {
  const { frequencia } = tarefa;
  switch (frequencia.tipo) {
    case 'diaria':
      return Math.max(1, frequencia.parametros.vezesPorDia);
    case 'semanal':
      return frequencia.parametros.diasSemana.includes(dia.getDay()) ? 1 : 0;
    case 'mensal': {
      // Dia 31 num mês de 30 dias cai no último dia do mês
      const alvo = Math.min(frequencia.parametros.diaDoMes, ultimoDiaDoMes(dia));
      return dia.getDate() === alvo ? 1 : 0;
    }
    default:
      return 0;
  }
}

export interface OpcoesOcorrencias {
  inicio: Date;
  fim: Date;
  /**
   * Momento que conta como "o sorteio" para a janela de antecedência das tarefas.
   * Na semana normal é o início dela; na primeira semana da moradia, a hora em que foi gerada.
   */
  momentoDoSorteio: Date;
  /** Não cria ocorrências de dias que já terminaram (primeira semana gerada no meio). */
  pularDiasPassados?: boolean;
  agora?: Date;
}

/** A tarefa entra neste sorteio? Respeita a janela mínima de antecedência desde o cadastro. */
export function tarefaElegivel(tarefa: Tarefa, momentoDoSorteio: Date): boolean {
  if (!tarefa.ativa || !tarefa.disponivelParaSorteio) return false;
  if (!tarefa.criadaEm) return true;
  const horas = tarefa.janelaAntecedenciaHoras ?? 0;
  return tarefa.criadaEm.getTime() + horas * 60 * 60 * 1000 <= momentoDoSorteio.getTime();
}

/** Todas as ocorrências das tarefas nos dias da semana [inicio, fim). */
export function gerarOcorrencias(tarefas: Tarefa[], opcoes: OpcoesOcorrencias): Ocorrencia[] {
  const { inicio, fim, momentoDoSorteio, pularDiasPassados = false, agora = new Date() } = opcoes;
  const elegiveis = tarefas.filter((t) => tarefaElegivel(t, momentoDoSorteio));
  const ocorrencias: Ocorrencia[] = [];
  // A semana acaba às 8h do dia de início da seguinte: esse dia já é da próxima semana
  const primeiroDiaDaProxima = new Date(fim.getFullYear(), fim.getMonth(), fim.getDate());
  // Nenhum prazo passa do último dia da semana
  const fimDoUltimoDia = fimDoDia(
    new Date(primeiroDiaDaProxima.getFullYear(), primeiroDiaDaProxima.getMonth(), primeiroDiaDaProxima.getDate() - 1),
  );

  for (
    let dia = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
    dia < primeiroDiaDaProxima;
    dia = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + 1)
  ) {
    if (pularDiasPassados && fimDoDia(dia) < agora) continue;

    for (const tarefa of elegiveis) {
      const vezes = vezesNoDia(tarefa, dia);
      for (let i = 0; i < vezes; i++) {
        // A tarefa é do dia dela: vence no fim desse dia. Com prazo próprio, ganha esses
        // dias a mais, sem passar do último dia da semana
        const diasAMais = tarefa.prazoConclusaoDias ?? 0;
        const limite = fimDoDia(new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + diasAMais));
        const prazoFim = limite < fimDoUltimoDia ? limite : fimDoUltimoDia;
        ocorrencias.push({
          tarefaId: tarefa.id,
          tarefaNome: tarefa.nome,
          tarefaPeso: tarefa.pesoDificuldade,
          dataPrevista: new Date(dia),
          prazoFim,
          descricao: tarefa.descricao,
        });
      }
    }
  }

  return ocorrencias;
}

/**
 * Ocorrências de uma tarefa recém-cadastrada nos dias que ainda faltam da semana em
 * andamento (de hoje em diante), para ela entrar já nesta semana. Com antecedência
 * mínima, só ficam os dias que terminam depois desse tempo.
 */
export function ocorrenciasNoRestoDaSemana(
  tarefa: Tarefa,
  inicio: Date,
  fim: Date,
  agora: Date = new Date(),
): Ocorrencia[] {
  // A antecedência é conferida aqui, dia a dia, e não pela data de cadastro
  const semAntecedencia: Tarefa = {
    ...tarefa,
    ativa: true,
    disponivelParaSorteio: true,
    criadaEm: null,
    janelaAntecedenciaHoras: null,
  };
  const limite = agora.getTime() + (tarefa.janelaAntecedenciaHoras ?? 0) * 60 * 60 * 1000;
  return gerarOcorrencias([semAntecedencia], {
    inicio,
    fim,
    momentoDoSorteio: agora,
    pularDiasPassados: true,
    agora,
  }).filter((o) => fimDoDia(o.dataPrevista).getTime() >= limite);
}

// ---------------------------------------------------------------------------
// Carga na janela móvel
// ---------------------------------------------------------------------------

export interface SemanaAnterior {
  /** Quem participou do sorteio dessa semana. `null` nos ciclos antigos: vale quem recebeu tarefa. */
  participantes: string[] | null;
  /** Peso atribuído a cada morador nessa semana (já considerando as trocas). */
  cargas: Record<string, number>;
}

/**
 * Soma o peso atribuído a cada morador nas semanas da janela.
 * Nas semanas em que um morador não participava (acabou de entrar ou estava fora do
 * sorteio), conta para ele a média dos participantes daquela semana, para ele não
 * receber quase tudo logo na primeira semana.
 */
export function calcularCargaNaJanela(
  membros: string[],
  semanas: SemanaAnterior[],
): Record<string, number> {
  const carga: Record<string, number> = Object.fromEntries(membros.map((uid) => [uid, 0]));

  for (const semana of semanas) {
    const participantes = semana.participantes ?? Object.keys(semana.cargas);
    if (participantes.length === 0) continue;
    const total = participantes.reduce((soma, uid) => soma + (semana.cargas[uid] ?? 0), 0);
    const media = total / participantes.length;

    for (const uid of membros) {
      carga[uid] += participantes.includes(uid) ? (semana.cargas[uid] ?? 0) : media;
    }
  }

  return carga;
}

// ---------------------------------------------------------------------------
// Distribuição
// ---------------------------------------------------------------------------

export interface Atribuicao extends Ocorrencia {
  usuarioId: string;
  usuarioNome: string;
}

/**
 * Distribui as ocorrências: as mais pesadas primeiro, cada uma para quem está com a menor
 * carga (janela + o que já recebeu nesta semana). Empate é decidido por sorteio.
 */
export function distribuirOcorrencias(
  ocorrencias: Ocorrencia[],
  membros: MembroParaSorteio[],
  cargaInicial: Record<string, number>,
  aleatorio: () => number = Math.random,
): Atribuicao[] {
  if (membros.length === 0) return [];

  const carga = new Map(membros.map((m) => [m.uid, cargaInicial[m.uid] ?? 0]));
  const ordenadas = [...ocorrencias].sort(
    (a, b) => b.tarefaPeso - a.tarefaPeso || a.dataPrevista.getTime() - b.dataPrevista.getTime(),
  );

  return ordenadas.map((ocorrencia) => {
    const menor = Math.min(...membros.map((m) => carga.get(m.uid) ?? 0));
    // Tolerância para a média fracionária da janela não desempatar por arredondamento
    const empatados = membros.filter((m) => (carga.get(m.uid) ?? 0) - menor < 1e-9);
    const escolhido = empatados[Math.floor(aleatorio() * empatados.length)] ?? empatados[0];
    carga.set(escolhido.uid, (carga.get(escolhido.uid) ?? 0) + ocorrencia.tarefaPeso);
    return { ...ocorrencia, usuarioId: escolhido.uid, usuarioNome: escolhido.nome };
  });
}
