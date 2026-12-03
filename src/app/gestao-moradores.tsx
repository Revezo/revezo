import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';

import { IdentidadeMorador } from '@/components/moradores/IdentidadeMorador';
import { useMembros } from '@/components/moradores/useMembros';
import { BotaoPill } from '@/components/onboarding/BotaoPill';
import { AppIcon } from '@/components/ui/Icons';
import { Grupo, RotuloGrupo } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria, voltarParaPerfil } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { Membro, salvarParticipacaoNoSorteio } from '@/services/membros';
import { descreverDiaDoSorteio, proximoSorteio } from '@/types/tarefa';
import { Dialogo } from '@/components/ui/Dialogo';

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
      <IdentidadeMorador membro={membro} chip={participa ? undefined : 'fora'} souEu={souEu} apagado={!participa} />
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

  const { membros, erro } = useMembros(moradiaId);
  /** Só o que mudou em relação ao que está salvo: uid -> participa. */
  const [alteracoes, setAlteracoes] = useState<Record<string, boolean>>({});
  const [salvando, setSalvando] = useState(false);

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
      Dialogo.alert('Ninguém no sorteio', 'Deixe pelo menos um morador participando dos sorteios.');
      return;
    }
    setSalvando(true);
    try {
      await salvarParticipacaoNoSorteio(perfil, alteracoes);
      voltarParaPerfil();
      Dialogo.alert('Alterações salvas', 'Elas valem a partir do próximo sorteio.');
    } catch (e) {
      Dialogo.alert('Não foi possível salvar', e instanceof Error ? e.message : 'Tente novamente.');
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
            PRÓXIMO SORTEIO ·{' '}
            {descreverDiaDoSorteio(proximoSorteio(new Date(), perfil?.inicioSemana)).toUpperCase()}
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
