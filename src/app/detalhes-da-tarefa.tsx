/**
 * Tela de Detalhes da Tarefa
 * Fiel ao design fornecido no mockup.
 *
 * Regras:
 * - O botão "Finalizar Tarefa" só deve aparecer se o usuário logado for o mesmo associado à tarefa.
 * - Integração completa com Cloudflare R2 (API S3) para upload e visualização das 3 fotos de comprovação.
 * - Edição de fotos via ícone de lápis com substituição no bucket.
 */

import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import {
  FOTOS_MINIMAS_PARA_FINALIZAR,
  buscarInstanciaPorId,
  concluirInstancia,
  salvarFotosInstancia,
} from '../services/ciclos';
import { buscarMoradiaPorId } from '../services/moradia';
import { apagarObjetoR2, obterUrlVisualizacaoFoto, uploadFotoComprovacao } from '../services/r2Storage';
import { buscarTarefaPorId } from '../services/tarefas';
import { cancelarTrocasPendentesDaInstancia } from '../services/trocas';
import { concluidaNoPrazo, estaAtrasada } from '../services/painel';
import { InstanciaTarefa, StatusInstancia } from '../types/ciclo';
import { DESCRICAO_PADRAO, Tarefa, formatarDataHora } from '../types/tarefa';
import { Dialogo } from '@/components/ui/Dialogo';

const MAX_FOTOS = 3;
const ESCALA_MINIMA_ZOOM = 1;
const ESCALA_MAXIMA_ZOOM = 4;
const ESCALA_DUPLO_TOQUE = 2.5;

