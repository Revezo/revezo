/**
 * Folha que sobe de baixo (bottom sheet). Abre deslizando para cima e fecha sempre
 * deslizando para baixo: pelo X, tocando fora, pelo voltar do Android ou arrastando
 * a parte de cima (alça e cabeçalho) para baixo.
 */

import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { colors } from '@/constants/theme';

/** Arrastou mais que isso (em pontos) ou rápido o bastante: fecha. */
const DISTANCIA_PARA_FECHAR = 120;
const VELOCIDADE_PARA_FECHAR = 900;
const DURACAO_ABRIR = 300;
const DURACAO_FECHAR = 240;

export interface FolhaDeslizanteRef {
  /** Fecha com a animação; `depois` roda quando a folha já saiu da tela. */
  fechar: (depois?: () => void) => void;
}

interface FolhaDeslizanteProps {
  visivel: boolean;
  /** Chamado quando a folha terminou de fechar. */
  aoFechar: () => void;
  /** Parte de cima, abaixo da alça: arrastar por aqui fecha a folha. */
  cabecalho: React.ReactNode;
  children: React.ReactNode;
  ref?: React.Ref<FolhaDeslizanteRef>;
}

export function FolhaDeslizante({ visivel, aoFechar, cabecalho, children, ref }: FolhaDeslizanteProps) {
  const insets = useSafeAreaInsets();
  const { height: alturaDaTela } = useWindowDimensions();

  // Continua montada durante a animação de fechar
  const [montada, setMontada] = useState(visivel);
  const deslocamento = useSharedValue(alturaDaTela);

  // O que fazer quando terminar de fechar fica deste lado (JS), fora da thread de animação
  const depoisDeFechar = useRef<(() => void) | undefined>(undefined);

  const terminarDeFechar = useCallback(() => {
    setMontada(false);
    aoFechar();
    const depois = depoisDeFechar.current;
    depoisDeFechar.current = undefined;
    depois?.();
  }, [aoFechar]);

  const fechar = useCallback(
    (depois?: () => void) => {
      depoisDeFechar.current = depois;
      deslocamento.set(
        withTiming(alturaDaTela, { duration: DURACAO_FECHAR, easing: Easing.in(Easing.cubic) }, (terminou) => {
          if (terminou) scheduleOnRN(terminarDeFechar);
        }),
      );
    },
    [alturaDaTela, deslocamento, terminarDeFechar],
  );

  useImperativeHandle(ref, () => ({ fechar }), [fechar]);
  const fecharSemAcao = useCallback(() => fechar(), [fechar]);

  // Abrir: monta (ajuste de estado durante o render, sem efeito) e depois sobe de fora da tela
  if (visivel && !montada) setMontada(true);
  useEffect(() => {
    if (!visivel || !montada) return;
    deslocamento.set(alturaDaTela);
    deslocamento.set(withTiming(0, { duration: DURACAO_ABRIR, easing: Easing.out(Easing.cubic) }));
  }, [visivel, montada, alturaDaTela, deslocamento]);

  const arrastar = usePanGesture({
    activeOffsetY: 8,
    onUpdate: (evento) => {
      'worklet';
      deslocamento.set(Math.max(0, evento.translationY));
    },
    onDeactivate: (evento) => {
      'worklet';
      if (evento.translationY > DISTANCIA_PARA_FECHAR || evento.velocityY > VELOCIDADE_PARA_FECHAR) {
        scheduleOnRN(fecharSemAcao);
      } else {
        deslocamento.set(withSpring(0, { damping: 20, stiffness: 220 }));
      }
    },
  });

  const estiloFolha = useAnimatedStyle(() => ({
    transform: [{ translateY: deslocamento.get() }],
  }));
  // O fundo clareia junto conforme a folha desce
  const estiloFundo = useAnimatedStyle(() => ({
    opacity: interpolate(deslocamento.get(), [0, alturaDaTela * 0.6], [1, 0], 'clamp'),
  }));

  if (!montada) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => fechar()} statusBarTranslucent>
      <GestureHandlerRootView style={styles.raiz}>
        <Animated.View style={[styles.fundo, estiloFundo]}>
          <Pressable style={styles.preencher} onPress={() => fechar()} accessibilityLabel="Fechar" />
        </Animated.View>

        <Animated.View style={[styles.folha, { paddingBottom: insets.bottom + 24 }, estiloFolha]}>
          <GestureDetector gesture={arrastar}>
            <View style={styles.areaDeArrasto}>
              <View style={styles.alca} />
              {cabecalho}
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  raiz: {
    flex: 1,
  },
  fundo: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(11, 27, 51, 0.5)',
  },
  preencher: {
    flex: 1,
  },
  folha: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    paddingHorizontal: 20,
    backgroundColor: colors.background,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
  },
  areaDeArrasto: {
    paddingTop: 10,
  },
  alca: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD7EA',
    marginBottom: 16,
  },
});
