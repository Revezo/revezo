/**
 * Semanas (ciclos) e ocorrências de tarefas no Firestore.
 *
 *  - Gera a semana atual da moradia na primeira vez que alguém abre o app depois do
 *    início dela (não precisa ser o admin). O id da semana é fixo, então ela nunca é
 *    gerada duas vezes, mesmo com dois celulares abrindo juntos.
 *  - Lê as semanas e as ocorrências para as telas.
 *  - Conclui ocorrências e soma os pontos do ranking.
 */

import {
  DocumentData,
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { Ciclo, InstanciaTarefa, StatusCiclo, StatusInstancia } from '../types/ciclo';
import { Tarefa, inicioDaSemana, lerDiaInicioSemana } from '../types/tarefa';
import { listarMembros } from './membros';
import { calcularPontosConclusao, concluidaNoPrazo, estaAtrasada } from './painel';
import {
  SEMANAS_NA_JANELA,
  SemanaAnterior,
  calcularCargaNaJanela,
  distribuirOcorrencias,
  fimDoDia,
  gerarOcorrencias,
  ocorrenciasNoRestoDaSemana,
} from './motorRotacao';
import { listarTarefas } from './tarefas';

const UM_DIA_MS = 24 * 60 * 60 * 1000;
/** Uma transação do Firestore aceita até 500 escritas (1 é o documento da semana). */
const MAXIMO_OCORRENCIAS = 499;
/** Semana mais curta que isso (após o admin trocar o dia de início) emenda na seguinte. */
const SEMANA_MINIMA_MS = 2 * UM_DIA_MS;

// ---------------------------------------------------------------------------
// Conversão dos documentos
// ---------------------------------------------------------------------------

function paraData(valor: any, padrao: Date | null): Date | null {
  return valor?.toDate?.() ?? padrao;
}

export function docParaCiclo(id: string, dados: DocumentData): Ciclo {
  return {
    id,
    moradiaId: dados.moradiaId,
    tipo: dados.tipo === 'semanal' ? 'semanal' : undefined,
    mes: dados.mes,
    ano: dados.ano,
    numeroCiclo: dados.numeroCiclo ?? 1,
    inicioCiclo: paraData(dados.inicioCiclo, new Date()) as Date,
    fimCiclo: paraData(dados.fimCiclo, new Date()) as Date,
    geradoEm: paraData(dados.geradoEm, new Date()) as Date,
    status: dados.status ?? 'futuro',
    participantes: Array.isArray(dados.participantes) ? dados.participantes : undefined,
  };
}

/**
 * Ocorrências geradas antes do prazo valer pelo dia da tarefa venciam junto com a semana
 * (às 7h59 do dia em que a seguinte começa). Os prazos atuais sempre terminam às 23h59:
 * nas antigas, o prazo passa a ser o fim do dia previsto, como nas novas.
 */
function prazoDaInstancia(prazoFim: Date | null, dataPrevista: Date | null): Date | null {
  if (!prazoFim || !dataPrevista) return prazoFim;
  const venciaComASemana = prazoFim.getHours() !== 23 || prazoFim.getMinutes() !== 59;
  return venciaComASemana ? fimDoDia(dataPrevista) : prazoFim;
}

export function docParaInstancia(id: string, dados: DocumentData): InstanciaTarefa {
  const dataPrevista = paraData(dados.dataPrevista, null);
  return {
    id,
    cicloId: dados.cicloId,
    numeroCiclo: dados.numeroCiclo ?? 0,
    tarefaId: dados.tarefaId,
    tarefaNome: dados.tarefaNome,
    tarefaPeso: dados.tarefaPeso ?? 1,
    moradiaId: dados.moradiaId,
    usuarioId: dados.usuarioId,
    usuarioNome: dados.usuarioNome,
    status: dados.status ?? 'pendente',
    fotos: dados.fotos ?? [],
    atribuidaEm: paraData(dados.atribuidaEm, new Date()) as Date,
    concluidaEm: paraData(dados.concluidaEm, null),
    prazoFim: prazoDaInstancia(paraData(dados.prazoFim, null), dataPrevista),
    dataPrevista,
    descricao: dados.descricao ?? undefined,
  };
}

/** Status da semana pela data de agora. */
function statusPelaData(inicio: Date, fim: Date, agora = new Date()): StatusCiclo {
  if (agora < inicio) return 'futuro';
  return agora < fim ? 'ativo' : 'encerrado';
}

/**
 * Último dia da semana, para exibir. A semana termina no início da seguinte (às 8h),
 * então o último dia é o anterior. Nos ciclos antigos o fim já é o último dia.
 */
export function ultimoDiaDoCiclo(ciclo: Ciclo): Date {
  if (ciclo.tipo !== 'semanal') return ciclo.fimCiclo;
  return new Date(ciclo.fimCiclo.getTime() - 9 * 60 * 60 * 1000);
}

/** Id fixo da semana: moradia + data do início (AAAAMMDD). */
export function idDaSemana(moradiaId: string, inicio: Date): string {
  const aaaa = inicio.getFullYear();
  const mm = String(inicio.getMonth() + 1).padStart(2, '0');
  const dd = String(inicio.getDate()).padStart(2, '0');
  return `${moradiaId}_${aaaa}${mm}${dd}`;
}

// ---------------------------------------------------------------------------
// Leituras
// ---------------------------------------------------------------------------

/** Todas as semanas (e ciclos antigos) da moradia. */
export async function listarCiclos(moradiaId: string): Promise<Ciclo[]> {
  const snapshot = await getDocs(query(collection(db, 'ciclos'), where('moradiaId', '==', moradiaId)));
  return snapshot.docs.map((d) => docParaCiclo(d.id, d.data()));
}

/** Ocorrências de uma semana, das mais pesadas para as mais leves. */
export async function buscarInstanciasDoCiclo(
  moradiaId: string,
  cicloId: string,
): Promise<InstanciaTarefa[]> {
  // O filtro por moradia é o que deixa as regras do Firestore liberarem a consulta
  const q = query(
    collection(db, 'instancias_tarefa'),
    where('moradiaId', '==', moradiaId),
    where('cicloId', '==', cicloId),
  );
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((d) => docParaInstancia(d.id, d.data()))
    .sort((a, b) => b.tarefaPeso - a.tarefaPeso);
}

export async function buscarInstanciaPorId(id: string): Promise<InstanciaTarefa | null> {
  const snap = await getDoc(doc(db, 'instancias_tarefa', id));
  if (!snap.exists()) return null;
  return docParaInstancia(snap.id, snap.data());
}

/**
 * Acompanha em tempo real todas as ocorrências do morador na moradia (semana atual e
 * anteriores): conclusões, fotos e trocas aparecem sem precisar recarregar.
 * Devolve a função que para de acompanhar.
 */
export function observarMinhasInstancias(
  moradiaId: string,
  usuarioId: string,
  aoMudar: (instancias: InstanciaTarefa[]) => void,
  aoFalhar?: (erro: Error) => void,
): () => void {
  const q = query(
    collection(db, 'instancias_tarefa'),
    where('moradiaId', '==', moradiaId),
    where('usuarioId', '==', usuarioId),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      // 'estimate': a conclusão recém-feita já entra com a hora do aparelho, antes do servidor confirmar
      aoMudar(snapshot.docs.map((d) => docParaInstancia(d.id, d.data({ serverTimestamps: 'estimate' }))));
    },
    (erro) => aoFalhar?.(erro),
  );
}

