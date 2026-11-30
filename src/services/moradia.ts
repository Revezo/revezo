import { User } from 'firebase/auth';
import {
  addDoc,
  arrayUnion,
  collection,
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

export type Papel = 'admin' | 'morador';

export interface PerfilUsuario {
  uid: string;
  email: string | null;
  /** Nome exibido no app: o apelido da moradia ou, sem apelido, o nome de cadastro. */
  nome: string;
  /** Nome completo informado no cadastro (independe da moradia). */
  nomeCadastro: string;
  apelido?: string;
  moradiaId: string;
  moradiaNome: string;
  papel: Papel;
}

/** Pré-condição do RF4: só administradores cadastram tarefas. */
export function ehAdministrador(perfil: PerfilUsuario | null): boolean {
  return perfil?.papel === 'admin';
}

export async function carregarPerfil(usuario: User): Promise<PerfilUsuario | null> {
  const perfilSnap = await getDoc(doc(db, 'usuarios', usuario.uid));
  if (!perfilSnap.exists()) return null;

  const dados = perfilSnap.data();
  const moradiaId: string | undefined = dados.moradiaId;
  if (!moradiaId) return null;

  // O papel vale dentro da moradia, então a fonte da verdade é o documento de membro.
  const membroSnap = await getDoc(doc(db, 'moradias', moradiaId, 'membros', usuario.uid));
  const membroDados = membroSnap.exists() ? membroSnap.data() : null;
  const papel: Papel = (membroDados ? membroDados.papel : dados.papel) === 'admin'
    ? 'admin'
    : 'morador';

  const moradiaSnap = await getDoc(doc(db, 'moradias', moradiaId));
  if (papel === 'admin' && moradiaSnap.exists()) {
    await garantirConvite(moradiaId, moradiaSnap.data()).catch((erro) => {
      console.warn('Não foi possível registrar o convite da moradia:', erro);
    });
  }

  // Nome a ser exibido:
  // Se o usuário inseriu um apelido específico para esta moradia, tem precedência.
  // Caso contrário, usa o nome que ele cadastrou no Firebase (dados.nome ou displayName).
  const apelidoMoradia = membroDados?.apelido?.trim();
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
    moradiaId,
    moradiaNome: moradiaSnap.exists() ? moradiaSnap.data().nome ?? 'Moradia' : 'Moradia',
    papel,
  };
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
    papel: 'admin',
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
    papel,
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
