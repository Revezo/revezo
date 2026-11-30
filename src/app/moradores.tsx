import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { IdentidadeMorador } from '@/components/moradores/IdentidadeMorador';
import { useMembros } from '@/components/moradores/useMembros';
import { Grupo, RotuloGrupo } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';

/** Lista dos moradores da moradia, aberta a partir de Dados da moradia. Qualquer morador vê. */
export default function MoradoresScreen() {
  const { perfil } = useSessao();
  const { membros, erro } = useMembros(perfil?.moradiaId);

  const total = membros?.length ?? 0;

  return (
    <TelaSecundaria titulo="Moradores">
      {membros === null && !erro && <ActivityIndicator style={styles.carregando} color={colors.primary} />}
      {!!erro && <Text style={styles.mensagem}>{erro}</Text>}

      {membros !== null && (
        <>
          <RotuloGrupo sobreDegrade>{total === 1 ? '1 MORADOR' : `${total} MORADORES`}</RotuloGrupo>
          <Grupo>
            {membros.map((membro, i) => (
              <View key={membro.uid} style={[styles.linha, i > 0 && styles.divisoria]}>
                <IdentidadeMorador membro={membro} souEu={membro.uid === perfil?.uid} />
              </View>
            ))}
          </Grupo>
        </>
      )}
    </TelaSecundaria>
  );
}

const styles = StyleSheet.create({
  carregando: {
    marginTop: 40,
  },
  mensagem: {
    marginTop: 32,
    textAlign: 'center',
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    color: colors.textMuted,
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  divisoria: {
    borderTopWidth: 1,
    borderTopColor: '#EAF0FA',
  },
});
