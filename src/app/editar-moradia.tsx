import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { BotaoPill } from '@/components/onboarding/BotaoPill';
import { Input } from '@/components/ui/Input';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { atualizarDadosMoradia, buscarMoradiaPorId, ehAdministrador } from '@/services/moradia';
import { Dialogo } from '@/components/ui/Dialogo';

export default function EditarMoradiaScreen() {
  const { perfil, recarregarPerfil } = useSessao();
  const moradiaId = perfil?.moradiaId;
  const admin = ehAdministrador(perfil);

  /** Valores salvos, para saber se algo mudou. */
  const [original, setOriginal] = useState<{ nome: string; endereco: string } | null>(null);
  const [nome, setNome] = useState('');
  const [endereco, setEndereco] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!moradiaId) return;
    let ativo = true;
    buscarMoradiaPorId(moradiaId).then((dados) => {
      if (!ativo || !dados) return;
      const atuais = { nome: dados.nome, endereco: dados.endereco ?? '' };
      setOriginal(atuais);
      setNome(atuais.nome);
      setEndereco(atuais.endereco);
    });
    return () => {
      ativo = false;
    };
  }, [moradiaId]);

  const mudou = !!original && (nome.trim() !== original.nome || endereco.trim() !== original.endereco);

  const salvar = async () => {
    setSalvando(true);
    try {
      await atualizarDadosMoradia(perfil, { nome, endereco });
      // O nome da moradia também aparece no Perfil e na Home, que leem da sessão
      await recarregarPerfil();
      router.back();
    } catch (e) {
      Dialogo.alert('Não foi possível salvar', e instanceof Error ? e.message : 'Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  if (!admin) {
    return (
      <TelaSecundaria titulo="Editar moradia">
        <Text style={styles.mensagem}>Só administradores podem editar os dados da moradia.</Text>
      </TelaSecundaria>
    );
  }

  return (
    <TelaSecundaria
      titulo="Editar moradia"
      rodape={
        <BotaoPill
          titulo={salvando ? 'Salvando...' : 'Salvar alterações'}
          onPress={salvar}
          desabilitado={!mudou || salvando}
        />
      }
    >
      {original === null ? (
        <ActivityIndicator style={styles.carregando} color={colors.primary} />
      ) : (
        <View style={styles.cartao}>
          <Input
            variant="outline"
            label="NOME DA MORADIA"
            labelStyle={styles.rotulo}
            value={nome}
            onChangeText={setNome}
            maxLength={60}
            autoCapitalize="words"
          />
          <Input
            variant="outline"
            label="ENDEREÇO (OPCIONAL)"
            labelStyle={styles.rotulo}
            containerStyle={styles.ultimoCampo}
            value={endereco}
            onChangeText={setEndereco}
            maxLength={120}
            placeholder="Rua, número – bairro"
          />
          <Text style={styles.ajuda}>Todos os moradores veem estes dados.</Text>
        </View>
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
    paddingTop: 20,
    paddingHorizontal: 18,
    paddingBottom: 22,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  rotulo: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    letterSpacing: 0.8,
    color: '#344560',
  },
  ultimoCampo: {
    marginBottom: 0,
  },
  ajuda: {
    marginTop: 6,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12,
    color: colors.textMuted,
  },
});
