import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useMembros } from '@/components/moradores/useMembros';
import { irParaHome } from '@/components/navigation/irParaHome';
import { AppIcon, IconName } from '@/components/ui/Icons';
import { TelaSecundaria, voltarParaPerfil } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { buscarMoradiaPorId, ehAdministrador, encerrarMoradia, nomeConfere } from '@/services/moradia';
import { Dialogo } from '@/components/ui/Dialogo';

function Consequencia({ icone, texto, ultima }: { icone: IconName; texto: string; ultima?: boolean }) {
  return (
    <View style={[styles.consequencia, !ultima && styles.consequenciaDivisoria]}>
      <AppIcon name={icone} size={20} color={colors.textMuted} />
      <Text style={styles.consequenciaTexto}>{texto}</Text>
    </View>
  );
}

export default function EncerrarMoradiaScreen() {
  const { perfil, recarregarPerfil } = useSessao();
  const moradiaId = perfil?.moradiaId;
  const admin = ehAdministrador(perfil);

  const { membros } = useMembros(moradiaId);
  const [nomeMoradia, setNomeMoradia] = useState<string | null>(null);
  const [digitado, setDigitado] = useState('');
  const [encerrando, setEncerrando] = useState(false);

  useEffect(() => {
    if (!moradiaId) return;
    let ativo = true;
    buscarMoradiaPorId(moradiaId).then((dados) => {
      if (ativo && dados) setNomeMoradia(dados.nome);
    });
    return () => {
      ativo = false;
    };
  }, [moradiaId]);

  const confirmado = nomeMoradia !== null && nomeConfere(digitado, nomeMoradia);
  const total = membros?.length;
  let textoMoradores = 'Todos os moradores perdem o acesso';
  if (total === 1) textoMoradores = 'O morador perde o acesso';
  else if (total !== undefined) textoMoradores = `Os ${total} moradores perdem o acesso`;

  /** Última chance antes de apagar: o botão da tela só abre esta confirmação. */
  const confirmarEncerramento = () => {
    if (!confirmado) return;
    Dialogo.alert(
      'Tem certeza?',
      `${nomeMoradia} será encerrada para todos os moradores. Essa ação não pode ser desfeita.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Encerrar', style: 'destructive', onPress: encerrar },
      ],
    );
  };

  const encerrar = async () => {
    setEncerrando(true);
    try {
      await encerrarMoradia(perfil, digitado);
      // Sem a moradia, a sessão abre outra moradia do usuário ou a tela de criar/entrar
      await recarregarPerfil();
      irParaHome();
      Dialogo.alert('Moradia encerrada', `${nomeMoradia} foi encerrada.`);
    } catch (e) {
      setEncerrando(false);
      const motivo = e instanceof Error ? e.message : 'Tente novamente.';
      Dialogo.alert(
        'Não foi possível encerrar',
        `${motivo} Parte dos dados pode já ter sido apagada; tente de novo para terminar.`,
      );
    }
  };

  if (!admin) {
    return (
      <TelaSecundaria titulo="Encerrar moradia">
        <Text style={styles.mensagem}>Só administradores podem encerrar a moradia.</Text>
      </TelaSecundaria>
    );
  }

  if (nomeMoradia === null) {
    return (
      <TelaSecundaria titulo="Encerrar moradia">
        <ActivityIndicator style={styles.carregando} color={colors.primary} />
      </TelaSecundaria>
    );
  }

  return (
    <TelaSecundaria titulo="Encerrar moradia">
      <View style={styles.cartao}>
        <Text style={styles.titulo}>Encerrar {nomeMoradia}?</Text>
        <Text style={styles.texto}>A moradia será dissolvida para todos. Essa ação não pode ser desfeita.</Text>
        <View style={styles.consequencias}>
          <Consequencia icone="users" texto={textoMoradores} />
          <Consequencia icone="tasks" texto="Tarefas, histórico e trocas são apagados" />
          <Consequencia icone="user" texto="Sua conta e outras moradias continuam" ultima />
        </View>
      </View>

      <Text style={styles.rotulo}>
        Para confirmar, digite <Text style={styles.rotuloNome}>{nomeMoradia}</Text>
      </Text>
      <TextInput
        style={styles.campo}
        value={digitado}
        onChangeText={setDigitado}
        placeholder="Nome da moradia"
        placeholderTextColor={colors.iconMuted}
        autoCorrect={false}
        autoComplete="off"
        editable={!encerrando}
      />

      <Pressable
        style={[styles.botaoEncerrar, (!confirmado || encerrando) && styles.botaoEncerrarDesligado]}
        onPress={confirmarEncerramento}
        disabled={!confirmado || encerrando}
        accessibilityRole="button"
        accessibilityState={{ disabled: !confirmado || encerrando }}
      >
        <Text style={[styles.botaoEncerrarTexto, (!confirmado || encerrando) && styles.botaoEncerrarTextoDesligado]}>
          {encerrando ? 'Encerrando...' : 'Encerrar moradia'}
        </Text>
      </Pressable>
      <Pressable style={styles.cancelar} onPress={voltarParaPerfil} disabled={encerrando} accessibilityRole="button">
        <Text style={styles.cancelarTexto}>Cancelar</Text>
      </Pressable>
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
    paddingTop: 22,
    paddingHorizontal: 20,
    paddingBottom: 6,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  titulo: {
    fontFamily: 'Sora-Bold',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
    color: colors.textDark,
  },
  texto: {
    marginTop: 8,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
  },
  consequencias: {
    marginTop: 18,
    borderTopWidth: 1,
    borderTopColor: '#EAF0FA',
  },
  consequencia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
  },
  consequenciaDivisoria: {
    borderBottomWidth: 1,
    borderBottomColor: '#EAF0FA',
  },
  consequenciaTexto: {
    flex: 1,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    color: colors.textDark,
  },
  rotulo: {
    marginTop: 24,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    lineHeight: 19,
    color: '#344560',
  },
  rotuloNome: {
    fontFamily: 'Manrope-Bold',
    color: colors.textDark,
  },
  campo: {
    marginTop: 8,
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.navBorder,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Manrope-SemiBold',
    fontSize: 15,
    color: colors.textDark,
  },
  botaoEncerrar: {
    marginTop: 20,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.coralFg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoEncerrarDesligado: {
    backgroundColor: '#E6ECF5',
  },
  botaoEncerrarTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 15.5,
    color: '#FFFFFF',
  },
  botaoEncerrarTextoDesligado: {
    color: '#8795AB',
  },
  cancelar: {
    marginTop: 6,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelarTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 15,
    color: '#344560',
  },
});
