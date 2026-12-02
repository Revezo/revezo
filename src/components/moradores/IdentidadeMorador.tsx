/**
 * Avatar, nome e chip de papel de um morador, como aparecem nas listas de
 * Gestão de moradores e Promoção de admin.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AvatarMorador } from '@/components/ui/AvatarMorador';
import { colors } from '@/constants/theme';
import { Membro } from '@/services/membros';

export type EstiloDoChip = 'fundador' | 'admin' | 'morador' | 'fora';

const TEXTO_DO_CHIP: Record<EstiloDoChip, string> = {
  fundador: 'Fundador',
  admin: 'Admin',
  morador: 'Morador',
  fora: 'Fora do sorteio',
};

interface IdentidadeMoradorProps {
  membro: Membro;
  /** Por padrão, o papel do morador ("Fundador" para quem criou a moradia). */
  chip?: EstiloDoChip;
  souEu?: boolean;
  /** Avatar e nome em cinza (ex.: fora do sorteio). */
  apagado?: boolean;
}

export function IdentidadeMorador({ membro, chip, souEu, apagado }: IdentidadeMoradorProps) {
  const estilo = chip ?? (membro.ehFundador ? 'fundador' : membro.papel);
  return (
    <>
      <AvatarMorador nome={membro.nome} fotoUrl={membro.fotoUrl} fontSize={17} apagado={apagado} />
      <View style={styles.texto}>
        <Text style={[styles.nome, apagado && styles.nomeApagado]} numberOfLines={1}>
          {membro.nome}
        </Text>
        <View style={styles.chips}>
          <View style={[styles.chip, styles[`chip_${estilo}`]]}>
            <Text style={[styles.chipTexto, styles[`chipTexto_${estilo}`]]}>{TEXTO_DO_CHIP[estilo]}</Text>
          </View>
          {souEu && <Text style={styles.voce}>Você</Text>}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  texto: {
    flex: 1,
    minWidth: 0,
  },
  nome: {
    fontFamily: 'Sora-Bold',
    fontSize: 15,
    lineHeight: 19,
    color: colors.textDark,
  },
  nomeApagado: {
    color: colors.textMuted,
  },
  chips: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  voce: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },
  chip: {
    height: 20,
    paddingHorizontal: 8,
    borderRadius: 10,
    justifyContent: 'center',
  },
  chipTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11,
  },
  chip_fundador: { backgroundColor: colors.violetBg },
  chipTexto_fundador: { color: colors.violetFg },
  chip_admin: { backgroundColor: colors.amberBg },
  chipTexto_admin: { color: colors.amberFg },
  chip_morador: { backgroundColor: '#E1EBFB' },
  chipTexto_morador: { color: '#244F9E' },
  chip_fora: { backgroundColor: colors.coralBg },
  chipTexto_fora: { color: '#8C3324' },
});
