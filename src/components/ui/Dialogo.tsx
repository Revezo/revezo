/**
 * Avisos e confirmações no visual do app, no lugar do Alert nativo.
 *
 * Use `Dialogo.alert(titulo, mensagem?, botoes?)`, com os mesmos argumentos do
 * Alert.alert do React Native. O <DialogoHost /> fica montado uma vez, no layout raiz.
 * O ícone e a cor saem do conteúdo: botão destrutivo, erro, atenção ou sucesso.
 * `Dialogo.escolher` mostra um menu suspenso de opções. Tocar fora fecha como "Cancelar".
 */

import { Feather } from '@expo/vector-icons';
import React, { useState, useSyncExternalStore } from 'react';
import { AlertButton, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

interface OpcaoEscolha {
  valor: string;
  rotulo: string;
}

/** Diálogo com um menu suspenso para escolher uma opção (ex.: dia de início da semana). */
interface Escolha {
  opcoes: OpcaoEscolha[];
  valorAtual: string;
  textoConfirmar?: string;
  /** Chamado ao salvar, só se a opção mudou. */
  aoConfirmar: (valor: string) => void;
}

interface DialogoAberto {
  id: number;
  titulo: string;
  mensagem?: string;
  botoes: AlertButton[];
  escolha?: Escolha;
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

function enfileirar(dialogo: Omit<DialogoAberto, 'id'>) {
  fila = [...fila, { ...dialogo, id: proximoId++ }];
  avisarOuvintes();
}

export const Dialogo = {
  alert(titulo: string, mensagem?: string, botoes?: AlertButton[]) {
    enfileirar({ titulo, mensagem, botoes: botoes?.length ? botoes : [{ text: 'OK' }] });
  },

  /** Pergunta com um menu suspenso de opções, e os botões Cancelar e Salvar. */
  escolher(titulo: string, mensagem: string | undefined, escolha: Escolha) {
    enfileirar({ titulo, mensagem, botoes: [{ text: 'Cancelar', style: 'cancel' }], escolha });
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

interface BotoesProps {
  botoes: AlertButton[];
  aoPressionar: (botao: AlertButton) => void;
  /** Botão principal desabilitado (ex.: Salvar sem mudança). */
  principalDesabilitado?: boolean;
}

function Botoes({ botoes, aoPressionar, principalDesabilitado }: BotoesProps) {
  const ordenados = ordenarBotoes(botoes);
  const emLinha = ordenados.length <= 2;

  return (
    <View style={[styles.botoes, emLinha && styles.botoesEmLinha]}>
      {ordenados.map((botao, indice) => {
        const cancelar = botao.style === 'cancel';
        const perigo = botao.style === 'destructive';
        const desabilitado = !cancelar && !!principalDesabilitado;
        return (
          <Pressable
            key={`${botao.text}-${indice}`}
            onPress={() => aoPressionar(botao)}
            disabled={desabilitado}
            accessibilityRole="button"
            accessibilityState={{ disabled: desabilitado }}
            style={({ pressed }) => [
              styles.botao,
              emLinha && styles.botaoEmLinha,
              cancelar ? styles.botaoSecundario : perigo ? styles.botaoPerigo : styles.botaoPrincipal,
              desabilitado && styles.botaoDesabilitado,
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
  );
}

interface MenuEscolhaProps {
  escolha: Escolha;
  botoes: AlertButton[];
  aoPressionar: (botao: AlertButton) => void;
}

/** Campo com a opção escolhida; tocar abre a lista logo abaixo, escolher fecha a lista. */
function MenuEscolha({ escolha, botoes, aoPressionar }: MenuEscolhaProps) {
  const [aberto, setAberto] = useState(false);
  const [selecionado, setSelecionado] = useState(escolha.valorAtual);
  const rotulo = escolha.opcoes.find((opcao) => opcao.valor === selecionado)?.rotulo ?? selecionado;

  const salvar: AlertButton = {
    text: escolha.textoConfirmar ?? 'Salvar',
    onPress: () => {
      if (selecionado !== escolha.valorAtual) escolha.aoConfirmar(selecionado);
    },
  };

  return (
    <>
      <View style={styles.menu}>
        <Pressable
          style={[styles.campo, aberto && styles.campoAberto]}
          onPress={() => setAberto((valor) => !valor)}
          accessibilityRole="button"
          accessibilityState={{ expanded: aberto }}
        >
          <Text style={styles.textoCampo}>{rotulo}</Text>
          <Feather name={aberto ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
        </Pressable>

        {aberto && (
          <View style={styles.lista}>
            {escolha.opcoes.map((opcao, indice) => {
              const marcada = opcao.valor === selecionado;
              return (
                <Pressable
                  key={opcao.valor}
                  style={({ pressed }) => [
                    styles.opcao,
                    indice > 0 && styles.opcaoDivisoria,
                    marcada && styles.opcaoMarcada,
                    pressed && styles.botaoPressionado,
                  ]}
                  onPress={() => {
                    setSelecionado(opcao.valor);
                    setAberto(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: marcada }}
                >
                  <Text style={[styles.textoOpcao, marcada && styles.textoOpcaoMarcada]}>{opcao.rotulo}</Text>
                  {marcada && <Feather name="check" size={18} color={colors.primary} />}
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <Botoes
        botoes={[...botoes, salvar]}
        aoPressionar={aoPressionar}
        principalDesabilitado={selecionado === escolha.valorAtual}
      />
    </>
  );
}

export function DialogoHost() {
  const dialogo = useSyncExternalStore(inscrever, dialogoAtual, dialogoAtual);

  if (!dialogo) return null;

  const { icone, bg, fg } = dialogo.escolha ? ESTILO_DO_TOM.info : ESTILO_DO_TOM[tomDoDialogo(dialogo)];

  const pressionar = (botao: AlertButton) => {
    fecharAtual();
    botao.onPress?.();
  };

  // Tocar fora do cartão ou o voltar do Android: equivale a cancelar. Num aviso de
  // um botão só (OK), equivale a ele. Sem nenhum dos dois, apenas fecha.
  const fecharPorFora = () => {
    const cancelar = dialogo.botoes.find((botao) => botao.style === 'cancel');
    if (cancelar) pressionar(cancelar);
    else if (dialogo.botoes.length === 1) pressionar(dialogo.botoes[0]);
    else fecharAtual();
  };

  return (
    <Modal
      key={dialogo.id}
      transparent
      visible
      animationType="fade"
      statusBarTranslucent
      onRequestClose={fecharPorFora}
    >
      <View style={styles.fundo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={fecharPorFora} accessibilityLabel="Fechar" />

        <View style={styles.cartao} accessibilityViewIsModal accessibilityRole="alert">
          <View style={[styles.icone, { backgroundColor: bg }]}>
            <Feather name={icone} size={24} color={fg} />
          </View>

          <Text style={styles.titulo}>{dialogo.titulo}</Text>
          {!!dialogo.mensagem && <Text style={styles.mensagem}>{dialogo.mensagem}</Text>}

          {dialogo.escolha ? (
            <MenuEscolha escolha={dialogo.escolha} botoes={dialogo.botoes} aoPressionar={pressionar} />
          ) : (
            <Botoes botoes={dialogo.botoes} aoPressionar={pressionar} />
          )}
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
  botaoDesabilitado: {
    opacity: 0.45,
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
  menu: {
    alignSelf: 'stretch',
    marginTop: 18,
  },
  campo: {
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#F7FAFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  campoAberto: {
    borderColor: colors.primary,
  },
  textoCampo: {
    fontFamily: 'Manrope-Bold',
    fontSize: 15,
    color: colors.textDark,
  },
  lista: {
    marginTop: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  opcao: {
    height: 48,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  opcaoDivisoria: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  opcaoMarcada: {
    backgroundColor: colors.blueBg,
  },
  textoOpcao: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 15,
    color: colors.textDark,
  },
  textoOpcaoMarcada: {
    fontFamily: 'Manrope-Bold',
    color: colors.blueFg,
  },
});
