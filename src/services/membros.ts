/**
 * Moradores de uma moradia e quem participa dos sorteios.
 *
 * Quem fica fora do sorteio continua na moradia, só não recebe tarefas a partir
 * do próximo sorteio semanal. A semana em andamento não muda.
 */

import { collection, doc, getDoc, getDocs, updateDoc, writeBatch } from 'firebase/firestore';

import { db } from '../firebaseConfig';
import { PerfilUsuario, Papel, ehAdministrador } from './moradia';
import { PermissaoNegadaError } from './tarefas';

export interface Membro {
  uid: string;
  nome: string;
  papel: Papel;
  fotoUrl?: string;
  participaDoSorteio: boolean;
}

/** Sem o campo gravado, o morador participa: é o comportamento de antes dessa opção existir. */
export function participaDoSorteio(dadosMembro: { participaDoSorteio?: unknown }): boolean {
  return dadosMembro.participaDoSorteio !== false;
}

export async function listarMembros(moradiaId: string): Promise<Membro[]> {
  const snapshot = await getDocs(collection(db, 'moradias', moradiaId, 'membros'));

  const membros = await Promise.all(
    snapshot.docs.map(async (membroDoc) => {
      const dados = membroDoc.data();
      // O nome de cadastro fica no documento do usuário; o apelido, no de membro
      const usuarioSnap = await getDoc(doc(db, 'usuarios', membroDoc.id)).catch(() => null);
      const usuario = usuarioSnap?.exists() ? usuarioSnap.data() : null;

      const nome =
        dados.apelido?.trim() ||
        usuario?.nome?.trim() ||
        (typeof dados.email === 'string' ? dados.email.split('@')[0] : '') ||
        'Morador';

      return {
        uid: membroDoc.id,
        nome,
        papel: dados.papel === 'admin' ? 'admin' : 'morador',
        fotoUrl: usuario?.fotoUrl || dados.fotoUrl || undefined,
        participaDoSorteio: participaDoSorteio(dados),
      } satisfies Membro;
    }),
  );

  // Admins primeiro, depois por nome
  return membros.sort(
    (a, b) =>
      Number(b.papel === 'admin') - Number(a.papel === 'admin') || a.nome.localeCompare(b.nome, 'pt-BR'),
  );
}

/** Torna um morador administrador da moradia. Quem promove continua admin. */
export async function promoverAdmin(perfil: PerfilUsuario | null, uid: string): Promise<void> {
  if (!perfil || !ehAdministrador(perfil)) {
    throw new PermissaoNegadaError('Apenas administradores da moradia podem promover moradores.');
  }
  await updateDoc(doc(db, 'moradias', perfil.moradiaId, 'membros', uid), { papel: 'admin' });
}

/**
 * Grava quem participa dos próximos sorteios. Vale a partir da próxima semana.
 * `participacao` traz só os moradores que mudaram: uid -> participa.
 */
export async function salvarParticipacaoNoSorteio(
  perfil: PerfilUsuario | null,
  participacao: Record<string, boolean>,
): Promise<void> {
  if (!perfil || !ehAdministrador(perfil)) {
    throw new PermissaoNegadaError('Apenas administradores da moradia podem gerenciar moradores.');
  }

  const lote = writeBatch(db);
  Object.entries(participacao).forEach(([uid, participa]) => {
    lote.update(doc(db, 'moradias', perfil.moradiaId, 'membros', uid), { participaDoSorteio: participa });
  });
  // Vale a partir do próximo sorteio semanal; a semana em andamento não muda
  await lote.commit();
}
