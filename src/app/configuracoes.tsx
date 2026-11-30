import { sendPasswordResetEmail } from 'firebase/auth';
import React from 'react';
import { Alert } from 'react-native';

import { Grupo, Linha, RotuloGrupo } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { useSessao } from '@/contexts/SessaoContext';
import { auth } from '@/firebaseConfig';
import { DiaInicioSemana, usePreferencias } from '@/services/preferencias';

const NOME_DO_DIA: Record<DiaInicioSemana, string> = {
  domingo: 'Domingo',
  segunda: 'Segunda',
};

export default function ConfiguracoesScreen() {
  const { usuario } = useSessao();
  const { preferencias, atualizar } = usePreferencias();

  const escolherPrimeiroDia = () => {
    Alert.alert('Primeiro dia da semana', undefined, [
      ...(Object.keys(NOME_DO_DIA) as DiaInicioSemana[]).map((dia) => ({
        text: NOME_DO_DIA[dia],
        onPress: () => atualizar({ ...preferencias, primeiroDiaSemana: dia }),
      })),
      { text: 'Cancelar', style: 'cancel' as const },
    ]);
  };

  const alterarSenha = () => {
    const email = usuario?.email;
    if (!email) return;
    Alert.alert('Alterar senha', `Vamos enviar um link para ${email} para você criar uma nova senha.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Enviar link',
        onPress: async () => {
          try {
            await sendPasswordResetEmail(auth, email);
            Alert.alert('Link enviado', 'Confira sua caixa de entrada e o spam.');
          } catch {
            Alert.alert('Erro', 'Não foi possível enviar o link agora. Tente novamente.');
          }
        },
      },
    ]);
  };

  return (
    <TelaSecundaria titulo="Configurações">
      <Grupo>
        <Linha
          primeira
          icone="globe"
          titulo="Idioma"
          valor="Português (Brasil)"
          onPress={() => Alert.alert('Idioma', 'Por enquanto o Revezo está disponível só em português.')}
        />
        <Linha
          icone="calendar"
          titulo="Primeiro dia da semana"
          valor={NOME_DO_DIA[preferencias.primeiroDiaSemana]}
          onPress={escolherPrimeiroDia}
        />
        <Linha
          icone="clock"
          titulo="Horário de 24 horas"
          interruptor={{
            ligado: preferencias.formato24h,
            aoMudar: (formato24h) => atualizar({ ...preferencias, formato24h }),
          }}
        />
      </Grupo>

      <RotuloGrupo>SEGURANÇA</RotuloGrupo>
      <Grupo>
        <Linha primeira icone="lock" titulo="Alterar senha" onPress={alterarSenha} />
      </Grupo>

      <RotuloGrupo>CONTA</RotuloGrupo>
      <Grupo>
        <Linha primeira icone="trash" tom="coral" titulo="Excluir minha conta" perigo />
      </Grupo>
    </TelaSecundaria>
  );
}
