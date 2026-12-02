import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/Icons';
import { colors } from '@/constants/theme';
import { saudacao } from '@/services/painel';

import { AcoesSemMoradia } from './AcoesSemMoradia';

/** Home de quem ainda não participa de nenhuma moradia: saudação e como começar. */
export function HomeSemMoradia({ nome }: { nome: string }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: Math.max(48, insets.top + 12) }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Mesmo degradê do topo da Home, andando junto com o scroll */}
        <LinearGradient
          colors={['#4A90FF', '#4A90FF', '#2C70F0', '#3D84FA', '#A9CCFF', '#E3EEFF', colors.background]}
          locations={[0, 0.45, 0.58, 0.7, 0.82, 0.94, 1]}
          style={styles.heroBackground}
          pointerEvents="none"
        />

        <View style={styles.greeting}>
          <Text style={styles.greetingSmall}>{saudacao()},</Text>
          <Text style={styles.greetingName} numberOfLines={1}>
            {nome}
          </Text>
          <Text style={styles.greetingSub}>Você ainda não participa de nenhuma moradia.</Text>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroTile}>
            <AppIcon name="home" size={24} color={colors.blueFg} strokeWidth={2.2} />
          </View>
          <Text style={styles.heroTitulo}>Comece por aqui</Text>
          <Text style={styles.heroTexto}>
            Crie a moradia da sua casa ou entre na de alguém com o código de convite. Depois disso,
            as tarefas da semana, o ciclo, as trocas e o ranking aparecem aqui.
          </Text>
        </View>

        <View style={styles.acoes}>
          <AcoesSemMoradia />
        </View>
      </ScrollView>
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
    paddingBottom: 130,
  },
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
  heroCard: {
    marginTop: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    shadowColor: '#0B1B33',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 3,
  },
  heroTile: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: colors.blueBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitulo: {
    marginTop: 14,
    fontFamily: 'Sora-Bold',
    fontSize: 19,
    letterSpacing: -0.3,
    color: colors.textDark,
  },
  heroTexto: {
    marginTop: 6,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  acoes: {
    marginTop: 18,
  },
});
