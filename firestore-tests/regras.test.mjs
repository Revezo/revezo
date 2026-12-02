/**
 * Testes das regras do Firestore (firestore.rules) no emulador.
 * Cada teste faz as mesmas leituras e gravações que o app faz em um fluxo.
 *
 * Rodar: npm run test:rules
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';

import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const MORADIA = 'moradia-1';
const CODIGO = 'MOR-AAAA';

let ambiente;

/** Firestore de um usuário logado (uid) ou de alguém sem login (null). */
const como = (uid) => (uid ? ambiente.authenticatedContext(uid) : ambiente.unauthenticatedContext()).firestore();

before(async () => {
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-revezo',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});

after(async () => {
  await ambiente.cleanup();
});

// Moradia com um admin e um morador, uma tarefa, um ciclo, duas instâncias e uma troca pendente
beforeEach(async () => {
  await ambiente.clearFirestore();
  await ambiente.withSecurityRulesDisabled(async (contexto) => {
    const db = contexto.firestore();
    await setDoc(doc(db, 'moradias', MORADIA), {
      nome: 'Apartamento 302',
      codigoConvite: CODIGO,
      criadaPor: 'admin',
      membrosIds: ['admin', 'morador'],
    });
    await setDoc(doc(db, 'moradias', MORADIA, 'membros', 'admin'), { papel: 'admin', pontosAcumulados: 0 });
    await setDoc(doc(db, 'moradias', MORADIA, 'membros', 'morador'), { papel: 'morador', pontosAcumulados: 0 });
    await setDoc(doc(db, 'convites', CODIGO), { moradiaId: MORADIA, criadaPor: 'admin' });
    await setDoc(doc(db, 'usuarios', 'morador'), { nome: 'Morador', moradiaId: MORADIA });
    await setDoc(doc(db, 'tarefas', 'tarefa-1'), { moradiaId: MORADIA, nome: 'Lavar louças', pesoDificuldade: 3 });
    await setDoc(doc(db, 'ciclos', 'ciclo-1'), { moradiaId: MORADIA, mes: 10, ano: 2026, numeroCiclo: 1, status: 'futuro' });
    await setDoc(doc(db, 'instancias_tarefa', 'inst-morador'), {
      moradiaId: MORADIA, cicloId: 'ciclo-1', usuarioId: 'morador', usuarioNome: 'Morador', status: 'pendente', fotos: [],
    });
    await setDoc(doc(db, 'instancias_tarefa', 'inst-admin'), {
      moradiaId: MORADIA, cicloId: 'ciclo-1', usuarioId: 'admin', usuarioNome: 'Admin', status: 'pendente', fotos: [],
    });
    await setDoc(doc(db, 'trocas', 'troca-1'), {
      moradiaId: MORADIA,
      proponenteId: 'admin', proponenteNome: 'Admin', instanciaOrigemId: 'inst-admin',
      destinatarioId: 'morador', destinatarioNome: 'Morador', instanciaSolicitadaId: 'inst-morador',
      status: 'pendente',
    });
  });
});

// ---------------------------------------------------------------------------

describe('criar moradia', () => {
  test('quem cria vira admin e registra o convite', async () => {
    const db = como('novo');
    const codigo = 'MOR-NOVO';
    await assertSucceeds(getDoc(doc(db, 'convites', codigo))); // checagem de código repetido
    const ref = await assertSucceeds(
      addDoc(collection(db, 'moradias'), {
        nome: 'Casa nova', codigoConvite: codigo, criadaPor: 'novo', criadaEm: serverTimestamp(), membrosIds: ['novo'],
      }),
    );
    await assertSucceeds(
      setDoc(doc(db, 'moradias', ref.id, 'membros', 'novo'), { papel: 'admin', apelido: '', pontosAcumulados: 0 }),
    );
    await assertSucceeds(setDoc(doc(db, 'convites', codigo), { moradiaId: ref.id, criadaPor: 'novo' }));
    await assertSucceeds(setDoc(doc(db, 'usuarios', 'novo'), { moradiaId: ref.id, papel: 'admin' }, { merge: true }));
  });

  test('não cria moradia em nome de outra pessoa', async () => {
    await assertFails(
      addDoc(collection(como('novo'), 'moradias'), { nome: 'X', criadaPor: 'outro', membrosIds: ['outro'] }),
    );
  });

  test('admin gera um código novo (mesmo lote do app) e o antigo some', async () => {
    const db = como('admin');
    const lote = writeBatch(db);
    lote.update(doc(db, 'moradias', MORADIA), { codigoConvite: 'MOR-BBBB' });
    lote.set(doc(db, 'convites', 'MOR-BBBB'), { moradiaId: MORADIA, criadaPor: 'admin' });
    lote.delete(doc(db, 'convites', CODIGO));
    await assertSucceeds(lote.commit());
    // Com o código antigo já não se entra
    await assertFails(
      setDoc(doc(como('novo'), 'moradias', MORADIA, 'membros', 'novo'), { papel: 'morador', codigoConvite: CODIGO }),
    );
  });

  test('morador não gera código novo', async () => {
    const db = como('morador');
    const lote = writeBatch(db);
    lote.update(doc(db, 'moradias', MORADIA), { codigoConvite: 'MOR-CCCC' });
    lote.set(doc(db, 'convites', 'MOR-CCCC'), { moradiaId: MORADIA, criadaPor: 'admin' });
    await assertFails(lote.commit());
  });

  test('não registra convite para moradia de outra pessoa', async () => {
    await assertFails(setDoc(doc(como('novo'), 'convites', CODIGO), { moradiaId: MORADIA, criadaPor: 'novo' }));
  });
});

describe('entrar por código', () => {
  test('quem tem o código entra como morador', async () => {
    const db = como('novo');
    const convite = await assertSucceeds(getDoc(doc(db, 'convites', CODIGO)));
    const moradiaId = convite.data().moradiaId;
    const membroRef = doc(db, 'moradias', moradiaId, 'membros', 'novo');
    await assertSucceeds(getDoc(membroRef)); // ainda não existe
    await assertSucceeds(
      setDoc(membroRef, { papel: 'morador', apelido: '', codigoConvite: CODIGO, pontosAcumulados: 0 }, { merge: true }),
    );
    await assertSucceeds(updateDoc(doc(db, 'moradias', moradiaId), { membrosIds: arrayUnion('novo') }));
    await assertSucceeds(getDoc(doc(db, 'moradias', moradiaId)));
  });

  test('código errado não entra', async () => {
    await assertFails(
      setDoc(doc(como('novo'), 'moradias', MORADIA, 'membros', 'novo'), { papel: 'morador', codigoConvite: 'MOR-ZZZZ' }),
    );
  });

  test('com o código não entra como admin', async () => {
    await assertFails(
      setDoc(doc(como('novo'), 'moradias', MORADIA, 'membros', 'novo'), { papel: 'admin', codigoConvite: CODIGO }),
    );
  });

  test('não se coloca em membrosIds sem ser membro', async () => {
    await assertFails(updateDoc(doc(como('novo'), 'moradias', MORADIA), { membrosIds: arrayUnion('novo') }));
  });

  test('membro não acrescenta outra pessoa em membrosIds', async () => {
    await assertFails(updateDoc(doc(como('morador'), 'moradias', MORADIA), { membrosIds: arrayUnion('amigo') }));
  });

  test('ninguém lista moradias pelo código nem lista convites', async () => {
    const db = como('novo');
    await assertFails(getDocs(query(collection(db, 'moradias'), where('codigoConvite', '==', CODIGO))));
    await assertFails(getDocs(collection(db, 'convites')));
  });

  test('sem login não lê convite', async () => {
    await assertFails(getDoc(doc(como(null), 'convites', CODIGO)));
  });
});

describe('minhas moradias', () => {
  test('lista as moradias em que o usuário está', async () => {
    const db = como('morador');
    const consulta = query(collection(db, 'moradias'), where('membrosIds', 'array-contains', 'morador'));
    await assertSucceeds(getDocs(consulta));
  });

  test('não lista todas as moradias', async () => {
    await assertFails(getDocs(collection(como('morador'), 'moradias')));
  });

  test('admin edita nome e endereço; morador não', async () => {
    const dados = { nome: 'Apto 302', endereco: 'Rua A, 1' };
    await assertFails(updateDoc(doc(como('morador'), 'moradias', MORADIA), dados));
    await assertSucceeds(updateDoc(doc(como('admin'), 'moradias', MORADIA), dados));
  });

  test('quem não é membro não lê a moradia', async () => {
    await assertFails(getDoc(doc(como('estranho'), 'moradias', MORADIA)));
  });
});

describe('documento de membro', () => {
  const meu = (uid) => doc(como(uid), 'moradias', MORADIA, 'membros', uid);

  test('morador muda o próprio apelido, pontos e melhor posição', async () => {
    await assertSucceeds(setDoc(meu('morador'), { apelido: 'Mor' }, { merge: true }));
    await assertSucceeds(setDoc(meu('morador'), { pontosAcumulados: 5, atualizadoEm: serverTimestamp() }, { merge: true }));
    await assertSucceeds(setDoc(meu('morador'), { melhorPosicao: 1 }, { merge: true }));
  });

  test('morador não vira admin', async () => {
    await assertFails(updateDoc(meu('morador'), { papel: 'admin' }));
  });

  test('morador não sai do sorteio sozinho', async () => {
    await assertFails(updateDoc(meu('morador'), { participaDoSorteio: false }));
  });

  test('morador não mexe no documento de outro', async () => {
    const db = como('morador');
    await assertFails(updateDoc(doc(db, 'moradias', MORADIA, 'membros', 'admin'), { apelido: 'x' }));
  });

  test('admin muda quem participa do sorteio', async () => {
    const db = como('admin');
    const lote = writeBatch(db);
    lote.update(doc(db, 'moradias', MORADIA, 'membros', 'morador'), { participaDoSorteio: false });
    await assertSucceeds(lote.commit());
  });

  test('admin promove um morador a admin; morador não promove ninguém', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'moradias', MORADIA, 'membros', 'outro'), { papel: 'morador' });
    });
    await assertFails(updateDoc(doc(como('morador'), 'moradias', MORADIA, 'membros', 'outro'), { papel: 'admin' }));
    await assertSucceeds(updateDoc(doc(como('admin'), 'moradias', MORADIA, 'membros', 'outro'), { papel: 'admin' }));
  });

  describe('fundador e rebaixamento', () => {
    // 'admin' é o fundador (criou a moradia); 'admin2' foi promovido depois
    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await setDoc(doc(db, 'moradias', MORADIA, 'membros', 'admin2'), { papel: 'admin' });
        await setDoc(doc(db, 'moradias', MORADIA, 'membros', 'admin3'), { papel: 'admin' });
      });
    });
    const membro = (quem, uid) => doc(como(quem), 'moradias', MORADIA, 'membros', uid);

    test('admin promovido também promove, mas não rebaixa outro admin', async () => {
      await assertSucceeds(updateDoc(membro('admin2', 'morador'), { papel: 'admin' }));
      await assertFails(updateDoc(membro('admin2', 'admin3'), { papel: 'morador' }));
    });

    test('o fundador rebaixa um admin a morador', async () => {
      await assertSucceeds(updateDoc(membro('admin', 'admin2'), { papel: 'morador' }));
    });

    test('ninguém rebaixa o fundador, nem ele mesmo', async () => {
      await assertFails(updateDoc(membro('admin2', 'admin'), { papel: 'morador' }));
      await assertFails(updateDoc(membro('admin', 'admin'), { papel: 'morador' }));
    });

    test('admin tira o fundador do sorteio; o fundador muda o próprio apelido', async () => {
      await assertSucceeds(updateDoc(membro('admin2', 'admin'), { participaDoSorteio: false }));
      await assertSucceeds(setDoc(membro('admin', 'admin'), { apelido: 'Fundador' }, { merge: true }));
    });

    test('admin remove um morador, mas não remove o fundador', async () => {
      await assertFails(deleteDoc(membro('admin2', 'admin')));
      await assertSucceeds(deleteDoc(membro('admin2', 'morador')));
    });

    test('admin promovido encerra a moradia: o fundador sai junto com ela', async () => {
      const db = como('admin2');
      const lote = writeBatch(db);
      [
        doc(db, 'moradias', MORADIA, 'membros', 'morador'),
        doc(db, 'moradias', MORADIA, 'membros', 'admin'),
        doc(db, 'moradias', MORADIA, 'membros', 'admin3'),
        doc(db, 'moradias', MORADIA),
        doc(db, 'moradias', MORADIA, 'membros', 'admin2'),
      ].forEach((ref) => lote.delete(ref));
      await assertSucceeds(lote.commit());
    });
  });

  test('membro lista os moradores; estranho não', async () => {
    await assertSucceeds(getDocs(collection(como('morador'), 'moradias', MORADIA, 'membros')));
    await assertFails(getDocs(collection(como('estranho'), 'moradias', MORADIA, 'membros')));
  });
});

