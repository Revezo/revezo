import * as Clipboard from 'expo-clipboard';
import { Alert, Share } from 'react-native';

export async function copiarCodigoConvite(codigo: string): Promise<void> {
  await Clipboard.setStringAsync(codigo);
  Alert.alert('Código copiado', 'Agora é só colar na conversa com quem vai morar com você.');
}

export async function compartilharCodigoConvite(codigo: string): Promise<void> {
  try {
    await Share.share({
      message: `Venha participar da minha moradia no Revezo! Use o código de convite: ${codigo}`,
    });
  } catch {
    Alert.alert('Erro', 'Não foi possível compartilhar o código.');
  }
}
