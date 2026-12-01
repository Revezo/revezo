/**
 * Números do painel da Home — lógica pura (sem Firebase), calculada a partir das
 * ocorrências do próprio morador e das semanas da moradia.
 */

import { Ciclo, InstanciaTarefa } from '../types/ciclo';

const UM_DIA_MS = 24 * 60 * 60 * 1000;

/** Janela do card "Pontos em 30 dias". */
export const DIAS_DOS_PONTOS = 30;

/** Soma o peso das tarefas concluídas nos últimos `dias` (os mesmos pontos do ranking). */
export function pontosNoPeriodo(
  instancias: InstanciaTarefa[],
  agora: Date = new Date(),
  dias: number = DIAS_DOS_PONTOS,
): number {
  const desde = agora.getTime() - dias * UM_DIA_MS;
  return instancias
    .filter((i) => i.status === 'concluida' && i.concluidaEm && i.concluidaEm.getTime() >= desde)
    .reduce((soma, i) => soma + Math.max(0, i.tarefaPeso), 0);
}

/** Foi concluída dentro do prazo? Sem prazo, basta ter sido concluída. */
export function concluidaNoPrazo(instancia: InstanciaTarefa): boolean {
  if (instancia.status !== 'concluida') return false;
  if (!instancia.prazoFim || !instancia.concluidaEm) return true;
  return instancia.concluidaEm <= instancia.prazoFim;
}

/** Ainda pendente com o prazo vencido. */
export function estaAtrasada(instancia: InstanciaTarefa, agora: Date = new Date()): boolean {
  if (instancia.status === 'concluida') return false;
  if (instancia.status === 'atrasada') return true;
  return Boolean(instancia.prazoFim && agora > instancia.prazoFim);
}

/**
 * Semanas seguidas, da mais recente para trás, em que o morador concluiu todas as
 * suas tarefas no prazo. A semana em andamento não conta nem quebra a sequência;
 * semanas em que ele não recebeu tarefa são puladas.
 */
export function ciclosSemAtraso(
  ciclos: Ciclo[],
  minhas: InstanciaTarefa[],
  agora: Date = new Date(),
): number {
  const encerrados = ciclos
    .filter((c) => c.fimCiclo <= agora)
    .sort((a, b) => b.fimCiclo.getTime() - a.fimCiclo.getTime());

  let sequencia = 0;
  for (const ciclo of encerrados) {
    const doCiclo = minhas.filter((i) => i.cicloId === ciclo.id);
    if (doCiclo.length === 0) continue;
    if (!doCiclo.every(concluidaNoPrazo)) break;
    sequencia += 1;
  }
  return sequencia;
}

/** "Bom dia", "Boa tarde" ou "Boa noite" pela hora local. */
export function saudacao(agora: Date = new Date()): string {
  const hora = agora.getHours();
  if (hora >= 5 && hora < 12) return 'Bom dia';
  if (hora >= 12 && hora < 18) return 'Boa tarde';
  return 'Boa noite';
}
