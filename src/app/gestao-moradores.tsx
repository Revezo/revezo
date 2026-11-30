import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Switch, Text, View } from 'react-native';

import { BotaoPill } from '@/components/onboarding/BotaoPill';
import { AvatarMorador } from '@/components/ui/AvatarMorador';
import { AppIcon } from '@/components/ui/Icons';
import { Grupo, RotuloGrupo } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria, voltarParaPerfil } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { Membro, listarMembros, salvarParticipacaoNoSorteio } from '@/services/membros';
import { descreverDiaDoSorteio, proximoSorteio } from '@/types/tarefa';

type EstiloDoChip = 'admin' | 'morador' | 'fora';

function Chip({ texto, estilo }: { texto: string; estilo: EstiloDoChip }) {
  return (
    <View style={[styles.chip, styles[`chip_${estilo}`]]}>
      <Text style={[styles.chipTexto, styles[`chipTexto_${estilo}`]]}>{texto}</Text>
    </View>
  );
}

function chipDoMorador(membro: Membro, participa: boolean): { texto: string; estilo: EstiloDoChip } {
  if (!participa) return { texto: 'Fora do sorteio', estilo: 'fora' };
  if (membro.papel === 'admin') return { texto: 'Admin', estilo: 'admin' };
  return { texto: 'Morador', estilo: 'morador' };
}

interface LinhaMoradorProps {
  membro: Membro;
  participa: boolean;
  souEu: boolean;
  primeira: boolean;
  aoMudar: (participa: boolean) => void;
}

function LinhaMorador({ membro, participa, souEu, primeira, aoMudar }: LinhaMoradorProps) {
  return (
    <View style={[styles.linha, !primeira && styles.divisoria, !participa && styles.linhaFora]}>
      <AvatarMorador nome={membro.nome} fotoUrl={membro.fotoUrl} fontSize={17} apagado={!participa} />
      <View style={styles.linhaTexto}>
        <Text style={[styles.nome, !participa && styles.nomeFora]} numberOfLines={1}>
          {membro.nome}
        </Text>
        <View style={styles.chips}>
          <Chip {...chipDoMorador(membro, participa)} />
          {souEu && <Text style={styles.voce}>Você</Text>}
        </View>
      </View>
      <Switch
        value={participa}
        onValueChange={aoMudar}
        trackColor={{ false: '#CBD7EA', true: colors.primary }}
        thumbColor="#FFFFFF"
        ios_backgroundColor="#CBD7EA"
        accessibilityLabel={`${membro.nome} participa do sorteio`}
      />
    </View>
  );
}

