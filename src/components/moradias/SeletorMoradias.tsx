/**
 * Folha "Suas moradias", aberta pelo nome da moradia no topo da Home: troca a moradia
 * ativa e leva para criar uma moradia ou entrar com código.
 */

import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/Icons';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { MoradiaResumo, alterarMoradiaAtiva, buscarMinhasMoradias } from '@/services/moradia';

interface CartaoMoradiaProps {
  moradia: MoradiaResumo;
  atual: boolean;
  trocando: boolean;
  desabilitado: boolean;
  aoEscolher: () => void;
}

/** Azul cheio na moradia atual; nas outras, azul claro para admin e verde para morador. */
function estiloDoIcone(atual: boolean, admin: boolean) {
  if (atual) return { fundo: styles.iconeAtual, cor: '#FFFFFF' };
  if (admin) return { fundo: styles.iconeAdmin, cor: colors.blueFg };
  return { fundo: styles.iconeMorador, cor: colors.greenFg };
}

function CartaoMoradia({ moradia, atual, trocando, desabilitado, aoEscolher }: CartaoMoradiaProps) {
  const icone = estiloDoIcone(atual, moradia.papel === 'admin');
  return (
    <Pressable
      style={({ pressed }) => [styles.cartao, atual && styles.cartaoAtual, pressed && styles.pressionado]}
      onPress={aoEscolher}
      disabled={atual || desabilitado}
      accessibilityRole="button"
      accessibilityState={{ selected: atual }}
    >
      <View style={[styles.cartaoIcone, icone.fundo]}>
        <AppIcon name="home" size={21} color={icone.cor} />
      </View>
      <View style={styles.cartaoTexto}>
        <Text style={styles.cartaoNome} numberOfLines={1}>
          {moradia.nome}
        </Text>
        {!!moradia.endereco && (
          <Text style={styles.cartaoEndereco} numberOfLines={1}>
            {moradia.endereco}
          </Text>
        )}
        <View style={styles.cartaoMoradores}>
          <AppIcon name="users" size={13} color={colors.textMuted} strokeWidth={2.2} />
          <Text style={styles.cartaoMoradoresTexto}>
            {moradia.totalMoradores} {moradia.totalMoradores === 1 ? 'morador' : 'moradores'}
          </Text>
        </View>
      </View>
      {trocando && <ActivityIndicator size="small" color={colors.primary} />}
      {!trocando && atual && (
        <View style={styles.marcaAtual}>
          <AppIcon name="check" size={15} color="#FFFFFF" strokeWidth={3} />
        </View>
      )}
      {!trocando && !atual && <AppIcon name="chevronRight" size={18} color={colors.iconMuted} strokeWidth={2.2} />}
    </Pressable>
  );
}

function Secao({ titulo, descricao, total }: { titulo: string; descricao: string; total: number }) {
  return (
    <View style={styles.secao}>
      <View style={styles.secaoTopo}>
        <Text style={styles.secaoTitulo}>{titulo}</Text>
        <Text style={styles.secaoTotal}>{total === 1 ? '1 moradia' : `${total} moradias`}</Text>
      </View>
      <Text style={styles.secaoDescricao}>{descricao}</Text>
    </View>
  );
}

