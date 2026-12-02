import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { BotaoPill } from '@/components/onboarding/BotaoPill';
import { visualDaTarefa } from '@/components/tarefas/visualDaTarefa';
import { Grupo, Linha, RotuloGrupo, Tile } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { listarTarefas } from '@/services/tarefas';
import {
  PESO_MAXIMO,
  Tarefa,
  descreverSorteioNaFrase,
  descreverFrequencia,
  proximoSorteio,
} from '@/types/tarefa';

function PontosDePeso({ peso }: { peso: number }) {
  return (
    <View
      style={styles.pontos}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Peso ${peso} de ${PESO_MAXIMO}`}
    >
      {Array.from({ length: PESO_MAXIMO }, (_, i) => (
        <View key={i} style={[styles.ponto, i < peso && styles.pontoAtivo]} />
      ))}
    </View>
  );
}

export default function GestaoTarefasScreen() {
  const { perfil } = useSessao();
  const moradiaId = perfil?.moradiaId;

  const [tarefas, setTarefas] = useState<Tarefa[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // Recarrega ao voltar da edição ou do cadastro
  useFocusEffect(
    useCallback(() => {
      if (!moradiaId) return;
      let ativo = true;
      listarTarefas(moradiaId)
        .then((lista) => {
          if (!ativo) return;
          setTarefas(lista);
          setErro(null);
        })
        .catch(() => {
          if (ativo) setErro('Não foi possível carregar as tarefas.');
        });
      return () => {
        ativo = false;
      };
    }, [moradiaId]),
  );

  const total = tarefas?.length ?? 0;

  return (
    <TelaSecundaria
      titulo="Gestão de tarefas"
      rodape={<BotaoPill titulo="Nova tarefa" onPress={() => router.push('/nova-tarefa')} />}
    >
      <View style={styles.aviso}>
        <Tile icone="calendar" tom="blue" />
        <View style={styles.avisoTexto}>
          <Text style={styles.avisoTitulo}>
            Suas edições valem a partir de {descreverSorteioNaFrase(proximoSorteio(new Date(), perfil?.inicioSemana))}
          </Text>
          <Text style={styles.avisoSub}>Exceto a descrição, que atualiza na hora.</Text>
        </View>
      </View>

      {tarefas === null && !erro && <ActivityIndicator style={styles.carregando} color={colors.primary} />}

      {!!erro && <Text style={styles.mensagem}>{erro}</Text>}

      {tarefas !== null && total === 0 && (
        <Text style={styles.mensagem}>Nenhuma tarefa cadastrada ainda. Toque em “Nova tarefa” para começar.</Text>
      )}

      {tarefas !== null && total > 0 && (
        <>
          <RotuloGrupo>{total === 1 ? '1 TAREFA' : `${total} TAREFAS`}</RotuloGrupo>
          <Grupo>
            {tarefas.map((tarefa, i) => (
              <Linha
                key={tarefa.id}
                primeira={i === 0}
                icone={visualDaTarefa(tarefa.nome).icon}
                titulo={tarefa.nome}
                subtitulo={descreverFrequencia(tarefa.frequencia)}
                acessorio={<PontosDePeso peso={tarefa.pesoDificuldade} />}
                onPress={() => router.push({ pathname: '/nova-tarefa', params: { id: tarefa.id } })}
              />
            ))}
          </Grupo>
        </>
      )}
    </TelaSecundaria>
  );
}

const styles = StyleSheet.create({
  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    shadowColor: '#143CAA',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 4,
  },
  avisoTexto: {
    flex: 1,
    minWidth: 0,
  },
  avisoTitulo: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    lineHeight: 19,
    color: colors.textDark,
  },
  avisoSub: {
    marginTop: 1,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12.5,
    color: colors.textMuted,
  },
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
  pontos: {
    flexDirection: 'row',
    gap: 3,
  },
  ponto: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D5DEEC',
  },
  pontoAtivo: {
    backgroundColor: colors.primary,
  },
});
