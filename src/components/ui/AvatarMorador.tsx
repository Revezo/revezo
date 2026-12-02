import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import { obterUrlVisualizacaoFoto } from '@/services/r2Storage';

interface AvatarMoradorProps {
  nome: string;
  /** URL da foto ou chave dela no R2. */
  fotoUrl?: string;
  tamanho?: number;
  fontSize?: number;
  /** Cinza, para quem está inativo (ex.: fora do sorteio). */
  apagado?: boolean;
}

/** Foto do morador ou, sem foto, a inicial do nome num círculo. */
export function AvatarMorador({ nome, fotoUrl, tamanho = 44, fontSize = 16, apagado }: AvatarMoradorProps) {
  const inicial = nome.trim().charAt(0).toUpperCase() || 'M';
  const forma = { width: tamanho, height: tamanho, borderRadius: tamanho / 2 };

  if (fotoUrl) {
    return (
      <Image
        source={{ uri: obterUrlVisualizacaoFoto(fotoUrl) }}
        style={[forma, apagado && styles.fotoApagada]}
        contentFit="cover"
        transition={150}
      />
    );
  }

  if (apagado) {
    return (
      <View style={[styles.circulo, styles.circuloApagado, forma]}>
        <Text style={[styles.inicial, styles.inicialApagada, { fontSize }]}>{inicial}</Text>
      </View>
    );
  }

  return (
    <LinearGradient
      colors={['#8FD0FF', colors.primary]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.circulo, forma]}
    >
      <Text style={[styles.inicial, { fontSize }]}>{inicial}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  circulo: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circuloApagado: {
    backgroundColor: '#D5DEEC',
  },
  inicial: {
    fontFamily: 'Sora-Bold',
    color: '#FFFFFF',
  },
  inicialApagada: {
    color: colors.textMuted,
  },
  fotoApagada: {
    opacity: 0.45,
  },
});
