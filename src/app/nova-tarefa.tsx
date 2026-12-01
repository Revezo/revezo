import { Header } from '@/components/ui/Header';
import { colors } from '@/constants/theme';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { auth } from '../firebaseConfig';
import { PerfilUsuario, carregarPerfil, ehAdministrador } from '../services/moradia';
import { atualizarTarefa, buscarTarefaPorId, cadastrarTarefa, excluirTarefa } from '../services/tarefas';
import {
  DIAS_SEMANA,
  DadosNovaTarefa,
  Frequencia,
  FrequenciaTipo,
  PESO_MAXIMO,
  PESO_MINIMO,
  ROTULOS_PESO,
  Tarefa,
  descreverFrequencia,
  formatarDataHora,
  paraInteiro,
  proximoSorteioElegivel,
  validarDadosTarefa,
} from '../types/tarefa';


const TIPOS: { valor: FrequenciaTipo; rotulo: string }[] = [
  { valor: 'diaria', rotulo: 'Diária' },
  { valor: 'semanal', rotulo: 'Semanal' },
  { valor: 'mensal', rotulo: 'Mensal' },
];

const PESOS = Array.from({ length: PESO_MAXIMO - PESO_MINIMO + 1 }, (_, i) => PESO_MINIMO + i);

/** Cadastro de tarefa; com o parâmetro `id`, a mesma tela edita uma tarefa existente. */
export default function NovaTarefaScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editando = !!id;

  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<FrequenciaTipo>('semanal');
  const [vezesPorDia, setVezesPorDia] = useState('1');
  const [diasSemana, setDiasSemana] = useState<number[]>([1]);
  const [diaDoMes, setDiaDoMes] = useState('1');
  const [peso, setPeso] = useState(3);
  const [usarPrazo, setUsarPrazo] = useState(false);
  const [prazoDias, setPrazoDias] = useState('3');
  const [usarJanela, setUsarJanela] = useState(false);
  const [janelaHoras, setJanelaHoras] = useState('24');
  const [removendo, setRemovendo] = useState(false);

  /** Preenche o formulário com os dados da tarefa que está sendo editada. */
  const preencher = (tarefa: Tarefa) => {
    setNome(tarefa.nome);
    setTipo(tarefa.frequencia.tipo);
    if (tarefa.frequencia.tipo === 'diaria') {
      setVezesPorDia(String(tarefa.frequencia.parametros.vezesPorDia));
    } else if (tarefa.frequencia.tipo === 'semanal') {
      setDiasSemana(tarefa.frequencia.parametros.diasSemana);
    } else {
      setDiaDoMes(String(tarefa.frequencia.parametros.diaDoMes));
    }
    setPeso(tarefa.pesoDificuldade);
    setUsarPrazo(tarefa.prazoConclusaoDias !== null);
    if (tarefa.prazoConclusaoDias !== null) setPrazoDias(String(tarefa.prazoConclusaoDias));
    setUsarJanela(tarefa.janelaAntecedenciaHoras !== null);
    if (tarefa.janelaAntecedenciaHoras !== null) setJanelaHoras(String(tarefa.janelaAntecedenciaHoras));
  };

  useEffect(() => {
    let montado = true;

    async function verificarAcesso() {
      const usuario = auth.currentUser;
      if (!usuario) {
        if (montado) setCarregando(false);
        return;
      }
      
      try {
        const perfilCarregado = await carregarPerfil(usuario);
        if (montado) setPerfil(perfilCarregado);

        if (id) {
          const tarefa = await buscarTarefaPorId(id);
          if (!montado) return;
          if (tarefa && tarefa.moradiaId === perfilCarregado?.moradiaId) {
            preencher(tarefa);
          } else {
            Alert.alert('Tarefa não encontrada', 'Ela pode ter sido removida.');
            router.back();
          }
        }
      } catch {
        if (montado) setPerfil(null);
      } finally {
        if (montado) setCarregando(false);
      }
    }

    verificarAcesso();

    return () => {
      montado = false;
    };
  }, [id]);

  const dados = useMemo<DadosNovaTarefa>(() => {
    let frequencia: Frequencia;
    if (tipo === 'diaria') {
      frequencia = { tipo: 'diaria', parametros: { vezesPorDia: paraInteiro(vezesPorDia) } };
    } else if (tipo === 'semanal') {
      frequencia = { tipo: 'semanal', parametros: { diasSemana: [...diasSemana].sort((a, b) => a - b) } };
    } else {
      frequencia = { tipo: 'mensal', parametros: { diaDoMes: paraInteiro(diaDoMes) } };
    }

    return {
      nome,
      frequencia,
      pesoDificuldade: peso,
      prazoConclusaoDias: usarPrazo ? paraInteiro(prazoDias) : null,
      janelaAntecedenciaHoras: usarJanela ? paraInteiro(janelaHoras) : null,
    };
  }, [nome, tipo, vezesPorDia, diasSemana, diaDoMes, peso, usarPrazo, prazoDias, usarJanela, janelaHoras]);

  const erros = validarDadosTarefa(dados);
  const sorteio = proximoSorteioElegivel(dados.janelaAntecedenciaHoras, new Date(), perfil?.inicioSemana);

  const alternarDia = (dia: number) => {
    setDiasSemana((atual) =>
      atual.includes(dia) ? atual.filter((d) => d !== dia) : [...atual, dia],
    );
  };

  const salvar = async () => {
    if (erros.length > 0) {
      Alert.alert('Revise o formulário', erros.join('\n'));
      return;
    }

    setSalvando(true);
    try {
      if (editando) {
        await atualizarTarefa(perfil, id, dados);
        router.back();
        Alert.alert('Tarefa atualizada', 'As mudanças valem a partir do próximo sorteio.');
        return;
      }

      const confirmacao = await cadastrarTarefa(perfil, dados);
      // Volta para a tela de onde veio (Home ou Gestão de tarefas); o alerta é só um aviso.
      if (router.canGoBack()) router.back();
      else router.replace('/');
      Alert.alert(
        'Tarefa cadastrada',
        `"${confirmacao.nome}" entra no sorteio semanal de ${formatarDataHora(confirmacao.proximoSorteio)}.`,
      );
    } catch (erro: any) {
      Alert.alert(editando ? 'Não foi possível salvar' : 'Não foi possível cadastrar', erro.message);
    } finally {
      setSalvando(false);
    }
  };

  const confirmarRemocao = () => {
    if (!id) return;
    Alert.alert('Remover tarefa', `"${nome.trim()}" deixa de entrar nos próximos sorteios.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          setRemovendo(true);
          try {
            await excluirTarefa(perfil, id);
            router.back();
          } catch (erro: any) {
            Alert.alert('Não foi possível remover', erro.message);
          } finally {
            setRemovendo(false);
          }
        },
      },
    ]);
  };

  const textoDoBotao = editando
    ? (salvando ? 'Salvando...' : 'Salvar alterações')
    : (salvando ? 'Cadastrando...' : 'Cadastrar tarefa');

  if (carregando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator color="#2f6f4e" />
      </View>
    );
  }

  if (!auth.currentUser) return <Redirect href="/login" />;

  // Pré-condição do RF4.
  if (!ehAdministrador(perfil)) {
    return (
      <View style={styles.container}>
        <View style={styles.aviso}>
          <Text style={styles.avisoTitulo}>Cadastro restrito</Text>
          <Text style={styles.avisoTexto}>
            Só quem tem permissão de administrador na moradia pode cadastrar tarefas. Peça a um
            administrador para liberar seu acesso.
          </Text>
          <TouchableOpacity style={styles.botaoSecundario} onPress={() => router.replace('/')}>
            <Text style={styles.botaoSecundarioTexto}>Voltar para as tarefas</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Header title={editando ? 'Editar Tarefa' : 'Nova Tarefa'} />

        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.bloco}>
            <Text style={styles.rotulo}>Nome da tarefa</Text>
            <TextInput
              placeholder="Ex.: Lavar a louça do jantar"
              value={nome}
              onChangeText={setNome}
              style={styles.input}
              maxLength={80}
            />
          </View>

          <View style={styles.bloco}>
            <Text style={styles.rotulo}>Frequência</Text>
            <View style={styles.linhaChips}>
              {TIPOS.map((item) => (
                <TouchableOpacity
                  key={item.valor}
                  style={[styles.chip, tipo === item.valor && styles.chipAtivo]}
                  onPress={() => setTipo(item.valor)}
                >
                  <Text style={[styles.chipTexto, tipo === item.valor && styles.chipTextoAtivo]}>
                    {item.rotulo}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {tipo === 'diaria' && (
              <View style={styles.subBloco}>
                <Text style={styles.ajuda}>Quantas vezes por dia</Text>
                <TextInput
                  value={vezesPorDia}
                  onChangeText={setVezesPorDia}
                  style={[styles.input, styles.inputCurto]}
                  keyboardType="number-pad"
                  maxLength={2}
                />
              </View>
            )}

            {tipo === 'semanal' && (
              <View style={styles.subBloco}>
                <Text style={styles.ajuda}>Dias da semana</Text>
                <View style={styles.linhaChips}>
                  {DIAS_SEMANA.map((rotulo, indice) => {
                    const ativo = diasSemana.includes(indice);
                    return (
                      <TouchableOpacity
                        key={rotulo}
                        style={[styles.chipDia, ativo && styles.chipAtivo]}
                        onPress={() => alternarDia(indice)}
                      >
                        <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{rotulo}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {tipo === 'mensal' && (
              <View style={styles.subBloco}>
                <Text style={styles.ajuda}>Dia do mês (1 a 31)</Text>
                <TextInput
                  value={diaDoMes}
                  onChangeText={setDiaDoMes}
                  style={[styles.input, styles.inputCurto]}
                  keyboardType="number-pad"
                  maxLength={2}
                />
              </View>
            )}
          </View>

          <View style={styles.bloco}>
            <Text style={styles.rotulo}>Peso de dificuldade</Text>
            <View style={styles.linhaChips}>
              {PESOS.map((valor) => (
                <TouchableOpacity
                  key={valor}
                  style={[styles.chipPeso, peso === valor && styles.chipAtivo]}
                  onPress={() => setPeso(valor)}
                >
                  <Text style={[styles.chipTexto, peso === valor && styles.chipTextoAtivo]}>{valor}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.ajuda}>{ROTULOS_PESO[peso]} — usado para equilibrar o sorteio</Text>
          </View>

          <View style={styles.bloco}>
            <View style={styles.linhaSwitch}>
              <View style={styles.linhaSwitchTexto}>
                <Text style={styles.rotulo}>Prazo de conclusão</Text>
                <Text style={styles.ajuda}>
                  Opcional. Sem prazo, a tarefa vence no fim do dia dela; aqui dá para dar dias a mais.
                </Text>
              </View>
              <Switch value={usarPrazo} onValueChange={setUsarPrazo} />
            </View>
            {usarPrazo && (
              <TextInput
                value={prazoDias}
                onChangeText={setPrazoDias}
                style={[styles.input, styles.inputCurto, styles.subBloco]}
                keyboardType="number-pad"
                maxLength={3}
              />
            )}
          </View>

          <View style={styles.bloco}>
            <View style={styles.linhaSwitch}>
              <View style={styles.linhaSwitchTexto}>
                <Text style={styles.rotulo}>Janela mínima de antecedência</Text>
                <Text style={styles.ajuda}>
                  Opcional. Horas entre o sorteio e a execução. Se não couber, a tarefa entra no
                  sorteio seguinte.
                </Text>
              </View>
              <Switch value={usarJanela} onValueChange={setUsarJanela} />
            </View>
            {usarJanela && (
              <TextInput
                value={janelaHoras}
                onChangeText={setJanelaHoras}
                style={[styles.input, styles.inputCurto, styles.subBloco]}
                keyboardType="number-pad"
                maxLength={3}
              />
            )}
          </View>

          <View style={styles.resumo}>
            <Text style={styles.resumoTitulo}>Como vai ficar</Text>
            <Text style={styles.resumoLinha}>{descreverFrequencia(dados.frequencia)}</Text>
            <Text style={styles.resumoLinha}>
              Peso {dados.pesoDificuldade} ({ROTULOS_PESO[dados.pesoDificuldade]})
            </Text>
            <Text style={styles.resumoLinha}>
              {dados.prazoConclusaoDias === null
                ? 'Vence no fim do dia da tarefa'
                : `Vence ${dados.prazoConclusaoDias} dia(s) depois do dia da tarefa`}
            </Text>
            <Text style={styles.resumoLinha}>
              {dados.janelaAntecedenciaHoras === null
                ? 'Sem antecedência mínima'
                : `Antecedência mínima de ${dados.janelaAntecedenciaHoras} hora(s)`}
            </Text>
            <Text style={styles.resumoDestaque}>Entra no sorteio de {formatarDataHora(sorteio)}</Text>
          </View>

          {erros.length > 0 && nome.length > 0 && (
            <View style={styles.erros}>
              {erros.map((erro) => (
                <Text key={erro} style={styles.erroTexto}>
                  {erro}
                </Text>
              ))}
            </View>
          )}

          <TouchableOpacity
            style={[styles.botao, (salvando || erros.length > 0) && styles.botaoDesativado]}
            onPress={salvar}
            disabled={salvando || erros.length > 0}
          >
            <Text style={styles.botaoTexto}>{textoDoBotao}</Text>
          </TouchableOpacity>

          {editando && (
            <TouchableOpacity
              style={styles.botaoRemover}
              onPress={confirmarRemocao}
              disabled={removendo || salvando}
            >
              <Text style={styles.botaoRemoverTexto}>{removendo ? 'Removendo...' : 'Remover tarefa'}</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  conteudo: { padding: 20, paddingBottom: 48 },
  bloco: {
    backgroundColor: colors.inputBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  subBloco: { marginTop: 12 },
  rotulo: { fontSize: 15, fontWeight: '600', color: colors.textDark, marginBottom: 8 },
  ajuda: { fontSize: 13, color: colors.textGray, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.stroke,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: colors.inputBackground,
  },
  inputCurto: { width: 90 },
  linhaChips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: -8 },
  chip: {
    marginRight: 8,
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.stroke,
    backgroundColor: colors.inputBackground,
  },
  chipDia: {
    marginRight: 8,
    marginTop: 8,
    width: 46,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.stroke,
    backgroundColor: colors.inputBackground,
  },
  chipPeso: {
    marginRight: 8,
    marginTop: 8,
    width: 46,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.stroke,
    backgroundColor: colors.inputBackground,
  },
  chipAtivo: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipTexto: { fontSize: 14, color: colors.textDark },
  chipTextoAtivo: { color: colors.textWhite, fontWeight: '600' },
  linhaSwitch: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  linhaSwitchTexto: { flex: 1, paddingRight: 12 },
  resumo: {
    backgroundColor: colors.stroke,
    borderRadius: 12,
    padding: 16,
    marginTop: 4,
    marginBottom: 16,
  },
  resumoTitulo: { fontSize: 14, fontWeight: '700', color: colors.textDark, marginBottom: 8 },
  resumoLinha: { fontSize: 14, color: colors.textDark, marginBottom: 4 },
  resumoDestaque: { fontSize: 14, fontWeight: '600', color: colors.primary, marginTop: 6 },
  erros: { marginBottom: 16 },
  erroTexto: { color: '#EF4444', fontSize: 13, marginBottom: 4 },
  botao: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
  },
  botaoDesativado: { backgroundColor: colors.textGray },
  botaoTexto: { color: colors.textWhite, fontSize: 16, fontWeight: '600' },
  botaoSecundario: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  botaoSecundarioTexto: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  botaoRemover: { marginTop: 12, paddingVertical: 13, alignItems: 'center' },
  botaoRemoverTexto: { color: colors.coralFg, fontSize: 15, fontWeight: '600' },
  aviso: { margin: 20, backgroundColor: colors.inputBackground, borderRadius: 12, padding: 20 },
  avisoTitulo: { fontSize: 17, fontWeight: '700', color: colors.textDark, marginBottom: 8 },
  avisoTexto: { fontSize: 14, color: colors.textGray, lineHeight: 20 },
});