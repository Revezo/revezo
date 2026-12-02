import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { AppIcon, IconName } from '@/components/ui/Icons';
import { Grupo, Linha, RotuloGrupo, Tom } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { Preferencias, usePreferencias } from '@/services/preferencias';

type TipoNotificacao = Exclude<keyof Preferencias['notificacoes'], 'ativas'>;

interface OpcaoNotificacao {
  tipo: TipoNotificacao;
  titulo: string;
  subtitulo: string;
  icone: IconName;
  tom: Tom;
}

const SECOES: { rotulo: string; opcoes: OpcaoNotificacao[] }[] = [
  {
    rotulo: 'TAREFAS',
    opcoes: [
      {
        tipo: 'lembreteDoDia',
        titulo: 'Lembrete do dia',
        subtitulo: 'Avisa quando você tem tarefa hoje',
        icone: 'tasks',
        tom: 'blue',
      },
      {
        tipo: 'prazoChegando',
        titulo: 'Prazo chegando',
        subtitulo: '2 horas antes do fim da janela',
        icone: 'clock',
        tom: 'amber',
      },
    ],
  },
  {
    rotulo: 'SORTEIO E TROCAS',
    opcoes: [
      {
        tipo: 'resultadoSorteio',
        titulo: 'Resultado do sorteio',
        subtitulo: 'Quando as tarefas do ciclo saírem',
        icone: 'calendar',
        tom: 'violet',
      },
      {
        tipo: 'pedidosTroca',
        titulo: 'Pedidos de troca',
        subtitulo: 'Quando alguém propuser trocar',
        icone: 'swap',
        tom: 'green',
      },
    ],
  },
  {
    rotulo: 'MORADIA',
    opcoes: [
      {
        tipo: 'avisosMoradia',
        titulo: 'Avisos da moradia',
        subtitulo: 'Novos moradores e mudanças do admin',
        icone: 'home',
        tom: 'coral',
      },
    ],
  },
];

export default function NotificacoesScreen() {
  const { preferencias, atualizar } = usePreferencias();
  const { notificacoes } = preferencias;

  const mudar = (mudanca: Partial<Preferencias['notificacoes']>) =>
    atualizar({ ...preferencias, notificacoes: { ...notificacoes, ...mudanca } });

  return (
    <TelaSecundaria titulo="Notificações">
      {/* Chave geral: desligada, as opções abaixo ficam inativas */}
      <View style={styles.chaveGeral}>
        <View style={styles.chaveIcone}>
          <AppIcon name="bell" size={22} color="#FFFFFF" />
        </View>
        <View style={styles.chaveTexto}>
          <Text style={styles.chaveTitulo}>Receber notificações</Text>
          <Text style={styles.chaveSub}>
            {notificacoes.ativas ? 'Ativadas neste aparelho' : 'Desativadas neste aparelho'}
          </Text>
        </View>
        <Switch
          value={notificacoes.ativas}
          onValueChange={(ativas) => mudar({ ativas })}
          trackColor={{ false: '#CBD7EA', true: colors.primary }}
          thumbColor="#FFFFFF"
          ios_backgroundColor="#CBD7EA"
          accessibilityLabel="Receber notificações"
        />
      </View>

      {SECOES.map((secao) => (
        <React.Fragment key={secao.rotulo}>
          <RotuloGrupo>{secao.rotulo}</RotuloGrupo>
          <Grupo>
            {secao.opcoes.map((opcao, i) => (
              <Linha
                key={opcao.tipo}
                primeira={i === 0}
                icone={opcao.icone}
                tom={opcao.tom}
                titulo={opcao.titulo}
                subtitulo={opcao.subtitulo}
                desabilitada={!notificacoes.ativas}
                interruptor={{
                  ligado: notificacoes[opcao.tipo],
                  aoMudar: (ligado) => mudar({ [opcao.tipo]: ligado }),
                }}
              />
            ))}
          </Grupo>
        </React.Fragment>
      ))}
    </TelaSecundaria>
  );
}

const styles = StyleSheet.create({
  chaveGeral: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    shadowColor: '#143CAA',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 4,
  },
  chaveIcone: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chaveTexto: {
    flex: 1,
  },
  chaveTitulo: {
    fontFamily: 'Sora-Bold',
    fontSize: 15.5,
    color: colors.textDark,
  },
  chaveSub: {
    marginTop: 2,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12.5,
    color: colors.textMuted,
  },
});
