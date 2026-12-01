import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, IconName } from '@/components/ui/Icons';
import { colors } from '@/constants/theme';

import { AcoesSemMoradia } from './AcoesSemMoradia';

interface AbaSemMoradiaProps {
  /** Título da aba, igual ao da tela normal (ex.: "Ranking"). */
  titulo: string;
  icone: IconName;
  /** Ex.: "Entre em uma moradia para ver o ranking". */
  mensagem: string;
  /** O que a aba mostra depois de entrar numa moradia. */
  descricao: string;
}

/** Ciclo, Trocas e Ranking de quem ainda não participa de nenhuma moradia. */
export function AbaSemMoradia({ titulo, icone, mensagem, descricao }: AbaSemMoradiaProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: Math.max(48, insets.top + 10) }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Mesma altura e estilo do título das abas */}
        <View style={styles.topbar}>
          <Text style={styles.titulo}>{titulo}</Text>
        </View>

        <View style={styles.cartao}>
          <View style={styles.tile}>
            <AppIcon name={icone} size={26} color={colors.blueFg} strokeWidth={2.2} />
          </View>
          <Text style={styles.mensagem}>{mensagem}</Text>
          <Text style={styles.descricao}>{descricao}</Text>
        </View>

        <AcoesSemMoradia />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 130,
  },
  topbar: {
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: {
    fontFamily: 'Sora-Bold',
    fontSize: 20,
    color: colors.textDark,
  },
  cartao: {
    marginTop: 22,
    marginBottom: 18,
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 22,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FFFFFF',
  },
  tile: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: colors.blueBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mensagem: {
    marginTop: 16,
    fontFamily: 'Sora-Bold',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: colors.textDark,
    textAlign: 'center',
  },
  descricao: {
    marginTop: 6,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
