import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { IdentidadeMorador } from '@/components/moradores/IdentidadeMorador';
import { useMembros } from '@/components/moradores/useMembros';
import { BotaoPill } from '@/components/onboarding/BotaoPill';
import { AppIcon } from '@/components/ui/Icons';
import { RotuloGrupo } from '@/components/ui/ListaAgrupada';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { Membro, promoverAdmin, rebaixarAdmin } from '@/services/membros';
import { Dialogo } from '@/components/ui/Dialogo';

/** Primeiro nome, para caber no botão ("Promover Maria"). */
const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0];

export default function PromocaoAdminScreen() {
  const { perfil } = useSessao();
  const { membros, erro, recarregar } = useMembros(perfil?.moradiaId);

  const [escolhido, setEscolhido] = useState<Membro | null>(null);
  const [promovendo, setPromovendo] = useState(false);
  const [rebaixandoUid, setRebaixandoUid] = useState<string | null>(null);

  const admins = membros?.filter((m) => m.papel === 'admin') ?? [];
  const moradores = membros?.filter((m) => m.papel !== 'admin') ?? [];

  const confirmar = () => {
    if (!escolhido) return;
    Dialogo.alert(
      `Promover ${escolhido.nome}?`,
      'A pessoa passa a gerenciar tarefas, moradores e a moradia. Você continua como administrador.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Promover', onPress: promover },
      ],
    );
  };

  const promover = async () => {
    if (!escolhido) return;
    setPromovendo(true);
    try {
      await promoverAdmin(perfil, escolhido.uid);
      Dialogo.alert('Pronto', `${escolhido.nome} agora é administrador da moradia.`);
      setEscolhido(null);
      recarregar();
    } catch (e) {
      Dialogo.alert('Não foi possível promover', e instanceof Error ? e.message : 'Tente novamente.');
    } finally {
      setPromovendo(false);
    }
  };

  // Só o fundador rebaixa, e nunca a si mesmo
  const podeRebaixar = (membro: Membro) => !!perfil?.ehFundador && !membro.ehFundador;

  const confirmarRebaixamento = (membro: Membro) => {
    Dialogo.alert(
      `Rebaixar ${membro.nome}?`,
      'A pessoa volta a ser moradora e deixa de gerenciar tarefas, moradores e a moradia. ' +
        'Dá para promovê-la de novo depois.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Rebaixar', style: 'destructive', onPress: () => rebaixar(membro) },
      ],
    );
  };

  const rebaixar = async (membro: Membro) => {
    setRebaixandoUid(membro.uid);
    try {
      await rebaixarAdmin(perfil, membro);
      Dialogo.alert('Pronto', `${membro.nome} agora é morador da moradia.`);
      if (escolhido?.uid === membro.uid) setEscolhido(null);
      recarregar();
    } catch (e) {
      Dialogo.alert('Não foi possível rebaixar', e instanceof Error ? e.message : 'Tente novamente.');
    } finally {
      setRebaixandoUid(null);
    }
  };

  let textoDoBotao = 'Escolha quem promover';
  if (promovendo) textoDoBotao = 'Promovendo...';
  else if (escolhido) textoDoBotao = `Promover ${primeiroNome(escolhido.nome)}`;

  return (
    <TelaSecundaria
      titulo="Administradores"
      rodape={
        moradores.length > 0 && (
          <BotaoPill titulo={textoDoBotao} onPress={confirmar} desabilitado={!escolhido || promovendo} />
        )
      }
    >
      <View style={styles.aviso}>
        <View style={styles.avisoIcone}>
          <AppIcon name="crown" size={22} color={colors.amberFg} />
        </View>
        <Text style={styles.avisoTexto}>
          Admins gerenciam tarefas, moradores e a moradia, e podem promover outros. Só quem criou a
          moradia rebaixa admins.
        </Text>
      </View>

      {membros === null && !erro && <ActivityIndicator style={styles.carregando} color={colors.primary} />}
      {!!erro && <Text style={styles.mensagem}>{erro}</Text>}

      {membros !== null && (
        <>
          <RotuloGrupo>ADMINISTRADORES</RotuloGrupo>
          <View style={styles.lista}>
            {admins.map((membro) => (
              <View key={membro.uid} style={styles.cartao}>
                <IdentidadeMorador membro={membro} souEu={membro.uid === perfil?.uid} />
                {podeRebaixar(membro) &&
                  (rebaixandoUid === membro.uid ? (
                    <ActivityIndicator color={colors.coralFg} />
                  ) : (
                    <Pressable
                      style={({ pressed }) => [styles.rebaixar, pressed && styles.pressionado]}
                      onPress={() => confirmarRebaixamento(membro)}
                      disabled={rebaixandoUid !== null || promovendo}
                      accessibilityRole="button"
                      accessibilityLabel={`Rebaixar ${membro.nome} a morador`}
                    >
                      <Text style={styles.rebaixarTexto}>Rebaixar</Text>
                    </Pressable>
                  ))}
              </View>
            ))}
          </View>

          <RotuloGrupo>ESCOLHA QUEM PROMOVER</RotuloGrupo>
          {moradores.length === 0 ? (
            <Text style={styles.mensagem}>Todos os moradores já são administradores.</Text>
          ) : (
            <View style={styles.lista} accessibilityRole="radiogroup" accessibilityLabel="Morador a promover">
              {moradores.map((membro) => {
                const marcado = escolhido?.uid === membro.uid;
                return (
                  <Pressable
                    key={membro.uid}
                    style={[styles.cartao, styles.opcao, marcado && styles.opcaoMarcada]}
                    onPress={() => setEscolhido(membro)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: marcado }}
                  >
                    <IdentidadeMorador membro={membro} />
                    <View style={[styles.marca, marcado && styles.marcaMarcada]}>
                      {marcado && <AppIcon name="check" size={15} color="#FFFFFF" strokeWidth={3} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.nota}>
            <AppIcon name="info" size={16} color={colors.iconMuted} strokeWidth={2.2} />
            <Text style={styles.notaTexto}>Você continua como administrador.</Text>
          </View>
        </>
      )}
    </TelaSecundaria>
  );
}

const styles = StyleSheet.create({
  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    shadowColor: '#143CAA',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 4,
  },
  avisoIcone: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: colors.amberBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avisoTexto: {
    flex: 1,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13.5,
    lineHeight: 19,
    color: '#344560',
  },
  carregando: {
    marginTop: 40,
  },
  mensagem: {
    marginTop: 4,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  lista: {
    gap: 8,
  },
  cartao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  opcao: {
    borderWidth: 2,
    paddingVertical: 10,
    paddingLeft: 12,
  },
  opcaoMarcada: {
    borderColor: colors.primary,
    backgroundColor: '#F2F7FF',
  },
  rebaixar: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: colors.coralBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rebaixarTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12.5,
    color: colors.coralFg,
  },
  pressionado: {
    opacity: 0.7,
  },
  marca: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#CBD7EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcaMarcada: {
    borderWidth: 0,
    backgroundColor: colors.primary,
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