/**
 * Acompanha em tempo real todas as ocorrências de uma semana (de todos os moradores):
 * conclusões, fotos e trocas aparecem sem recarregar. Devolve a função que para de acompanhar.
 */
export function observarInstanciasDoCiclo(
  moradiaId: string,
  cicloId: string,
  aoMudar: (instancias: InstanciaTarefa[]) => void,
  aoFalhar?: (erro: Error) => void,
): () => void {
  // O filtro por moradia é o que deixa as regras do Firestore liberarem a consulta
  const q = query(
    collection(db, 'instancias_tarefa'),
    where('moradiaId', '==', moradiaId),
    where('cicloId', '==', cicloId),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      aoMudar(snapshot.docs.map((d) => docParaInstancia(d.id, d.data({ serverTimestamps: 'estimate' }))));
    },
    (erro) => aoFalhar?.(erro),
  );
}

/** Ocorrências de várias semanas (consulta em lotes de 30, o limite do `in`). */
async function buscarInstanciasDosCiclos(moradiaId: string, cicloIds: string[]): Promise<InstanciaTarefa[]> {
  const lotes: string[][] = [];
  for (let i = 0; i < cicloIds.length; i += 30) lotes.push(cicloIds.slice(i, i + 30));

  const resultados = await Promise.all(
    lotes.map((ids) =>
      getDocs(
        query(
          collection(db, 'instancias_tarefa'),
          where('moradiaId', '==', moradiaId),
          where('cicloId', 'in', ids),
        ),
      ),
    ),
  );
  return resultados.flatMap((snap) => snap.docs.map((d) => docParaInstancia(d.id, d.data())));
}

