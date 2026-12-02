/**
 * Corpo dos Termos de uso e da Política de privacidade: data de vigência,
 * introdução e as seções numeradas, num cartão branco.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Bloco, DocumentoLegal, RESPONSAVEL, VIGENCIA } from '@/constants/documentosLegais';
import { colors } from '@/constants/theme';

function BlocoView({ bloco }: { bloco: Bloco }) {
  if (typeof bloco === 'string') return <Text style={styles.paragrafo}>{bloco}</Text>;

  return (
    <View style={styles.lista}>
      {bloco.itens.map((item) => (
        <View key={item} style={styles.item}>
          <Text style={styles.marcador}>•</Text>
          <Text style={[styles.paragrafo, styles.textoItem]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

export function DocumentoLegalView({ documento }: { documento: DocumentoLegal }) {
  return (
    <View style={styles.cartao}>
      <View style={styles.vigencia}>
        <Text style={styles.textoVigencia}>Vigente desde {VIGENCIA}</Text>
      </View>

      <Text style={styles.introducao}>{documento.introducao}</Text>

      {documento.secoes.map((secao) => (
        <View key={secao.titulo} style={styles.secao}>
          <Text style={styles.tituloSecao} accessibilityRole="header">
            {secao.titulo}
          </Text>
          {secao.blocos.map((bloco, indice) => (
            <BlocoView key={indice} bloco={bloco} />
          ))}
        </View>
      ))}

      <Text style={styles.assinatura}>{RESPONSAVEL}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  vigencia: {
    alignSelf: 'flex-start',
    marginBottom: 14,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.blueBg,
  },
  textoVigencia: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.blueFg,
  },
  introducao: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.textDark,
  },
  secao: {
    marginTop: 22,
    gap: 8,
  },
  tituloSecao: {
    fontFamily: 'Sora-Bold',
    fontSize: 15.5,
    letterSpacing: -0.2,
    color: colors.textDark,
  },
  paragrafo: {
    fontFamily: 'Manrope-Regular',
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
  },
  lista: {
    gap: 6,
  },
  item: {
    flexDirection: 'row',
    gap: 8,
  },
  marcador: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    lineHeight: 21,
    color: colors.primary,
  },
  textoItem: {
    flex: 1,
  },
  assinatura: {
    marginTop: 26,
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
    color: colors.textMuted,
  },
});
