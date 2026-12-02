/**
 * Tela de Detalhes do Ciclo no Histórico (visão dia a dia com sanfona/accordion).
 * Fiel ao segundo mockup de Histórico fornecido pelo usuário.
 */

import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { Feather } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { db } from '../../firebaseConfig';
import { buscarInstanciasDoCiclo, docParaCiclo, ultimoDiaDoCiclo } from '../../services/ciclos';
import { estaAtrasada } from '../../services/painel';
import { Ciclo, InstanciaTarefa, StatusInstancia } from '../../types/ciclo';
import { Dialogo } from '@/components/ui/Dialogo';

// ---------------------------------------------------------------------------
// Helpers de datas e dias
// ---------------------------------------------------------------------------

const DIAS_NOMES_COMPLETOS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

const MESES_ABREV = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

function formatarPeriodoSemana(ciclo: Ciclo): string {
  const ini = new Date(ciclo.inicioCiclo);
  const fim = ultimoDiaDoCiclo(ciclo);
  const dIni = ini.getDate();
  const dFim = fim.getDate();
  const mIni = MESES_ABREV[ini.getMonth()];
  const mFim = MESES_ABREV[fim.getMonth()];

  return `${dIni} ${mIni} - ${dFim} ${mFim}`;
}

interface DiaDoCiclo {
  nome: string;
  dataTexto: string;
  data: Date;
  tarefas: InstanciaTarefa[];
  concluidas: number;
}

// ---------------------------------------------------------------------------
// Badge de Status do Item
// ---------------------------------------------------------------------------