// ---------------------------------------------------------------------------
// Semana atual: busca ou gera
// ---------------------------------------------------------------------------

/**
 * Devolve a semana em andamento da moradia, gerando o sorteio dela se ainda não existir.
 * Retorna `null` quando não há o que sortear (sem tarefas ou sem moradores no sorteio):
 * assim a próxima abertura tenta de novo, e a tarefa cadastrada depois já entra.
 */
export async function garantirSemanaAtual(moradiaId: string, agora: Date = new Date()): Promise<Ciclo | null> {
  const ciclos = await listarCiclos(moradiaId);
  const semanais = ciclos.filter((c) => c.tipo === 'semanal');

  const atual = semanais.find((c) => c.inicioCiclo <= agora && agora < c.fimCiclo);
  if (atual) return atual;

  // Período da nova semana, pelo dia de início escolhido pelo admin
  const moradiaSnap = await getDoc(doc(db, 'moradias', moradiaId));
  const diaInicio = lerDiaInicioSemana(moradiaSnap.data()?.inicioSemana);
  let inicio = inicioDaSemana(agora, diaInicio);
  let fim = new Date(inicio.getTime() + 7 * UM_DIA_MS);

  // Se o admin trocou o dia, a semana anterior pode terminar depois desse início:
  // a nova começa quando a anterior acaba (e, se ficar curta demais, emenda na seguinte)
  const fimDaAnterior = semanais
    .filter((c) => c.fimCiclo > inicio && c.fimCiclo <= agora)
    .reduce<Date | null>((maior, c) => (!maior || c.fimCiclo > maior ? c.fimCiclo : maior), null);
  if (fimDaAnterior) {
    inicio = fimDaAnterior;
    if (fim.getTime() - inicio.getTime() < SEMANA_MINIMA_MS) fim = new Date(fim.getTime() + 7 * UM_DIA_MS);
  }

  // Primeira semana da moradia (ou a primeira depois do modelo antigo): o sorteio é agora,
  // então tarefas recém-cadastradas entram e os dias que já passaram ficam de fora
  const primeiraSemana = semanais.length === 0;
  const momentoDoSorteio = primeiraSemana && agora > inicio ? agora : inicio;

  const [tarefas, membros] = await Promise.all([listarTarefas(moradiaId), listarMembros(moradiaId)]);
  const participantes = membros
    .filter((m) => m.participaDoSorteio)
    .map((m) => ({ uid: m.uid, nome: m.nome }));
  if (participantes.length === 0) return null;

  const ocorrencias = gerarOcorrencias(tarefas, {
    inicio,
    fim,
    momentoDoSorteio,
    pularDiasPassados: primeiraSemana,
    agora,
  });
  if (ocorrencias.length === 0) return null;
  if (ocorrencias.length > MAXIMO_OCORRENCIAS) {
    throw new Error(`A semana teria ${ocorrencias.length} tarefas; o limite é ${MAXIMO_OCORRENCIAS}.`);
  }

  // Carga de cada morador nas últimas 4 semanas (inclui os ciclos antigos que caem na janela)
  const comecoDaJanela = new Date(inicio.getTime() - SEMANAS_NA_JANELA * 7 * UM_DIA_MS);
  const naJanela = ciclos.filter((c) => c.inicioCiclo < inicio && c.fimCiclo > comecoDaJanela);
  const instanciasDaJanela = await buscarInstanciasDosCiclos(
    moradiaId,
    naJanela.map((c) => c.id),
  );
  const semanasAnteriores: SemanaAnterior[] = naJanela.map((ciclo) => {
    const cargas: Record<string, number> = {};
    for (const inst of instanciasDaJanela) {
      if (inst.cicloId !== ciclo.id) continue;
      cargas[inst.usuarioId] = (cargas[inst.usuarioId] ?? 0) + inst.tarefaPeso;
    }
    return { participantes: ciclo.participantes ?? null, cargas };
  });
  const carga = calcularCargaNaJanela(
    participantes.map((p) => p.uid),
    semanasAnteriores,
  );

  const atribuicoes = distribuirOcorrencias(ocorrencias, participantes, carga);

  const cicloId = idDaSemana(moradiaId, inicio);
  const cicloRef = doc(db, 'ciclos', cicloId);
  const numeroCiclo = Math.ceil(inicio.getDate() / 7);
  const dadosCiclo = {
    moradiaId,
    tipo: 'semanal' as const,
    mes: inicio.getMonth(),
    ano: inicio.getFullYear(),
    numeroCiclo,
    inicioCiclo: Timestamp.fromDate(inicio),
    fimCiclo: Timestamp.fromDate(fim),
    participantes: participantes.map((p) => p.uid),
    status: statusPelaData(inicio, fim, agora),
    geradoPor: auth.currentUser?.uid ?? null,
    geradoEm: serverTimestamp(),
  };

  // A transação relê a semana: se outro celular gerou primeiro, usa a dele
  const existente = await runTransaction(db, async (transacao) => {
    const snap = await transacao.get(cicloRef);
    if (snap.exists()) return snap.data();

    transacao.set(cicloRef, dadosCiclo);
    atribuicoes.forEach((a, indice) => {
      transacao.set(doc(db, 'instancias_tarefa', `${cicloId}_${indice}`), {
        cicloId,
        numeroCiclo,
        tarefaId: a.tarefaId,
        tarefaNome: a.tarefaNome,
        tarefaPeso: a.tarefaPeso,
        moradiaId,
        usuarioId: a.usuarioId,
        usuarioNome: a.usuarioNome,
        status: 'pendente' as StatusInstancia,
        fotos: [],
        atribuidaEm: serverTimestamp(),
        concluidaEm: null,
        dataPrevista: Timestamp.fromDate(a.dataPrevista),
        prazoFim: Timestamp.fromDate(a.prazoFim),
        ...(a.descricao ? { descricao: a.descricao } : {}),
      });
    });
    return null;
  });

  return docParaCiclo(cicloId, existente ?? { ...dadosCiclo, geradoEm: Timestamp.fromDate(agora) });
}

