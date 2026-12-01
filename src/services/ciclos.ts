/**
 * ServiÃ§o de Ciclos e InstÃ¢ncias de Tarefas (Firebase).
 *
 * Responsabilidades:
 *  - Gravar e ler ciclos e instÃ¢ncias de tarefas no Firestore.
 *  - Coordenar o re-sorteio quando tarefas sÃ£o adicionadas/removidas.
 *  - Expor helpers para a UI: ciclo ativo, instÃ¢ncias do usuÃ¡rio, etc.
 */

import {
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
import {
  AtribuicaoCiclo,
  Ciclo,
  InstanciaTarefa,
  MembroParaSorteio,
  StatusCiclo,
  StatusInstancia,
} from '../types/ciclo';
import { Tarefa } from '../types/tarefa';
import {
  OpcoesSorteio,
  executarMotorRotacao,
} from './motorRotacao';

// ---------------------------------------------------------------------------
// Leitura de membros da moradia
// ---------------------------------------------------------------------------

/**
 * Busca todos os membros de uma moradia para o sorteio.
 */
export async function buscarMembrosParaSorteio(moradiaId: string): Promise<MembroParaSorteio[]> {
  const snapshot = await getDocs(collection(db, 'moradias', moradiaId, 'membros'));
  const membros: MembroParaSorteio[] = [];

  snapshot.forEach((docSnap) => {
    const dados = docSnap.data();
    // Usa apelido se disponÃ­vel, senÃ£o nome do doc de usuÃ¡rio (fallback para uid)
    membros.push({
      uid: docSnap.id,
      nome: dados.apelido?.trim() || dados.nome?.trim() || docSnap.id,
    });
  });

  return membros;
}

// ---------------------------------------------------------------------------
// Leitura / conversÃ£o de Ciclos do Firestore
// ---------------------------------------------------------------------------

function docParaCiclo(id: string, dados: any): Ciclo {
  return {
    id,
    moradiaId: dados.moradiaId,
    mes: dados.mes,
    ano: dados.ano,
    numeroCiclo: dados.numeroCiclo,
    inicioCiclo: dados.inicioCiclo?.toDate?.() ?? new Date(),
    fimCiclo: dados.fimCiclo?.toDate?.() ?? new Date(),
    geradoEm: dados.geradoEm?.toDate?.() ?? new Date(),
    status: dados.status ?? 'futuro',
  };
}

export function docParaInstancia(id: string, dados: any): InstanciaTarefa {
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
    atribuidaEm: dados.atribuidaEm?.toDate?.() ?? new Date(),
    concluidaEm: dados.concluidaEm?.toDate?.() ?? null,
    prazoFim: dados.prazoFim?.toDate?.() ?? null,
    entregueComAtraso: Boolean(dados.entregueComAtraso),
    pontosObtidos: typeof dados.pontosObtidos === 'number' ? dados.pontosObtidos : undefined,
    descricao: dados.descricao ?? undefined,
  };
}

// ---------------------------------------------------------------------------
// VerificaÃ§Ã£o de ciclo publicado
// ---------------------------------------------------------------------------

/**
 * Verifica se o ciclo 1 do mÃªs/ano jÃ¡ foi publicado no Firestore.
 * Retorna o Ã­ndice (0-based) do primeiro ciclo ainda nÃ£o publicado.
 * Retorna 0 se nenhum ciclo foi publicado ainda.
 */
export async function indicePrimeiroCicloNaoPublicado(
  moradiaId: string,
  ano: number,
  mes: number,
): Promise<number> {
  const q = query(
    collection(db, 'ciclos'),
    where('moradiaId', '==', moradiaId),
    where('ano', '==', ano),
    where('mes', '==', mes),
  );
  const snapshot = await getDocs(q);

  if (snapshot.empty) return 0;

  // O maior numeroCiclo jÃ¡ publicado indica quantos jÃ¡ foram
  const numerosPublicados = snapshot.docs.map((d) => d.data().numeroCiclo as number);
  const maiorPublicado = Math.max(...numerosPublicados);

  // Retorna o Ã­ndice (0-based) do prÃ³ximo nÃ£o publicado
  return Math.min(maiorPublicado, 3); // mÃ¡ximo 3 (Ã­ndice do ciclo 4)
}