function StatusBadgeItem({ status }: { status: StatusInstancia }) {
  if (status === 'concluida') {
    return (
      <View style={[styles.badgeBase, styles.badgeFinalizado]}>
        <Text style={[styles.badgeText, styles.badgeTextFinalizado]}>Finalizado</Text>
      </View>
    );
  }

  if (status === 'atrasada') {
    return (
      <View style={[styles.badgeBase, styles.badgeAtrasado]}>
        <Text style={[styles.badgeText, styles.badgeTextAtrasado]}>Atrasada</Text>
      </View>
    );
  }

  return (
    <View style={[styles.badgeBase, styles.badgePendente]}>
      <Text style={[styles.badgeText, styles.badgeTextPendente]}>Pendente</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Item de Tarefa dentro do Accordion expandido
// ---------------------------------------------------------------------------

function TarefaAccordionItem({
  instancia,
  ehUsuarioLogado,
  semanaEncerrada,
}: {
  instancia: InstanciaTarefa;
  ehUsuarioLogado: boolean;
  semanaEncerrada: boolean;
}) {
  // O responsável só aparece depois que a semana acaba; nas próprias tarefas, "Você"
  const nomeResponsavel = ehUsuarioLogado
    ? 'Você'
    : semanaEncerrada
      ? instancia.usuarioNome || 'Morador'
      : 'Oculto';
  // Fotos de comprovação: abrir a tarefa mostra cada uma em tela cheia (para conferir depois)
  const totalFotos = instancia.fotos.filter(Boolean).length;
  const textoFotos = totalFotos === 1 ? '1 foto' : `${totalFotos} fotos`;

  return (
    <TouchableOpacity
      style={styles.itemTarefaContainer}
      activeOpacity={0.7}
      onPress={() => router.push({ pathname: '/detalhes-da-tarefa', params: { id: instancia.id } })}
      accessibilityRole="button"
      accessibilityHint="Abre a tarefa com as fotos de comprovação"
    >
      <View style={styles.itemTarefaInfoCol}>
        <Text style={styles.itemTarefaTitulo}>{instancia.tarefaNome}</Text>
        <Text style={styles.itemTarefaMeta}>
          {nomeResponsavel} · Peso {instancia.tarefaPeso} · {textoFotos}
        </Text>
      </View>

      {/* Mesma regra das outras telas: pendente com o prazo vencido é atrasada */}
      <StatusBadgeItem status={estaAtrasada(instancia) ? 'atrasada' : instancia.status} />
      <Feather name="chevron-right" size={18} color={colors.iconMuted} />
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Tela Principal de Detalhes
// ---------------------------------------------------------------------------

export default function HistoricoCicloDetalheScreen() {
  const insets = useSafeAreaInsets();
  const { cicloId } = useLocalSearchParams<{ cicloId: string }>();

  const { usuario } = useSessao();
  // Momento em que a tela abriu, para saber se a semana já acabou
  const [abertaEm] = useState(() => Date.now());
  const [carregando, setCarregando] = useState(true);

  const [ciclo, setCiclo] = useState<Ciclo | null>(null);
  const [instancias, setInstancias] = useState<InstanciaTarefa[]>([]);

  // Estado para controlar quais dias estão expandidos (índices 0..6)
  const [diasAbertos, setDiasAbertos] = useState<Record<number, boolean>>({
    2: true, // Terça-feira aberta por padrão (igual ao print)
  });

  const alternarDia = (indice: number) => {
    setDiasAbertos((prev) => ({
      ...prev,
      [indice]: !prev[indice],
    }));
  };

  useEffect(() => {
    async function carregar() {
      if (!cicloId) {
        setCarregando(false);
        return;
      }
      try {
        const cicloSnap = await getDoc(doc(db, 'ciclos', cicloId));
        if (cicloSnap.exists()) {
          const dados = cicloSnap.data();
          setCiclo(docParaCiclo(cicloSnap.id, dados));

          const tarefasDoCiclo = await buscarInstanciasDoCiclo(dados.moradiaId, cicloSnap.id);
          setInstancias(tarefasDoCiclo);
        }
      } catch (e) {
        console.warn('Erro ao carregar detalhe do ciclo:', e);
      } finally {
        setCarregando(false);
      }
    }

    carregar();
  }, [cicloId]);

  // Agrupamento dos 7 dias do ciclo
  const diasDaSemana = useMemo<DiaDoCiclo[]>(() => {
    if (!ciclo) return [];

    const dias: DiaDoCiclo[] = [];
    const inicio = new Date(ciclo.inicioCiclo);
    const ultimoDia = ultimoDiaDoCiclo(ciclo);
    const mesmoDia = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    // Instâncias antigas não têm o dia: são espalhadas pela semana, como antes
    const temDatas = instancias.some((t) => t.dataPrevista);
    const totalDias = Math.max(1, Math.round((ultimoDia.getTime() - inicio.getTime()) / 86400000) + 1);

    // Cria os dias do ciclo a partir do início
    for (let i = 0; i < totalDias; i++) {
      const dataDia = new Date(inicio);
      dataDia.setDate(inicio.getDate() + i);

      const diaSemanaIndex = dataDia.getDay();
      const nomeDia = DIAS_NOMES_COMPLETOS[diaSemanaIndex];
      const diaFormatado = String(dataDia.getDate()).padStart(2, '0');
      const mesFormatado = String(dataDia.getMonth() + 1).padStart(2, '0');
      const dataTexto = `${diaFormatado}/${mesFormatado}`;

      // Distribui as tarefas pelas datas da semana
      const tarefasDoDia = temDatas
        ? instancias.filter((t) => t.dataPrevista && mesmoDia(t.dataPrevista, dataDia))
        : instancias.filter((_, idx) => idx % 7 === i);
      const concluidasDoDia = tarefasDoDia.filter((t) => t.status === 'concluida').length;

      dias.push({
        nome: nomeDia,
        dataTexto,
        data: dataDia,
        tarefas: tarefasDoDia,
        concluidas: concluidasDoDia,
      });
    }

    return dias;
  }, [ciclo, instancias]);

  // Percentual total do ciclo
  const percentualTotal = useMemo(() => {
    if (instancias.length === 0) return 0;
    const concluidas = instancias.filter((t) => t.status === 'concluida').length;
    return Math.round((concluidas / instancias.length) * 100);
  }, [instancias]);

  // Até a semana acabar, ninguém vê de quem é cada tarefa
  const semanaEncerrada = !!ciclo && ciclo.fimCiclo.getTime() <= abertaEm;

  if (!usuario) return <Redirect href="/login" />;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(48, insets.top + 10) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Topbar: <  Histórico  ? */}
        <View style={styles.topbar}>
          <TouchableOpacity
            style={styles.circleBtn}
            activeOpacity={0.7}
            onPress={() => router.back()}
            accessibilityLabel="Voltar"
          >
            <Feather name="arrow-left" size={20} color={colors.textDark} />
          </TouchableOpacity>

          <Text style={styles.screenTitle}>Histórico</Text>

          <TouchableOpacity
            style={styles.circleBtn}
            activeOpacity={0.7}
            onPress={() =>
              Dialogo.alert(
                'Visão Semanal',
                'Nesta tela você confere as tarefas distribuídas em cada dia da semana e o status de finalização.',
              )
            }
            accessibilityLabel="Ajuda"
          >
            <Feather name="help-circle" size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Enquanto carrega, a tela já aparece com o cabeçalho; só o conteúdo espera */}
        {carregando && <ActivityIndicator color={colors.primary} style={styles.carregandoConteudo} />}

        {/* Linha de Período e Badge 97% */}
        {!carregando && (
          <View style={styles.periodoRow}>
            <Text style={styles.periodoTexto}>
              {ciclo ? formatarPeriodoSemana(ciclo) : 'Semana Selecionada'}
            </Text>

            <View style={styles.percentBadgePill}>
              <Text style={styles.percentBadgePillText}>{percentualTotal}%</Text>
            </View>
          </View>
        )}

        {/* Lista de Dias (Accordion) */}
        <View style={styles.accordionContainer}>
          {diasDaSemana.map((dia, index) => {
            const aberto = !!diasAbertos[index];
            const totalTarefasDia = dia.tarefas.length;
            const concluidasDia = dia.concluidas;

            // Texto resumo (ex.: "3 tarefas • 2 concluídas")
            const textoResumo = `${totalTarefasDia} ${
              totalTarefasDia === 1 ? 'tarefa' : 'tarefas'
            } • ${concluidasDia} ${concluidasDia === 1 ? 'concluída' : 'concluídas'}`;

            return (
              <View key={dia.dataTexto + index} style={styles.diaCard}>
                {/* Cabeçalho do dia */}
                <TouchableOpacity
                  style={styles.diaHeader}
                  activeOpacity={0.7}
                  onPress={() => alternarDia(index)}
                >
                  <View style={styles.diaHeaderLeft}>
                    <Text style={styles.diaNome}>{dia.nome}</Text>
                    <Text style={styles.diaData}>{dia.dataTexto}</Text>
                  </View>

                  <View style={styles.diaHeaderRight}>
                    <Text style={styles.diaResumo}>{textoResumo}</Text>
                    <Feather
                      name={aberto ? 'chevron-down' : 'chevron-right'}
                      size={18}
                      color={aberto ? colors.primary : '#8A98AC'}
                    />
                  </View>
                </TouchableOpacity>

                {/* Conteúdo expandido com as tarefas do dia */}
                {aberto && (
                  <View style={styles.diaConteudo}>
                    {dia.tarefas.length === 0 ? (
                      <View style={styles.diaVazioContainer}>
                        <Text style={styles.diaVazioTexto}>
                          Nenhuma tarefa programada para este dia.
                        </Text>
                      </View>
                    ) : (
                      dia.tarefas.map((tarefa) => (
                        <TarefaAccordionItem
                          key={tarefa.id}
                          instancia={tarefa}
                          ehUsuarioLogado={tarefa.usuarioId === usuario.uid}
                          semanaEncerrada={semanaEncerrada}
                        />
                      ))
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

    </View>
  );
}

// ---------------------------------------------------------------------------
// Estilos
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FD',
  },
  carregandoConteudo: {
    marginTop: 40,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },

  // Topbar
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    fontFamily: 'Sora-Bold',
    fontSize: 20,
    color: '#0B1B33',
  },

  // Linha de Período e Porcentagem
  periodoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 2,
  },
  periodoTexto: {
    fontFamily: 'Sora-Bold',
    fontSize: 16,
    color: '#0B1B33',
  },
  percentBadgePill: {
    backgroundColor: '#2B7FFF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
  },
  percentBadgePillText: {
    fontFamily: 'Sora-Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },

  // Accordion
  accordionContainer: {
    gap: 12,
  },
  diaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EBF0F6',
    overflow: 'hidden',
    shadowColor: '#0B1B33',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 1,
  },
  diaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 18,
  },
  diaHeaderLeft: {
    gap: 2,
  },
  diaNome: {
    fontFamily: 'Sora-Bold',
    fontSize: 16,
    color: '#0B1B33',
  },
  diaData: {
    fontFamily: 'Manrope-Regular',
    fontSize: 13,
    color: '#7B8BA3',
  },
  diaHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  diaResumo: {
    fontFamily: 'Manrope-Regular',
    fontSize: 12.5,
    color: '#7B8BA3',
  },

  // Conteúdo interno do Accordion
  diaConteudo: {
    borderTopWidth: 1,
    borderTopColor: '#F0F4F8',
    padding: 14,
    gap: 10,
    backgroundColor: '#FAFCFE',
  },
  diaVazioContainer: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  diaVazioTexto: {
    fontFamily: 'Manrope-Regular',
    fontSize: 13,
    color: '#94A3B8',
  },

  // Item de Tarefa dentro do dia
  itemTarefaContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EEF2F6',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemTarefaInfoCol: {
    flex: 1,
  },
  itemTarefaTitulo: {
    fontFamily: 'Sora-Bold',
    fontSize: 14,
    color: '#0B1B33',
    marginBottom: 4,
  },
  itemTarefaMeta: {
    fontFamily: 'Manrope-Regular',
    fontSize: 12,
    color: '#7B8BA3',
  },

  // Badges
  badgeBase: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeFinalizado: {
    backgroundColor: '#E6F9EE',
  },
  badgeTextFinalizado: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    color: '#18A957',
  },
  badgePendente: {
    backgroundColor: '#EEF2F6',
  },
  badgeTextPendente: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    color: '#475569',
  },
  badgeAtrasado: {
    backgroundColor: '#FEECEB',
  },
  badgeTextAtrasado: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    color: '#EA4335',
  },
  badgeText: {
    fontSize: 12,
  }
});