export function SeletorMoradias({ visivel, aoFechar }: { visivel: boolean; aoFechar: () => void }) {
  const insets = useSafeAreaInsets();
  const { usuario, perfil, recarregarPerfil } = useSessao();
  const uid = usuario?.uid;

  const [moradias, setMoradias] = useState<{ administra: MoradiaResumo[]; participa: MoradiaResumo[] } | null>(null);
  const [trocandoId, setTrocandoId] = useState<string | null>(null);

  // Busca de novo a cada abertura: a lista pode ter mudado (moradia criada, encerrada...)
  useEffect(() => {
    if (!visivel || !uid) return;
    let ativo = true;
    buscarMinhasMoradias(uid)
      .then((lista) => {
        if (ativo) setMoradias(lista);
      })
      .catch(() => {
        if (ativo) Alert.alert('Erro', 'Não foi possível carregar suas moradias.');
      });
    return () => {
      ativo = false;
    };
  }, [visivel, uid]);

  const escolher = async (moradia: MoradiaResumo) => {
    if (!uid) return;
    setTrocandoId(moradia.id);
    try {
      await alterarMoradiaAtiva(uid, moradia.id);
      await recarregarPerfil();
      aoFechar();
    } catch {
      Alert.alert('Erro', 'Não foi possível trocar de moradia.');
    } finally {
      setTrocandoId(null);
    }
  };

  const abrir = (rota: '/entrar-moradia' | '/criar-moradia') => {
    aoFechar();
    router.push(rota);
  };

  const total = moradias ? moradias.administra.length + moradias.participa.length : 0;

  const lista = (itens: MoradiaResumo[]) => (
    <View style={styles.lista}>
      {itens.map((moradia) => (
        <CartaoMoradia
          key={moradia.id}
          moradia={moradia}
          atual={moradia.id === perfil?.moradiaId}
          trocando={trocandoId === moradia.id}
          desabilitado={trocandoId !== null}
          aoEscolher={() => escolher(moradia)}
        />
      ))}
    </View>
  );

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={aoFechar} statusBarTranslucent>
      <Pressable style={styles.fundo} onPress={aoFechar} accessibilityLabel="Fechar" />
      <Animated.View entering={SlideInDown.duration(260)} style={[styles.folha, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.alca} />

        <View style={styles.cabecalho}>
          <View>
            <Text style={styles.titulo}>Suas moradias</Text>
            <Text style={styles.subtitulo}>{total === 1 ? '1 moradia no total' : `${total} moradias no total`}</Text>
          </View>
          <Pressable style={styles.fechar} onPress={aoFechar} accessibilityRole="button" accessibilityLabel="Fechar">
            <AppIcon name="close" size={18} color="#344560" strokeWidth={2.4} />
          </Pressable>
        </View>

        {moradias === null ? (
          <ActivityIndicator style={styles.carregando} color={colors.primary} />
        ) : (
          <ScrollView style={styles.rolagem} showsVerticalScrollIndicator={false}>
            {moradias.administra.length > 0 && (
              <>
                <Secao
                  titulo="Você administra"
                  descricao="Gerencie as tarefas e os moradores."
                  total={moradias.administra.length}
                />
                {lista(moradias.administra)}
              </>
            )}
            {moradias.participa.length > 0 && (
              <>
                <Secao
                  titulo="Você participa"
                  descricao="Colabore com as tarefas da casa."
                  total={moradias.participa.length}
                />
                {lista(moradias.participa)}
              </>
            )}
          </ScrollView>
        )}

        <View style={styles.acoes}>
          <Pressable
            style={({ pressed }) => [styles.acao, styles.acaoSecundaria, pressed && styles.pressionado]}
            onPress={() => abrir('/entrar-moradia')}
            accessibilityRole="button"
          >
            <AppIcon name="link" size={18} color={colors.blueFg} strokeWidth={2.2} />
            <Text style={[styles.acaoTexto, styles.acaoTextoSecundario]}>Entrar com código</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.acao, styles.acaoPrimaria, pressed && styles.pressionado]}
            onPress={() => abrir('/criar-moradia')}
            accessibilityRole="button"
          >
            <AppIcon name="plus" size={18} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.acaoTexto}>Criar moradia</Text>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(11, 27, 51, 0.5)',
  },
  folha: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    paddingTop: 10,
    paddingHorizontal: 20,
    backgroundColor: colors.background,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
  },
  alca: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD7EA',
    marginBottom: 16,
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  titulo: {
    fontFamily: 'Sora-ExtraBold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: colors.textDark,
  },
  subtitulo: {
    marginTop: 2,
    fontFamily: 'Manrope-Bold',
    fontSize: 13,
    color: colors.blueFg,
  },
  fechar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E3ECFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carregando: {
    marginVertical: 40,
  },
  rolagem: {
    flexGrow: 0,
  },
  secao: {
    marginTop: 18,
  },
  secaoTopo: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  secaoTitulo: {
    fontFamily: 'Sora-Bold',
    fontSize: 16,
    letterSpacing: -0.3,
    color: colors.textDark,
  },
  secaoTotal: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },
  secaoDescricao: {
    marginTop: 2,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12.5,
    color: colors.textMuted,
  },
  lista: {
    marginTop: 10,
    gap: 8,
  },
  cartao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: '#FFFFFF',
  },
  cartaoAtual: {
    borderColor: colors.primary,
    backgroundColor: '#F2F7FF',
  },
  pressionado: {
    opacity: 0.8,
  },
  cartaoIcone: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconeAtual: { backgroundColor: colors.primary },
  iconeAdmin: { backgroundColor: colors.blueBg },
  iconeMorador: { backgroundColor: colors.greenBg },
  cartaoTexto: {
    flex: 1,
    minWidth: 0,
  },
  cartaoNome: {
    fontFamily: 'Sora-Bold',
    fontSize: 15,
    lineHeight: 19,
    color: colors.textDark,
  },
  cartaoEndereco: {
    marginTop: 1,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12,
    color: colors.textMuted,
  },
  cartaoMoradores: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cartaoMoradoresTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },
  marcaAtual: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acoes: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 10,
  },
  acao: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  acaoSecundaria: {
    borderWidth: 2,
    borderColor: '#CFE0FA',
    backgroundColor: '#FFFFFF',
  },
  acaoPrimaria: {
    backgroundColor: colors.primary,
  },
  acaoTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  acaoTextoSecundario: {
    color: colors.blueFg,
  },
});