// ---------------------------------------------------------------------------
// PersistÃªncia: gravar resultado do motor no Firestore
// ---------------------------------------------------------------------------

/**
 * Grava os ciclos e instÃ¢ncias no Firestore usando um batch write.
 * Ciclos com atribuicoes vazias (jÃ¡ publicados) sÃ£o ignorados.
 */
export async function gravarResultadoMotor(
  moradiaId: string,
  ciclos: AtribuicaoCiclo[],
  mes: number,
  ano: number,
  cicloPularAte: number = 0,
): Promise<void> {
  const batch = writeBatch(db);
  const agora = new Date();

  for (const ciclo of ciclos) {
    // Pula ciclos que jÃ¡ foram publicados (index < cicloPularAte)
    if (ciclo.numeroCiclo - 1 < cicloPularAte) continue;
    if (ciclo.atribuicoes.length === 0) continue;

    // Determina status do ciclo
    const status: StatusCiclo =
      agora >= ciclo.inicioCiclo && agora <= ciclo.fimCiclo
        ? 'ativo'
        : agora < ciclo.inicioCiclo
          ? 'futuro'
          : 'encerrado';

    // Cria documento do ciclo
    const cicloRef = doc(collection(db, 'ciclos'));
    batch.set(cicloRef, {
      moradiaId,
      mes,
      ano,
      numeroCiclo: ciclo.numeroCiclo,
      inicioCiclo: Timestamp.fromDate(ciclo.inicioCiclo),
      fimCiclo: Timestamp.fromDate(ciclo.fimCiclo),
      geradoEm: serverTimestamp(),
      status,
    });

    // Cria instÃ¢ncias de tarefa para este ciclo
    for (const atribuicao of ciclo.atribuicoes) {
      const instanciaRef = doc(collection(db, 'instancias_tarefa'));
      batch.set(instanciaRef, {
        cicloId: cicloRef.id,
        numeroCiclo: ciclo.numeroCiclo,
        tarefaId: atribuicao.tarefaId,
        tarefaNome: atribuicao.tarefaNome,
        tarefaPeso: atribuicao.tarefaPeso,
        moradiaId,
        usuarioId: atribuicao.usuarioId,
        usuarioNome: atribuicao.usuarioNome,
        status: 'pendente' as StatusInstancia,
        fotos: [],
        atribuidaEm: serverTimestamp(),
        concluidaEm: null,
        prazoFim: atribuicao.prazoFim ? Timestamp.fromDate(atribuicao.prazoFim) : null,
      });
    }
  }

  await batch.commit();
}

// ---------------------------------------------------------------------------
// Ponto de entrada principal: rodar (ou re-rodar) o motor
// ---------------------------------------------------------------------------

/**
 * Executa o motor de rotaÃ§Ã£o e persiste o resultado no Firestore.
 *
 * Se o ciclo 1 jÃ¡ foi publicado (ex.: tarefa adicionada no meio do mÃªs),
 * o sorteio Ã© feito apenas para os ciclos restantes.
 *
 * @param moradiaId  ID da moradia.
 * @param tarefas    Lista de tarefas ativas da moradia.
 * @param opcoes     OpÃ§Ãµes adicionais (ex.: forÃ§ar re-sorteio completo).
 */
