/**
 * Blocos das listas em grupo usadas no Perfil e nas telas que saem dele
 * (Configurações, Notificações, Sobre o app...).
 */

import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AppIcon, IconName } from '@/components/ui/Icons';
import { colors } from '@/constants/theme';
import { Dialogo } from '@/components/ui/Dialogo';

export type Tom = 'blue' | 'green' | 'amber' | 'violet' | 'coral';

const CORES_DO_TOM: Record<Tom, { bg: string; fg: string }> = {
  blue: { bg: colors.blueBg, fg: colors.blueFg },
  green: { bg: colors.greenBg, fg: colors.greenFg },
  amber: { bg: colors.amberBg, fg: colors.amberFg },
  violet: { bg: colors.violetBg, fg: colors.violetFg },
  coral: { bg: colors.coralBg, fg: colors.coralFg },
};

/** Aviso para as opções que ainda serão desenvolvidas. */
export function avisarEmBreve(titulo: string) {
  Dialogo.alert(titulo, 'Esta funcionalidade será disponibilizada em breve.');
}

export function Tile({ icone, tom }: { icone: IconName; tom: Tom }) {
  const { bg, fg } = CORES_DO_TOM[tom];
  return (
    <View style={[styles.tile, { backgroundColor: bg }]}>
      <AppIcon name={icone} size={20} color={fg} />
    </View>
  );
}

interface RotuloGrupoProps {
  children: string;
  primeiro?: boolean;
  /** Texto branco, para quando o rótulo fica sobre o degradê azul do topo. */
  sobreDegrade?: boolean;
}

export function RotuloGrupo({ children, primeiro, sobreDegrade }: RotuloGrupoProps) {
  return (
    <Text style={[styles.rotulo, primeiro && styles.rotuloPrimeiro, sobreDegrade && styles.rotuloSobreDegrade]}>
      {children}
    </Text>
  );
}

export function Grupo({ children }: { children: React.ReactNode }) {
  return <View style={styles.grupo}>{children}</View>;
}

interface LinhaProps {
  titulo: string;
  subtitulo?: string;
  /** Rótulo pequeno acima do título, para linhas que mostram um dado (ex.: "Endereço"). */
  rotulo?: string;
  icone?: IconName;
  tom?: Tom;
  /** Sem divisória no topo: a primeira linha do grupo. */
  primeira?: boolean;
  /** Texto curto num chip antes da seta (ex.: o código de convite). */
  destaque?: string;
  /** Valor atual exibido antes da seta (ex.: "Segunda"). */
  valor?: string;
  /** Qualquer outro elemento antes da seta (ex.: os pontos de peso de uma tarefa). */
  acessorio?: React.ReactNode;
  /** Só exibe o dado: sem seta e sem toque. */
  somenteLeitura?: boolean;
  /** Troca a seta por um interruptor. */
  interruptor?: { ligado: boolean; aoMudar: (ligado: boolean) => void };
  /** Título em vermelho, para ações destrutivas. */
  perigo?: boolean;
  desabilitada?: boolean;
  /** Sem onPress (e sem interruptor), a linha avisa que a função ainda vem. */
  onPress?: () => void;
}

export function Linha({
  titulo,
  subtitulo,
  rotulo,
  icone,
  tom = 'blue',
  primeira,
  destaque,
  valor,
  acessorio,
  somenteLeitura,
  interruptor,
  perigo,
  desabilitada,
  onPress,
}: LinhaProps) {
  const conteudo = (
    <>
      {icone && <Tile icone={icone} tom={tom} />}
      <View style={styles.texto}>
        {!!rotulo && <Text style={styles.rotuloDaLinha}>{rotulo}</Text>}
        <Text style={[styles.titulo, perigo && styles.tituloPerigo]}>{titulo}</Text>
        {!!subtitulo && <Text style={styles.subtitulo}>{subtitulo}</Text>}
      </View>
      {!!destaque && (
        <View style={styles.destaque}>
          <Text style={styles.destaqueTexto}>{destaque}</Text>
        </View>
      )}
      {!!valor && <Text style={styles.valor}>{valor}</Text>}
      {acessorio}
    </>
  );

  const estiloBase = [styles.linha, !primeira && styles.divisoria, desabilitada && styles.desabilitada];

  if (somenteLeitura) {
    return <View style={estiloBase}>{conteudo}</View>;
  }

  if (interruptor) {
    return (
      <View style={estiloBase}>
        {conteudo}
        <Switch
          value={interruptor.ligado}
          onValueChange={interruptor.aoMudar}
          disabled={desabilitada}
          trackColor={{ false: '#CBD7EA', true: colors.primary }}
          thumbColor="#FFFFFF"
          ios_backgroundColor="#CBD7EA"
          accessibilityLabel={titulo}
        />
      </View>
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [...estiloBase, pressed && styles.pressionada]}
      onPress={onPress ?? (() => avisarEmBreve(titulo))}
      disabled={desabilitada}
      accessibilityRole="button"
      accessibilityLabel={titulo}
    >
      {conteudo}
      <AppIcon name="chevronRight" size={18} color={colors.iconMuted} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rotulo: {
    marginTop: 24,
    marginBottom: 8,
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    letterSpacing: 0.8,
    color: colors.textMuted,
  },
  rotuloPrimeiro: {
    marginTop: 34,
  },
  rotuloSobreDegrade: {
    color: '#FFFFFF',
  },
  grupo: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    shadowColor: '#143CAA',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 2,
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  divisoria: {
    borderTopWidth: 1,
    borderTopColor: '#EAF0FA',
  },
  pressionada: {
    opacity: 0.7,
  },
  desabilitada: {
    opacity: 0.45,
  },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texto: {
    flex: 1,
    minWidth: 0,
  },
  titulo: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14.5,
    color: colors.textDark,
  },
  rotuloDaLinha: {
    marginBottom: 1,
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },
  tituloPerigo: {
    color: colors.coralFg,
  },
  subtitulo: {
    marginTop: 1,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12,
    color: colors.textMuted,
  },
  valor: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13.5,
    color: colors.textMuted,
  },
  destaque: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#EEF3FB',
    justifyContent: 'center',
  },
  destaqueTexto: {
    fontFamily: 'Sora-Bold',
    fontSize: 12.5,
    letterSpacing: 0.6,
    color: '#1D3E80',
  },
});
