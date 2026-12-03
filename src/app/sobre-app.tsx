import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Grupo, Linha } from '@/components/ui/ListaAgrupada';
import { LogoRevezo } from '@/components/ui/Logo';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';

const VERSAO_APP = Constants.expoConfig?.version ?? '1.0.0';
const ANO = new Date().getFullYear();

export default function SobreAppScreen() {
  return (
    <TelaSecundaria titulo="Sobre o app">
      <View style={styles.identidade}>
        {/* Moldura branca com a sombra; o degradê vai dentro, recortado nos cantos.
            (Degradê com borda própria vaza nos cantos e não projeta sombra no Android.) */}
        <View style={styles.logo}>
          <LinearGradient
            colors={['#5BA0FF', colors.primary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoDegrade}
          >
            <LogoRevezo color="#FFFFFF" size={50} />
          </LinearGradient>
        </View>
        <View style={styles.cartao}>
          <Text style={styles.nome}>Revezo</Text>
          <Text style={styles.versao}>Versão {VERSAO_APP}</Text>
          <Text style={styles.slogan}>Dividir as tarefas de casa, sem confusão.</Text>
        </View>
      </View>

      <Grupo>
        <Linha primeira titulo="Termos de uso" onPress={() => router.push('/termos-de-uso')} />
        <Linha titulo="Política de privacidade" onPress={() => router.push('/politica-de-privacidade')} />
        <Linha titulo="Licenças de código aberto" onPress={() => router.push('/licencas')} />
      </Grupo>

      <Text style={styles.copyright}>© {ANO} Revezo</Text>
    </TelaSecundaria>
  );
}

const styles = StyleSheet.create({
  identidade: {
    marginTop: 24,
    marginBottom: 20,
    alignItems: 'center',
  },
  logo: {
    zIndex: 1,
    marginBottom: -44,
    width: 88,
    height: 88,
    padding: 4,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 8,
  },
  logoDegrade: {
    flex: 1,
    borderRadius: 22,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartao: {
    alignSelf: 'stretch',
    paddingTop: 56,
    paddingBottom: 22,
    paddingHorizontal: 20,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  nome: {
    fontFamily: 'Sora-ExtraBold',
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: colors.textDark,
  },
  versao: {
    marginTop: 2,
    fontFamily: 'Manrope-Bold',
    fontSize: 13,
    color: colors.textMuted,
  },
  slogan: {
    marginTop: 12,
    textAlign: 'center',
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  copyright: {
    marginTop: 28,
    textAlign: 'center',
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },
});
