/**
 * Números do painel da Home — lógica pura (sem Firebase), calculada a partir das
 * ocorrências do próprio morador e das semanas da moradia.
 */

import { Ciclo, InstanciaTarefa } from '../types/ciclo';

const UM_DIA_MS = 24 * 60 * 60 * 1000;

/** Janela do card "Pontos em 30 dias". */
export const DIAS_DOS_PONTOS = 30;

/**
 * Pontos de uma conclusão: o peso da tarefa no prazo; com atraso, metade do peso
 * por divisão inteira (peso 5 atrasada vale 2; peso 1 atrasada vale 0).
 */
export function calcularPontosConclusao(peso: number, atrasada: boolean): number {
  const pesoValido = Math.max(0, Math.floor(Number(peso) || 0));
  return atrasada ? Math.floor(pesoValido / 2) : pesoValido;
}

/**
 * Pontos de uma tarefa concluída. O atraso é calculado da data de conclusão e do prazo
 * (nada extra é gravado), então o painel, o Ranking e o aviso ao concluir sempre batem.
 */
function pontosDaTarefa(instancia: InstanciaTarefa): number {
  return calcularPontosConclusao(instancia.tarefaPeso, !concluidaNoPrazo(instancia));
}

/**
 * Pontos do Ranking: os pontos de todas as tarefas concluídas na moradia (metade nas atrasadas).
 * É calculado a partir das tarefas (e não de um contador salvo), então nunca diverge do painel.
 */
export function pontosTotais(instancias: InstanciaTarefa[]): number {
  return instancias.filter((i) => i.status === 'concluida').reduce((soma, i) => soma + pontosDaTarefa(i), 0);
}

/** Pontos do painel: os pontos das tarefas concluídas nos últimos `dias`. */
export function pontosNoPeriodo(
  instancias: InstanciaTarefa[],
  agora: Date = new Date(),
  dias: number = DIAS_DOS_PONTOS,
): number {
  const desde = agora.getTime() - dias * UM_DIA_MS;
  return instancias
    .filter((i) => i.status === 'concluida' && i.concluidaEm && i.concluidaEm.getTime() >= desde)
    .reduce((soma, i) => soma + pontosDaTarefa(i), 0);
}

/** Foi concluída dentro do prazo? Sem prazo, basta ter sido concluída. */
export function concluidaNoPrazo(instancia: InstanciaTarefa): boolean {
  if (instancia.status !== 'concluida') return false;
  if (!instancia.prazoFim || !instancia.concluidaEm) return true;
  return instancia.concluidaEm <= instancia.prazoFim;
}

/** O prazo é o próprio dia da tarefa (sem dias a mais)? */
export function venceNoDiaPrevisto(instancia: InstanciaTarefa): boolean {
  const { prazoFim, dataPrevista } = instancia;
  if (!prazoFim || !dataPrevista) return false;
  return (
    prazoFim.getFullYear() === dataPrevista.getFullYear() &&
    prazoFim.getMonth() === dataPrevista.getMonth() &&
    prazoFim.getDate() === dataPrevista.getDate()
  );
}

/** Ainda pendente com o prazo vencido (passou do dia dela, ou dos dias a mais do prazo). */
export function estaAtrasada(instancia: InstanciaTarefa, agora: Date = new Date()): boolean {
  if (instancia.status === 'concluida') return false;
  if (instancia.status === 'atrasada') return true;
  return Boolean(instancia.prazoFim && agora > instancia.prazoFim);
}

/**
 * Sequência de semanas sem atraso (a mesma no painel da Home e no Ranking): semanas
 * seguidas, da mais recente para trás, em que o morador concluiu todas as suas tarefas
 * no prazo. A semana em andamento já conta quando está toda feita, e enquanto não
 * está não quebra a sequência. Semanas em que ele não recebeu tarefa são puladas.
 */
export function ciclosSemAtraso(
  ciclos: Ciclo[],
  minhas: InstanciaTarefa[],
  agora: Date = new Date(),
): number {
  const jaComecaram = ciclos
    .filter((c) => c.inicioCiclo <= agora)
    .sort((a, b) => b.fimCiclo.getTime() - a.fimCiclo.getTime());

  let sequencia = 0;
  for (const ciclo of jaComecaram) {
    const doCiclo = minhas.filter((i) => i.cicloId === ciclo.id);
    if (doCiclo.length === 0) continue;
    const emAndamento = ciclo.fimCiclo > agora;
    if (doCiclo.every(concluidaNoPrazo)) sequencia += 1;
    else if (!emAndamento) break;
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
