import { User } from 'firebase/auth';
import {
  DocumentReference,
  addDoc,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { DiaInicioSemana, lerDiaInicioSemana } from '../types/tarefa';

export type Papel = 'admin' | 'morador';

export interface PerfilUsuario {
  uid: string;
  email: string | null;
  /** Nome exibido no app: o apelido da moradia ou, sem apelido, o nome de cadastro. */
  nome: string;
  /** Nome completo informado no cadastro (independe da moradia). */
  nomeCadastro: string;
  apelido?: string;
  /** Chave da foto de perfil no R2 (ou URL), quando o usuário tem foto. */
  fotoUrl?: string;
  moradiaId: string;
  moradiaNome: string;
  /** Dia em que a semana da moradia começa e o sorteio acontece. */
  inicioSemana: DiaInicioSemana;
  papel: Papel;
  /** Criou a moradia: é admin para sempre e é o único que rebaixa administradores. */
  ehFundador: boolean;
}

/** Pré-condição do RF4: só administradores cadastram tarefas. */
export function ehAdministrador(perfil: PerfilUsuario | null): boolean {
  return perfil?.papel === 'admin';
}

/**
 * @param buscarOutraMoradia Se o usuário não for mais membro da moradia ativa (ex.: ela foi
 * encerrada), troca para outra moradia dele. Desligado na segunda tentativa, para não repetir.
 */
export async function carregarPerfil(
  usuario: User,
  buscarOutraMoradia = true,
): Promise<PerfilUsuario | null> {
  const perfilSnap = await getDoc(doc(db, 'usuarios', usuario.uid));
  if (!perfilSnap.exists()) return null;

  const dados = perfilSnap.data();
  const moradiaId: string | undefined = dados.moradiaId;
  // Sem moradia ativa, mas talvez membro de alguma: abre uma delas
  if (!moradiaId) return buscarOutraMoradia ? irParaOutraMoradia(usuario, false) : null;

  // O papel vale dentro da moradia, então a fonte da verdade é o documento de membro.
  const membroSnap = await getDoc(doc(db, 'moradias', moradiaId, 'membros', usuario.uid));
  if (!membroSnap.exists()) {
    return buscarOutraMoradia ? irParaOutraMoradia(usuario, true) : null;
  }
  const membroDados = membroSnap.data();
  const papel: Papel = membroDados.papel === 'admin' ? 'admin' : 'morador';

  const moradiaSnap = await getDoc(doc(db, 'moradias', moradiaId));
  if (papel === 'admin' && moradiaSnap.exists()) {
    await garantirConvite(moradiaId, moradiaSnap.data()).catch((erro) => {
      console.warn('Não foi possível registrar o convite da moradia:', erro);
    });
  }

  // Nome a ser exibido:
  // Se o usuário inseriu um apelido específico para esta moradia, tem precedência.
  // Caso contrário, usa o nome que ele cadastrou no Firebase (dados.nome ou displayName).
  const apelidoMoradia = membroDados.apelido?.trim();
  const nomeCadastrado = dados.nome?.trim() || usuario.displayName?.trim();
  const nomeFinal = (apelidoMoradia && apelidoMoradia.length > 0)
    ? apelidoMoradia
    : (nomeCadastrado || (usuario.email ? usuario.email.split('@')[0] : 'Morador'));

  return {
    uid: usuario.uid,
    email: usuario.email,
    nome: nomeFinal,
    nomeCadastro: nomeCadastrado || '',
    apelido: apelidoMoradia || undefined,
    fotoUrl: typeof dados.fotoUrl === 'string' && dados.fotoUrl ? dados.fotoUrl : undefined,
    moradiaId,
    moradiaNome: moradiaSnap.exists() ? moradiaSnap.data().nome ?? 'Moradia' : 'Moradia',
    inicioSemana: lerDiaInicioSemana(moradiaSnap.exists() ? moradiaSnap.data().inicioSemana : undefined),
    papel,
    ehFundador: moradiaSnap.exists() && moradiaSnap.data().criadaPor === usuario.uid,
  };
}

/**
 * Abre outra moradia do usuário, se houver: ele saiu da ativa (ou ela foi encerrada), ou não
 * tinha nenhuma ativa. Sem nenhuma, o app mostra a tela de criar ou entrar com código.
 * @param limparAtiva Apaga a moradia ativa que não vale mais.
 */
async function irParaOutraMoradia(usuario: User, limparAtiva: boolean): Promise<PerfilUsuario | null> {
  const { administra, participa } = await buscarMinhasMoradias(usuario.uid);
  const proxima = [...administra, ...participa][0];
  if (proxima) {
    await alterarMoradiaAtiva(usuario.uid, proxima.id);
    return carregarPerfil(usuario, false);
  }
  if (!limparAtiva) return null;
  await setDoc(
    doc(db, 'usuarios', usuario.uid),
    { moradiaId: deleteField(), papel: deleteField(), atualizadoEm: serverTimestamp() },
    { merge: true },
  );
  return null;
}

function gerarStringAleatoria(tamanho: number) {
  const caracteres = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let resultado = '';
  for (let i = 0; i < tamanho; i++) {
    resultado += caracteres.charAt(Math.floor(Math.random() * caracteres.length));
  }
  return resultado;
}

async function gerarCodigoConviteUnico(): Promise<string> {
  let codigoUnico = false;
  let codigo = '';

  while (!codigoUnico) {
    codigo = `MOR-${gerarStringAleatoria(4)}`;
    
    const convite = await getDoc(doc(db, 'convites', codigo));
    codigoUnico = !convite.exists();
  }

  return codigo;
}

const NOME_MORADIA_MINIMO = 3;

/** Nome sem espaços nas pontas; lança erro se for curto demais. */
function validarNomeMoradia(nomeMoradia: string): string {
  const nome = nomeMoradia.trim();
  if (nome.length < NOME_MORADIA_MINIMO) {
    throw new Error(`O nome da moradia precisa de pelo menos ${NOME_MORADIA_MINIMO} caracteres.`);
  }
  return nome;
}

/** Liga o código de convite à moradia, para quem tiver o código conseguir entrar. */
async function registrarConvite(codigo: string, moradiaId: string, criadaPor: string): Promise<void> {
  await setDoc(doc(db, 'convites', codigo), { moradiaId, criadaPor });
}

/**
 * Moradias criadas antes da coleção de convites não têm o documento do código.
 * Quando um admin abre o app, o convite é criado e o código volta a funcionar.
 */
async function garantirConvite(moradiaId: string, dadosMoradia: Record<string, any>): Promise<void> {
  const codigo = dadosMoradia.codigoConvite;
  if (typeof codigo !== 'string' || !codigo) return;
  const convite = await getDoc(doc(db, 'convites', codigo));
  if (!convite.exists()) await registrarConvite(codigo, moradiaId, dadosMoradia.criadaPor ?? '');
}

/** Cria a moradia e torna quem criou o administrador dela. */
export async function criarMoradiaComoAdmin(
  usuario: User, 
  nomeMoradia: string, 
  endereco: string = '',
  apelido: string = ''
): Promise<{perfil: PerfilUsuario; codigoConvite: string}> {

  const nome = validarNomeMoradia(nomeMoradia);

  const codigoConvite = await gerarCodigoConviteUnico();

  const moradiaRef = await addDoc(collection(db, 'moradias'), {
    nome,
    endereco: endereco.trim(),
    codigoConvite,
    criadaPor: usuario.uid,
    criadaEm: serverTimestamp(),
    membrosIds: [usuario.uid],
  });

  // Busca o nome de cadastro prévio para fallback
  let nomeCadastrado = '';
  const usuarioSnap = await getDoc(doc(db, 'usuarios', usuario.uid));
  if (usuarioSnap.exists() && usuarioSnap.data().nome) {
    nomeCadastrado = usuarioSnap.data().nome;
  }
  const nomePadrao = nomeCadastrado || usuario.displayName?.trim() || (usuario.email?.split('@')[0] ?? 'Morador');
  const apelidoInformado = apelido.trim();
  const nomeUsuario = apelidoInformado || nomePadrao;

  await setDoc(doc(db, 'moradias', moradiaRef.id, 'membros', usuario.uid), {
    papel: 'admin',
    apelido: apelidoInformado,
    email: usuario.email ?? null,
    pontosAcumulados: 0,
    entrouEm: serverTimestamp(),
  });

  await registrarConvite(codigoConvite, moradiaRef.id, usuario.uid);

  await setDoc(
    doc(db, 'usuarios', usuario.uid),
    {
      email: usuario.email ?? null,
      nome: nomeCadastrado || nomeUsuario,
      moradiaId: moradiaRef.id,
      papel: 'admin',
      atualizadoEm: serverTimestamp(),
    },
    { merge: true },
  );

  const perfil: PerfilUsuario = {
    uid: usuario.uid,
    email: usuario.email,
    nome: nomeUsuario,
    nomeCadastro: nomeCadastrado || nomeUsuario,
    apelido: apelidoInformado || undefined,
    moradiaId: moradiaRef.id,
    moradiaNome: nome,
    inicioSemana: lerDiaInicioSemana(undefined),
    papel: 'admin',
    ehFundador: true,
  };

  return { perfil, codigoConvite };
}

/** Entra em uma moradia existente através do código de convite como morador (não-admin). */
export async function entrarMoradiaComCodigo(
  usuario: User,
  codigoConvite: string,
  apelido: string = ''
): Promise<{ perfil: PerfilUsuario }> {
  const codigoFormatado = codigoConvite.trim().toUpperCase();
  if (!codigoFormatado) {
    throw new Error('Código inválido. Verifique o código e tente novamente.');
  }

  // O convite aponta a moradia do código; a busca direta em moradias não é permitida
  const conviteSnap = await getDoc(doc(db, 'convites', codigoFormatado));
  if (!conviteSnap.exists()) {
    throw new Error('Código inválido. Verifique o código e tente novamente.');
  }
  const { moradiaId, criadaPor } = conviteSnap.data() as { moradiaId: string; criadaPor: string };

  // Papel do usuário ao entrar por código: morador (a não ser que ele seja o criador original da moradia)
  const ehCriador = criadaPor === usuario.uid;
  const papel: Papel = ehCriador ? 'admin' : 'morador';

  const apelidoInformado = apelido.trim();
  let nomeCadastrado = '';
  const usuarioSnap = await getDoc(doc(db, 'usuarios', usuario.uid));
  if (usuarioSnap.exists() && usuarioSnap.data().nome) {
    nomeCadastrado = usuarioSnap.data().nome;
  }
  const nomePadrao = nomeCadastrado || usuario.displayName?.trim() || (usuario.email?.split('@')[0] ?? 'Morador');
  const nomeUsuario = apelidoInformado || nomePadrao;

  // 1. Registra o membro na subcoleção de membros (preserva pontos caso já tenha feito parte).
  //    O código informado vai junto: é ele que autoriza a entrada nas regras do Firestore.
  const membroRef = doc(db, 'moradias', moradiaId, 'membros', usuario.uid);
  const membroExistente = await getDoc(membroRef);
  const jaTemPontosNaMoradia =
    membroExistente.exists() && typeof membroExistente.data().pontosAcumulados === 'number';

  await setDoc(
    membroRef,
    {
      papel,
      apelido: apelidoInformado,
      email: usuario.email ?? null,
      codigoConvite: codigoFormatado,
      ...(jaTemPontosNaMoradia ? {} : { pontosAcumulados: 0 }),
      entrouEm: serverTimestamp(),
    },
    { merge: true },
  );

  // 2. Já como membro, entra na lista membrosIds da moradia
  const moradiaRef = doc(db, 'moradias', moradiaId);
  await updateDoc(moradiaRef, {
    membrosIds: arrayUnion(usuario.uid),
  });
  const moradiaSnap = await getDoc(moradiaRef);

  // 3. Atualiza o perfil e moradia ativa do usuário
  await setDoc(
    doc(db, 'usuarios', usuario.uid),
    {
      email: usuario.email ?? null,
      nome: nomeCadastrado || nomeUsuario,
      moradiaId,
      papel,
      atualizadoEm: serverTimestamp(),
    },
    { merge: true },
  );

  const perfil: PerfilUsuario = {
    uid: usuario.uid,
    email: usuario.email,
    nome: nomeUsuario,
    nomeCadastro: nomeCadastrado || nomeUsuario,
    apelido: apelidoInformado || undefined,
    moradiaId,
    moradiaNome: moradiaSnap.data()?.nome ?? 'Moradia',
    inicioSemana: lerDiaInicioSemana(moradiaSnap.data()?.inicioSemana),
    papel,
    ehFundador: ehCriador,
  };

  return { perfil };
}

export interface MoradiaResumo {
  id: string;
  nome: string;
  endereco: string;
  papel: Papel;
  totalMoradores: number;
}

export async function buscarMinhasMoradias(uid: string) {
  const q = query(collection(db, 'moradias'), where('membrosIds', 'array-contains', uid));
  const snapshot = await getDocs(q);

  // O papel vale por moradia e fica no documento de membro (quem foi promovido também é admin)
  const resumos = await Promise.all(
    snapshot.docs.map(async (docSnap): Promise<MoradiaResumo> => {
      const dados = docSnap.data();
      const membroSnap = await getDoc(doc(db, 'moradias', docSnap.id, 'membros', uid));
      return {
        id: docSnap.id,
        nome: dados.nome,
        endereco: dados.endereco || '',
        papel: membroSnap.data()?.papel === 'admin' ? 'admin' : 'morador',
        totalMoradores: dados.membrosIds?.length || 1,
      };
    }),
  );

  const administra = resumos.filter((m) => m.papel === 'admin');
  const participa = resumos.filter((m) => m.papel !== 'admin');

  return { administra, participa };
}

export async function alterarMoradiaAtiva(uid: string, moradiaId: string) {
  const membroSnap = await getDoc(doc(db, 'moradias', moradiaId, 'membros', uid));
  const papel: Papel = (membroSnap.exists() && membroSnap.data().papel === 'admin') ? 'admin' : 'morador';

  await setDoc(
    doc(db, 'usuarios', uid), 
    { 
      moradiaId: moradiaId,
      papel,
      atualizadoEm: serverTimestamp() 
    }, 
    { merge: true }
  );
}

export async function buscarMoradiaPorId(
  moradiaId: string,
): Promise<{ id: string; nome: string; endereco?: string; codigoConvite?: string } | null> {
  const snap = await getDoc(doc(db, 'moradias', moradiaId));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    id: snap.id,
    nome: d.nome ?? 'Moradia',
    endereco: d.endereco || '',
    codigoConvite: d.codigoConvite || '',
  };
}

