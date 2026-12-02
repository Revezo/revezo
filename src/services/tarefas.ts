import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  deleteField,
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

  // A tarefa entra no primeiro sorteio semanal que respeita a janela de antecedência
  const sorteio = proximoSorteioElegivel(dados.janelaAntecedenciaHoras, new Date(), perfil.inicioSemana);

  const descricao = dados.descricao?.trim();
  const referencia = await addDoc(collection(db, 'tarefas'), {
    moradiaId: perfil.moradiaId,
    nome: dados.nome.trim(),
    // Sem descrição, os detalhes mostram o texto padrão
    ...(descricao ? { descricao } : {}),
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
    // Apagar o texto volta para a descrição padrão
    descricao: dados.descricao?.trim() || deleteField(),
    frequencia: dados.frequencia,
    pesoDificuldade: dados.pesoDificuldade,
    prazoConclusaoDias: dados.prazoConclusaoDias,
    janelaAntecedenciaHoras: dados.janelaAntecedenciaHoras,
    proximoSorteioElegivel: Timestamp.fromDate(
      proximoSorteioElegivel(dados.janelaAntecedenciaHoras, new Date(), perfil.inicioSemana),
    ),
    atualizadaEm: serverTimestamp(),
  });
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
  // As ocorrências já sorteadas na semana atual continuam; a tarefa sai do próximo sorteio
  await deleteDoc(doc(db, 'tarefas', id));
}