describe('tarefas', () => {
  const daMoradia = (db) => query(collection(db, 'tarefas'), where('moradiaId', '==', MORADIA));

  test('membro lista as tarefas da moradia; estranho não', async () => {
    await assertSucceeds(getDocs(daMoradia(como('morador'))));
    await assertFails(getDocs(daMoradia(como('estranho'))));
  });

  test('só o admin cadastra, edita e remove', async () => {
    await assertFails(addDoc(collection(como('morador'), 'tarefas'), { moradiaId: MORADIA, nome: 'X' }));
    await assertFails(updateDoc(doc(como('morador'), 'tarefas', 'tarefa-1'), { nome: 'Outro nome' }));
    await assertSucceeds(addDoc(collection(como('admin'), 'tarefas'), { moradiaId: MORADIA, nome: 'X' }));
    await assertSucceeds(updateDoc(doc(como('admin'), 'tarefas', 'tarefa-1'), { nome: 'Outro nome' }));
  });

  test('morador registra conclusão e fotos', async () => {
    await assertSucceeds(
      updateDoc(doc(como('morador'), 'tarefas', 'tarefa-1'), {
        status: 'concluida', concluidaEm: serverTimestamp(), fotos: ['a'],
      }),
    );
  });
});

describe('ciclos', () => {
  const daMoradia = (db) => query(collection(db, 'ciclos'), where('moradiaId', '==', MORADIA));

  test('membro lista e atualiza só o status', async () => {
    const db = como('morador');
    await assertSucceeds(getDocs(daMoradia(db)));
    await assertSucceeds(updateDoc(doc(db, 'ciclos', 'ciclo-1'), { status: 'ativo' }));
    await assertFails(updateDoc(doc(db, 'ciclos', 'ciclo-1'), { numeroCiclo: 9 }));
  });

  test('admin cria ciclos e instâncias com qualquer id', async () => {
    const db = como('admin');
    const lote = writeBatch(db);
    lote.set(doc(collection(db, 'ciclos')), { moradiaId: MORADIA, status: 'futuro' });
    lote.set(doc(collection(db, 'instancias_tarefa')), { moradiaId: MORADIA, usuarioId: 'morador' });
    await assertSucceeds(lote.commit());
  });

  test('morador gera a semana como o app: transação que confere se ela já existe', async () => {
    const db = como('morador');
    const semanaId = `${MORADIA}_20261207`;
    // Gera uma semana grande (60 ocorrências) numa transação só, como garantirSemanaAtual
    await assertSucceeds(
      runTransaction(db, async (transacao) => {
        const semanaRef = doc(db, 'ciclos', semanaId);
        const snap = await transacao.get(semanaRef);
        if (snap.exists()) return;
        transacao.set(semanaRef, { moradiaId: MORADIA, tipo: 'semanal', status: 'ativo' });
        for (let i = 0; i < 60; i++) {
          transacao.set(doc(db, 'instancias_tarefa', `${semanaId}_${i}`), {
            moradiaId: MORADIA, cicloId: semanaId, usuarioId: i % 2 ? 'admin' : 'morador', status: 'pendente',
          });
        }
      }),
    );
    // A semana que já existe é lida normalmente
    await assertSucceeds(getDoc(doc(db, 'ciclos', semanaId)));
  });

  test('morador não gera semana com id livre, sem tipo, nem de outra moradia', async () => {
    const db = como('morador');
    await assertFails(addDoc(collection(db, 'ciclos'), { moradiaId: MORADIA, tipo: 'semanal' }));
    await assertFails(setDoc(doc(db, 'ciclos', `${MORADIA}_20261207`), { moradiaId: MORADIA }));
    await assertFails(setDoc(doc(db, 'ciclos', 'outra_20261207'), { moradiaId: 'outra', tipo: 'semanal' }));
  });

  test('morador não cria ocorrências fora do lote que gera a semana', async () => {
    const db = como('morador');
    // Semana que já existia
    await assertFails(
      setDoc(doc(db, 'instancias_tarefa', 'avulsa'), { moradiaId: MORADIA, cicloId: 'ciclo-1', usuarioId: 'morador' }),
    );
    // Semana que não existe nem é criada junto
    await assertFails(
      setDoc(doc(db, 'instancias_tarefa', 'avulsa-2'), {
        moradiaId: MORADIA, cicloId: `${MORADIA}_20261214`, usuarioId: 'morador',
      }),
    );
  });

  test('ler semana inexistente exige login', async () => {
    await assertSucceeds(getDoc(doc(como('estranho'), 'ciclos', `${MORADIA}_20261207`)));
    await assertFails(getDoc(doc(como(null), 'ciclos', `${MORADIA}_20261207`)));
  });

  test('estranho não lê', async () => {
    await assertFails(getDocs(daMoradia(como('estranho'))));
  });
});

