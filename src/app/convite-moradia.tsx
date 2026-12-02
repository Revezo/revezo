import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { compartilharCodigoConvite, copiarCodigoConvite } from '@/components/convite/acoesConvite';
import { AppIcon } from '@/components/ui/Icons';
import { Grupo, Linha, RotuloGrupo } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { buscarMoradiaPorId, ehAdministrador, gerarNovoCodigoConvite } from '@/services/moradia';
import { Dialogo } from '@/components/ui/Dialogo';

const PASSOS = [
  'Envie o código para quem vai morar com você',
  'A pessoa toca em “Entrar com código” no app',
  'Ela entra como morador e já participa dos sorteios',
];

/** Código de convite da moradia, aberto pelo Perfil (admin). */
export default function ConviteMoradiaScreen() {
  const { perfil } = useSessao();
  const moradiaId = perfil?.moradiaId;
  const admin = ehAdministrador(perfil);

  const [moradia, setMoradia] = useState<{ nome: string; codigo: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    if (!moradiaId) return;
    let ativo = true;
    buscarMoradiaPorId(moradiaId)
      .then((dados) => {
        if (!ativo) return;
        if (dados?.codigoConvite) setMoradia({ nome: dados.nome, codigo: dados.codigoConvite });
        else setErro('Esta moradia ainda não tem código de convite.');
      })
      .catch(() => {
        if (ativo) setErro('Não foi possível carregar o código.');
      });
    return () => {
      ativo = false;
    };
  }, [moradiaId]);

  const gerarNovo = () => {
    Dialogo.alert('Gerar novo código', 'O código atual deixa de funcionar. Quem já entrou continua na moradia.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Gerar',
        style: 'destructive',
        onPress: async () => {
          setGerando(true);
          try {
            const codigo = await gerarNovoCodigoConvite(perfil);
            setMoradia((atual) => (atual ? { ...atual, codigo } : atual));
          } catch (e) {
            Dialogo.alert('Não foi possível gerar', e instanceof Error ? e.message : 'Tente novamente.');
          } finally {
            setGerando(false);
          }
        },
      },
    ]);
  };

  if (!admin) {
    return (
      <TelaSecundaria titulo="Código de convite">
        <Text style={styles.mensagem}>Só administradores veem o código de convite.</Text>
      </TelaSecundaria>
    );
  }

  return (
    <TelaSecundaria titulo="Código de convite">
      {moradia === null && !erro && <ActivityIndicator style={styles.carregando} color={colors.primary} />}
      {!!erro && <Text style={styles.mensagem}>{erro}</Text>}

      {moradia && (
        <>
          <View style={styles.cartao}>
            <Text style={styles.moradia}>{moradia.nome.toUpperCase()}</Text>
            <Text style={styles.codigo} selectable>
              {moradia.codigo}
            </Text>
            <Text style={styles.explicacao}>Quem tiver este código pode entrar na moradia.</Text>

            <View style={styles.botoes}>
              <Pressable
                style={({ pressed }) => [styles.botao, styles.botaoSecundario, pressed && styles.pressionado]}
                onPress={() => copiarCodigoConvite(moradia.codigo)}
                accessibilityRole="button"
              >
                <AppIcon name="copy" size={18} color={colors.blueFg} strokeWidth={2.2} />
                <Text style={[styles.botaoTexto, styles.botaoTextoSecundario]}>Copiar</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.botao, styles.botaoPrimario, pressed && styles.pressionado]}
                onPress={() => compartilharCodigoConvite(moradia.codigo)}
                accessibilityRole="button"
              >
                <AppIcon name="share" size={18} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.botaoTexto}>Compartilhar</Text>
              </Pressable>
            </View>
          </View>

          <RotuloGrupo>COMO FUNCIONA</RotuloGrupo>
          <Grupo>
            {PASSOS.map((passo, i) => (
              <View key={passo} style={[styles.passo, i > 0 && styles.divisoria]}>
                <View style={styles.numero}>
                  <Text style={styles.numeroTexto}>{i + 1}</Text>
                </View>
                <Text style={styles.passoTexto}>{passo}</Text>
              </View>
            ))}
          </Grupo>

          <RotuloGrupo>SEGURANÇA</RotuloGrupo>
          <Grupo>
            <Linha
              primeira
              icone="refresh"
              tom="coral"
              titulo={gerando ? 'Gerando...' : 'Gerar novo código'}
              subtitulo="O código atual deixa de funcionar"
              desabilitada={gerando}
              onPress={gerarNovo}
            />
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
    lineHeight: 20,
    color: colors.textMuted,
  },
  cartao: {
    alignItems: 'center',
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    shadowColor: '#143CAA',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.15,
    shadowRadius: 18,
    elevation: 4,
  },
  moradia: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    letterSpacing: 0.8,
    color: '#344560',
  },
  codigo: {
    marginTop: 14,
    fontFamily: 'Sora-ExtraBold',
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: 3,
    color: '#0B2559',
  },
  explicacao: {
    marginTop: 6,
    textAlign: 'center',
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
  },
  botoes: {
    marginTop: 20,
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 10,
  },
  botao: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  botaoSecundario: {
    borderWidth: 2,
    borderColor: colors.navBorder,
    backgroundColor: '#FFFFFF',
  },
  botaoPrimario: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  pressionado: {
    opacity: 0.85,
  },
  botaoTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  botaoTextoSecundario: {
    color: colors.blueFg,
  },
  passo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  divisoria: {
    borderTopWidth: 1,
    borderTopColor: '#EAF0FA',
  },
  numero: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.blueBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numeroTexto: {
    fontFamily: 'Sora-ExtraBold',
    fontSize: 13,
    color: colors.blueFg,
  },
  passoTexto: {
    flex: 1,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: colors.textDark,
  },
});
