import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { PerfilUsuario, ehAdministrador } from './moradia';
import {
  DadosNovaTarefa,
  Tarefa,
  proximoSorteioElegivel,
  validarDadosTarefa,
} from '../types/tarefa';
import { rodarMotorRotacao } from './ciclos';

export class PermissaoNegadaError extends Error {
  constructor(mensagem = 'Apenas administradores da moradia podem gerenciar tarefas.') {
    super(mensagem);
    this.name = 'PermissaoNegadaError';
  }
}

export class DadosInvalidosError extends Error {
  erros: string[];
  constructor(erros: string[]) {
    super(erros.join('\n'));
    this.name = 'DadosInvalidosError';
    this.erros = erros;
  }
}

/** Dados de saída do RF4. */
export interface ConfirmacaoCadastro {
  id: string;
  nome: string;
  proximoSorteio: Date;
}

export async function cadastrarTarefa(
  perfil: PerfilUsuario | null,
  dados: DadosNovaTarefa,
): Promise<ConfirmacaoCadastro> {
  if (!perfil) throw new PermissaoNegadaError('Faça login para cadastrar tarefas.');
  if (!ehAdministrador(perfil)) throw new PermissaoNegadaError();

  const erros = validarDadosTarefa(dados);
  if (erros.length > 0) throw new DadosInvalidosError(erros);

  const sorteio = proximoSorteioElegivel(dados.janelaAntecedenciaHoras);

  const referencia = await addDoc(collection(db, 'tarefas'), {
    moradiaId: perfil.moradiaId,
    nome: dados.nome.trim(),
    frequencia: dados.frequencia,
    pesoDificuldade: dados.pesoDificuldade,
    prazoConclusaoDias: dados.prazoConclusaoDias,
    janelaAntecedenciaHoras: dados.janelaAntecedenciaHoras,
    ativa: true,
    disponivelParaSorteio: true,
    proximoSorteioElegivel: Timestamp.fromDate(sorteio),
    criadaPor: perfil.uid,
    criadaEm: serverTimestamp(),
  });

  const confirmacao: ConfirmacaoCadastro = {
    id: referencia.id,
    nome: dados.nome.trim(),
    proximoSorteio: sorteio,
  };

  await reSortear(perfil.moradiaId, 'cadastro');

  return confirmacao;
}

export async function atualizarTarefa(
  perfil: PerfilUsuario | null,
  id: string,
  dados: DadosNovaTarefa,
): Promise<void> {
  if (!perfil) throw new PermissaoNegadaError('Faça login para editar tarefas.');
  if (!ehAdministrador(perfil)) throw new PermissaoNegadaError();

  const erros = validarDadosTarefa(dados);
  if (erros.length > 0) throw new DadosInvalidosError(erros);

  await updateDoc(doc(db, 'tarefas', id), {
    nome: dados.nome.trim(),
    frequencia: dados.frequencia,
    pesoDificuldade: dados.pesoDificuldade,
    prazoConclusaoDias: dados.prazoConclusaoDias,
    janelaAntecedenciaHoras: dados.janelaAntecedenciaHoras,
    proximoSorteioElegivel: Timestamp.fromDate(proximoSorteioElegivel(dados.janelaAntecedenciaHoras)),
    atualizadaEm: serverTimestamp(),
  });

  await reSortear(perfil.moradiaId, 'edição');
}

/**
 * Roda o motor de rotação depois de uma mudança nas tarefas ou nos participantes.
 * Ciclos já publicados são mantidos; só os restantes são sorteados de novo.
 * Se o motor falhar, a mudança que o disparou não é desfeita.
 */
export async function reSortear(moradiaId: string, motivo: string): Promise<void> {
  try {
    const tarefas = await listarTarefas(moradiaId);
    await rodarMotorRotacao(moradiaId, tarefas);
  } catch (erroMotor) {
    console.warn(`[Motor de Rotação] Falha ao (re)sortear após ${motivo}:`, erroMotor);
  }
}

export async function listarTarefas(moradiaId: string): Promise<Tarefa[]> {
  const consulta = query(collection(db, 'tarefas'), where('moradiaId', '==', moradiaId));
  const snapshot = await getDocs(consulta);

  return snapshot.docs
    .map((documento) => paraTarefa(documento.id, documento.data()))
    // Ordenação no cliente para não exigir índice composto no Firestore.
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export async function buscarTarefaPorId(id: string): Promise<Tarefa | null> {
  const snap = await getDoc(doc(db, 'tarefas', id));
  if (!snap.exists()) return null;
  return paraTarefa(snap.id, snap.data());
}

/** Converte o documento do Firestore em Tarefa, com os padrões dos campos opcionais. */
function paraTarefa(id: string, dados: any): Tarefa {
  return {
    id,
    moradiaId: dados.moradiaId,
    nome: dados.nome,
    frequencia: dados.frequencia,
    pesoDificuldade: dados.pesoDificuldade ?? 1,
    prazoConclusaoDias: dados.prazoConclusaoDias ?? null,
    janelaAntecedenciaHoras: dados.janelaAntecedenciaHoras ?? null,
    ativa: dados.ativa ?? true,
    disponivelParaSorteio: dados.disponivelParaSorteio ?? true,
    proximoSorteioElegivel: dados.proximoSorteioElegivel?.toDate?.() ?? null,
    criadaPor: dados.criadaPor ?? '',
    criadaEm: dados.criadaEm?.toDate?.() ?? null,
    fotos: dados.fotos ?? [],
    descricao: dados.descricao ?? undefined,
  };
}

export async function excluirTarefa(perfil: PerfilUsuario | null, id: string): Promise<void> {
  if (!ehAdministrador(perfil)) throw new PermissaoNegadaError();
  await deleteDoc(doc(db, 'tarefas', id));
  if (perfil) await reSortear(perfil.moradiaId, 'exclusão');
}
