import { sendPasswordResetEmail } from 'firebase/auth';
import React from 'react';


import { Grupo, Linha, RotuloGrupo } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { useSessao } from '@/contexts/SessaoContext';
import { auth } from '@/firebaseConfig';
import { usePreferencias } from '@/services/preferencias';
import { Dialogo } from '@/components/ui/Dialogo';

export default function ConfiguracoesScreen() {
  const { usuario } = useSessao();
  const { preferencias, atualizar } = usePreferencias();

  const alterarSenha = () => {
    const email = usuario?.email;
    if (!email) return;
    Dialogo.alert('Alterar senha', `Vamos enviar um link para ${email} para você criar uma nova senha.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Enviar link',
        onPress: async () => {
          try {
            await sendPasswordResetEmail(auth, email);
            Dialogo.alert('Link enviado', 'Confira sua caixa de entrada e o spam.');
          } catch {
            Dialogo.alert('Erro', 'Não foi possível enviar o link agora. Tente novamente.');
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
          onPress={() => Dialogo.alert('Idioma', 'Por enquanto o Revezo está disponível só em português.')}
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