/** Semana em andamento da moradia, sem gerar o sorteio. */
export async function buscarSemanaEmAndamento(moradiaId: string, agora: Date = new Date()): Promise<Ciclo | null> {
  const ciclos = await listarCiclos(moradiaId);
  return ciclos.find((c) => c.tipo === 'semanal' && c.inicioCiclo <= agora && agora < c.fimCiclo) ?? null;
}

/**
 * Coloca uma tarefa recém-cadastrada nos dias que ainda faltam da semana em andamento.
 * As ocorrências são distribuídas como no sorteio (as mais pesadas para quem está com
 * menos carga), contando o que cada morador já recebeu nesta semana. Só o admin cria
 * ocorrências fora da geração da semana. Devolve quantas ocorrências entraram.
 */
export async function incluirTarefaNaSemanaAtual(
  moradiaId: string,
  tarefa: Tarefa,
  agora: Date = new Date(),
): Promise<number> {
  const semana = await buscarSemanaEmAndamento(moradiaId, agora);
  // Sem semana sorteada, a tarefa entra no sorteio que a gerar
  if (!semana) return 0;

  const ocorrencias = ocorrenciasNoRestoDaSemana(tarefa, semana.inicioCiclo, semana.fimCiclo, agora);
  if (ocorrencias.length === 0) return 0;

  const [membros, daSemana] = await Promise.all([
    listarMembros(moradiaId),
    buscarInstanciasDoCiclo(moradiaId, semana.id),
  ]);
  const participantes = membros
    .filter((m) => m.participaDoSorteio)
    .map((m) => ({ uid: m.uid, nome: m.nome }));
  if (participantes.length === 0) return 0;

  const carga: Record<string, number> = {};
  for (const inst of daSemana) carga[inst.usuarioId] = (carga[inst.usuarioId] ?? 0) + inst.tarefaPeso;

  const atribuicoes = distribuirOcorrencias(ocorrencias, participantes, carga);
  const lote = writeBatch(db);
  atribuicoes.forEach((a, indice) => {
    lote.set(doc(db, 'instancias_tarefa', `${semana.id}_${tarefa.id}_${indice}`), {
      cicloId: semana.id,
      numeroCiclo: semana.numeroCiclo,
      tarefaId: a.tarefaId,
      tarefaNome: a.tarefaNome,
      tarefaPeso: a.tarefaPeso,
      moradiaId,
      usuarioId: a.usuarioId,
      usuarioNome: a.usuarioNome,
      status: 'pendente' as StatusInstancia,
      fotos: [],
      atribuidaEm: serverTimestamp(),
      concluidaEm: null,
      dataPrevista: Timestamp.fromDate(a.dataPrevista),
      prazoFim: Timestamp.fromDate(a.prazoFim),
      ...(a.descricao ? { descricao: a.descricao } : {}),
    });
  });
  await lote.commit();
  return atribuicoes.length;
}

