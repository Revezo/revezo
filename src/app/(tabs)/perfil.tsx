import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { signOut } from 'firebase/auth';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarPerfilGrande } from '@/components/perfil/AvatarPerfilGrande';
import { primeiroNomeDaConta } from '@/components/semMoradia/nomeDaConta';
import { FolhaFotoPerfil } from '@/components/perfil/FolhaFotoPerfil';
import { useTrocarFotoPerfil } from '@/components/perfil/useTrocarFotoPerfil';
import { AppIcon } from '@/components/ui/Icons';
import { Grupo, Linha, RotuloGrupo } from '@/components/ui/ListaAgrupada';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { auth } from '@/firebaseConfig';
import { atualizarInicioSemana, buscarMoradiaPorId, ehAdministrador } from '@/services/moradia';
import { DiaInicioSemana } from '@/types/tarefa';
import { Dialogo } from '@/components/ui/Dialogo';

const COR_PERIGO_TEXTO = '#8C3324';

const VERSAO_APP = Constants.expoConfig?.version ?? '1.0.0';

const NOME_DO_DIA: Record<DiaInicioSemana, string> = {
  domingo: 'Domingo',
  segunda: 'Segunda',
};

export default function PerfilScreen() {
  const insets = useSafeAreaInsets();
  const { usuario, perfil, carregando, recarregarPerfil } = useSessao();
  const { trocarFoto, enviando, fotoUrl, folha } = useTrocarFotoPerfil();

  // Ainda local: a persistência da gamificação na moradia virá numa próxima etapa
  const [gamificacao, setGamificacao] = useState(true);
  // Guarda de qual moradia o código veio, para não mostrar o de outra após trocar de moradia
  const [convite, setConvite] = useState<{ moradiaId: string; codigo: string } | null>(null);

  const moradiaId = perfil?.moradiaId;
  const admin = ehAdministrador(perfil);
  const codigoConvite = convite && convite.moradiaId === moradiaId ? convite.codigo : '';

  // O código de convite só aparece para o admin, então só ele busca a moradia.
  // Recarrega ao voltar, porque o código pode ter sido trocado na tela de convite.
  useFocusEffect(
    useCallback(() => {
      if (!moradiaId || !admin) return;
      let ativo = true;
      buscarMoradiaPorId(moradiaId)
        .then((moradia) => {
          if (ativo) setConvite({ moradiaId, codigo: moradia?.codigoConvite ?? '' });
        })
        .catch(() => {
          // Sem o código, a linha aparece sem o chip
        });
      return () => {
        ativo = false;
      };
    }, [moradiaId, admin]),
  );

  if (carregando) return <View style={styles.container} />;
  // Ao sair da conta, volta para a tela de boas-vindas (criar conta / entrar)
  if (!usuario) return <Redirect href="/boas-vindas" />;

  // Sem moradia o Perfil aparece também, só sem o que depende dela (e com o "Sair")
  const nomeExibicao = perfil
    ? (perfil.apelido || perfil.nome || 'Morador').trim()
    : usuario.displayName?.trim() || primeiroNomeDaConta(usuario);
  const inicial = nomeExibicao.charAt(0).toUpperCase();

  const abrirMeuPerfil = () => router.push('/meu-perfil');

  // O dia vale para a moradia toda; a semana em andamento continua até o fim
  const escolherInicioSemana = () => {
    if (!perfil) return;
    Dialogo.alert(
      'Início da semana',
      'O sorteio semanal acontece neste dia, às 8h. A troca vale a partir da próxima semana.',
      [
        ...(Object.keys(NOME_DO_DIA) as DiaInicioSemana[]).map((dia) => ({
          text: NOME_DO_DIA[dia],
          onPress: async () => {
            if (dia === perfil.inicioSemana) return;
            try {
              await atualizarInicioSemana(perfil, dia);
              await recarregarPerfil();
            } catch (erro: any) {
              Dialogo.alert('Não foi possível salvar', erro?.message ?? 'Tente novamente.');
            }
          },
        })),
        { text: 'Cancelar', style: 'cancel' as const },
      ],
    );
  };

  const confirmarSaida = () => {
    Dialogo.alert('Sair da conta', 'Deseja mesmo sair da sua conta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => signOut(auth) },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: Math.max(64, insets.top + 28) }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Degradê do topo: anda junto com o scroll, como na Home */}
        <LinearGradient
          colors={['#4A90FF', '#4A90FF', '#2C70F0', '#3D84FA', '#A9CCFF', '#E3EEFF', colors.background]}
          locations={[0, 0.45, 0.58, 0.7, 0.82, 0.94, 1]}
          style={styles.heroBackground}
          pointerEvents="none"
        />

        {/* Cabeçalho: avatar, nome, papel e moradia */}
        <View style={styles.profileHead}>
          <View style={styles.avatarWrap}>
            <AvatarPerfilGrande inicial={inicial} fotoUrl={fotoUrl} tamanho={92} fontSize={36} enviando={enviando} />
            {perfil && (
              <TouchableOpacity
                style={styles.avatarEdit}
                activeOpacity={0.8}
                onPress={trocarFoto}
                disabled={enviando}
                accessibilityLabel="Trocar foto"
              >
                <AppIcon name="pencil" size={14} color="#FFFFFF" strokeWidth={2.4} />
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.nome} numberOfLines={2}>
            {nomeExibicao}
          </Text>

          {perfil ? (
            <>
              <View style={styles.chips}>
                <View style={styles.chip}>
                  <Text style={[styles.chipText, styles.chipTextForte]}>{admin ? 'Admin' : 'Morador'}</Text>
                </View>
                <View style={[styles.chip, styles.chipMoradia]}>
                  <Text style={styles.chipText} numberOfLines={1}>
                    {perfil.moradiaNome}
                  </Text>
                </View>
              </View>

              <TouchableOpacity style={styles.btnWhite} activeOpacity={0.85} onPress={abrirMeuPerfil}>
                <AppIcon name="pencil" size={16} color={colors.primary} strokeWidth={2.4} />
                <Text style={styles.btnWhiteText}>Editar perfil</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.chips}>
              <View style={styles.chip}>
                <Text style={styles.chipText}>Sem moradia</Text>
              </View>
            </View>
          )}
        </View>

        {/* Conta */}
        <RotuloGrupo primeiro>CONTA</RotuloGrupo>
        <Grupo>
          {perfil && <Linha primeira icone="user" tom="blue" titulo="Meu perfil" onPress={abrirMeuPerfil} />}
          <Linha
            primeira={!perfil}
            icone="sliders"
            tom="violet"
            titulo="Configurações"
            onPress={() => router.push('/configuracoes')}
          />
          <Linha icone="bell" tom="amber" titulo="Notificações" onPress={() => router.push('/notificacoes')} />
          <Linha icone="info" tom="green" titulo="Sobre o app" onPress={() => router.push('/sobre-app')} />
        </Grupo>

        {/* Moradia */}
        {perfil && (
          <>
            <RotuloGrupo>MORADIA</RotuloGrupo>
            <Grupo>
              <Linha
                primeira
                icone="home"
                tom="green"
                titulo="Dados da moradia"
                subtitulo="Nome e endereço"
                onPress={() => router.push('/dados-moradia')}
              />
            </Grupo>
          </>
        )}

        {/* Administração (somente admin) */}
        {perfil && admin && (
          <>
            <RotuloGrupo>ADMINISTRAÇÃO DA MORADIA</RotuloGrupo>
            <Grupo>
              <Linha
                primeira
                icone="key"
                tom="blue"
                titulo="Código de convite"
                subtitulo="Copiar e compartilhar"
                onPress={() => router.push('/convite-moradia')}
                destaque={codigoConvite}
              />
              <Linha
                icone="tasks"
                tom="blue"
                titulo="Gestão de tarefas"
                subtitulo="Cadastrar, editar e remover tarefas"
                onPress={() => router.push('/gestao-tarefas')}
              />
              <Linha
                icone="users"
                tom="green"
                titulo="Gestão de moradores"
                subtitulo="Remover moradores dos próximos sorteios"
                onPress={() => router.push('/gestao-moradores')}
              />
              <Linha
                icone="crown"
                tom="amber"
                titulo="Administradores"
                subtitulo={
                  perfil.ehFundador ? 'Promover moradores ou rebaixar admins' : 'Promover outro morador a administrador'
                }
                onPress={() => router.push('/promocao-admin')}
              />
              <Linha
                icone="calendar"
                tom="green"
                titulo="Início da semana"
                subtitulo="Dia do sorteio semanal"
                valor={NOME_DO_DIA[perfil.inicioSemana]}
                onPress={escolherInicioSemana}
              />
              <Linha
                icone="medal"
                tom="violet"
                titulo="Gamificação"
                subtitulo="Pontuação e ranking"
                interruptor={{ ligado: gamificacao, aoMudar: setGamificacao }}
              />
            </Grupo>

            <Pressable
              style={({ pressed }) => [styles.danger, pressed && styles.pressionada]}
              onPress={() => router.push('/encerrar-moradia')}
              accessibilityRole="button"
              accessibilityLabel="Encerrar moradia"
            >
              <View style={[styles.tile, styles.dangerTile]}>
                <AppIcon name="alert" size={20} color={colors.coralFg} />
              </View>
              <View style={styles.dangerTexto}>
                <Text style={styles.dangerTitle}>Encerrar moradia</Text>
                <Text style={styles.dangerText}>Dissolver a moradia permanentemente</Text>
              </View>
              <AppIcon name="chevronRight" size={18} color={COR_PERIGO_TEXTO} strokeWidth={2.2} />
            </Pressable>
          </>
        )}

        <TouchableOpacity style={styles.btnSair} activeOpacity={0.8} onPress={confirmarSaida}>
          <AppIcon name="logout" size={18} color={colors.coralFg} strokeWidth={2.2} />
          <Text style={styles.btnSairText}>Sair</Text>
        </TouchableOpacity>

        <Text style={styles.version}>Revezo v{VERSAO_APP}</Text>
      </ScrollView>

      <FolhaFotoPerfil {...folha} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  heroBackground: {
    position: 'absolute',
    // Desce junto com o cabeçalho (16 a mais de respiro no topo), mantendo as cores no lugar
    top: -384,
    left: 0,
    right: 0,
    height: 870,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 130,
  },

  // Cabeçalho
  profileHead: {
    alignItems: 'center',
  },
  avatarWrap: {
    width: 92,
    height: 92,
  },
  avatarEdit: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 9,
  },
  nome: {
    marginTop: 14,
    fontFamily: 'Sora-ExtraBold',
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  chips: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
  },
  chip: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
  },
  chipMoradia: {
    flexShrink: 1,
  },
  chipText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  chipTextForte: {
    fontWeight: '800',
  },
  btnWhite: {
    marginTop: 18,
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnWhiteText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: '#0B2559',
  },

  // Encerrar moradia (cartão próprio, fora dos grupos)
  pressionada: {
    opacity: 0.7,
  },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerTexto: {
    flex: 1,
    minWidth: 0,
  },
  danger: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#F6C9C0',
    backgroundColor: colors.coralBg,
  },
  dangerTile: {
    backgroundColor: '#FFFFFF',
  },
  dangerTitle: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14.5,
    fontWeight: '800',
    color: COR_PERIGO_TEXTO,
  },
  dangerText: {
    marginTop: 1,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12,
    color: COR_PERIGO_TEXTO,
  },

  // Sair
  btnSair: {
    marginTop: 14,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnSairText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14.5,
    color: colors.coralFg,
  },
  version: {
    marginTop: 14,
    textAlign: 'center',
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },
});