describe('instâncias de tarefa', () => {
  test('membro consulta por moradia + ciclo e por moradia + usuário', async () => {
    const db = como('morador');
    const instancias = collection(db, 'instancias_tarefa');
    await assertSucceeds(getDocs(query(instancias, where('moradiaId', '==', MORADIA), where('cicloId', '==', 'ciclo-1'))));
    await assertSucceeds(getDocs(query(instancias, where('moradiaId', '==', MORADIA), where('usuarioId', '==', 'morador'))));
  });

  test('consulta só por ciclo é negada (precisa do filtro de moradia)', async () => {
    const db = como('morador');
    await assertFails(getDocs(query(collection(db, 'instancias_tarefa'), where('cicloId', '==', 'ciclo-1'))));
  });

  test('responsável conclui a própria tarefa', async () => {
    await assertSucceeds(
      updateDoc(doc(como('morador'), 'instancias_tarefa', 'inst-morador'), {
        status: 'concluida', concluidaEm: serverTimestamp(), fotos: ['a'],
      }),
    );
  });

  test('responsável não conclui sem foto, mas envia fotos antes de concluir', async () => {
    const ref = doc(como('morador'), 'instancias_tarefa', 'inst-morador');
    await assertFails(updateDoc(ref, { status: 'concluida', concluidaEm: serverTimestamp(), fotos: [] }));
    await assertSucceeds(updateDoc(ref, { fotos: ['a'] }));
  });

  test('não conclui a tarefa de outro', async () => {
    await assertFails(updateDoc(doc(como('morador'), 'instancias_tarefa', 'inst-admin'), { status: 'concluida' }));
  });

  test('responsável não passa a própria tarefa para outro sem troca', async () => {
    await assertFails(
      updateDoc(doc(como('morador'), 'instancias_tarefa', 'inst-morador'), { usuarioId: 'admin', usuarioNome: 'Admin' }),
    );
  });
});

