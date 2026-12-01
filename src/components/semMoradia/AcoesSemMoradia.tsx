import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, IconName } from '@/components/ui/Icons';
import { colors } from '@/constants/theme';

interface AcaoProps {
  icone: IconName;
  tom: 'blue' | 'green';
  titulo: string;
  descricao: string;
  onPress: () => void;
}

function Acao({ icone, tom, titulo, descricao, onPress }: AcaoProps) {
  const azul = tom === 'blue';
  return (
    <Pressable
      style={({ pressed }) => [styles.cartao, pressed && styles.pressionado]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={titulo}
    >
      <View style={[styles.tile, { backgroundColor: azul ? colors.blueBg : colors.greenBg }]}>
        <AppIcon name={icone} size={22} color={azul ? colors.blueFg : colors.greenFg} strokeWidth={2.2} />
      </View>
      <View style={styles.texto}>
        <Text style={styles.titulo}>{titulo}</Text>
        <Text style={styles.descricao}>{descricao}</Text>
      </View>
      <AppIcon name="chevronRight" size={18} color={colors.iconMuted} strokeWidth={2.2} />
    </Pressable>
  );
}

/** "Criar uma moradia" e "Entrar com código": o que dá para fazer sem moradia. */
export function AcoesSemMoradia() {
  return (
    <View style={styles.lista}>
      <Acao
        icone="home"
        tom="blue"
        titulo="Criar uma moradia"
        descricao="Configure sua casa e convide os moradores."
        onPress={() => router.push('/criar-moradia')}
      />
      <Acao
        icone="key"
        tom="green"
        titulo="Entrar com código"
        descricao="Recebeu um convite? Use o código para entrar."
        onPress={() => router.push('/entrar-moradia')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  lista: {
    gap: 12,
  },
  cartao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0B1B33',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  pressionado: {
    opacity: 0.75,
  },
  tile: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texto: {
    flex: 1,
    minWidth: 0,
  },
  titulo: {
    fontFamily: 'Sora-Bold',
    fontSize: 15.5,
    color: colors.textDark,
  },
  descricao: {
    marginTop: 2,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
});
