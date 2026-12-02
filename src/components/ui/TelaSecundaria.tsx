/**
 * Moldura das telas que saem do Perfil: degradê azul no topo, botão de voltar
 * e título centralizado, com o conteúdo rolando por baixo.
 */

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/Icons';
import { colors } from '@/constants/theme';

export function voltarParaPerfil() {
  if (router.canGoBack()) router.back();
  else router.dismissTo('/perfil');
}

interface TelaSecundariaProps {
  titulo: string;
  children: React.ReactNode;
  /** Fica fixo embaixo, fora da rolagem (ex.: o botão principal da tela). */
  rodape?: React.ReactNode;
}

export function TelaSecundaria({ titulo, children, rodape }: TelaSecundariaProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.conteudo,
          { paddingTop: Math.max(48, insets.top + 12), paddingBottom: rodape ? 24 : insets.bottom + 40 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#4A90FF', '#2C70F0', '#3D84FA', '#A9CCFF', '#E3EEFF', colors.background]}
          locations={[0, 0.27, 0.5, 0.72, 0.85, 1]}
          style={styles.degrade}
          pointerEvents="none"
        />

        <View style={styles.barraSuperior}>
          <TouchableOpacity
            style={styles.voltar}
            activeOpacity={0.8}
            onPress={voltarParaPerfil}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
          >
            <AppIcon name="arrowLeft" size={20} color="#FFFFFF" strokeWidth={2.4} />
          </TouchableOpacity>
          <Text style={styles.titulo} numberOfLines={1}>
            {titulo}
          </Text>
          <View style={styles.espacador} />
        </View>

        {children}
      </ScrollView>

      {rodape && <View style={[styles.rodape, { paddingBottom: insets.bottom + 20 }]}>{rodape}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  conteudo: {
    paddingHorizontal: 20,
  },
  degrade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
  },
  barraSuperior: {
    height: 40,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  voltar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: {
    flex: 1,
    textAlign: 'center',
    fontFamily: 'Sora-Bold',
    fontSize: 18,
    letterSpacing: -0.3,
    color: '#FFFFFF',
  },
  espacador: {
    width: 40,
  },
  rodape: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: colors.background,
  },
});
