import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import { obterUrlVisualizacaoFoto } from '@/services/r2Storage';

interface AvatarPerfilGrandeProps {
  inicial: string;
  /** Chave da foto no R2 (ou URL). Sem foto, mostra a inicial no degradê. */
  fotoUrl?: string;
  tamanho: number;
  fontSize: number;
  /** Mostra um carregando por cima enquanto a foto nova sobe. */
  enviando?: boolean;
}

/** Avatar do topo das telas de perfil, com borda branca e sombra. */
export function AvatarPerfilGrande({ inicial, fotoUrl, tamanho, fontSize, enviando }: AvatarPerfilGrandeProps) {
  const forma = { width: tamanho, height: tamanho, borderRadius: tamanho / 2 };

  return (
    <View style={[styles.sombra, forma]}>
      <View style={[styles.moldura, forma]}>
        {fotoUrl ? (
          <Image
            source={{ uri: obterUrlVisualizacaoFoto(fotoUrl) }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
            accessibilityLabel="Foto de perfil"
          />
        ) : (
          <LinearGradient
            colors={['#8FD0FF', colors.primary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, styles.centro]}
          >
            <Text style={[styles.inicial, { fontSize }]}>{inicial}</Text>
          </LinearGradient>
        )}
        {enviando && (
          <View style={[StyleSheet.absoluteFill, styles.centro, styles.enviando]}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sombra: {
    backgroundColor: colors.primary,
    shadowColor: '#0B1B33',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 8,
  },
  moldura: {
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    overflow: 'hidden',
    backgroundColor: colors.primary,
  },
  centro: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inicial: {
    fontFamily: 'Sora-ExtraBold',
    color: '#FFFFFF',
  },
  enviando: {
    backgroundColor: 'rgba(11, 27, 51, 0.45)',
  },
});