describe('trocas', () => {
  test('destinatário aceita a troca (mesma transação do app)', async () => {
    const db = como('morador');
    await assertSucceeds(
      runTransaction(db, async (transacao) => {
        const trocaRef = doc(db, 'trocas', 'troca-1');
        const origemRef = doc(db, 'instancias_tarefa', 'inst-admin');
        const solicitadaRef = doc(db, 'instancias_tarefa', 'inst-morador');
        await transacao.get(trocaRef);
        await transacao.get(origemRef);
        await transacao.get(solicitadaRef);
        transacao.update(origemRef, { usuarioId: 'morador', usuarioNome: 'Morador', ultimaTrocaId: 'troca-1' });
        transacao.update(solicitadaRef, { usuarioId: 'admin', usuarioNome: 'Admin', ultimaTrocaId: 'troca-1' });
        transacao.update(trocaRef, { status: 'aceita', respondidaEm: serverTimestamp() });
      }),
    );
  });

  test('quem não é o destinatário não usa a troca para pegar tarefa', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'moradias', MORADIA, 'membros', 'terceiro'), { papel: 'morador' });
    });
    await assertFails(
      updateDoc(doc(como('terceiro'), 'instancias_tarefa', 'inst-admin'), {
        usuarioId: 'terceiro', usuarioNome: 'T', ultimaTrocaId: 'troca-1',
      }),
    );
  });

  test('morador propõe troca em nome próprio', async () => {
    const db = como('morador');
    await assertSucceeds(
      addDoc(collection(db, 'trocas'), { moradiaId: MORADIA, proponenteId: 'morador', destinatarioId: 'admin', status: 'pendente' }),
    );
    await assertFails(
      addDoc(collection(db, 'trocas'), { moradiaId: MORADIA, proponenteId: 'admin', destinatarioId: 'morador', status: 'pendente' }),
    );
  });

  test('quem finaliza a tarefa cancela as propostas pendentes com ela (como o app)', async () => {
    // O destinatário finaliza a tarefa pedida na troca e cancela a proposta
    const db = como('morador');
    const pedida = await getDocs(
      query(collection(db, 'trocas'), where('moradiaId', '==', MORADIA), where('instanciaSolicitadaId', '==', 'inst-morador')),
    );
    assert.equal(pedida.size, 1);
    const lote = writeBatch(db);
    pedida.docs.forEach((d) => lote.update(d.ref, { status: 'cancelada', respondidaEm: serverTimestamp() }));
    await assertSucceeds(lote.commit());
    // O proponente também consegue achar as que ofereceu
    await assertSucceeds(
      getDocs(query(collection(como('admin'), 'trocas'), where('moradiaId', '==', MORADIA), where('instanciaOrigemId', '==', 'inst-admin'))),
    );
  });

  test('consultas de trocas do usuário', async () => {
    const db = como('morador');
    const trocas = collection(db, 'trocas');
    await assertSucceeds(getDocs(query(trocas, where('moradiaId', '==', MORADIA), where('destinatarioId', '==', 'morador'))));
    await assertSucceeds(getDocs(query(trocas, where('moradiaId', '==', MORADIA), where('proponenteId', '==', 'morador'))));
    await assertFails(getDocs(query(collection(como('estranho'), 'trocas'), where('moradiaId', '==', MORADIA))));
  });
});