// ---------------------------------------------------------------------------
// Modal de visualização em tela cheia com zoom (pinça, duplo toque e arraste)
// ---------------------------------------------------------------------------
function ModalVisualizarFoto({
  uri,
  insetTop,
  onFechar,
}: {
  uri: string | null;
  insetTop: number;
  onFechar: () => void;
}) {
  const { width: larguraTela, height: alturaTela } = useWindowDimensions();
  const alturaAreaImagem = alturaTela * 0.8;

  const escala = useSharedValue(ESCALA_MINIMA_ZOOM);
  const escalaBase = useSharedValue(ESCALA_MINIMA_ZOOM);
  const deslocamentoX = useSharedValue(0);
  const deslocamentoY = useSharedValue(0);

  // Reseta zoom e posição sempre que abrir/fechar ou trocar a imagem
  useEffect(() => {
    escala.set(ESCALA_MINIMA_ZOOM);
    escalaBase.set(ESCALA_MINIMA_ZOOM);
    deslocamentoX.set(0);
    deslocamentoY.set(0);
  }, [uri, escala, escalaBase, deslocamentoX, deslocamentoY]);

  const gestoPinca = usePinchGesture({
    onActivate: () => {
      'worklet';
      escalaBase.set(escala.get());
    },
    onUpdate: (evento) => {
      'worklet';
      const novaEscala = Math.min(Math.max(escalaBase.get() * evento.scale, 0.8), ESCALA_MAXIMA_ZOOM);
      escala.set(novaEscala);
      const maxX = Math.max(0, ((novaEscala - 1) * larguraTela) / 2);
      const maxY = Math.max(0, ((novaEscala - 1) * alturaAreaImagem) / 2);
      deslocamentoX.set(Math.min(Math.max(deslocamentoX.get(), -maxX), maxX));
      deslocamentoY.set(Math.min(Math.max(deslocamentoY.get(), -maxY), maxY));
    },
    onDeactivate: () => {
      'worklet';
      if (escala.get() <= 1.05) {
        escala.set(withTiming(ESCALA_MINIMA_ZOOM, { duration: 180 }));
        deslocamentoX.set(withTiming(0, { duration: 180 }));
        deslocamentoY.set(withTiming(0, { duration: 180 }));
      } else {
        const escalaFinal = Math.min(escala.get(), ESCALA_MAXIMA_ZOOM);
        if (escalaFinal !== escala.get()) {
          escala.set(withTiming(escalaFinal, { duration: 180 }));
        }
        const maxX = ((escalaFinal - 1) * larguraTela) / 2;
        const maxY = ((escalaFinal - 1) * alturaAreaImagem) / 2;
        deslocamentoX.set(withTiming(Math.min(Math.max(deslocamentoX.get(), -maxX), maxX), { duration: 180 }));
        deslocamentoY.set(withTiming(Math.min(Math.max(deslocamentoY.get(), -maxY), maxY), { duration: 180 }));
      }
    },
  });

  const gestoArrastar = usePanGesture({
    minDistance: 8,
    onUpdate: (evento) => {
      'worklet';
      const s = escala.get();
      if (s <= ESCALA_MINIMA_ZOOM) return;
      const maxX = ((s - 1) * larguraTela) / 2;
      const maxY = ((s - 1) * alturaAreaImagem) / 2;
      deslocamentoX.set(Math.min(Math.max(deslocamentoX.get() + evento.changeX, -maxX), maxX));
      deslocamentoY.set(Math.min(Math.max(deslocamentoY.get() + evento.changeY, -maxY), maxY));
    },
  });

  const gestoDuploToque = useTapGesture({
    numberOfTaps: 2,
    onActivate: (evento) => {
      'worklet';
      if (escala.get() > 1.1) {
        escala.set(withTiming(ESCALA_MINIMA_ZOOM, { duration: 200 }));
        deslocamentoX.set(withTiming(0, { duration: 200 }));
        deslocamentoY.set(withTiming(0, { duration: 200 }));
      } else {
        const maxX = ((ESCALA_DUPLO_TOQUE - 1) * larguraTela) / 2;
        const maxY = ((ESCALA_DUPLO_TOQUE - 1) * alturaAreaImagem) / 2;
        const dx = evento.x - larguraTela / 2;
        const dy = evento.y - alturaAreaImagem / 2;
        const alvoX = Math.min(Math.max(-dx * (ESCALA_DUPLO_TOQUE - 1), -maxX), maxX);
        const alvoY = Math.min(Math.max(-dy * (ESCALA_DUPLO_TOQUE - 1), -maxY), maxY);
        escala.set(withTiming(ESCALA_DUPLO_TOQUE, { duration: 220 }));
        deslocamentoX.set(withTiming(alvoX, { duration: 220 }));
        deslocamentoY.set(withTiming(alvoY, { duration: 220 }));
      }
    },
  });

  const gestosImagem = useSimultaneousGestures(gestoPinca, gestoArrastar, gestoDuploToque);

  const estiloZoom = useAnimatedStyle(() => ({
    transform: [
      { translateX: deslocamentoX.get() },
      { translateY: deslocamentoY.get() },
      { scale: escala.get() },
    ],
  }));

  return (
    <Modal
      visible={uri !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onFechar}
    >
      <GestureHandlerRootView style={styles.modalOverlay}>
        {/* Tocar no fundo fecha o modal */}
        <TouchableOpacity
          style={styles.modalBackdropDismiss}
          activeOpacity={1}
          onPress={onFechar}
        />

        <GestureDetector gesture={gestosImagem}>
          <View style={{ width: larguraTela, height: alturaAreaImagem }}>
            <Animated.View style={[styles.modalImagemContainer, estiloZoom]}>
              <Image
                source={{ uri: uri || '' }}
                style={styles.modalImagem}
                contentFit="contain"
                transition={200}
              />
            </Animated.View>
          </View>
        </GestureDetector>

        {/* Botão fechar sempre acima da imagem, mesmo ampliada */}
        <TouchableOpacity
          style={[styles.modalFechar, { top: Math.max(insetTop + 12, 48) }]}
          onPress={onFechar}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          activeOpacity={0.7}
        >
          <Feather name="x" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </GestureHandlerRootView>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Cabeçalho: Voltar + Título Central + Status Badge (badge só após carregar)
// ---------------------------------------------------------------------------
function CabecalhoDetalhes({ status }: { status?: StatusInstancia }) {
  return (
    <View style={styles.topbar}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.dismissTo('/ciclo');
          }
        }}
        activeOpacity={0.7}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Feather name="arrow-left" size={20} color="#0B1B33" />
      </TouchableOpacity>

      <Text style={styles.topbarTitle}>Detalhes da Tarefa</Text>

      {status ? (
        <View
          style={[
            styles.statusBadge,
            status === 'concluida'
              ? styles.statusBadgeConcluida
              : status === 'atrasada'
                ? styles.statusBadgeAtrasada
                : styles.statusBadgePendente,
          ]}
        >
          <Text
            style={[
              styles.statusBadgeText,
              status === 'concluida'
                ? styles.statusBadgeTextConcluida
                : status === 'atrasada'
                  ? styles.statusBadgeTextAtrasada
                  : styles.statusBadgeTextPendente,
            ]}
          >
            {status === 'concluida' ? 'Finalizado' : status === 'atrasada' ? 'Atrasada' : 'Pendente'}
          </Text>
        </View>
      ) : (
        // Mantém o título centralizado enquanto o badge não aparece
        <View style={styles.backButtonPlaceholder} />
      )}
    </View>
  );
}

