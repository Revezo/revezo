/**
 * Folha "Notificações", aberta pelo sino no topo da Home: pedidos de troca recebidos,
 * respostas às propostas enviadas e o resultado do sorteio da semana. As que chegaram desde a última visita aparecem
 * destacadas.
 */

import { router } from 'expo-router';
import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FolhaDeslizante, FolhaDeslizanteRef } from '@/components/ui/FolhaDeslizante';
import { AppIcon, IconName } from '@/components/ui/Icons';
import { colors } from '@/constants/theme';
import { Notificacao, TipoNotificacao, tempoRelativo } from '@/services/notificacoes';

const VISUAL: Record<TipoNotificacao, { icone: IconName; fundo: string; cor: string }> = {
  troca: { icone: 'swap', fundo: colors.greenBg, cor: colors.greenFg },
  sorteio: { icone: 'calendar', fundo: colors.violetBg, cor: colors.violetFg },
  respostaAceita: { icone: 'check', fundo: colors.greenBg, cor: colors.greenFg },
  respostaRecusada: { icone: 'close', fundo: colors.coralBg, cor: colors.coralFg },
  respostaCancelada: { icone: 'swap', fundo: '#E8EDF5', cor: colors.textMuted },
};

/** Respostas a propostas enviadas: abrem a aba Trocas, onde ficam as enviadas. */
function ehResposta(tipo: TipoNotificacao) {
  return tipo === 'respostaAceita' || tipo === 'respostaRecusada' || tipo === 'respostaCancelada';
}

interface PainelNotificacoesProps {
  visivel: boolean;
  aoFechar: () => void;
  notificacoes: Notificacao[];
  /** Ids das notificações que eram novas quando a folha abriu. */
  novas: Set<string>;
  agora: Date;
}

export function PainelNotificacoes({ visivel, aoFechar, notificacoes, novas, agora }: PainelNotificacoesProps) {
  const folha = useRef<FolhaDeslizanteRef>(null);

  const totalNovas = notificacoes.filter((n) => novas.has(n.id)).length;

  // Trocas e respostas levam para a aba Trocas; o sorteio já está na Home, logo abaixo
  const tocar = (notificacao: Notificacao) => {
    if (notificacao.tipo === 'troca' || ehResposta(notificacao.tipo)) {
      folha.current?.fechar(() => router.navigate('/trocas'));
    } else {
      folha.current?.fechar();
    }
  };

  return (
    <FolhaDeslizante
      ref={folha}
      visivel={visivel}
      aoFechar={aoFechar}
      cabecalho={
        <View style={styles.cabecalho}>
          <View>
            <Text style={styles.titulo}>Notificações</Text>
            <Text style={styles.subtitulo}>
              {totalNovas === 0 ? 'Nada novo por aqui' : totalNovas === 1 ? '1 nova' : `${totalNovas} novas`}
            </Text>
          </View>
          <Pressable
            style={styles.fechar}
            onPress={() => folha.current?.fechar()}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
          >
            <AppIcon name="close" size={18} color="#344560" strokeWidth={2.4} />
          </Pressable>
        </View>
      }
    >
      {notificacoes.length === 0 ? (
        <View style={styles.vazio}>
          <View style={styles.vazioIcone}>
            <AppIcon name="bell" size={24} color={colors.blueFg} strokeWidth={2.2} />
          </View>
          <Text style={styles.vazioTitulo}>Você está em dia</Text>
          <Text style={styles.vazioTexto}>
            Pedidos de troca, respostas às suas propostas e o resultado do sorteio da semana aparecem aqui.
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.rolagem} showsVerticalScrollIndicator={false}>
          <View style={styles.lista}>
            {notificacoes.map((notificacao) => {
              const visual = VISUAL[notificacao.tipo];
              const nova = novas.has(notificacao.id);
              const acionavel = notificacao.tipo === 'troca';
              return (
                <Pressable
                  key={notificacao.id}
                  style={({ pressed }) => [styles.cartao, nova && styles.cartaoNovo, pressed && styles.pressionado]}
                  onPress={() => tocar(notificacao)}
                  accessibilityRole="button"
                  accessibilityLabel={`${nova ? 'Nova. ' : ''}${notificacao.titulo}. ${notificacao.texto}`}
                  accessibilityHint={
                    acionavel || ehResposta(notificacao.tipo) ? 'Abre a aba Trocas' : undefined
                  }
                >
                  <View style={[styles.cartaoIcone, { backgroundColor: visual.fundo }]}>
                    <AppIcon name={visual.icone} size={21} color={visual.cor} strokeWidth={2.2} />
                  </View>
                  <View style={styles.cartaoTexto}>
                    <View style={styles.cartaoTopo}>
                      <Text style={styles.cartaoTitulo} numberOfLines={1}>
                        {notificacao.titulo}
                      </Text>
                      <Text style={styles.cartaoQuando}>{tempoRelativo(notificacao.data, agora)}</Text>
                      {nova && <View style={styles.pontoNovo} />}
                    </View>
                    <Text style={styles.cartaoCorpo}>{notificacao.texto}</Text>
                    {acionavel && (
                      <View style={styles.cartaoAcao}>
                        <Text style={styles.cartaoAcaoTexto}>Responder</Text>
                        <AppIcon name="arrowRight" size={14} color={colors.primaryInk} strokeWidth={2.4} />
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
    </FolhaDeslizante>
  );
}

const styles = StyleSheet.create({
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  titulo: {
    fontFamily: 'Sora-ExtraBold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: colors.textDark,
  },
  subtitulo: {
    marginTop: 2,
    fontFamily: 'Manrope-Bold',
    fontSize: 13,
    color: colors.blueFg,
  },
  fechar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E3ECFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rolagem: {
    flexGrow: 0,
  },
  lista: {
    marginTop: 16,
    gap: 8,
  },
  cartao: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: '#FFFFFF',
  },
  cartaoNovo: {
    borderColor: '#BFD6FB',
    backgroundColor: '#F2F7FF',
  },
  pressionado: {
    opacity: 0.8,
  },
  cartaoIcone: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartaoTexto: {
    flex: 1,
    minWidth: 0,
  },
  cartaoTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cartaoTitulo: {
    flex: 1,
    fontFamily: 'Sora-Bold',
    fontSize: 14.5,
    lineHeight: 19,
    color: colors.textDark,
  },
  cartaoQuando: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    color: colors.textMuted,
  },
  pontoNovo: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF7A59',
  },
  cartaoCorpo: {
    marginTop: 3,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  cartaoAcao: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cartaoAcaoTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
    color: colors.primaryInk,
  },
  vazio: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 12,
  },
  vazioIcone: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.blueBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vazioTitulo: {
    marginTop: 12,
    fontFamily: 'Sora-Bold',
    fontSize: 16,
    color: colors.textDark,
  },
  vazioTexto: {
    marginTop: 4,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    color: colors.textMuted,
  },
});
