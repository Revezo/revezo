import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { SeletorMoradias } from '@/components/moradias/SeletorMoradias';
import { HomeSemMoradia } from '@/components/semMoradia/HomeSemMoradia';
import { primeiroNomeDaConta } from '@/components/semMoradia/nomeDaConta';
import { visualDaTarefa } from '@/components/tarefas/visualDaTarefa';
import { AppIcon } from '@/components/ui/Icons';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { PainelNotificacoes } from '@/components/home/PainelNotificacoes';
import { usePainelSemana } from '@/components/home/usePainelSemana';
import { ehAdministrador } from '@/services/moradia';
import { montarNotificacoes, useNotificacoesVistas } from '@/services/notificacoes';
import { DIAS_DOS_PONTOS, estaAtrasada, saudacao, venceNoDiaPrevisto } from '@/services/painel';
import { InstanciaTarefa } from '@/types/ciclo';
import { DIAS_SEMANA, descreverDiaDoSorteio, proximoSorteio } from '@/types/tarefa';

/** Fotos de comprovação pedidas para concluir uma tarefa. */
const FOTOS_NECESSARIAS = 3;

function diaMes(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const RADIUS = 31;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS; // ~194.78

export default function HomeScreen() {
  const insets = useSafeAreaInsets();

  const { usuario, perfil, carregando } = useSessao();
  const [recarregando, setRecarregando] = useState(false);
  const [seletorAberto, setSeletorAberto] = useState(false);
  const [notificacoesAbertas, setNotificacoesAbertas] = useState(false);
  // Novas no momento em que a folha abriu: continuam destacadas mesmo depois de marcadas como vistas
  const [novasAoAbrir, setNovasAoAbrir] = useState<Set<string>>(() => new Set());

  const inicioSemana = perfil?.inicioSemana;
  // Tarefas da semana em tempo real, números do painel e trocas recebidas
  const {
    semana,
    tarefasDaSemana: tarefas,
    pontos30Dias,
    ciclosSemAtraso,
    trocasRecebidas,
    trocasRespondidas,
    agora,
    recarregar,
  } = usePainelSemana(perfil?.moradiaId, perfil?.uid);

  // Notificações do sino: pedidos de troca recebidos, respostas às propostas enviadas e o sorteio
  const { vistasAte, marcarComoVistas } = useNotificacoesVistas(perfil?.moradiaId, perfil?.uid);
  const notificacoes = montarNotificacoes(trocasRecebidas, trocasRespondidas, semana, tarefas);
  // Enquanto lê o que já foi visto, nada conta como novo (o ponto não pisca à toa)
  const novas = vistasAte === null ? [] : notificacoes.filter((n) => n.data.getTime() > vistasAte);

  const handleRefresh = async () => {
    setRecarregando(true);
    await recarregar();
    setRecarregando(false);
  };

  const isTarefaConcluida = (t: InstanciaTarefa) => t.status === 'concluida';

  // Marca tudo o que está na lista como visto (o relógio do servidor pode estar à frente do aparelho)
  const marcarTudoComoVisto = () =>
    marcarComoVistas(Math.max(Date.now(), ...notificacoes.map((n) => n.data.getTime())));

  const abrirNotificacoes = () => {
    setNovasAoAbrir(new Set(novas.map((n) => n.id)));
    setNotificacoesAbertas(true);
    marcarTudoComoVisto();
  };

  // O que chegou com a folha aberta também já foi visto
  const fecharNotificacoes = () => {
    setNotificacoesAbertas(false);
    marcarTudoComoVisto();
  };

  // Dias até o próximo sorteio: o fim da semana atual (ou, sem semana, o próximo dia de início)
  const { diasRestantesTexto, sorteioSubtitulo } = useMemo(() => {
    const sorteio = semana?.fimCiclo ?? proximoSorteio(agora, inicioSemana);
    const diffMs = sorteio.getTime() - agora.getTime();
    const dias = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    const diasRestantesTexto = dias === 1 ? '1 dia' : `${dias} dias`;

    const sorteioSubtitulo = descreverDiaDoSorteio(sorteio);

    return { diasRestantesTexto, sorteioSubtitulo };
  }, [semana, inicioSemana, agora]);

  // Agrupamento das tarefas pelo dia em que devem ser feitas
  const tarefasPorDia = useMemo(() => {
    const ordenadas = [...tarefas].sort(
      (a, b) => (a.dataPrevista?.getTime() ?? 0) - (b.dataPrevista?.getTime() ?? 0) || b.tarefaPeso - a.tarefaPeso,
    );
    const grupos: Record<string, InstanciaTarefa[]> = {};
    ordenadas.forEach((t) => {
      const diaLabel = t.dataPrevista
        ? `${DIAS_SEMANA[t.dataPrevista.getDay()]}. ${diaMes(t.dataPrevista)}`
        : 'Nesta semana';
      if (!grupos[diaLabel]) grupos[diaLabel] = [];
      grupos[diaLabel].push(t);
    });
    return grupos;
  }, [tarefas]);

  // Contadores
  const totalTarefas = tarefas.length;
  const concluidas = tarefas.filter(isTarefaConcluida).length;
  const pendentes = totalTarefas - concluidas;
  const offset = totalTarefas > 0 ? CIRCUMFERENCE * (1 - concluidas / totalTarefas) : CIRCUMFERENCE;

  // A splash da abertura do app fica por cima (no layout raiz) enquanto a sessão carrega
  if (carregando) return <View style={styles.container} />;

  if (!usuario) return <Redirect href="/onboarding" />;

  // Sem nenhuma moradia: saudação e como começar (criar ou entrar com código), com a nav-bar
  if (!perfil) return <HomeSemMoradia nome={primeiroNomeDaConta(usuario)} />;

  const admin = ehAdministrador(perfil);

  // Nome a ser exibido:
  // Se houver apelido na moradia, usa o apelido diretamente.
  // Senão, usa o primeiro nome cadastrado no Firebase.
  const nomeExibicao = (perfil.apelido || perfil.nome || 'Morador').trim();
  const primeiroNome = perfil.apelido ? perfil.apelido.trim() : nomeExibicao.split(' ')[0];

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(48, insets.top + 12) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={recarregando}
            onRefresh={handleRefresh}
            tintColor="#FFFFFF"
          />
        }
      >
        {/* Background Gradient Hero fixado no conteúdo da tela: anda junto com o scroll para cima e para baixo */}
        <LinearGradient
          colors={['#4A90FF', '#4A90FF', '#2C70F0', '#3D84FA', '#A9CCFF', '#E3EEFF', '#F4F7FD']}
          locations={[0, 0.45, 0.58, 0.70, 0.82, 0.94, 1]}
          style={styles.heroBackground}
          pointerEvents="none"
        />

        {/* Topbar: Seletor de moradia (house pill) e botão de notificações */}
        <View style={styles.topbar}>
          <TouchableOpacity
            style={styles.housePill}
            activeOpacity={0.8}
            onPress={() => setSeletorAberto(true)}
            accessibilityRole="button"
            accessibilityLabel={`Moradia ${perfil.moradiaNome}. Trocar de moradia`}
          >
            <AppIcon name="home" size={18} color="#FFFFFF" strokeWidth={2.2} />
            <Text style={styles.housePillText} numberOfLines={1}>
              {perfil.moradiaNome}
            </Text>
            <AppIcon name="chevronDown" size={14} color="#FFFFFF" strokeWidth={2.6} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconBtn}
            activeOpacity={0.8}
            onPress={abrirNotificacoes}
            accessibilityRole="button"
            accessibilityLabel={
              novas.length > 0
                ? `Notificações: ${novas.length} ${novas.length === 1 ? 'nova' : 'novas'}`
                : 'Notificações'
            }
          >
            <AppIcon name="bell" size={20} color="#FFFFFF" strokeWidth={2} />
            {novas.length > 0 && <View style={styles.notificationDot} />}
          </TouchableOpacity>
        </View>

        {/* Saudação com o nome/apelido cadastrado e resumo de tarefas */}
        <View style={styles.greeting}>
          <Text style={styles.greetingSmall}>{saudacao(agora)},</Text>
          <Text style={styles.greetingName}>{primeiroNome}</Text>
          <Text style={styles.greetingSub}>
            {pendentes === 0
              ? 'Tudo certo! Você concluiu as tarefas da semana.'
              : `Você tem ${pendentes} ${pendentes === 1 ? 'tarefa' : 'tarefas'} em aberto nesta semana.`}
          </Text>
        </View>

        {/* Hero Card Principal: Contagem regressiva do sorteio, anel de progresso e estatísticas */}
        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.heroInfo}>
              <View style={styles.eyebrow}>
                <AppIcon name="clock" size={14} color={colors.primaryInk} strokeWidth={2.4} />
                <Text style={styles.eyebrowText}>PRÓXIMO SORTEIO</Text>
              </View>

              <Text style={styles.heroTitle}>
                Faltam <Text style={styles.heroTitleHighlight}>{diasRestantesTexto}</Text>
              </Text>
              <Text style={styles.heroSub}>{sorteioSubtitulo}</Text>
            </View>

            {/* Anel de progresso circular SVG */}
            <View style={styles.ringContainer}>
              <Svg width={76} height={76} viewBox="0 0 76 76">
                <Circle
                  cx={38}
                  cy={38}
                  r={RADIUS}
                  fill="none"
                  stroke="#E1EAF8"
                  strokeWidth={8}
                />
                <Circle
                  cx={38}
                  cy={38}
                  r={RADIUS}
                  fill="none"
                  stroke={colors.primary}
                  strokeWidth={8}
                  strokeLinecap="round"
                  strokeDasharray={`${CIRCUMFERENCE}`}
                  strokeDashoffset={offset}
                  originX={38}
                  originY={38}
                  rotation={-90}
                />
              </Svg>

              <View style={styles.ringLabel} pointerEvents="none">
                <Text style={styles.ringNumber}>
                  {concluidas}/{totalTarefas}
                </Text>
                <Text style={styles.ringSub}>feitas</Text>
              </View>
            </View>
          </View>

          {/* Cards de estatísticas */}
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, styles.toneBlue]}>
              <View style={styles.statTop}>
                <AppIcon name="star" size={16} color={colors.blueFg} strokeWidth={2.4} />
                <Text style={[styles.statValue, { color: colors.blueFg }]}>{pontos30Dias}</Text>
              </View>
              <Text style={[styles.statLabel, { color: '#244F9E' }]}>
                Pontos em{'\n'}{DIAS_DOS_PONTOS} dias
              </Text>
            </View>

            <View style={[styles.statCard, styles.toneGreen]}>
              <View style={styles.statTop}>
                <AppIcon name="check" size={16} color={colors.greenFg} strokeWidth={2.6} />
                <Text style={[styles.statValue, { color: colors.greenFg }]}>{ciclosSemAtraso}</Text>
              </View>
              <Text style={[styles.statLabel, { color: '#1B6035' }]}>
                {ciclosSemAtraso === 1 ? 'Semana' : 'Semanas'} sem{'\n'}atraso
              </Text>
            </View>

            <View style={[styles.statCard, styles.toneCoral]}>
              <View style={styles.statTop}>
                <AppIcon name="clock" size={16} color={colors.coralFg} strokeWidth={2.4} />
                <Text style={[styles.statValue, { color: colors.coralFg }]}>{pendentes}</Text>
              </View>
              <Text style={[styles.statLabel, { color: '#8C3324' }]}>
                Tarefas{'\n'}pendentes
              </Text>
            </View>
          </View>
        </View>

        {/* Cabeçalho da seção "Suas tarefas da semana" */}
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Suas tarefas da semana</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{pendentes} em aberto</Text>
          </View>
        </View>

        {/* Lista de tarefas ou estado vazio */}
        {totalTarefas === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {semana
                ? 'Nenhuma tarefa foi sorteada para você nesta semana.'
                : admin
                  ? 'Ainda não há tarefas sorteadas. Cadastre as tarefas da moradia e o sorteio da semana sai na hora.'
                  : 'Ainda não há tarefas sorteadas nesta semana.'}
            </Text>
            {admin && !semana && (
              <TouchableOpacity
                style={styles.btnCriarVazio}
                activeOpacity={0.8}
                onPress={() => router.push('/nova-tarefa')}
              >
                <AppIcon name="plus" size={18} color="#FFFFFF" strokeWidth={2.6} />
                <Text style={styles.btnCriarVazioTexto}>Cadastrar tarefa</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          Object.entries(tarefasPorDia).map(([diaLabel, listaDoDia]) => (
            <View key={diaLabel} style={styles.diaGrupo}>
              <Text style={styles.dayLabel}>{diaLabel}</Text>
              <View style={styles.taskList}>
                {listaDoDia.map((tarefa) => {
                  const concluida = isTarefaConcluida(tarefa);
                  const atrasada = estaAtrasada(tarefa, agora);
                  const necessarias = FOTOS_NECESSARIAS;
                  const concluidasFotos = tarefa.fotos.filter(Boolean).length;
                  const meta = visualDaTarefa(tarefa.tarefaNome);

                  const tileBg =
                    meta.tone === 'blue'
                      ? colors.blueBg
                      : meta.tone === 'green'
                        ? colors.greenBg
                        : meta.tone === 'violet'
                          ? colors.violetBg
                          : colors.coralBg;

                  const tileFg =
                    meta.tone === 'blue'
                      ? colors.blueFg
                      : meta.tone === 'green'
                        ? colors.greenFg
                        : meta.tone === 'violet'
                          ? colors.violetFg
                          : colors.coralFg;

                  return (
                    <TouchableOpacity
                      key={tarefa.id}
                      style={styles.taskCard}
                      activeOpacity={0.7}
                      onPress={() => {
                        router.push({
                          pathname: '/detalhes-da-tarefa',
                          params: { id: tarefa.id },
                        });
                      }}
                    >
                      <View style={[styles.taskTile, { backgroundColor: tileBg }]}>
                        <AppIcon name={meta.icon} size={22} color={tileFg} strokeWidth={2.2} />
                      </View>

                      <View style={styles.taskBody}>
                        <Text style={styles.taskTitle}>{tarefa.tarefaNome}</Text>
                        {/* O dia já está no grupo: só diz até quando dá para fazer */}
                        {tarefa.prazoFim && (
                          <Text style={styles.taskWhen}>
                            {venceNoDiaPrevisto(tarefa) ? 'Até o fim do dia' : `Até ${diaMes(tarefa.prazoFim)}`}
                          </Text>
                        )}

                        {/* Indicador de peso com bolinhas */}
                        <View style={styles.weightRow}>
                          <Text style={styles.weightLabel}>Peso</Text>
                          <View style={styles.weightDots}>
                            {[1, 2, 3, 4, 5].map((num) => (
                              <View
                                key={num}
                                style={[
                                  styles.weightDot,
                                  num <= tarefa.tarefaPeso && styles.weightDotOn,
                                ]}
                              />
                            ))}
                          </View>
                        </View>

                      </View>

                      <View style={styles.taskSide}>
                        <View
                          style={[
                            styles.statusBadge,
                            concluida
                              ? styles.statusBadgeDone
                              : atrasada
                                ? styles.statusBadgeLate
                                : styles.statusBadgePending,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusText,
                              concluida
                                ? styles.statusTextDone
                                : atrasada
                                  ? styles.statusTextLate
                                  : styles.statusTextPending,
                            ]}
                          >
                            {concluida ? 'Concluída' : atrasada ? 'Atrasada' : 'Pendente'}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={styles.photosBtn}
                          activeOpacity={0.7}
                          onPress={() => {
                            router.push({
                              pathname: '/detalhes-da-tarefa',
                              params: { id: tarefa.id },
                            });
                          }}
                        >
                          {concluida ? (
                            <View style={styles.photosBtnInner}>
                              <AppIcon name="check" size={14} color={colors.greenFg} strokeWidth={2.8} />
                              <Text style={[styles.photosBtnText, { color: colors.greenFg }]}>
                                {concluidasFotos}/{necessarias} fotos
                              </Text>
                            </View>
                          ) : (
                            <View style={styles.photosBtnInner}>
                              <Text style={[styles.photosBtnText, { color: colors.primaryInk }]}>
                                {concluidasFotos}/{necessarias} fotos
                              </Text>
                              <AppIcon name="arrowRight" size={14} color={colors.primaryInk} strokeWidth={2.4} />
                            </View>
                          )}
                        </TouchableOpacity>

                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <SeletorMoradias visivel={seletorAberto} aoFechar={() => setSeletorAberto(false)} />
      <PainelNotificacoes
        visivel={notificacoesAbertas}
        aoFechar={fecharNotificacoes}
        notificacoes={notificacoes}
        novas={new Set([...novasAoAbrir, ...novas.map((n) => n.id)])}
        agora={agora}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  heroBackground: {
    position: 'absolute',
    top: -400,
    left: 0,
    right: 0,
    height: 870,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 110,
  },

  // Topbar
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  housePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingLeft: 12,
    paddingRight: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    maxWidth: '75%',
  },
  housePillText: {
    fontFamily: 'Sora-Bold',
    fontSize: 13.5,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#FF7A59',
    borderWidth: 2,
    borderColor: '#3B7BF2',
  },

  // Saudação
  greeting: {
    marginTop: 22,
  },
  greetingSmall: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  greetingName: {
    fontFamily: 'Sora-ExtraBold',
    fontSize: 34,
    lineHeight: 40,
    color: '#FFFFFF',
    letterSpacing: -1,
    marginTop: 2,
  },
  greetingSub: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.92)',
    marginTop: 6,
  },

  // Hero Card com sombra suave
  heroCard: {
    marginTop: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    shadowColor: '#0B1B33',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 3,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  heroInfo: {
    flex: 1,
  },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrowText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: colors.primaryInk,
  },
  heroTitle: {
    fontFamily: 'Sora-Bold',
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: colors.textDark,
    marginTop: 6,
  },
  heroTitleHighlight: {
    color: colors.primary,
  },
  heroSub: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 4,
  },
  ringContainer: {
    width: 76,
    height: 76,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLabel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringNumber: {
    fontFamily: 'Sora-Bold',
    fontSize: 17,
    lineHeight: 18,
    color: colors.textDark,
  },
  ringSub: {
    fontFamily: 'Manrope-Bold',
    fontSize: 10.5,
    color: colors.textMuted,
  },

  // Stats Grid
  statsGrid: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statValue: {
    fontFamily: 'Sora-Bold',
    fontSize: 22,
    lineHeight: 24,
  },
  statLabel: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    lineHeight: 14,
    textAlign: 'center',
    marginTop: 4,
    minHeight: 28,
  },
  toneBlue: {
    backgroundColor: colors.blueBg,
  },
  toneGreen: {
    backgroundColor: colors.greenBg,
  },
  toneCoral: {
    backgroundColor: colors.coralBg,
  },

  // Seção de Tarefas
  sectionHead: {
    marginTop: 26,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: 'Sora-Bold',
    fontSize: 18,
    letterSpacing: -0.3,
    color: colors.textDark,
  },
  countPill: {
    height: 26,
    paddingHorizontal: 11,
    borderRadius: 13,
    backgroundColor: '#E3ECFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: '#244F9E',
  },
  diaGrupo: {
    marginTop: 14,
  },
  dayLabel: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
    letterSpacing: 0.4,
    color: colors.textMuted,
    marginBottom: 8,
  },
  taskList: {
    gap: 10,
  },
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    // Sombreamento suave e sutil
    shadowColor: '#0B1B33',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1.5,
  },
  taskTile: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  taskBody: {
    flex: 1,
    minWidth: 0,
  },
  taskTitle: {
    fontFamily: 'Sora-Bold',
    fontSize: 15.5,
    lineHeight: 20,
    color: colors.textDark,
  },
  taskWhen: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  weightLabel: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },
  weightDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 2,
  },
  weightDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#D5DEEC',
  },
  weightDotOn: {
    backgroundColor: colors.primary,
  },
  taskSide: {
    alignItems: 'flex-end',
    gap: 8,
    flexShrink: 0,
  },
  statusBadge: {
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadgePending: {
    backgroundColor: colors.amberBg,
  },
  statusBadgeDone: {
    backgroundColor: colors.greenBg,
  },
  statusBadgeLate: {
    backgroundColor: colors.coralBg,
  },
  statusText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
  },
  statusTextPending: {
    color: colors.amberFg,
  },
  statusTextLate: {
    color: colors.coralFg,
  },
  statusTextDone: {
    color: colors.greenFg,
  },
  photosBtn: {
    paddingVertical: 2,
  },
  photosBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  photosBtnText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
  },

  // Estado Vazio
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.line,
    shadowColor: '#0B1B33',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  emptyText: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.textMuted,
  },
  btnCriarVazio: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 20,
    height: 44,
    paddingHorizontal: 18,
  },
  btnCriarVazioTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },

  // Faixa de Erro

  // Estilos de Onboarding / Sem moradia
});