export default function DetalhesDaTarefaScreen() {
  const insets = useSafeAreaInsets();
  const { width: larguraTela } = useWindowDimensions();
  const params = useLocalSearchParams<{ id?: string; instanciaId?: string }>();
  const id = params.id || params.instanciaId;

  const { usuario, perfil } = useSessao();
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [enviandoFotoIndice, setEnviandoFotoIndice] = useState<number | null>(null);
  const [removendoFotoIndice, setRemovendoFotoIndice] = useState<number | null>(null);
  const [slotsVisiveis, setSlotsVisiveis] = useState(1);
  const uploadSeqRef = useRef(0);
  const uploadAtivoIdRef = useRef<number | null>(null);

  const [instancia, setInstancia] = useState<InstanciaTarefa | null>(null);
  const [tarefaOrigem, setTarefaOrigem] = useState<Tarefa | null>(null);
  const [moradiaInfo, setMoradiaInfo] = useState<{ nome: string; endereco?: string }>({ nome: '' });
  // 'nao-encontrada': a tarefa não existe mais; 'falha': não deu para carregar (ex.: sem internet)
  const [erroCarga, setErroCarga] = useState<'nao-encontrada' | 'falha' | null>(null);
  const [tentativa, setTentativa] = useState(0);

  // Carrega a ocorrência da tarefa (e, à parte, a moradia e o cadastro da tarefa)
  useEffect(() => {
    let cancelado = false;

    const carregarDados = async () => {
      try {
        const item = id ? await buscarInstanciaPorId(id) : null;
        if (cancelado) return;
        if (!item) {
          setErroCarga('nao-encontrada');
          return;
        }
        setErroCarga(null);
        setInstancia(item);
        // Mostra apenas 1 quadradinho inicialmente, ou até o último índice já preenchido
        const fotosSalvas = item.fotos ?? [];
        let maiorIndiceComFoto = -1;
        for (let i = 0; i < Math.min(fotosSalvas.length, MAX_FOTOS); i++) {
          if (fotosSalvas[i]) maiorIndiceComFoto = i;
        }
        setSlotsVisiveis(Math.max(1, maiorIndiceComFoto + 1));

        // Detalhes extras: se falharem, a tela continua com o que já tem
        const [moradia, tarefa] = await Promise.all([
          buscarMoradiaPorId(item.moradiaId).catch(() => null),
          item.tarefaId ? buscarTarefaPorId(item.tarefaId).catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelado) return;
        if (moradia) setMoradiaInfo({ nome: moradia.nome, endereco: moradia.endereco || '' });
        if (tarefa) setTarefaOrigem(tarefa);
      } catch (e) {
        console.warn('Erro ao carregar detalhes da tarefa:', e);
        if (!cancelado) setErroCarga('falha');
      } finally {
        if (!cancelado) setCarregando(false);
      }
    };

    carregarDados();

    return () => {
      cancelado = true;
    };
  }, [id, tentativa]);

  const tentarDeNovo = () => {
    setCarregando(true);
    setErroCarga(null);
    setTentativa((t) => t + 1);
  };

  // Regra fundamental: botão só aparece se usuário logado for o mesmo associado à task
  const ehUsuarioAssociado = useMemo(() => {
    if (!usuario || !instancia) return false;
    return usuario.uid === instancia.usuarioId;
  }, [usuario, instancia]);

  // Subtítulo da moradia (ex: "Apartamento 302, Rua das Flores")
  const subtituloMoradia = useMemo(() => {
    const nome = moradiaInfo.nome || perfil?.moradiaNome || '';
    const end = moradiaInfo.endereco?.trim();
    return end ? `${nome}, ${end}` : nome;
  }, [moradiaInfo, perfil]);

  // Descrição: a atual da tarefa (uma edição aparece na hora, inclusive na semana em andamento);
  // se a tarefa foi removida, a que a ocorrência guardou no sorteio; sem nenhuma, o texto padrão
  const descricaoExibida = useMemo(() => {
    if (tarefaOrigem) return tarefaOrigem.descricao || DESCRICAO_PADRAO;
    return instancia?.descricao || DESCRICAO_PADRAO;
  }, [instancia, tarefaOrigem]);

  // Formatação da janela de execução
  const janelaTexto = useMemo(() => {
    if (tarefaOrigem?.janelaAntecedenciaHoras) {
      return `janela ${tarefaOrigem.janelaAntecedenciaHoras}h`;
    }
    return 'janela 18h – 23h';
  }, [tarefaOrigem]);

  // Quantidade de fotos enviadas (mínimo 1 para finalizar, até 3 no máximo)
  const peso = instancia?.tarefaPeso ?? 3;
  const fotosAtuais = instancia?.fotos ?? [];
  const fotosConcluidas = fotosAtuais.filter((f) => Boolean(f)).length;
  const textoContagemFotos = fotosConcluidas === 1 ? '1 foto' : `${fotosConcluidas} fotos`;

  // Mantém os quadradinhos proporcionais à tela mesmo quando há apenas 1 ou 2 visíveis
  const tamanhoCardFoto = useMemo(() => {
    const larguraUtil = Math.max(larguraTela - 40, 240);
    return Math.min(108, Math.floor((larguraUtil - 24) / 3));
  }, [larguraTela]);

  // URIs locais para exibição imediata (antes do R2 ser consultado)
  const [fotosUriLocais, setFotosUriLocais] = useState<(string | null)[]>([null, null, null]);

  // Modal de visualização em tela cheia (ativo após tarefa concluída)
  const [fotoVisualizando, setFotoVisualizando] = useState<string | null>(null);

  // Tirar a foto de comprovação. Só pela câmera, nunca da galeria: assim ninguém usa uma
  // foto antiga para a tarefa desta semana. (A foto de perfil continua aceitando a galeria.)
  const capturarFoto = async (indice: number) => {
    if (enviandoFotoIndice !== null || removendoFotoIndice !== null) return;
    let uploadId: number | null = null;
    try {
      const permissao = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissao.granted) {
        Dialogo.alert(
          'Permissão necessária',
          'É necessário permitir o acesso à câmera para tirar fotos de comprovação.',
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const localUri = result.assets[0].uri;
      const chaveAntiga = instancia?.fotos?.[indice];
      uploadId = ++uploadSeqRef.current;
      uploadAtivoIdRef.current = uploadId;

      // Exibe imediatamente via URI local enquanto sobe para o R2
      setFotosUriLocais((prev) => {
        const copia = [...prev];
        copia[indice] = localUri;
        return copia;
      });

      setEnviandoFotoIndice(indice);

      // Upload para o bucket "comprovacoes" no Cloudflare R2 via SigV4 S3
      const { key } = await uploadFotoComprovacao(localUri, {
        moradiaId: instancia?.moradiaId,
        tarefaId: instancia?.tarefaId || instancia?.id || id || 'geral',
        instanciaId: instancia?.id,
        indice,
      });

      // Se o usuário cancelou o envio pelo botão "x" durante o upload, apaga o arquivo órfão do R2
      if (uploadAtivoIdRef.current !== uploadId) {
        apagarObjetoR2(key).catch((erro) =>
          console.warn('Não foi possível apagar foto cancelada do R2:', erro),
        );
        return;
      }

      // Atualiza o array de fotos (chaves R2) no estado e no Firestore
      const novasFotos = [...(instancia?.fotos || [])];
      while (novasFotos.length <= indice) {
        novasFotos.push('');
      }
      novasFotos[indice] = key;

      if (instancia) {
        await salvarFotosInstancia(instancia.id, novasFotos);
        setInstancia((prev) => (prev ? { ...prev, fotos: novasFotos } : null));
        // Remove a URI local e libera a trava de envio no mesmo instante em que o lápis aparece
        setFotosUriLocais((prev) => {
          const copia = [...prev];
          copia[indice] = null;
          return copia;
        });
        if (uploadAtivoIdRef.current === uploadId) {
          uploadAtivoIdRef.current = null;
          setEnviandoFotoIndice(null);
        }
        if (chaveAntiga && chaveAntiga !== key) {
          apagarObjetoR2(chaveAntiga).catch((erro) =>
            console.warn('Não foi possível apagar foto substituída do R2:', erro),
          );
        }
      }
    } catch (err: any) {
      if (uploadId !== null && uploadAtivoIdRef.current !== uploadId) {
        return;
      }
      // Em caso de erro, remove a preview local
      setFotosUriLocais((prev) => {
        const copia = [...prev];
        copia[indice] = null;
        return copia;
      });
      console.error('Erro no upload de foto para R2:', err);
      Dialogo.alert(
        'Erro ao enviar foto',
        err?.message || 'Falha ao salvar a imagem no Cloudflare R2.',
      );
    } finally {
      if (uploadId !== null && uploadAtivoIdRef.current === uploadId) {
        uploadAtivoIdRef.current = null;
        setEnviandoFotoIndice(null);
      }
    }
  };

  // Cancela um envio em andamento (foto ainda local) ou remove uma foto já enviada (Firestore + R2)
  const handleRemoverOuCancelarFoto = async (indice: number) => {
    if (!instancia || !ehUsuarioAssociado || instancia.status === 'concluida') return;
    if (enviando || removendoFotoIndice !== null) return;

    // As fotos ficam sempre juntas à esquerda: tirar uma puxa as seguintes para o lugar dela
    const removerSlotVisualLocal = (lista: (string | null)[]) => {
      const copia = [...lista];
      copia.splice(indice, 1);
      while (copia.length < MAX_FOTOS) copia.push(null);
      return copia;
    };

    // Depois de tirar uma foto: as que sobraram + um quadradinho vazio (sem foto, só o primeiro)
    const ajustarSlots = (fotosRestantes: number) =>
      setSlotsVisiveis(Math.min(MAX_FOTOS, fotosRestantes + 1));

    // Caso 1: foto ainda sendo enviada (armazenada localmente) -> cancela envio sem gravar
    if (enviandoFotoIndice === indice) {
      uploadAtivoIdRef.current = null;
      setEnviandoFotoIndice(null);
      if (instancia.fotos?.[indice]) {
        // Era a troca de uma foto já enviada: a antiga continua no lugar
        setFotosUriLocais((lista) => lista.map((uri, i) => (i === indice ? null : uri)));
      } else {
        setFotosUriLocais(removerSlotVisualLocal);
        ajustarSlots((instancia.fotos || []).filter(Boolean).length);
      }
      return;
    }

    // Caso 2: foto já enviada -> remove do Firestore, esconde slot se for extra, e apaga do R2
    const fotoKey = instancia.fotos?.[indice];
    if (!fotoKey) return;

    const novasFotos = [...(instancia.fotos || [])];
    novasFotos.splice(indice, 1);
    while (novasFotos.length > 0 && !novasFotos[novasFotos.length - 1]) {
      novasFotos.pop();
    }

    try {
      setRemovendoFotoIndice(indice);
      await salvarFotosInstancia(instancia.id, novasFotos);
      setInstancia((prev) => (prev ? { ...prev, fotos: novasFotos } : null));
      setFotosUriLocais(removerSlotVisualLocal);
      ajustarSlots(novasFotos.filter(Boolean).length);
      await apagarObjetoR2(fotoKey).catch((erro) =>
        console.warn('Não foi possível apagar a foto do R2:', erro),
      );
    } catch (err: any) {
      console.error('Erro ao remover foto:', err);
      Dialogo.alert(
        'Erro ao remover foto',
        err?.message || 'Não foi possível remover a foto agora.',
      );
    } finally {
      setRemovendoFotoIndice(null);
    }
  };

  // Ação ao pressionar um quadradinho (visualizar foto enviada ou abrir câmera se estiver vazio)
  const handlePressionarFoto = (indice: number, uriFoto?: string) => {
    const fotoKey = instancia?.fotos?.[indice];
    const uriLocal = fotosUriLocais[indice];
    const urlFinal = uriFoto || uriLocal || (fotoKey ? obterUrlVisualizacaoFoto(fotoKey) : null);

    // Qualquer foto já preenchida abre em tela cheia ao tocar nela
    if (urlFinal) {
      setFotoVisualizando(urlFinal);
      return;
    }

    // Sem foto e tarefa já concluída: nada a fazer
    if (statusAtual === 'concluida') {
      return;
    }

    // Sem foto e não é o morador responsável: apenas o responsável pode enviar
    if (!ehUsuarioAssociado) {
      Dialogo.alert(
        'Acesso restrito',
        'Apenas o morador responsável pode enviar ou alterar fotos desta tarefa.',
      );
      return;
    }

    // Trava: não permite iniciar outro envio enquanto uma foto ainda está sendo enviada ou removida
    if (enviandoFotoIndice !== null || removendoFotoIndice !== null) return;

    capturarFoto(indice);
  };

  // Ação ao tocar no lápis azul de edição: confirma a troca por uma nova foto
  const handleSubstituirFoto = (indice: number) => {
    if (!ehUsuarioAssociado || statusAtual === 'concluida') return;
    if (enviandoFotoIndice !== null || removendoFotoIndice !== null) return;

    Dialogo.alert(`Substituir Foto ${indice + 1}`, 'A foto atual será trocada por uma nova, tirada agora.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Tirar nova foto', onPress: () => capturarFoto(indice) },
    ]);
  };

  // Finalizar tarefa (botão sempre acessível para o usuário responsável)
  const handleFinalizarTarefa = async () => {
    if (!instancia) return;

    if (instancia.status === 'concluida') {
      Dialogo.alert('Tarefa Finalizada', 'Esta tarefa já foi concluída anteriormente.');
      return;
    }

    if (fotosConcluidas < FOTOS_MINIMAS_PARA_FINALIZAR) {
      Dialogo.alert('Falta a foto', 'Envie pelo menos uma foto de comprovação para finalizar a tarefa.');
      return;
    }

    Dialogo.alert(
      'Finalizar Tarefa',
      'Deseja registrar e marcar esta tarefa como finalizada?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            try {
              setEnviando(true);
              const fotosAtuaisFinal = (instancia.fotos || []).filter(Boolean);
              // Se não gravar (sem internet, tarefa apagada...), cai no catch e não diz que deu certo
              const resultado = await concluirInstancia(instancia.id, fotosAtuaisFinal);
              const rotuloPontos = resultado.pontosGanhos === 1 ? 'ponto' : 'pontos';
              const mensagemSucesso = resultado.entregueComAtraso
                ? `Tarefa finalizada com atraso. Você ganhou ${resultado.pontosGanhos} ${rotuloPontos} ` +
                  '(metade da pontuação por atraso).'
                : `Tarefa finalizada no prazo! Você ganhou ${resultado.pontosGanhos} ${rotuloPontos}.`;
              // A tarefa não pode mais ser trocada: cancela as propostas pendentes com ela
              cancelarTrocasPendentesDaInstancia(instancia.moradiaId, instancia.id).catch((erro) =>
                console.warn('Não foi possível cancelar as trocas pendentes da tarefa:', erro),
              );
              setInstancia((prev) => (prev ? { ...prev, status: 'concluida', fotos: fotosAtuaisFinal } : null));
              Dialogo.alert('Sucesso!', mensagemSucesso, [
                {
                  text: 'OK',
                  onPress: () => {
                    if (router.canGoBack()) router.back();
                  },
                },
              ]);
            } catch (err: any) {
              Dialogo.alert('Erro ao finalizar tarefa', err?.message || 'Tente novamente.');
            } finally {
              setEnviando(false);
            }
          },
        },
      ],
    );
  };

  // Enquanto carrega, a tela já aparece com o cabeçalho; só o conteúdo espera
  if (carregando) {
    return (
      <View style={styles.screen}>
        <View style={[styles.scrollContent, { paddingTop: Math.max(insets.top, 16) + 8 }]}>
          <CabecalhoDetalhes />
        </View>
        <ActivityIndicator color={colors.primary} style={styles.carregandoConteudo} />
      </View>
    );
  }

  if (erroCarga || !instancia) {
    const naoEncontrada = erroCarga !== 'falha';
    return (
      <View style={styles.screen}>
        <View style={[styles.scrollContent, { paddingTop: Math.max(insets.top, 16) + 8 }]}>
          <CabecalhoDetalhes />
          <View style={styles.erroCard}>
            <Text style={styles.erroTitulo}>
              {naoEncontrada ? 'Tarefa não encontrada' : 'Não foi possível carregar a tarefa'}
            </Text>
            <Text style={styles.erroTexto}>
              {naoEncontrada
                ? 'Ela pode ter sido removida ou trocada de semana.'
                : 'Verifique sua conexão e tente de novo.'}
            </Text>
            {!naoEncontrada && (
              <TouchableOpacity style={styles.erroBotao} activeOpacity={0.8} onPress={tentarDeNovo}>
                <Text style={styles.erroBotaoTexto}>Tentar de novo</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  }

  const statusAtual: StatusInstancia = instancia.status;
  // Atrasada é calculada pelo prazo, igual na Home e no Ciclo (não é gravada no Firestore)
  const statusExibido: StatusInstancia = estaAtrasada(instancia) ? 'atrasada' : statusAtual;
  const tarefaConcluida = statusAtual === 'concluida';
  const semFotoMinima = fotosConcluidas < FOTOS_MINIMAS_PARA_FINALIZAR;
  const enviandoFoto = enviandoFotoIndice !== null;
  const removendoFoto = removendoFotoIndice !== null;
  const ocupadaComFoto = enviandoFoto || removendoFoto;
  const todosSlotsVisiveisPreenchidos = Array.from({ length: slotsVisiveis }).every((_, idx) =>
    Boolean(instancia?.fotos?.[idx]),
  );
  const podeAdicionarMaisFoto =
    ehUsuarioAssociado &&
    !tarefaConcluida &&
    slotsVisiveis < MAX_FOTOS &&
    !ocupadaComFoto &&
    !enviando &&
    todosSlotsVisiveisPreenchidos;
  const botaoFinalizarDesabilitado = enviando || semFotoMinima || ocupadaComFoto;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(insets.top, 16) + 8, paddingBottom: 130 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <CabecalhoDetalhes status={statusExibido} />

        {/* Card Principal de Detalhes da Tarefa */}
        <View style={styles.mainCard}>
          <Text style={styles.cardTitle}>{instancia.tarefaNome}</Text>
          <Text style={styles.cardSubtitle}>{subtituloMoradia}</Text>

          <Text style={styles.cardDescription}>{descricaoExibida}</Text>

          {/* Rodapé do Card: Peso (dots) e Janela (relógio) */}
          <View style={styles.cardFooterRow}>
            <View style={styles.pesoRow}>
              <Text style={styles.pesoLabel}>Peso</Text>
              <View style={styles.dotsContainer}>
                {[1, 2, 3, 4].map((idx) => {
                  const preenchida = idx <= peso;
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.dot,
                        preenchida ? styles.dotFilled : styles.dotEmpty,
                      ]}
                    />
                  );
                })}
              </View>
            </View>

            <View style={styles.janelaRow}>
              <Feather name="clock" size={15} color="#8A98AC" />
              <Text style={styles.janelaText}>{janelaTexto}</Text>
            </View>
          </View>
        </View>

        {/* Cabeçalho da Seção de Comprovação */}
        <View style={styles.comprovacaoHeaderRow}>
          <Text style={styles.comprovacaoSectionTitle}>COMPROVAÇÃO</Text>
          <Text style={styles.comprovacaoCount}>{textoContagemFotos}</Text>
        </View>

        {/* Para conferir depois (ex.: alguém contesta): quando foi concluída e se foi no prazo */}
        {statusAtual === 'concluida' && instancia.concluidaEm && (
          <Text style={styles.concluidaEm}>
            Concluída em {formatarDataHora(instancia.concluidaEm)}
            {concluidaNoPrazo(instancia) ? ', no prazo' : ', com atraso'}
          </Text>
        )}

        {/* Fotos de comprovação (começa com 1 quadradinho + botão "+" ao lado direito, até 3 fotos) */}
        <View style={styles.fotosGrid}>
          {Array.from({ length: slotsVisiveis }, (_, idx) => {
            const fotoKey = instancia?.fotos?.[idx];
            const temFoto = Boolean(fotoKey);
            const estaEnviando = enviandoFotoIndice === idx;
            const estaRemovendo = removendoFotoIndice === idx;
            const uriLocal = fotosUriLocais[idx];
            // Prioriza: (1) URI local para preview imediato, (2) URL assinada do R2 se já persistida
            const fotoUri = uriLocal || (temFoto ? obterUrlVisualizacaoFoto(fotoKey!) : '');
            const temImagem = Boolean(fotoUri);
            const podeCancelarOuRemover =
              ehUsuarioAssociado && !tarefaConcluida && !estaRemovendo && (estaEnviando || temImagem);

            return (
              <View
                key={idx}
                style={[styles.fotoSlotWrapper, { width: tamanhoCardFoto, height: tamanhoCardFoto }]}
              >
                <TouchableOpacity
                  style={styles.fotoCard}
                  activeOpacity={0.8}
                  onPress={() => handlePressionarFoto(idx, fotoUri)}
                  disabled={ocupadaComFoto || (tarefaConcluida && !temImagem)}
                >
                  {estaEnviando || estaRemovendo ? (
                    <View style={styles.fotoLoadingContainer}>
                      <ActivityIndicator size="small" color="#2B7FFF" />
                      <Text style={styles.fotoLoadingText}>
                        {estaRemovendo ? 'Removendo...' : 'Enviando...'}
                      </Text>
                    </View>
                  ) : temImagem ? (
                    <Image
                      source={{ uri: fotoUri }}
                      style={styles.fotoThumb}
                      contentFit="cover"
                      transition={200}
                    />
                  ) : (
                    <>
                      <Feather name="camera" size={26} color="#8A98AC" />
                      <Text style={styles.fotoPlaceholderText}>Foto {idx + 1}</Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Lápis de edição: ação separada da visualização da foto */}
                {ehUsuarioAssociado && !tarefaConcluida && !estaEnviando && !estaRemovendo && temImagem && (
                  <TouchableOpacity
                    style={styles.editBadge}
                    activeOpacity={0.8}
                    onPress={() => handleSubstituirFoto(idx)}
                    disabled={enviando || ocupadaComFoto}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Substituir foto ${idx + 1}`}
                  >
                    <Feather name="edit-2" size={12} color="#FFFFFF" />
                  </TouchableOpacity>
                )}

                {podeCancelarOuRemover && (
                  <TouchableOpacity
                    style={styles.removeBadge}
                    activeOpacity={0.8}
                    onPress={() => handleRemoverOuCancelarFoto(idx)}
                    disabled={enviando || removendoFoto}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      estaEnviando ? `Cancelar envio da foto ${idx + 1}` : `Remover foto ${idx + 1}`
                    }
                  >
                    <Feather name="x" size={13} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
              </View>
            );
          })}

          {ehUsuarioAssociado && !tarefaConcluida && slotsVisiveis < MAX_FOTOS && (
            <TouchableOpacity
              style={[
                styles.botaoAdicionarFoto,
                podeAdicionarMaisFoto
                  ? styles.botaoAdicionarFotoAtivo
                  : styles.botaoAdicionarFotoDesabilitado,
              ]}
              activeOpacity={0.8}
              onPress={() => setSlotsVisiveis((prev) => Math.min(MAX_FOTOS, prev + 1))}
              disabled={!podeAdicionarMaisFoto}
              accessibilityRole="button"
              accessibilityLabel="Adicionar mais uma foto"
              accessibilityState={{ disabled: !podeAdicionarMaisFoto }}
            >
              <Feather
                name="plus"
                size={22}
                color={podeAdicionarMaisFoto ? '#FFFFFF' : '#64748B'}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* Banner Informativo de Contestação */}
        <View style={styles.avisoCard}>
          <View style={styles.avisoIconContainer}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M12 8v4M12 16h.01"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
          <Text style={styles.avisoText}>
            As fotos ficam disponíveis para consulta em caso de contestação após o encerramento da
            tarefa.
          </Text>
        </View>

        {/* Botão Finalizar Tarefa: SÓ APARECE SE O USUÁRIO LOGADO FOR O MESMO ASSOCIADO À TASK
            E A TAREFA AINDA NÃO FOI CONCLUÍDA */}
        {ehUsuarioAssociado && !tarefaConcluida && (
          <>
            {semFotoMinima && (
              <Text style={styles.avisoFoto}>Envie pelo menos uma foto para finalizar.</Text>
            )}
            <TouchableOpacity
              style={[
                styles.botaoEnviar,
                semFotoMinima && styles.botaoEnviarDesabilitado,
              ]}
              activeOpacity={0.85}
              onPress={handleFinalizarTarefa}
              disabled={botaoFinalizarDesabilitado}
              accessibilityState={{ disabled: botaoFinalizarDesabilitado }}
            >
              {enviando ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text
                  style={[
                    styles.botaoEnviarTexto,
                    semFotoMinima && styles.botaoEnviarTextoDesabilitado,
                  ]}
                >
                  Finalizar Tarefa
                </Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* Foto em tela cheia com zoom: antes e depois de finalizar a tarefa */}
      <ModalVisualizarFoto
        uri={fotoVisualizando}
        insetTop={insets.top}
        onFechar={() => setFotoVisualizando(null)}
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Estilos
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  erroCard: {
    marginTop: 24,
    padding: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  erroTitulo: {
    fontFamily: 'Sora-Bold',
    fontSize: 17,
    color: colors.textDark,
    textAlign: 'center',
  },
  erroTexto: {
    marginTop: 6,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    textAlign: 'center',
  },
  erroBotao: {
    marginTop: 16,
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  erroBotaoTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  screen: {
    flex: 1,
    backgroundColor: '#F4F7FD',
  },
  carregandoConteudo: {
    marginTop: 40,
  },
  backButtonPlaceholder: {
    width: 42,
    height: 42,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },

  // Topbar
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topbarTitle: {
    fontFamily: 'Sora-Bold',
    fontSize: 18,
    color: '#0B1B33',
    textAlign: 'center',
  },

  // Badge de Status no cabeçalho
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadgePendente: {
    backgroundColor: '#FFF2D6',
  },
  statusBadgeConcluida: {
    backgroundColor: '#E6F9EE',
  },
  statusBadgeAtrasada: {
    backgroundColor: '#FEECEB',
  },
  statusBadgeText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
  },
  statusBadgeTextPendente: {
    color: '#D97706',
  },
  statusBadgeTextConcluida: {
    color: '#18A957',
  },
  statusBadgeTextAtrasada: {
    color: '#EA4335',
  },

  // Card Principal de Detalhes
  mainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: '#EEF2F6',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
    marginBottom: 24,
  },
  cardTitle: {
    fontFamily: 'Sora-Bold',
    fontSize: 22,
    color: '#0B1B33',
    letterSpacing: -0.3,
  },
  cardSubtitle: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13.5,
    color: '#8A98AC',
    marginTop: 6,
  },
  cardDescription: {
    fontFamily: 'Manrope-Regular',
    fontSize: 14.5,
    lineHeight: 22,
    color: '#334155',
    marginTop: 16,
    marginBottom: 22,
  },

  // Rodapé do Card
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pesoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pesoLabel: {
    fontFamily: 'Manrope-Regular',
    fontSize: 13.5,
    color: '#8A98AC',
    marginRight: 8,
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  dotFilled: {
    backgroundColor: '#2B7FFF',
  },
  dotEmpty: {
    backgroundColor: '#E2E8F0',
  },
  janelaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  janelaText: {
    fontFamily: 'Manrope-Regular',
    fontSize: 13,
    color: '#7B8BA3',
  },

  // Seção Comprovação
  comprovacaoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  comprovacaoSectionTitle: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    letterSpacing: 0.6,
    color: '#8A98AC',
  },
  comprovacaoCount: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: '#8A98AC',
  },
  concluidaEm: {
    marginTop: -4,
    marginBottom: 10,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12.5,
    color: '#53647C',
  },

  // Grid de Fotos
  fotosGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 12,
    marginBottom: 16,
  },
  fotoSlotWrapper: {
    position: 'relative',
  },
  fotoCard: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
    backgroundColor: '#EEF2F6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  removeBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    zIndex: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 3,
  },
  botaoAdicionarFoto: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoAdicionarFotoAtivo: {
    backgroundColor: '#2B7FFF',
    shadowColor: '#2B7FFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  botaoAdicionarFotoDesabilitado: {
    backgroundColor: '#CBD5E1',
  },
  fotoThumb: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  editBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#2B7FFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    zIndex: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  fotoLoadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  fotoLoadingText: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 11,
    color: '#2B7FFF',
    marginTop: 4,
  },
  fotoPlaceholderText: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    color: '#7B8BA3',
    marginTop: 8,
  },

  // Banner Informativo
  avisoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EEF2F6',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avisoIconContainer: {
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avisoText: {
    flex: 1,
    fontFamily: 'Manrope-Regular',
    fontSize: 12.5,
    lineHeight: 18,
    color: '#8A98AC',
  },

  // Botão Finalizar Tarefa
  botaoEnviar: {
    backgroundColor: '#2B7FFF',
    height: 54,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2B7FFF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  botaoEnviarDesabilitado: {
    backgroundColor: '#CBD5E1',
    shadowOpacity: 0,
    elevation: 0,
  },
  avisoFoto: {
    marginBottom: 10,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
  },
  botaoEnviarTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 16,
    color: '#FFFFFF',
  },
  botaoEnviarTextoDesabilitado: {
    color: '#64748B',
  },

  // Modal de visualização de foto em tela cheia
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  modalBackdropDismiss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalFechar: {
    position: 'absolute',
    top: 52,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  modalImagemContainer: {
    width: '100%',
    height: '100%',
  },
  modalImagem: {
    width: '100%',
    height: '100%',
  },
});
