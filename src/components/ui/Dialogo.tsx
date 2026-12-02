/**
 * Avisos e confirmações no visual do app, no lugar do Alert nativo.
 *
 * Use `Dialogo.alert(titulo, mensagem?, botoes?)`, com os mesmos argumentos do
 * Alert.alert do React Native. O <DialogoHost /> fica montado uma vez, no layout raiz.
 * O ícone e a cor saem do conteúdo: botão destrutivo, erro, atenção ou sucesso.
 */

import { Feather } from '@expo/vector-icons';
import React, { useSyncExternalStore } from 'react';
import { AlertButton, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

interface DialogoAberto {
  id: number;
  titulo: string;
  mensagem?: string;
  botoes: AlertButton[];
}

// Fila: se um aviso chega com outro aberto, aparece quando o primeiro fechar
let fila: DialogoAberto[] = [];
let proximoId = 1;
const ouvintes = new Set<() => void>();

function avisarOuvintes() {
  ouvintes.forEach((ouvinte) => ouvinte());
}

function inscrever(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

const dialogoAtual = () => fila[0];

function fecharAtual() {
  fila = fila.slice(1);
  avisarOuvintes();
}

export const Dialogo = {
  alert(titulo: string, mensagem?: string, botoes?: AlertButton[]) {
    fila = [...fila, { id: proximoId++, titulo, mensagem, botoes: botoes?.length ? botoes : [{ text: 'OK' }] }];
    avisarOuvintes();
  },
};

type Tom = 'perigo' | 'erro' | 'atencao' | 'sucesso' | 'info';

const ESTILO_DO_TOM: Record<Tom, { icone: keyof typeof Feather.glyphMap; bg: string; fg: string }> = {
  perigo: { icone: 'alert-triangle', bg: colors.coralBg, fg: colors.coralFg },
  erro: { icone: 'alert-circle', bg: colors.coralBg, fg: colors.coralFg },
  atencao: { icone: 'alert-circle', bg: colors.amberBg, fg: colors.amberFg },
  sucesso: { icone: 'check', bg: colors.greenBg, fg: colors.greenFg },
  info: { icone: 'info', bg: colors.blueBg, fg: colors.blueFg },
};

function tomDoDialogo({ titulo, botoes }: DialogoAberto): Tom {
  if (botoes.some((botao) => botao.style === 'destructive')) return 'perigo';
  if (/erro|não foi possível/i.test(titulo)) return 'erro';
  if (/atenção|revise|falta|permissão|ninguém|não encontrad|restrito/i.test(titulo)) return 'atencao';
  if (/salv|pronto|sucesso|atualizad|copiado|enviado|finalizada|concluída|encerrada/i.test(titulo)) return 'sucesso';
  return 'info';
}

/** Cancelar vem primeiro (à esquerda); a ação principal fica por último. */
function ordenarBotoes(botoes: AlertButton[]) {
  return [...botoes.filter((b) => b.style === 'cancel'), ...botoes.filter((b) => b.style !== 'cancel')];
}

export function DialogoHost() {
  const dialogo = useSyncExternalStore(inscrever, dialogoAtual, dialogoAtual);

  if (!dialogo) return null;

  const { icone, bg, fg } = ESTILO_DO_TOM[tomDoDialogo(dialogo)];
  const botoes = ordenarBotoes(dialogo.botoes);
  const emLinha = botoes.length <= 2;

  const pressionar = (botao: AlertButton) => {
    fecharAtual();
    botao.onPress?.();
  };

  // Voltar do Android: equivale a cancelar, se houver essa opção
  const aoPedirFechar = () => {
    const cancelar = dialogo.botoes.find((botao) => botao.style === 'cancel');
    if (cancelar) pressionar(cancelar);
    else if (dialogo.botoes.length === 1) pressionar(dialogo.botoes[0]);
  };

  return (
    <Modal
      key={dialogo.id}
      transparent
      visible
      animationType="fade"
      statusBarTranslucent
      onRequestClose={aoPedirFechar}
    >
      <View style={styles.fundo}>
        <View style={styles.cartao} accessibilityViewIsModal accessibilityRole="alert">
          <View style={[styles.icone, { backgroundColor: bg }]}>
            <Feather name={icone} size={24} color={fg} />
          </View>

          <Text style={styles.titulo}>{dialogo.titulo}</Text>
          {!!dialogo.mensagem && <Text style={styles.mensagem}>{dialogo.mensagem}</Text>}

          <View style={[styles.botoes, emLinha && styles.botoesEmLinha]}>
            {botoes.map((botao, indice) => {
              const cancelar = botao.style === 'cancel';
              const perigo = botao.style === 'destructive';
              return (
                <Pressable
                  key={`${botao.text}-${indice}`}
                  onPress={() => pressionar(botao)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.botao,
                    emLinha && styles.botaoEmLinha,
                    cancelar ? styles.botaoSecundario : perigo ? styles.botaoPerigo : styles.botaoPrincipal,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Text style={[styles.textoBotao, cancelar && styles.textoBotaoSecundario]} numberOfLines={1}>
                    {botao.text ?? 'OK'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: {
    flex: 1,
    paddingHorizontal: 28,
    backgroundColor: 'rgba(11, 27, 51, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartao: {
    width: '100%',
    maxWidth: 360,
    paddingTop: 26,
    paddingBottom: 20,
    paddingHorizontal: 22,
    borderRadius: 28,
    backgroundColor: colors.surface,
    alignItems: 'center',
    shadowColor: '#0B1B33',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.18,
    shadowRadius: 30,
    elevation: 12,
  },
  icone: {
    width: 52,
    height: 52,
    marginBottom: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: {
    textAlign: 'center',
    fontFamily: 'Sora-Bold',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: colors.textDark,
  },
  mensagem: {
    marginTop: 8,
    textAlign: 'center',
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.textMuted,
  },
  botoes: {
    alignSelf: 'stretch',
    marginTop: 22,
    gap: 10,
  },
  botoesEmLinha: {
    flexDirection: 'row',
  },
  botao: {
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoEmLinha: {
    flex: 1,
  },
  botaoPrincipal: {
    backgroundColor: colors.primary,
  },
  botaoPerigo: {
    backgroundColor: '#E5533D',
  },
  botaoSecundario: {
    backgroundColor: '#EEF3FB',
  },
  botaoPressionado: {
    opacity: 0.8,
  },
  textoBotao: {
    fontFamily: 'Manrope-Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  textoBotaoSecundario: {
    color: colors.textDark,
  },
});
