import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useMembros } from '@/components/moradores/useMembros';
import { BotaoPill } from '@/components/onboarding/BotaoPill';
import { AvatarMorador } from '@/components/ui/AvatarMorador';
import { AppIcon } from '@/components/ui/Icons';
import { Grupo, Linha, RotuloGrupo } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { buscarMoradiaPorId, ehAdministrador } from '@/services/moradia';

/** Quantos avatares aparecem empilhados na linha de moradores. */
const AVATARES_VISIVEIS = 4;

export default function DadosMoradiaScreen() {
  const { perfil } = useSessao();
  const moradiaId = perfil?.moradiaId;
  const admin = ehAdministrador(perfil);

  const { membros } = useMembros(moradiaId);
  const [moradia, setMoradia] = useState<{ nome: string; endereco?: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // Recarrega ao voltar da edição
  useFocusEffect(
    useCallback(() => {
      if (!moradiaId) return;
      let ativo = true;
      buscarMoradiaPorId(moradiaId)
        .then((dados) => {
          if (!ativo) return;
          setMoradia(dados);
          setErro(dados ? null : 'Moradia não encontrada.');
        })
        .catch(() => {
          if (ativo) setErro('Não foi possível carregar os dados da moradia.');
        });
      return () => {
        ativo = false;
      };
    }, [moradiaId]),
  );

  const endereco = moradia?.endereco || 'Sem endereço cadastrado';
  const admins = membros?.filter((m) => m.papel === 'admin') ?? [];
  const totalMoradores = membros?.length ?? 0;

  return (
    <TelaSecundaria
      titulo="Dados da moradia"
      rodape={
        admin && moradia && <BotaoPill titulo="Editar dados" onPress={() => router.push('/editar-moradia')} />
      }
    >
      {moradia === null && !erro && <ActivityIndicator style={styles.carregando} color={colors.primary} />}
      {!!erro && <Text style={styles.mensagem}>{erro}</Text>}

      {moradia && (
        <>
          <View style={styles.identidade}>
            <View style={styles.icone}>
              <AppIcon name="home" size={30} color={colors.greenFg} />
            </View>
            <Text style={styles.nome}>{moradia.nome}</Text>
            <Text style={styles.endereco}>{endereco}</Text>
          </View>

          <RotuloGrupo>DETALHES</RotuloGrupo>
          <Grupo>
            <Linha primeira somenteLeitura icone="home" tom="green" rotulo="Nome" titulo={moradia.nome} />
            <Linha somenteLeitura icone="mapPin" tom="blue" rotulo="Endereço" titulo={endereco} />
            <Linha
              icone="users"
              tom="violet"
              rotulo="Moradores"
              onPress={() => router.push('/moradores')}
              titulo={membros === null ? '...' : `${totalMoradores} ${totalMoradores === 1 ? 'pessoa' : 'pessoas'}`}
              acessorio={
                <View style={styles.avatares}>
                  {(membros ?? []).slice(0, AVATARES_VISIVEIS).map((membro, i) => (
                    <View key={membro.uid} style={[styles.avatar, i > 0 && styles.avatarSobreposto]}>
                      <AvatarMorador nome={membro.nome} fotoUrl={membro.fotoUrl} tamanho={26} fontSize={11} />
                    </View>
                  ))}
                </View>
              }
            />
            <Linha
              somenteLeitura
              icone="crown"
              tom="amber"
              rotulo={admins.length > 1 ? 'Administradores' : 'Administrador'}
              titulo={membros === null ? '...' : admins.map((m) => m.nome).join(', ') || '—'}
            />
          </Grupo>

          {!admin && (
            <View style={styles.nota}>
              <AppIcon name="info" size={16} color={colors.iconMuted} strokeWidth={2.2} />
              <Text style={styles.notaTexto}>Só administradores podem editar estes dados.</Text>
            </View>
          )}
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
    color: colors.textMuted,
  },
  identidade: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 18,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    shadowColor: '#143CAA',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 4,
  },
  icone: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: colors.greenBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nome: {
    marginTop: 12,
    textAlign: 'center',
    fontFamily: 'Sora-Bold',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
    color: colors.textDark,
  },
  endereco: {
    marginTop: 2,
    textAlign: 'center',
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
  },
  avatares: {
    flexDirection: 'row',
    paddingLeft: 8,
  },
  avatar: {
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarSobreposto: {
    marginLeft: -8,
  },
  nota: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 8,
  },
  notaTexto: {
    flex: 1,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textMuted,
  },
});
