/**
 * Tela de Ciclos — exibe todas as instâncias de tarefas do ciclo atual (semana),
 * associadas a todos os moradores da moradia e seus respectivos status.
 * Visual fiel ao design do Revezo.
 */

import { AbaSemMoradia } from '@/components/semMoradia/AbaSemMoradia';
import { AppIcon } from '@/components/ui/Icons';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { Feather } from '@expo/vector-icons';
import { Redirect, router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  atualizarStatusCiclos,
  calcularResumoCiclo,
  garantirSemanaAtual,
  observarInstanciasDoCiclo,
  ultimoDiaDoCiclo,
} from '@/services/ciclos';
import { estaAtrasada, venceNoDiaPrevisto } from '@/services/painel';
import { Ciclo, InstanciaTarefa, StatusInstancia } from '@/types/ciclo';
import { DIAS_SEMANA } from '@/types/tarefa';
import { Dialogo } from '@/components/ui/Dialogo';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function diaMes(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Ex.: "Qua. 03/12" (vence no próprio dia) ou "Qua. 03/12 · até 05/12" (com dias a mais). */
function formatarHorarioExecucao(instancia: InstanciaTarefa): string {
  const partes: string[] = [];
  if (instancia.dataPrevista) {
    partes.push(`${DIAS_SEMANA[instancia.dataPrevista.getDay()]}. ${diaMes(instancia.dataPrevista)}`);
  }
  if (instancia.prazoFim && !venceNoDiaPrevisto(instancia)) partes.push(`até ${diaMes(instancia.prazoFim)}`);
  return partes.join(' · ') || 'Nesta semana';
}

/** Ex.: "Semana de 01/12 a 07/12". */
function formatarPeriodo(semana: Ciclo): string {
  return `Semana de ${diaMes(semana.inicioCiclo)} a ${diaMes(ultimoDiaDoCiclo(semana))}`;
}

/** Ordem da lista: por dia, e no mesmo dia as mais pesadas primeiro. */
function porDiaEPeso(a: InstanciaTarefa, b: InstanciaTarefa): number {
  const diaA = a.dataPrevista?.getTime() ?? 0;
  const diaB = b.dataPrevista?.getTime() ?? 0;
  return diaA - diaB || b.tarefaPeso - a.tarefaPeso;
}

// ---------------------------------------------------------------------------
// Badge de Status
// ---------------------------------------------------------------------------

function StatusBadgePill({ status, atrasada }: { status: StatusInstancia; atrasada: boolean }) {
  if (status === 'concluida') {
    return (
      <View style={[styles.badgeBase, styles.badgeFinalizado]}>
        <Text style={[styles.badgeText, styles.badgeTextFinalizado]}>Finalizado</Text>
      </View>
    );
  }

  if (atrasada || status === 'atrasada') {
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
// Card de Tarefa
// ---------------------------------------------------------------------------

function TarefaCardItem({
  instancia,
  ehUsuarioLogado,
}: {
  instancia: InstanciaTarefa;
  ehUsuarioLogado: boolean;
}) {
  // Mesma regra da Home e dos detalhes: pendente com o prazo vencido
  const atrasada = estaAtrasada(instancia);
  const fotosConcluidas = instancia.fotos?.filter(Boolean).length ?? 0;
  const textoFotos = fotosConcluidas === 1 ? '1 foto' : `${fotosConcluidas} fotos`;
  const horarioTexto = formatarHorarioExecucao(instancia);

  // Esta aba mostra a semana em andamento: o responsável fica oculto até ela acabar
  // (o nome aparece no Histórico depois). Nas próprias tarefas, o morador vê "Você".
  const nomeResponsavel = ehUsuarioLogado ? 'Você' : 'Oculto';

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.7}
      onPress={() => {
        router.push({
          pathname: '/detalhes-da-tarefa',
          params: { id: instancia.id },
        });
      }}
    >
      <View style={styles.cardHeaderRow}>
        <View style={styles.cardInfoCol}>
          <Text style={styles.cardTitle}>{instancia.tarefaNome}</Text>
          <Text style={styles.cardSubtitle}>Responsável – {nomeResponsavel}</Text>
          <Text style={styles.cardTimeText}>{horarioTexto}</Text>

          {/* Linha de Peso com bolinhas */}
          <View style={styles.pesoRow}>
            <Text style={styles.pesoLabel}>Peso</Text>
            <View style={styles.dotsRow}>
              {[1, 2, 3, 4, 5].map((idx) => {
                const preenchida = idx <= instancia.tarefaPeso;
                return (
                  <View
                    key={idx}
                    style={[
                      styles.dot,
                      preenchida ? styles.dotFilled : styles.dotEmpty,
                    ]}
                  />
                );
              })}
            </View>
          </View>
        </View>

        {/* Lado direito: Badge e Fotos */}
        <View style={styles.cardRightCol}>
          <StatusBadgePill status={instancia.status} atrasada={atrasada} />

          <View style={styles.fotosContainer}>
            <Text style={styles.fotosText}>{textoFotos}</Text>
            <AppIcon name="arrowRight" size={13} color={colors.primary} strokeWidth={2.6} />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Tela Principal
// ---------------------------------------------------------------------------

export default function CiclosScreen() {
  const insets = useSafeAreaInsets();

  const { usuario, perfil, carregando: carregandoSessao } = useSessao();
  const [recarregando, setRecarregando] = useState(false);

  const moradiaId = perfil?.moradiaId;
  // Guardam de qual moradia/semana o dado veio, para não mostrar o de outra após trocar
  const [semanaMarcada, setSemanaMarcada] = useState<{ chave: string; ciclo: Ciclo | null } | null>(null);
  const [instanciasMarcadas, setInstanciasMarcadas] = useState<{
    chave: string;
    lista: InstanciaTarefa[];
  } | null>(null);

  const carregarSemana = useCallback(async () => {
    if (!moradiaId) return;
    try {
      // Gera o sorteio da semana se ainda não existir (qualquer morador pode)
      const ciclo = await garantirSemanaAtual(moradiaId);
      setSemanaMarcada({ chave: moradiaId, ciclo });
      atualizarStatusCiclos(moradiaId).catch(() => {
        // Só mantém o status gravado em dia; a tela já usa as datas
      });
    } catch (e) {
      console.warn('Erro ao carregar dados do ciclo:', e);
      // Sai do carregando mesmo com erro (mantém a semana que já estava na tela)
      setSemanaMarcada((atual) => (atual?.chave === moradiaId ? atual : { chave: moradiaId, ciclo: null }));
    }
  }, [moradiaId]);

  useFocusEffect(
    useCallback(() => {
      carregarSemana();
    }, [carregarSemana]),
  );

  const semana = semanaMarcada && semanaMarcada.chave === moradiaId ? semanaMarcada.ciclo : null;
  const semanaId = semana?.id;

  // Tarefas da semana de todos os moradores, em tempo real
  useEffect(() => {
    if (!moradiaId || !semanaId) return;
    return observarInstanciasDoCiclo(
      moradiaId,
      semanaId,
      (lista) => setInstanciasMarcadas({ chave: semanaId, lista }),
      (erro) => console.warn('Erro ao acompanhar as tarefas do ciclo:', erro),
    );
  }, [moradiaId, semanaId]);

  // Quando a semana termina com a tela aberta, gera e mostra a próxima
  useEffect(() => {
    if (!semana) return;
    const falta = semana.fimCiclo.getTime() - Date.now() + 1000;
    const id = setTimeout(() => carregarSemana(), Math.min(Math.max(falta, 0), 2 ** 31 - 1));
    return () => clearTimeout(id);
  }, [semana, carregarSemana]);

  const instancias = semana && instanciasMarcadas?.chave === semana.id ? instanciasMarcadas.lista : [];
  // Só na primeira visita a lista ainda não chegou; nas próximas a tela já está montada com os dados
  const instanciasCarregadas =
    semanaMarcada?.chave === moradiaId && (!semana || instanciasMarcadas?.chave === semana.id);

  const handleRefresh = async () => {
    setRecarregando(true);
    await carregarSemana();
    setRecarregando(false);
  };

  const resumo = calcularResumoCiclo(instancias);

  if (carregandoSessao) return <View style={styles.container} />;
  if (!usuario) return <Redirect href="/login" />;
  if (!perfil) {
    return (
      <AbaSemMoradia
        titulo="Ciclos"
        icone="calendar"
        mensagem="Entre em uma moradia para ver o ciclo"
        descricao="Aqui ficam as tarefas da semana de todos os moradores e o andamento de cada uma."
      />
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(48, insets.top + 10) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={recarregando}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Topbar com botão voltar, título Ciclos e botão de ajuda */}
        <View style={styles.topbar}>
          <TouchableOpacity
            style={styles.circleBtn}
            activeOpacity={0.7}
            onPress={() => router.navigate('/')}
            accessibilityLabel="Voltar"
          >
            <Feather name="arrow-left" size={20} color={colors.textDark} />
          </TouchableOpacity>

          <Text style={styles.screenTitle}>Ciclos</Text>

          <TouchableOpacity
            style={styles.circleBtn}
            activeOpacity={0.7}
            onPress={() =>
              Dialogo.alert(
                'Sobre os Ciclos',
                'Toda semana o Revezo sorteia as tarefas entre os moradores. Quem recebeu menos ' +
                'peso nas últimas 4 semanas recebe primeiro, para a carga ficar equilibrada.',
              )
            }
            accessibilityLabel="Ajuda"
          >
            <Feather name="help-circle" size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Botão Acessar Histórico */}
        <TouchableOpacity
          style={styles.btnAcessarHistorico}
          activeOpacity={0.8}
          onPress={() => router.push('/historico')}
        >
          <Text style={styles.btnAcessarHistoricoTexto}>Acessar histórico</Text>
        </TouchableOpacity>

        {/* Card de Progresso do Ciclo */}
        <View style={styles.progressCard}>
          {semana && <Text style={styles.progressPeriodo}>{formatarPeriodo(semana)}</Text>}
          <Text style={styles.progressTitle}>
            {resumo.concluidas} de {resumo.total} tarefas concluídas
          </Text>

          <View style={styles.progressRow}>
            <View style={styles.progressBarTrack}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${Math.max(resumo.percentual, resumo.total > 0 ? 6 : 0)}%` },
                ]}
              />
            </View>
            <Text style={styles.progressPercentText}>{resumo.percentual}%</Text>
          </View>
        </View>

        {/* Cabeçalho da Seção de Tarefas da Semana */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>TAREFAS DA SEMANA</Text>
          <Text style={styles.sectionCountText}>
            {resumo.pendentes} {resumo.pendentes === 1 ? 'em aberto' : 'em aberto'}
          </Text>
        </View>

        {/* Lista de instâncias de tarefas de todos os moradores */}
        {!instanciasCarregadas ? (
          <ActivityIndicator color={colors.primary} style={styles.listaCarregando} />
        ) : instancias.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Nenhuma tarefa nesta semana</Text>
            <Text style={styles.emptySubtitle}>
              Assim que houver tarefas cadastradas e moradores no sorteio, as tarefas da semana
              são sorteadas automaticamente.
            </Text>
          </View>
        ) : (
          [...instancias].sort(porDiaEPeso).map((instancia) => (
            <TarefaCardItem
              key={instancia.id}
              instancia={instancia}
              ehUsuarioLogado={instancia.usuarioId === perfil?.uid}
            />
          ))
        )}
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
  listaCarregando: {
    marginTop: 24,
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
    marginBottom: 18,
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

  // Botão Acessar Histórico
  btnAcessarHistorico: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#3D84FA',
    borderRadius: 24,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#3D84FA',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  btnAcessarHistoricoTexto: {
    fontFamily: 'Sora-Bold',
    fontSize: 15,
    color: '#3D84FA',
  },

  // Card de Progresso
  progressCard: {
    backgroundColor: '#EBF3FE',
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
  },
  progressPeriodo: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 4,
  },
  progressTitle: {
    fontFamily: 'Sora-Bold',
    fontSize: 14.5,
    color: '#0B1B33',
    marginBottom: 12,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressBarTrack: {
    flex: 1,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 7,
    backgroundColor: '#2B7FFF',
  },
  progressPercentText: {
    fontFamily: 'Sora-Bold',
    fontSize: 14,
    color: '#2B7FFF',
    minWidth: 36,
    textAlign: 'right',
  },

  // Seção
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    letterSpacing: 0.8,
    color: '#8A98AC',
  },
  sectionCountText: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    color: '#8A98AC',
  },

  // Card de Tarefa
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EBF0F6',
    shadowColor: '#0B1B33',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  cardInfoCol: {
    flex: 1,
  },
  cardTitle: {
    fontFamily: 'Sora-Bold',
    fontSize: 17,
    color: '#0B1B33',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontFamily: 'Manrope-Regular',
    fontSize: 13,
    color: '#7B8BA3',
    marginBottom: 2,
  },
  cardTimeText: {
    fontFamily: 'Manrope-Regular',
    fontSize: 13,
    color: '#7B8BA3',
    marginBottom: 6,
  },

  // Peso
  pesoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  pesoLabel: {
    fontFamily: 'Manrope-Regular',
    fontSize: 13,
    color: '#7B8BA3',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  dotFilled: {
    backgroundColor: '#2B7FFF',
  },
  dotEmpty: {
    backgroundColor: '#DCE4EE',
  },

  // Lado direito do card
  cardRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    minHeight: 82,
  },
  fotosContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 'auto',
  },
  fotosText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
    color: '#2B7FFF',
  },

  // Badges
  badgeBase: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeFinalizado: {
    backgroundColor: '#E6F9EE',
  },
  badgeTextFinalizado: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
    color: '#18A957',
  },
  badgePendente: {
    backgroundColor: '#EEF2F6',
  },
  badgeTextPendente: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
    color: '#475569',
  },
  badgeAtrasado: {
    backgroundColor: '#FEECEB',
  },
  badgeTextAtrasado: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
    color: '#EA4335',
  },

  // Empty State
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EBF0F6',
    marginTop: 10,
  },
  emptyTitle: {
    fontFamily: 'Sora-Bold',
    fontSize: 16,
    color: '#0B1B33',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: 'Manrope-Regular',
    fontSize: 13.5,
    color: '#7B8BA3',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 0,
  },
  btnCriarTarefa: {
    backgroundColor: '#2B7FFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
  },
  btnCriarTarefaTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  badgeText: {
    fontSize: 12,
  }
});