/** Atualiza nome e endereço da moradia. Só administradores. */
export async function atualizarDadosMoradia(
  perfil: PerfilUsuario | null,
  dados: { nome: string; endereco: string },
): Promise<void> {
  if (!perfil || !ehAdministrador(perfil)) {
    throw new Error('Apenas administradores da moradia podem editar estes dados.');
  }
  await updateDoc(doc(db, 'moradias', perfil.moradiaId), {
    nome: validarNomeMoradia(dados.nome),
    endereco: dados.endereco.trim(),
  });
}

/**
 * Escolhe o dia em que a semana da moradia começa (e o sorteio acontece). Só administradores.
 * A semana em andamento não muda: o novo dia vale a partir da próxima.
 */
export async function atualizarInicioSemana(
  perfil: PerfilUsuario | null,
  inicioSemana: DiaInicioSemana,
): Promise<void> {
  if (!perfil || !ehAdministrador(perfil)) {
    throw new Error('Apenas administradores da moradia podem mudar o início da semana.');
  }
  await updateDoc(doc(db, 'moradias', perfil.moradiaId), { inicioSemana });
}

/**
 * Troca o código de convite da moradia. O código antigo deixa de funcionar na hora;
 * quem já entrou continua na moradia. Só administradores.
 */
export async function gerarNovoCodigoConvite(perfil: PerfilUsuario | null): Promise<string> {
  if (!perfil || !ehAdministrador(perfil)) {
    throw new Error('Apenas administradores da moradia podem gerar um novo código.');
  }
  const moradiaRef = doc(db, 'moradias', perfil.moradiaId);
  const moradiaSnap = await getDoc(moradiaRef);
  const dados = moradiaSnap.data();
  if (!dados) throw new Error('Moradia não encontrada.');

  const novoCodigo = await gerarCodigoConviteUnico();

  // Tudo de uma vez: a moradia nunca fica com um código sem convite
  const lote = writeBatch(db);
  lote.update(moradiaRef, { codigoConvite: novoCodigo });
  lote.set(doc(db, 'convites', novoCodigo), { moradiaId: perfil.moradiaId, criadaPor: dados.criadaPor ?? '' });
  if (dados.codigoConvite) lote.delete(doc(db, 'convites', dados.codigoConvite));
  await lote.commit();

  return novoCodigo;
}