describe('usuários', () => {
  test('cada um grava só o próprio documento; todos leem nomes', async () => {
    await assertSucceeds(setDoc(doc(como('novo'), 'usuarios', 'novo'), { nome: 'Novo' }, { merge: true }));
    await assertFails(setDoc(doc(como('novo'), 'usuarios', 'morador'), { nome: 'Hackeado' }, { merge: true }));
    await assertSucceeds(getDoc(doc(como('novo'), 'usuarios', 'morador')));
  });
});

describe('encerrar moradia', () => {
  /** Mesmos documentos e mesma ordem que encerrarMoradia apaga. */
  const tudoDaMoradia = (db) => [
    doc(db, 'trocas', 'troca-1'),
    doc(db, 'instancias_tarefa', 'inst-morador'),
    doc(db, 'instancias_tarefa', 'inst-admin'),
    doc(db, 'ciclos', 'ciclo-1'),
    doc(db, 'tarefas', 'tarefa-1'),
    doc(db, 'convites', CODIGO),
    doc(db, 'moradias', MORADIA, 'membros', 'morador'),
    doc(db, 'moradias', MORADIA),
    doc(db, 'moradias', MORADIA, 'membros', 'admin'),
  ];

  test('admin apaga tudo num lote, com o próprio documento de membro por último', async () => {
    const db = como('admin');
    const lote = writeBatch(db);
    tudoDaMoradia(db).forEach((ref) => lote.delete(ref));
    await assertSucceeds(lote.commit());
  });

  test('morador não encerra a moradia', async () => {
    const db = como('morador');
    await assertFails(deleteDoc(doc(db, 'moradias', MORADIA)));
    await assertFails(deleteDoc(doc(db, 'tarefas', 'tarefa-1')));
  });

  test('depois de encerrada, o ex-morador procura outra moradia e limpa a ativa', async () => {
    const admin = como('admin');
    const lote = writeBatch(admin);
    tudoDaMoradia(admin).forEach((ref) => lote.delete(ref));
    await lote.commit();

    const db = como('morador');
    await assertSucceeds(getDoc(doc(db, 'moradias', MORADIA, 'membros', 'morador')));
    await assertSucceeds(getDocs(query(collection(db, 'moradias'), where('membrosIds', 'array-contains', 'morador'))));
    await assertSucceeds(setDoc(doc(db, 'usuarios', 'morador'), { moradiaId: null }, { merge: true }));
  });
});
