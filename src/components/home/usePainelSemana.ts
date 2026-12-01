import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { garantirSemanaAtual, listarCiclos, observarMinhasInstancias } from '@/services/ciclos';
import { ciclosSemAtraso, pontosNoPeriodo } from '@/services/painel';
import { observarTrocasEnviadasRespondidas, observarTrocasRecebidasPendentes } from '@/services/trocas';
import { Ciclo, InstanciaTarefa } from '@/types/ciclo';
import { PropostaTroca } from '@/types/troca';

/** O relógio do painel anda de minuto em minuto (contagem do sorteio, atrasos). */
const INTERVALO_DO_RELOGIO_MS = 60 * 1000;
/** Maior atraso aceito pelo setTimeout (~24,8 dias). */
const MAIOR_TIMEOUT_MS = 2 ** 31 - 1;
/** Lista vazia estável, para não recalcular as notificações a cada render. */
const SEM_TROCAS: PropostaTroca[] = [];

/** Guarda de qual moradia/usuário o dado veio, para não mostrar o de outra moradia após trocar. */
interface Marcado<T> {
  chave: string;
  valor: T;
}

/**
 * Dados do painel da Home, sempre em dia:
 *  - as ocorrências do morador chegam em tempo real (conclusões, fotos, trocas);
 *  - a semana é conferida ao abrir a tela e de novo quando ela termina, gerando o sorteio
 *    da nova semana na hora;
 *  - se outro morador gerar a semana enquanto a tela está aberta, ela aparece sozinha.
 */
export function usePainelSemana(moradiaId: string | undefined, uid: string | undefined) {
  const chave = moradiaId && uid ? `${moradiaId}:${uid}` : '';

  const [semanas, setSemanas] = useState<Marcado<{ atual: Ciclo | null; todas: Ciclo[] }> | null>(null);
  const [minhas, setMinhas] = useState<Marcado<InstanciaTarefa[]> | null>(null);
  const [trocas, setTrocas] = useState<Marcado<PropostaTroca[]> | null>(null);
  const [respondidas, setRespondidas] = useState<Marcado<PropostaTroca[]> | null>(null);
  const [agora, setAgora] = useState(() => new Date());

  const carregarSemana = useCallback(async () => {
    if (!moradiaId || !uid) return;
    const atual = await garantirSemanaAtual(moradiaId);
    const todas = await listarCiclos(moradiaId);
    setSemanas({ chave: `${moradiaId}:${uid}`, valor: { atual, todas } });
    setAgora(new Date());
  }, [moradiaId, uid]);

  const recarregar = useCallback(async () => {
    try {
      await carregarSemana();
    } catch (erro) {
      console.warn('Erro ao carregar a semana do painel:', erro);
    }
  }, [carregarSemana]);

  // Ao abrir (ou voltar para) a tela
  useFocusEffect(
    useCallback(() => {
      recarregar();
    }, [recarregar]),
  );

  // Semanas que esta tela já conhece (null até a primeira carga), lidas pelo ouvinte abaixo
  const semanasConhecidas = useRef<Set<string> | null>(null);

  // Ocorrências do morador, trocas recebidas e respostas às enviadas, em tempo real
  useEffect(() => {
    if (!moradiaId || !uid) return;
    const marca = `${moradiaId}:${uid}`;
    const pararMinhas = observarMinhasInstancias(
      moradiaId,
      uid,
      (lista) => {
        setMinhas({ chave: marca, valor: lista });
        // Chegou tarefa de uma semana que a tela não conhece: outro morador gerou o sorteio
        const conhecidas = semanasConhecidas.current;
        if (conhecidas && lista.some((i) => !conhecidas.has(i.cicloId))) recarregar();
      },
      (erro) => console.warn('Erro ao acompanhar as tarefas do painel:', erro),
    );
    const pararTrocas = observarTrocasRecebidasPendentes(moradiaId, uid, (propostas) =>
      setTrocas({ chave: marca, valor: propostas }),
    );
    const pararRespondidas = observarTrocasEnviadasRespondidas(moradiaId, uid, (propostas) =>
      setRespondidas({ chave: marca, valor: propostas }),
    );
    return () => {
      pararMinhas();
      pararTrocas();
      pararRespondidas();
    };
  }, [moradiaId, uid, recarregar]);

  // Relógio do painel
  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), INTERVALO_DO_RELOGIO_MS);
    return () => clearInterval(id);
  }, []);

  const dadosSemanas = semanas?.chave === chave ? semanas.valor : null;
  const semana = dadosSemanas?.atual ?? null;
  const ciclos = dadosSemanas?.todas ?? [];
  const listaMinhas = minhas?.chave === chave ? minhas.valor : null;

  // Quando a semana termina com a tela aberta, gera e mostra a próxima
  useEffect(() => {
    if (!semana) return;
    const falta = semana.fimCiclo.getTime() - Date.now() + 1000;
    const id = setTimeout(() => recarregar(), Math.min(Math.max(falta, 0), MAIOR_TIMEOUT_MS));
    return () => clearTimeout(id);
  }, [semana, recarregar]);

  useEffect(() => {
    semanasConhecidas.current = dadosSemanas ? new Set(dadosSemanas.todas.map((c) => c.id)) : null;
  }, [dadosSemanas]);

  const tarefasDaSemana = semana && listaMinhas ? listaMinhas.filter((i) => i.cicloId === semana.id) : [];

  return {
    semana,
    tarefasDaSemana,
    /** Primeira carga ainda não chegou. */
    carregando: dadosSemanas === null || listaMinhas === null,
    pontos30Dias: pontosNoPeriodo(listaMinhas ?? [], agora),
    ciclosSemAtraso: ciclosSemAtraso(ciclos, listaMinhas ?? [], agora),
    /** Propostas de troca pendentes recebidas, da mais nova para a mais antiga. */
    trocasRecebidas: trocas?.chave === chave ? trocas.valor : SEM_TROCAS,
    /** Propostas enviadas pelo morador que já tiveram resposta nos últimos dias. */
    trocasRespondidas: respondidas?.chave === chave ? respondidas.valor : SEM_TROCAS,
    agora,
    recarregar,
  };
}
