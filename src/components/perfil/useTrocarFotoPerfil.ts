import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Platform } from 'react-native';

import type { AcaoFoto } from '@/components/perfil/FolhaFotoPerfil';
import { useSessao } from '@/contexts/SessaoContext';
import { removerFotoPerfil, salvarFotoPerfil } from '@/services/perfil';
import { Dialogo } from '@/components/ui/Dialogo';

type Origem = Exclude<AcaoFoto, 'remover'>;

const OPCOES_RECORTE: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  shape: 'oval',
  quality: 0.7,
};

/**
 * "Trocar foto" do perfil: abre a folha de opções (câmera, galeria ou remover), recorta em
 * quadrado, envia para o R2 e recarrega o perfil.
 */
export function useTrocarFotoPerfil() {
  const { usuario, perfil, recarregarPerfil } = useSessao();
  const [enviando, setEnviando] = useState(false);
  const [folhaVisivel, setFolhaVisivel] = useState(false);

  const escolherFoto = async (origem: Origem): Promise<string | null> => {
    if (origem === 'camera') {
      const permissao = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissao.granted) {
        Dialogo.alert('Permissão necessária', 'Permita o acesso à câmera para tirar sua foto de perfil.');
        return null;
      }
      const resultado = await ImagePicker.launchCameraAsync({
        ...OPCOES_RECORTE,
        cameraType: ImagePicker.CameraType.front,
      });
      return resultado.canceled ? null : (resultado.assets[0]?.uri ?? null);
    }

    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      Dialogo.alert('Permissão necessária', 'Permita o acesso às fotos para escolher sua foto de perfil.');
      return null;
    }
    const resultado = await ImagePicker.launchImageLibraryAsync(OPCOES_RECORTE);
    return resultado.canceled ? null : (resultado.assets[0]?.uri ?? null);
  };

  const enviar = async (origem: Origem) => {
    if (!usuario) return;
    try {
      const localUri = await escolherFoto(origem);
      if (!localUri) return;
      setEnviando(true);
      await salvarFotoPerfil(usuario.uid, localUri, perfil?.fotoUrl);
      await recarregarPerfil();
    } catch (erro) {
      console.warn('Falha ao trocar a foto de perfil:', erro);
      Dialogo.alert('Não foi possível trocar a foto', 'Verifique sua conexão e tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  const remover = async () => {
    if (!usuario) return;
    setEnviando(true);
    try {
      await removerFotoPerfil(usuario.uid, perfil?.fotoUrl);
      await recarregarPerfil();
    } catch (erro) {
      console.warn('Falha ao remover a foto de perfil:', erro);
      Dialogo.alert('Não foi possível remover a foto', 'Verifique sua conexão e tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  const escolherAcao = (acao: AcaoFoto) => {
    if (acao === 'remover') remover();
    else enviar(acao);
  };

  const trocarFoto = () => {
    if (enviando) return;
    // No navegador não há câmera nativa: abre direto o seletor de arquivos
    if (Platform.OS === 'web') enviar('galeria');
    else setFolhaVisivel(true);
  };

  /** Props para o <FolhaFotoPerfil /> que a tela renderiza. */
  const folha = {
    visivel: folhaVisivel,
    aoFechar: () => setFolhaVisivel(false),
    temFoto: Boolean(perfil?.fotoUrl),
    aoEscolher: escolherAcao,
  };

  return { trocarFoto, enviando, fotoUrl: perfil?.fotoUrl, folha };
}