export default function GestaoMoradoresScreen() {
  const { perfil } = useSessao();
  const moradiaId = perfil?.moradiaId;

  const [membros, setMembros] = useState<Membro[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  /** Só o que mudou em relação ao que está salvo: uid -> participa. */
  const [alteracoes, setAlteracoes] = useState<Record<string, boolean>>({});
  const [salvando, setSalvando] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!moradiaId) return;
      let ativo = true;
      listarMembros(moradiaId)
        .then((lista) => {
          if (!ativo) return;
          setMembros(lista);
          setAlteracoes({});
          setErro(null);
        })
        .catch(() => {
          if (ativo) setErro('Não foi possível carregar os moradores.');
        });
      return () => {
        ativo = false;
      };
    }, [moradiaId]),
  );

  const participa = (membro: Membro) => alteracoes[membro.uid] ?? membro.participaDoSorteio;

  const mudar = (membro: Membro, novoValor: boolean) => {
    setAlteracoes((atuais) => {
      const proximas = { ...atuais };
      // Voltou ao valor salvo: deixa de ser uma alteração
      if (novoValor === membro.participaDoSorteio) delete proximas[membro.uid];
      else proximas[membro.uid] = novoValor;
      return proximas;
    });
  };

  const total = membros?.length ?? 0;
  const participantes = membros?.filter(participa).length ?? 0;
  const temAlteracoes = Object.keys(alteracoes).length > 0;

  const salvar = async () => {
    if (participantes === 0) {
      Alert.alert('Ninguém no sorteio', 'Deixe pelo menos um morador participando dos sorteios.');
      return;
    }
    setSalvando(true);
    try {
      await salvarParticipacaoNoSorteio(perfil, alteracoes);
      voltarParaPerfil();
      Alert.alert('Alterações salvas', 'Elas valem a partir do próximo sorteio.');
    } catch (e) {
      Alert.alert('Não foi possível salvar', e instanceof Error ? e.message : 'Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <TelaSecundaria
      titulo="Gestão de moradores"
      rodape={
        <BotaoPill
          titulo={salvando ? 'Salvando...' : 'Salvar alterações'}
          onPress={salvar}
          desabilitado={!temAlteracoes || salvando}
        />
      }
    >
      <View style={styles.resumo}>
        <View style={styles.resumoRotulo}>
          <AppIcon name="clock" size={14} color={colors.blueFg} strokeWidth={2.4} />
          <Text style={styles.resumoRotuloTexto}>
            PRÓXIMO SORTEIO · {descreverDiaDoSorteio(proximoSorteio()).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.resumoTitulo}>
          <Text style={styles.resumoDestaque}>
            {participantes} de {total}
          </Text>{' '}
          participam
        </Text>
        <View style={styles.barras}>
          {(membros ?? []).map((membro) => (
            <View key={membro.uid} style={[styles.barra, participa(membro) && styles.barraAtiva]} />
          ))}
        </View>
      </View>

      {membros === null && !erro && <ActivityIndicator style={styles.carregando} color={colors.primary} />}
      {!!erro && <Text style={styles.mensagem}>{erro}</Text>}

      {membros !== null && (
        <>
          <RotuloGrupo>MORADORES · PARTICIPAM DO SORTEIO</RotuloGrupo>
          <Grupo>
            {membros.map((membro, i) => (
              <LinhaMorador
                key={membro.uid}
                membro={membro}
                participa={participa(membro)}
                souEu={membro.uid === perfil?.uid}
                primeira={i === 0}
                aoMudar={(valor) => mudar(membro, valor)}
              />
            ))}
          </Grupo>

          <View style={styles.nota}>
            <AppIcon name="info" size={16} color={colors.iconMuted} strokeWidth={2.2} />
            <Text style={styles.notaTexto}>
              Quem está fora não recebe tarefas nos próximos sorteios, mas continua na moradia.
            </Text>
          </View>
        </>
      )}
    </TelaSecundaria>
  );
}

const styles = StyleSheet.create({
  resumo: {
    paddingTop: 16,
    paddingHorizontal: 18,
    paddingBottom: 18,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    shadowColor: '#143CAA',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 4,
  },
  resumoRotulo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resumoRotuloTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    letterSpacing: 0.8,
    color: colors.blueFg,
  },
  resumoTitulo: {
    marginTop: 6,
    fontFamily: 'Sora-Bold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: colors.textDark,
  },
  resumoDestaque: {
    color: colors.primary,
  },
  barras: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 5,
  },
  barra: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D5DEEC',
  },
  barraAtiva: {
    backgroundColor: colors.primary,
  },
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

  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  divisoria: {
    borderTopWidth: 1,
    borderTopColor: '#EAF0FA',
  },
  linhaFora: {
    backgroundColor: '#FAFBFE',
  },
  linhaTexto: {
    flex: 1,
    minWidth: 0,
  },
  nome: {
    fontFamily: 'Sora-Bold',
    fontSize: 15,
    lineHeight: 19,
    color: colors.textDark,
  },
  nomeFora: {
    color: colors.textMuted,
  },
  chips: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  voce: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },
  chip: {
    height: 20,
    paddingHorizontal: 8,
    borderRadius: 10,
    justifyContent: 'center',
  },
  chipTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11,
  },
  chip_admin: { backgroundColor: colors.amberBg },
  chipTexto_admin: { color: colors.amberFg },
  chip_morador: { backgroundColor: '#E1EBFB' },
  chipTexto_morador: { color: '#244F9E' },
  chip_fora: { backgroundColor: colors.coralBg },
  chipTexto_fora: { color: '#8C3324' },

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
