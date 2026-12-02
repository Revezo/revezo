import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/Icons';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { COMPONENTES, NOMES_LICENCAS, TEXTOS_LICENCAS, TipoLicenca } from '@/constants/licencas';
import { colors } from '@/constants/theme';

const TIPOS = Object.keys(NOMES_LICENCAS) as TipoLicenca[];

function TextoLicenca({ tipo, primeiro }: { tipo: TipoLicenca; primeiro: boolean }) {
  const [aberto, setAberto] = useState(false);

  return (
    <View style={!primeiro && styles.divisoria}>
      <Pressable
        style={styles.cabecalhoLicenca}
        onPress={() => setAberto((valor) => !valor)}
        accessibilityRole="button"
        accessibilityState={{ expanded: aberto }}
      >
        <Text style={styles.nomeLicenca}>{NOMES_LICENCAS[tipo]}</Text>
        <AppIcon name={aberto ? 'chevronDown' : 'chevronRight'} size={18} color={colors.textMuted} />
      </Pressable>
      {aberto && <Text style={styles.textoLicenca}>{TEXTOS_LICENCAS[tipo]}</Text>}
    </View>
  );
}

export default function LicencasScreen() {
  return (
    <TelaSecundaria titulo="Licenças">
      <View style={styles.cartao}>
        <Text style={styles.introducao}>
          O Revezo é feito com a ajuda destes projetos de código aberto. Agradecemos a quem os mantém.
        </Text>
      </View>

      <Text style={styles.rotulo}>COMPONENTES</Text>
      <View style={styles.cartao}>
        {COMPONENTES.map((componente, indice) => (
          <View key={componente.nome} style={[styles.componente, indice > 0 && styles.divisoria]}>
            <View style={styles.linhaNome}>
              <Text style={styles.nome}>
                {componente.nome}
                {!!componente.versao && <Text style={styles.versao}>  {componente.versao}</Text>}
              </Text>
              <View style={styles.chip}>
                <Text style={styles.textoChip}>{componente.licenca}</Text>
              </View>
            </View>
            <Text style={styles.copyright}>{componente.copyright}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.rotulo}>TEXTOS DAS LICENÇAS</Text>
      <View style={styles.cartao}>
        {TIPOS.map((tipo, indice) => (
          <TextoLicenca key={tipo} tipo={tipo} primeiro={indice === 0} />
        ))}
      </View>
    </TelaSecundaria>
  );
}

const styles = StyleSheet.create({
  cartao: {
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  introducao: {
    paddingVertical: 12,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 21,
    color: colors.textDark,
  },
  rotulo: {
    marginTop: 24,
    marginBottom: 8,
    marginLeft: 6,
    fontFamily: 'Manrope-ExtraBold',
    fontSize: 12,
    letterSpacing: 0.8,
    color: colors.textMuted,
  },
  componente: {
    paddingVertical: 12,
    gap: 4,
  },
  divisoria: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  linhaNome: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nome: {
    flex: 1,
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: colors.textDark,
  },
  versao: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12.5,
    color: colors.textMuted,
  },
  chip: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: colors.blueBg,
  },
  textoChip: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    color: colors.blueFg,
  },
  copyright: {
    fontFamily: 'Manrope-Medium',
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textMuted,
  },
  cabecalhoLicenca: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nomeLicenca: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: colors.textDark,
  },
  textoLicenca: {
    paddingBottom: 14,
    fontFamily: 'Manrope-Medium',
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.textMuted,
  },
});