/** O Firestore aceita até 500 operações por lote; fica uma folga. */
const OPERACOES_POR_LOTE = 450;

async function apagarEmLotes(referencias: DocumentReference[]): Promise<void> {
  for (let inicio = 0; inicio < referencias.length; inicio += OPERACOES_POR_LOTE) {
    const lote = writeBatch(db);
    referencias.slice(inicio, inicio + OPERACOES_POR_LOTE).forEach((ref) => lote.delete(ref));
    await lote.commit();
  }
}

/**
 * Encerra a moradia para todos: apaga trocas, tarefas dos ciclos, ciclos, tarefas, o convite,
 * os moradores e a moradia. As fotos de comprovação ficam no R2. Só administradores, e só
 * depois de digitar o nome da moradia.
 *
 * A ordem importa: o documento de membro do admin e a moradia saem por último, para ele
 * continuar admin até o fim. Se algo falhar no meio, dá para tentar de novo.
 */
export async function encerrarMoradia(perfil: PerfilUsuario | null, nomeDigitado: string): Promise<void> {
  if (!perfil || !ehAdministrador(perfil)) {
    throw new Error('Apenas administradores da moradia podem encerrá-la.');
  }
  const { moradiaId, uid } = perfil;
  const moradiaRef = doc(db, 'moradias', moradiaId);
  const moradiaSnap = await getDoc(moradiaRef);
  const dados = moradiaSnap.data();
  if (!dados) throw new Error('Moradia não encontrada.');
  if (!nomeConfere(nomeDigitado, dados.nome ?? '')) {
    throw new Error('O nome digitado não é o da moradia.');
  }

  const daMoradia = async (colecao: string) =>
    (await getDocs(query(collection(db, colecao), where('moradiaId', '==', moradiaId)))).docs.map((d) => d.ref);

  const [trocas, instancias, ciclos, tarefas, membrosSnap] = await Promise.all([
    daMoradia('trocas'),
    daMoradia('instancias_tarefa'),
    daMoradia('ciclos'),
    daMoradia('tarefas'),
    getDocs(collection(db, 'moradias', moradiaId, 'membros')),
  ]);
  const outrosMembros = membrosSnap.docs.filter((d) => d.id !== uid).map((d) => d.ref);
  const convite = dados.codigoConvite ? [doc(db, 'convites', dados.codigoConvite)] : [];

  await apagarEmLotes([
    ...trocas,
    ...instancias,
    ...ciclos,
    ...tarefas,
    ...convite,
    ...outrosMembros,
    moradiaRef,
    doc(db, 'moradias', moradiaId, 'membros', uid),
  ]);
}

/** Compara o nome digitado com o da moradia, sem diferenciar maiúsculas e espaços nas pontas. */
export function nomeConfere(digitado: string, nomeDaMoradia: string): boolean {
  const normalizar = (texto: string) => texto.trim().toLocaleLowerCase('pt-BR');
  return normalizar(digitado) !== '' && normalizar(digitado) === normalizar(nomeDaMoradia);
}
