import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FolhaDeslizante, FolhaDeslizanteRef } from '@/components/ui/FolhaDeslizante';
import { AppIcon } from '@/components/ui/Icons';
import { Grupo, Linha } from '@/components/ui/ListaAgrupada';
import { colors } from '@/constants/theme';

export type AcaoFoto = 'camera' | 'galeria' | 'remover';

interface FolhaFotoPerfilProps {
  visivel: boolean;
  aoFechar: () => void;
  temFoto: boolean;
  /** Chamado depois que a folha saiu da tela (a câmera e a galeria não abrem sobre um Modal no iOS). */
  aoEscolher: (acao: AcaoFoto) => void;
}

/** Opções da foto de perfil: tirar, escolher da galeria ou remover a atual. */
export function FolhaFotoPerfil({ visivel, aoFechar, temFoto, aoEscolher }: FolhaFotoPerfilProps) {
  const folha = useRef<FolhaDeslizanteRef>(null);
  const escolher = (acao: AcaoFoto) => folha.current?.fechar(() => aoEscolher(acao));

  return (
    <FolhaDeslizante
      ref={folha}
      visivel={visivel}
      aoFechar={aoFechar}
      cabecalho={
        <View style={styles.cabecalho}>
          <Text style={styles.titulo}>Foto de perfil</Text>
          <Pressable
            style={styles.fechar}
            onPress={() => folha.current?.fechar()}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
          >
            <AppIcon name="close" size={18} color="#344560" strokeWidth={2.4} />
          </Pressable>
        </View>
      }
    >
      <View style={styles.opcoes}>
        <Grupo>
          <Linha primeira icone="camera" tom="blue" titulo="Tirar foto" onPress={() => escolher('camera')} />
          <Linha icone="image" tom="violet" titulo="Escolher da galeria" onPress={() => escolher('galeria')} />
          {temFoto && (
            <Linha icone="trash" tom="coral" titulo="Remover foto" perigo onPress={() => escolher('remover')} />
          )}
        </Grupo>
      </View>
    </FolhaDeslizante>
  );
}

const styles = StyleSheet.create({
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titulo: {
    fontFamily: 'Sora-ExtraBold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: colors.textDark,
  },
  fechar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E3ECFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  opcoes: {
    marginTop: 16,
  },
});