/** Ocorrências da semana atual (gera a semana se preciso). */
export async function buscarSemanaAtualComInstancias(
  moradiaId: string,
): Promise<{ ciclo: Ciclo | null; instancias: InstanciaTarefa[] }> {
  const ciclo = await garantirSemanaAtual(moradiaId);
  if (!ciclo) return { ciclo: null, instancias: [] };
  return { ciclo, instancias: await buscarInstanciasDoCiclo(moradiaId, ciclo.id) };
}

// ---------------------------------------------------------------------------
// Fotos e conclusão
// ---------------------------------------------------------------------------

/** Fotos de comprovação exigidas para finalizar uma tarefa (o card pede até 3). */
export const FOTOS_MINIMAS_PARA_FINALIZAR = 1;

/** Salva a lista de fotos de comprovação de uma ocorrência. */
export async function salvarFotosInstancia(instanciaId: string, fotos: string[]): Promise<void> {
  // Se a tarefa não existir mais, o updateDoc falha e a tela avisa (em vez de fingir que salvou)
  await updateDoc(doc(db, 'instancias_tarefa', instanciaId), { fotos });
}

/**
 * Conclui uma ocorrência. Os pontos (Ranking e painel) saem das tarefas concluídas,
 * então não há contador para atualizar. O cadastro da tarefa não muda: vale para todas as semanas.
 */
export interface ResultadoConclusao {
  pontosGanhos: number;
  entregueComAtraso: boolean;
}

/**
 * Conclui a tarefa e diz quantos pontos ela rendeu: o peso no prazo, metade (divisão
 * inteira) com atraso. Os pontos não são gravados: o painel e o Ranking os calculam
 * da data de conclusão e do prazo, com a mesma regra.
 */
export async function concluirInstancia(instanciaId: string, fotos: string[] = []): Promise<ResultadoConclusao> {
  if (fotos.filter(Boolean).length < FOTOS_MINIMAS_PARA_FINALIZAR) {
    throw new Error('Envie pelo menos uma foto de comprovação para finalizar a tarefa.');
  }
  const refInst = doc(db, 'instancias_tarefa', instanciaId);

  return runTransaction(db, async (transacao) => {
    const snapInst = await transacao.get(refInst);
    // Sem isso, a tela mostraria "finalizada com sucesso" sem ter gravado nada
    if (!snapInst.exists()) throw new Error('Esta tarefa não existe mais.');
    const instancia = docParaInstancia(snapInst.id, snapInst.data());

    // Já concluída (outro aparelho): devolve o que ela rendeu, sem gravar de novo
    if (instancia.status === 'concluida') {
      const atrasada = !concluidaNoPrazo(instancia);
      return { pontosGanhos: calcularPontosConclusao(instancia.tarefaPeso, atrasada), entregueComAtraso: atrasada };
    }

    const atrasada = estaAtrasada(instancia, new Date());
    transacao.update(refInst, {
      status: 'concluida' as StatusInstancia,
      concluidaEm: serverTimestamp(),
      fotos,
    });
    return { pontosGanhos: calcularPontosConclusao(instancia.tarefaPeso, atrasada), entregueComAtraso: atrasada };
  });
}

// ---------------------------------------------------------------------------
// Resumo de progresso
// ---------------------------------------------------------------------------

export interface ResumoCiclo {
  total: number;
  concluidas: number;
  pendentes: number;
  percentual: number; // 0–100
}

export function calcularResumoCiclo(instancias: InstanciaTarefa[]): ResumoCiclo {
  const total = instancias.length;
  const concluidas = instancias.filter((i) => i.status === 'concluida').length;
  const pendentes = total - concluidas;
  const percentual = total > 0 ? Math.round((concluidas / total) * 100) : 0;
  return { total, concluidas, pendentes, percentual };
}

// ---------------------------------------------------------------------------
// Status das semanas (chamado ao abrir as telas)
// ---------------------------------------------------------------------------

/** Atualiza o status gravado (futuro / ativo / encerrado) das semanas que mudaram. */
export async function atualizarStatusCiclos(moradiaId: string): Promise<void> {
  const ciclos = await listarCiclos(moradiaId);
  const agora = new Date();
  const batch = writeBatch(db);
  let mudancas = 0;

  for (const ciclo of ciclos) {
    const novoStatus = statusPelaData(ciclo.inicioCiclo, ciclo.fimCiclo, agora);
    if (ciclo.status !== novoStatus) {
      batch.update(doc(db, 'ciclos', ciclo.id), { status: novoStatus });
      mudancas += 1;
    }
  }

  if (mudancas > 0) await batch.commit();
}