export async function rodarMotorRotacao(
  moradiaId: string,
  tarefas: Tarefa[],
  opcoes: { forcarReSorteioCompleto?: boolean } = {},
): Promise<void> {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = agora.getMonth();

  const membros = await buscarMembrosParaSorteio(moradiaId);
  if (membros.length === 0) return; // sem moradores, nada a fazer

  // Descobre quantos ciclos jÃ¡ foram publicados
  const cicloPularAte = opcoes.forcarReSorteioCompleto
    ? 0
    : await indicePrimeiroCicloNaoPublicado(moradiaId, ano, mes);

  // Se todos os 4 ciclos jÃ¡ foram publicados, nÃ£o refaz
  if (cicloPularAte >= 4) return;

  const resultado = executarMotorRotacao(tarefas, membros, ano, mes, {
    cicloPularAte,
  } as OpcoesSorteio);

  await gravarResultadoMotor(moradiaId, resultado.ciclos, mes, ano, cicloPularAte);
}

// ---------------------------------------------------------------------------
// Leitura: ciclo ativo da moradia
// ---------------------------------------------------------------------------

/**
 * Retorna o ciclo ativo do mÃªs atual para uma moradia.
 * Retorna null se nÃ£o houver ciclo ativo publicado.
 */
export async function buscarCicloAtivo(moradiaId: string): Promise<Ciclo | null> {
  const agora = new Date();
  const q = query(
    collection(db, 'ciclos'),
    where('moradiaId', '==', moradiaId),
    where('ano', '==', agora.getFullYear()),
    where('mes', '==', agora.getMonth()),
    where('status', '==', 'ativo'),
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;

  const d = snapshot.docs[0];
  return docParaCiclo(d.id, d.data());
}

/**
 * Retorna todos os ciclos do mÃªs atual para uma moradia.
 */
export async function buscarCiclosDoMes(moradiaId: string): Promise<Ciclo[]> {
  const agora = new Date();
  const q = query(
    collection(db, 'ciclos'),
    where('moradiaId', '==', moradiaId),
    where('ano', '==', agora.getFullYear()),
    where('mes', '==', agora.getMonth()),
  );
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((d) => docParaCiclo(d.id, d.data()))
    .sort((a, b) => a.numeroCiclo - b.numeroCiclo);
}

// ---------------------------------------------------------------------------
// Leitura: instÃ¢ncias de tarefa
// ---------------------------------------------------------------------------

/**
 * Retorna todas as instÃ¢ncias de tarefa de um ciclo.
 */
export async function buscarInstanciasDoCiclo(cicloId: string): Promise<InstanciaTarefa[]> {
  const q = query(collection(db, 'instancias_tarefa'), where('cicloId', '==', cicloId));
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((d) => docParaInstancia(d.id, d.data()))
    .sort((a, b) => b.tarefaPeso - a.tarefaPeso);
}

/**
 * Busca uma instÃ¢ncia de tarefa especÃ­fica por ID.
 */
export async function buscarInstanciaPorId(id: string): Promise<InstanciaTarefa | null> {
  const snap = await getDoc(doc(db, 'instancias_tarefa', id));
  if (!snap.exists()) return null;
  return docParaInstancia(snap.id, snap.data());
}

/**
 * Retorna as instÃ¢ncias do ciclo ativo pertencentes a um usuÃ¡rio especÃ­fico.
 */
export async function buscarInstanciasDoCicloParaUsuario(
  moradiaId: string,
  usuarioId: string,
): Promise<InstanciaTarefa[]> {
  // Como fallback, buscamos todas do ciclo ativo e filtramos no cliente.
  const cicloAtivo = await buscarCicloAtivo(moradiaId);
  if (!cicloAtivo) return [];

  const instancias = await buscarInstanciasDoCiclo(cicloAtivo.id);
  return instancias.filter((i) => i.usuarioId === usuarioId);
}

/**
 * Retorna TODAS as instÃ¢ncias do ciclo ativo (todos os moradores).
 * Ãštil para a tela de visÃ£o geral do admin.
 */
export async function buscarTodasInstanciasCicloAtivo(
  moradiaId: string,
): Promise<InstanciaTarefa[]> {
  const cicloAtivo = await buscarCicloAtivo(moradiaId);
  if (!cicloAtivo) return [];
  return buscarInstanciasDoCiclo(cicloAtivo.id);
}

// ---------------------------------------------------------------------------
// AtualizaÃ§Ã£o: marcar instÃ¢ncia como concluÃ­da
// ---------------------------------------------------------------------------

/**
 * Marca uma instÃ¢ncia de tarefa como concluÃ­da.
 * Pode opcionalmente adicionar URLs de fotos de comprovaÃ§Ã£o.
 */
/**
 * Salva ou atualiza a lista de fotos de comprovaÃ§Ã£o de uma instÃ¢ncia.
 * Sincroniza tambÃ©m com o documento em tarefas (se houver tarefaId correspondente).
 */
export async function salvarFotosInstancia(
  instanciaId: string,
  fotos: string[],
  tarefaId?: string,
): Promise<void> {
  // 1. Tenta atualizar em instancias_tarefa se o documento existir
  if (instanciaId && !instanciaId.startsWith('mock-')) {
    try {
      const refInst = doc(db, 'instancias_tarefa', instanciaId);
      const snapInst = await getDoc(refInst);
      if (snapInst.exists()) {
        await updateDoc(refInst, { fotos });
      }
    } catch (e) {
      console.warn('Erro ao atualizar fotos em instancias_tarefa:', e);
    }
  }

  // 2. Atualiza no documento de tarefas
  const idTarefa = tarefaId || instanciaId;
  if (idTarefa && !idTarefa.startsWith('mock-')) {
    try {
      const refTarefa = doc(db, 'tarefas', idTarefa);
      const snapTarefa = await getDoc(refTarefa);
      if (snapTarefa.exists()) {
        await updateDoc(refTarefa, { fotos });
      }
    } catch (e) {
      console.warn('Erro ao atualizar fotos em tarefas:', e);
    }
  }
}

export interface ResultadoConclusao {
  pontosGanhos: number;
  entregueComAtraso: boolean;
}

/**
 * Calcula os pontos obtidos na conclusão da tarefa.
 * Em caso de atraso, vale metade da pontuação via divisão inteira (`Math.floor(peso / 2)`).
 */
export function calcularPontosConclusao(peso: number, atrasada: boolean): number {
  const pesoValido = Math.max(0, Math.floor(Number(peso) || 0));
  if (!atrasada) return pesoValido;
  return Math.floor(pesoValido / 2);
}

function parseDataOpcional(valor: any): Date | null {
  if (!valor) return null;
  if (typeof valor.toDate === 'function') return valor.toDate();
  if (valor instanceof Date) return valor;
  if (typeof valor.seconds === 'number') return new Date(valor.seconds * 1000);
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

function verificarAtrasoConclusao(
  statusAtual: string | undefined,
  prazoFimRaw: any,
  agora: Date,
  fimCicloRaw?: any,
): boolean {
  if (statusAtual === 'atrasada') return true;
  const prazoFim = parseDataOpcional(prazoFimRaw);
  if (prazoFim) return agora > prazoFim;
  const fimCiclo = parseDataOpcional(fimCicloRaw);
  if (fimCiclo) return agora > fimCiclo;
  return false;
}

export async function concluirInstancia(
  instanciaId: string,
  fotos: string[] = [],
  tarefaId?: string,
): Promise<ResultadoConclusao> {
  let pontosCreditados = false;
  let resultadoFinal: ResultadoConclusao = { pontosGanhos: 0, entregueComAtraso: false };
  const uidLogado = auth.currentUser?.uid;
  const agora = new Date();

  // 1. Se existir em instancias_tarefa, conclui e soma os pontos (metade inteira se atrasada)
  if (instanciaId && !instanciaId.startsWith('mock-')) {
    try {
      const refInst = doc(db, 'instancias_tarefa', instanciaId);
      await runTransaction(db, async (transaction) => {
        const snapInst = await transaction.get(refInst);
        if (!snapInst.exists()) return;

        const dadosInst = snapInst.data();
        const jaConcluida = dadosInst.status === 'concluida';
        const moradiaId: string | undefined = dadosInst.moradiaId;
        const usuarioId: string | undefined = dadosInst.usuarioId;
        const peso = Math.max(0, Number(dadosInst.tarefaPeso ?? 1));

        let fimCicloRaw: any = null;
        if (dadosInst.status !== 'atrasada' && !dadosInst.prazoFim && dadosInst.cicloId) {
          const snapCiclo = await transaction.get(doc(db, 'ciclos', dadosInst.cicloId));
          if (snapCiclo.exists()) {
            fimCicloRaw = snapCiclo.data().fimCiclo;
          }
        }

        const atrasada = jaConcluida
          ? Boolean(dadosInst.entregueComAtraso)
          : verificarAtrasoConclusao(dadosInst.status, dadosInst.prazoFim, agora, fimCicloRaw);
        const pontosGanhos = calcularPontosConclusao(peso, atrasada);

        let refMembro = null;
        let pontosAtuais = 0;
        const deveRegistrarPontos =
          !jaConcluida &&
          Boolean(moradiaId) &&
          Boolean(usuarioId) &&
          Boolean(uidLogado);

        if (deveRegistrarPontos && moradiaId && usuarioId) {
          refMembro = doc(db, 'moradias', moradiaId, 'membros', usuarioId);
          const snapMembro = await transaction.get(refMembro);
          pontosAtuais = snapMembro.exists()
            ? Number(snapMembro.data().pontosAcumulados ?? 0)
            : 0;
        }

        if (!jaConcluida) {
          transaction.update(refInst, {
            status: 'concluida' as StatusInstancia,
            concluidaEm: serverTimestamp(),
            entregueComAtraso: atrasada,
            pontosObtidos: pontosGanhos,
            fotos,
          });
        }

        if (deveRegistrarPontos && refMembro) {
          transaction.set(
            refMembro,
            {
              pontosAcumulados: pontosAtuais + pontosGanhos,
              atualizadoEm: serverTimestamp(),
            },
            { merge: true },
          );
          pontosCreditados = true;
          resultadoFinal = { pontosGanhos, entregueComAtraso: atrasada };
        }
      });
    } catch (e) {
      console.warn('Erro ao concluir instancias_tarefa:', e);
    }
  }

  // 2. Se corresponder a tarefas, conclui também na coleção tarefas
  const idTarefa = tarefaId || instanciaId;
  if (idTarefa && !idTarefa.startsWith('mock-')) {
    try {
      const refTarefa = doc(db, 'tarefas', idTarefa);
      await runTransaction(db, async (transaction) => {
        const snapTarefa = await transaction.get(refTarefa);
        if (!snapTarefa.exists()) return;

        const dadosTarefa = snapTarefa.data();
        const jaConcluida = dadosTarefa.status === 'concluida';
        const moradiaId: string | undefined = dadosTarefa.moradiaId;
        const peso = Math.max(0, Number(dadosTarefa.pesoDificuldade ?? 1));
        const atrasada = jaConcluida
          ? Boolean(dadosTarefa.entregueComAtraso)
          : verificarAtrasoConclusao(dadosTarefa.status, dadosTarefa.prazoFim, agora);
        const pontosGanhos = calcularPontosConclusao(peso, atrasada);

        const deveSomarFallback =
          !pontosCreditados &&
          !jaConcluida &&
          Boolean(moradiaId) &&
          Boolean(uidLogado);

        let refMembro = null;
        let pontosAtuais = 0;
        if (deveSomarFallback && moradiaId && uidLogado) {
          refMembro = doc(db, 'moradias', moradiaId, 'membros', uidLogado);
          const snapMembro = await transaction.get(refMembro);
          pontosAtuais = snapMembro.exists()
            ? Number(snapMembro.data().pontosAcumulados ?? 0)
            : 0;
        }

        if (!jaConcluida) {
          transaction.update(refTarefa, {
            status: 'concluida',
            concluidaEm: serverTimestamp(),
            entregueComAtraso: atrasada,
            pontosObtidos: pontosGanhos,
            fotos,
          });
        }

        if (deveSomarFallback && refMembro) {
          transaction.set(
            refMembro,
            {
              pontosAcumulados: pontosAtuais + pontosGanhos,
              atualizadoEm: serverTimestamp(),
            },
            { merge: true },
          );
          resultadoFinal = { pontosGanhos, entregueComAtraso: atrasada };
        }
      });
    } catch (e) {
      console.warn('Erro ao concluir tarefas:', e);
    }
  }

  return resultadoFinal;
}



// ---------------------------------------------------------------------------
// Listener em tempo real: instÃ¢ncias do ciclo ativo do usuÃ¡rio
// ---------------------------------------------------------------------------

/**
 * Observa em tempo real as instÃ¢ncias do ciclo ativo para um usuÃ¡rio.
 * Retorna a funÃ§Ã£o de cancelamento (unsubscribe).
 */
export function observarInstanciasDoUsuario(
  moradiaId: string,
  usuarioId: string,
  onChange: (instancias: InstanciaTarefa[]) => void,
): () => void {
  const q = query(
    collection(db, 'instancias_tarefa'),
    where('moradiaId', '==', moradiaId),
    where('usuarioId', '==', usuarioId),
  );

  return onSnapshot(q, (snapshot) => {
    const agora = new Date();
    // Filtra apenas as do mÃªs/ano corrente no cliente
    const instancias = snapshot.docs
      .map((d) => docParaInstancia(d.id, d.data()))
      .filter((i) => {
        return (
          i.atribuidaEm.getFullYear() === agora.getFullYear() &&
          i.atribuidaEm.getMonth() === agora.getMonth()
        );
      })
      .sort((a, b) => a.status.localeCompare(b.status));

    onChange(instancias);
  });
}

// ---------------------------------------------------------------------------
// UtilitÃ¡rio: resumo de progresso do ciclo
// ---------------------------------------------------------------------------

export interface ResumoCiclo {
  total: number;
  concluidas: number;
  pendentes: number;
  percentual: number; // 0â€“100
}

export function calcularResumoCiclo(instancias: InstanciaTarefa[]): ResumoCiclo {
  const total = instancias.length;
  const concluidas = instancias.filter((i) => i.status === 'concluida').length;
  const pendentes = total - concluidas;
  const percentual = total > 0 ? Math.round((concluidas / total) * 100) : 0;
  return { total, concluidas, pendentes, percentual };
}

// ---------------------------------------------------------------------------
// AtualizaÃ§Ã£o de status de ciclos (cronjob-like, chamado na abertura do app)
// ---------------------------------------------------------------------------

/**
 * Verifica e atualiza o status dos ciclos do mÃªs atual.
 * Deve ser chamado periodicamente (ex.: na abertura do app ou a cada hora).
 *
 * - Ciclos com `inicioCiclo` no passado e `fimCiclo` no futuro â†’ 'ativo'
 * - Ciclos com `fimCiclo` no passado â†’ 'encerrado'
 * - Demais â†’ 'futuro'
 */
export async function atualizarStatusCiclos(moradiaId: string): Promise<void> {
  const agora = new Date();
  const q = query(
    collection(db, 'ciclos'),
    where('moradiaId', '==', moradiaId),
    where('ano', '==', agora.getFullYear()),
    where('mes', '==', agora.getMonth()),
  );
  const snapshot = await getDocs(q);
  const batch = writeBatch(db);

  snapshot.docs.forEach((docSnap) => {
    const dados = docSnap.data();
    const inicio: Date = dados.inicioCiclo?.toDate?.() ?? new Date(0);
    const fim: Date = dados.fimCiclo?.toDate?.() ?? new Date(0);

    let novoStatus: StatusCiclo;
    if (agora >= inicio && agora <= fim) {
      novoStatus = 'ativo';
    } else if (agora > fim) {
      novoStatus = 'encerrado';
    } else {
      novoStatus = 'futuro';
    }

    if (dados.status !== novoStatus) {
      batch.update(docSnap.ref, { status: novoStatus });
    }
  });

  await batch.commit();
}

