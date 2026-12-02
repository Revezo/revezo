import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { BotaoPill } from '@/components/onboarding/BotaoPill';
import { FolhaDeslizante, FolhaDeslizanteRef } from '@/components/ui/FolhaDeslizante';
import { AppIcon, IconName } from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { colors } from '@/constants/theme';
import { useSessao } from '@/contexts/SessaoContext';
import { buscarSemanaEmAndamento, incluirTarefaNaSemanaAtual } from '@/services/ciclos';
import { ehAdministrador } from '@/services/moradia';
import { ocorrenciasNoRestoDaSemana } from '@/services/motorRotacao';
import { atualizarTarefa, buscarTarefaPorId, cadastrarTarefa, excluirTarefa } from '@/services/tarefas';
import { Ciclo } from '@/types/ciclo';
import {
  DIAS_SEMANA,
  DadosNovaTarefa,
  Frequencia,
  FrequenciaTipo,
  DESCRICAO_MAXIMO,
  JANELA_MAXIMA_HORAS,
  PESO_MAXIMO,
  PESO_MINIMO,
  PRAZO_MAXIMO_DIAS,
  ROTULOS_PESO,
  Tarefa,
  descreverFrequencia,
  descreverSorteioNaFrase,
  formatarDataHora,
  proximoSorteio,
  proximoSorteioElegivel,
  validarDadosTarefa,
} from '@/types/tarefa';
import { Dialogo } from '@/components/ui/Dialogo';

const TIPOS: { valor: FrequenciaTipo; rotulo: string }[] = [
  { valor: 'diaria', rotulo: 'Diária' },
  { valor: 'semanal', rotulo: 'Semanal' },
  { valor: 'mensal', rotulo: 'Mensal' },
];

const VEZES_POR_DIA = Array.from({ length: 10 }, (_, i) => i + 1);
const DIAS_DO_MES = Array.from({ length: 31 }, (_, i) => i + 1);

const NOMES_DOS_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const ATALHOS_DE_DIAS: { rotulo: string; dias: number[] }[] = [
  { rotulo: 'Todos os dias', dias: [0, 1, 2, 3, 4, 5, 6] },
  { rotulo: 'Seg a sex', dias: [1, 2, 3, 4, 5] },
  { rotulo: 'Fim de semana', dias: [0, 6] },
];

/** Frequência no mesmo formato que o formulário monta (dias da semana em ordem), para comparar. */
function normalizarFrequencia(frequencia: Frequencia): Frequencia {
  if (frequencia.tipo !== 'semanal') return frequencia;
  return { tipo: 'semanal', parametros: { diasSemana: [...frequencia.parametros.diasSemana].sort((a, b) => a - b) } };
}

function mesmosDias(a: number[], b: number[]): boolean {
  return a.length === b.length && b.every((dia) => a.includes(dia));
}

const PESOS = Array.from({ length: PESO_MAXIMO - PESO_MINIMO + 1 }, (_, i) => PESO_MINIMO + i);

/** Horas de antecedência andam de 1 em 1 até 12h, de 6 em 6 até 48h e depois de dia em dia. */
function passoDasHoras(horas: number): number {
  if (horas < 12) return 1;
  if (horas < 48) return 6;
  return 24;
}

function diaCurto(dia: Date): string {
  const data = `${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`;
  return `${DIAS_SEMANA[dia.getDay()]}. ${data}`;
}

/** "a", "a e b", "a, b e c". */
function juntarComE(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

// ---------------------------------------------------------------------------
// Peças do formulário
// ---------------------------------------------------------------------------

function Rotulo({ children }: { children: React.ReactNode }) {
  return <Text style={styles.rotulo}>{children}</Text>;
}

function Ajuda({ children }: { children: React.ReactNode }) {
  return <Text style={styles.ajuda}>{children}</Text>;
}

interface ContadorProps {
  titulo: string;
  valor: number;
  min: number;
  max: number;
  aoMudar: (valor: number) => void;
  unidade?: string;
  /** Tamanho do passo a partir de um valor (padrão: 1). */
  passo?: (valor: number) => number;
}

/** Linha com título à esquerda e botões de menos/mais à direita. */
function Contador({ titulo, valor, min, max, aoMudar, unidade, passo = () => 1 }: ContadorProps) {
  const diminuir = () => aoMudar(Math.max(min, valor - passo(valor - 1)));
  const aumentar = () => aoMudar(Math.min(max, valor + passo(valor)));
  return (
    <View style={styles.contadorLinha}>
      <Text style={styles.contadorTitulo}>{titulo}</Text>
      <View style={styles.contador}>
        <Pressable
          style={({ pressed }) => [styles.contadorBotao, (pressed || valor <= min) && styles.contadorBotaoApagado]}
          onPress={diminuir}
          disabled={valor <= min}
          accessibilityRole="button"
          accessibilityLabel={`Diminuir ${titulo.toLowerCase()}`}
        >
          <AppIcon name="minus" size={16} color="#344560" strokeWidth={2.6} />
        </Pressable>
        <Text style={styles.contadorValor} accessibilityLiveRegion="polite">
          {valor}
          {unidade ? <Text style={styles.contadorUnidade}> {unidade}</Text> : null}
        </Text>
        <Pressable
          style={({ pressed }) => [styles.contadorBotao, (pressed || valor >= max) && styles.contadorBotaoApagado]}
          onPress={aumentar}
          disabled={valor >= max}
          accessibilityRole="button"
          accessibilityLabel={`Aumentar ${titulo.toLowerCase()}`}
        >
          <AppIcon name="plus" size={16} color={colors.primaryInk} strokeWidth={2.6} />
        </Pressable>
      </View>
    </View>
  );
}

interface LinhaOpcionalProps {
  titulo: string;
  ajuda: string;
  ligado: boolean;
  aoMudar: (ligado: boolean) => void;
  desabilitado?: boolean;
}

/** Título e explicação à esquerda, chave à direita. */
function LinhaOpcional({ titulo, ajuda, ligado, aoMudar, desabilitado }: LinhaOpcionalProps) {
  return (
    <View style={styles.opcional}>
      <View style={styles.opcionalTexto}>
        <Rotulo>{titulo}</Rotulo>
        <Text style={styles.opcionalAjuda}>{ajuda}</Text>
      </View>
      <Switch
        value={ligado}
        onValueChange={aoMudar}
        disabled={desabilitado}
        trackColor={{ false: '#CBD7EA', true: colors.primary }}
        thumbColor="#FFFFFF"
        ios_backgroundColor="#CBD7EA"
        accessibilityLabel={titulo}
      />
    </View>
  );
}

interface LinhaResumoProps {
  icone: IconName;
  children: React.ReactNode;
  destaque?: boolean;
}

function LinhaResumo({ icone, children, destaque }: LinhaResumoProps) {
  return (
    <View style={styles.resumoLinha}>
      <AppIcon name={icone} size={16} color={destaque ? colors.primaryInk : colors.iconMuted} strokeWidth={2.3} />
      <Text style={[styles.resumoTexto, destaque && styles.resumoTextoDestaque]}>{children}</Text>
    </View>
  );
}

interface SeletorDiaDoMesProps {
  visivel: boolean;
  valor: number;
  aoEscolher: (dia: number) => void;
  aoFechar: () => void;
}

/** Folha com os 31 dias do mês em grade: qualquer dia fica a um toque. */
function SeletorDiaDoMes({ visivel, valor, aoEscolher, aoFechar }: SeletorDiaDoMesProps) {
  const folha = useRef<FolhaDeslizanteRef>(null);

  const escolher = (dia: number) => {
    aoEscolher(dia);
    folha.current?.fechar();
  };

  return (
    <FolhaDeslizante
      ref={folha}
      visivel={visivel}
      aoFechar={aoFechar}
      cabecalho={
        <View style={styles.folhaCabecalho}>
          <View style={styles.folhaCabecalhoTexto}>
            <Text style={styles.folhaTitulo}>Dia do mês</Text>
            <Text style={styles.folhaSubtitulo}>A tarefa acontece uma vez por mês, neste dia.</Text>
          </View>
          <Pressable
            style={styles.folhaFechar}
            onPress={() => folha.current?.fechar()}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
          >
            <AppIcon name="close" size={18} color="#344560" strokeWidth={2.4} />
          </Pressable>
        </View>
      }
    >
      <View style={styles.gradeMes} accessibilityRole="radiogroup">
        {DIAS_DO_MES.map((dia) => {
          const ativo = dia === valor;
          return (
            <View key={dia} style={styles.celulaMes}>
              <Pressable
                style={({ pressed }) => [styles.diaMes, ativo && styles.chipAtivo, pressed && styles.pressionado]}
                onPress={() => escolher(dia)}
                accessibilityRole="radio"
                accessibilityLabel={`Dia ${dia}`}
                accessibilityState={{ checked: ativo }}
              >
                <Text style={[styles.diaMesTexto, ativo && styles.chipTextoAtivo]}>{dia}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      <Text style={styles.folhaNota}>Dias 29, 30 e 31 caem no último dia nos meses mais curtos.</Text>
    </FolhaDeslizante>
  );
}

// ---------------------------------------------------------------------------
// Tela
// ---------------------------------------------------------------------------

/** Cadastro de tarefa; com o parâmetro `id`, a mesma tela edita uma tarefa existente. */
export default function NovaTarefaScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editando = !!id;
  const { perfil } = useSessao();
  const moradiaId = perfil?.moradiaId;

  const [carregando, setCarregando] = useState(editando);
  const [salvando, setSalvando] = useState(false);
  const [removendo, setRemovendo] = useState(false);

  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [descricaoEmFoco, setDescricaoEmFoco] = useState(false);
  const [tipo, setTipo] = useState<FrequenciaTipo>('semanal');
  const [vezesPorDia, setVezesPorDia] = useState(1);
  const [diasSemana, setDiasSemana] = useState<number[]>([1]);
  const [diaDoMes, setDiaDoMes] = useState(1);
  const [peso, setPeso] = useState(3);
  const [usarPrazo, setUsarPrazo] = useState(false);
  const [prazoDias, setPrazoDias] = useState(1);
  const [usarJanela, setUsarJanela] = useState(false);
  const [janelaHoras, setJanelaHoras] = useState(24);
  const [escolhendoDiaDoMes, setEscolhendoDiaDoMes] = useState(false);

  // Semana em andamento (só no cadastro): a tarefa pode entrar já nela
  const [semana, setSemana] = useState<Ciclo | null>(null);
  const [incluirNestaSemana, setIncluirNestaSemana] = useState(false);

  // Na edição: como a tarefa estava, para saber o que mudou (a descrição vale na hora; o resto, no próximo sorteio)
  const [original, setOriginal] = useState<Tarefa | null>(null);

  /** Preenche o formulário com os dados da tarefa que está sendo editada. */
  const preencher = (tarefa: Tarefa) => {
    setOriginal(tarefa);
    setNome(tarefa.nome);
    setDescricao(tarefa.descricao ?? '');
    setTipo(tarefa.frequencia.tipo);
    if (tarefa.frequencia.tipo === 'diaria') setVezesPorDia(tarefa.frequencia.parametros.vezesPorDia);
    else if (tarefa.frequencia.tipo === 'semanal') setDiasSemana(tarefa.frequencia.parametros.diasSemana);
    else setDiaDoMes(tarefa.frequencia.parametros.diaDoMes);
    setPeso(tarefa.pesoDificuldade);
    setUsarPrazo(tarefa.prazoConclusaoDias !== null);
    if (tarefa.prazoConclusaoDias !== null) setPrazoDias(tarefa.prazoConclusaoDias);
    setUsarJanela(tarefa.janelaAntecedenciaHoras !== null);
    if (tarefa.janelaAntecedenciaHoras !== null) setJanelaHoras(tarefa.janelaAntecedenciaHoras);
  };

  useEffect(() => {
    if (!id || !moradiaId) return;
    let ativo = true;
    buscarTarefaPorId(id)
      .then((tarefa) => {
        if (!ativo) return;
        if (tarefa && tarefa.moradiaId === moradiaId) {
          preencher(tarefa);
        } else {
          Dialogo.alert('Tarefa não encontrada', 'Ela pode ter sido removida.');
          router.back();
        }
      })
      .catch(() => {
        if (ativo) Dialogo.alert('Erro', 'Não foi possível carregar a tarefa.');
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [id, moradiaId]);

  useEffect(() => {
    if (editando || !moradiaId) return;
    let ativo = true;
    buscarSemanaEmAndamento(moradiaId)
      .then((atual) => {
        if (ativo) setSemana(atual);
      })
      .catch(() => {
        // Sem a semana, a opção de incluir nela só não aparece
      });
    return () => {
      ativo = false;
    };
  }, [editando, moradiaId]);

  const dados = useMemo<DadosNovaTarefa>(() => {
    let frequencia: Frequencia;
    if (tipo === 'diaria') {
      frequencia = { tipo: 'diaria', parametros: { vezesPorDia } };
    } else if (tipo === 'semanal') {
      frequencia = { tipo: 'semanal', parametros: { diasSemana: [...diasSemana].sort((a, b) => a - b) } };
    } else {
      frequencia = { tipo: 'mensal', parametros: { diaDoMes } };
    }
    return {
      nome,
      frequencia,
      pesoDificuldade: peso,
      prazoConclusaoDias: usarPrazo ? prazoDias : null,
      janelaAntecedenciaHoras: usarJanela ? janelaHoras : null,
      descricao: descricao.trim() || undefined,
    };
  }, [nome, descricao, tipo, vezesPorDia, diasSemana, diaDoMes, peso, usarPrazo, prazoDias, usarJanela, janelaHoras]);

  const erros = validarDadosTarefa(dados);
  const sorteio = proximoSorteioElegivel(dados.janelaAntecedenciaHoras, new Date(), perfil?.inicioSemana);

  // Dias desta semana em que a tarefa entraria, com a configuração atual
  const diasNestaSemana = useMemo(() => {
    if (!semana) return [];
    const tarefa: Tarefa = {
      ...dados,
      id: '',
      moradiaId: semana.moradiaId,
      ativa: true,
      disponivelParaSorteio: true,
      proximoSorteioElegivel: null,
      criadaPor: '',
      criadaEm: null,
    };
    return ocorrenciasNoRestoDaSemana(tarefa, semana.inicioCiclo, semana.fimCiclo).map((o) => o.dataPrevista);
  }, [dados, semana]);
  const entraNestaSemana = incluirNestaSemana && diasNestaSemana.length > 0;

  // Mesmo dia repetido (diária com várias vezes) aparece uma vez só na lista
  const diasDistintos = useMemo(
    () => [...new Set(diasNestaSemana.map((d) => d.getTime()))].map((t) => diaCurto(new Date(t))),
    [diasNestaSemana],
  );

  const alternarDia = (dia: number) => {
    setDiasSemana((atual) => (atual.includes(dia) ? atual.filter((d) => d !== dia) : [...atual, dia]));
  };

  const voltar = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // O que a edição muda: a descrição aparece na hora; o resto fica para o próximo sorteio
  const mudouDescricao = !!original && (original.descricao ?? '') !== (dados.descricao ?? '');
  const mudouResto =
    !!original &&
    (original.nome.trim() !== dados.nome.trim() ||
      original.pesoDificuldade !== dados.pesoDificuldade ||
      original.prazoConclusaoDias !== dados.prazoConclusaoDias ||
      original.janelaAntecedenciaHoras !== dados.janelaAntecedenciaHoras ||
      JSON.stringify(normalizarFrequencia(original.frequencia)) !== JSON.stringify(dados.frequencia));
  const quandoValem = descreverSorteioNaFrase(proximoSorteio(new Date(), perfil?.inicioSemana));

  const salvar = async () => {
    if (erros.length > 0) {
      Dialogo.alert('Revise o formulário', erros.join('\n'));
      return;
    }

    setSalvando(true);
    try {
      if (editando) {
        await atualizarTarefa(perfil, id, dados);
        voltar();
        if (mudouDescricao && !mudouResto) {
          Dialogo.alert('Descrição atualizada', 'A nova descrição já aparece nas tarefas desta semana.');
        } else if (mudouDescricao) {
          Dialogo.alert('Tarefa atualizada', `A descrição já mudou. O resto vale a partir de ${quandoValem}.`);
        } else if (mudouResto) {
          Dialogo.alert('Tarefa atualizada', `As mudanças valem a partir de ${quandoValem}.`);
        }
        return;
      }

      const confirmacao = await cadastrarTarefa(perfil, dados);

      let incluidas = 0;
      if (entraNestaSemana && moradiaId) {
        try {
          incluidas = await incluirTarefaNaSemanaAtual(moradiaId, {
            ...dados,
            nome: confirmacao.nome,
            id: confirmacao.id,
            moradiaId,
            ativa: true,
            disponivelParaSorteio: true,
            proximoSorteioElegivel: confirmacao.proximoSorteio,
            criadaPor: perfil?.uid ?? '',
            criadaEm: new Date(),
          });
        } catch {
          voltar();
          Dialogo.alert(
            'Tarefa cadastrada',
            `"${confirmacao.nome}" foi cadastrada, mas não deu para incluí-la nesta semana. ` +
              `Ela entra no sorteio de ${formatarDataHora(confirmacao.proximoSorteio)}.`,
          );
          return;
        }
      }

      voltar();
      Dialogo.alert(
        'Tarefa cadastrada',
        incluidas > 0
          ? `"${confirmacao.nome}" já entrou nesta semana (${incluidas} ${incluidas === 1 ? 'vez' : 'vezes'}) ` +
              'e segue nos próximos sorteios.'
          : `"${confirmacao.nome}" entra no sorteio de ${formatarDataHora(confirmacao.proximoSorteio)}.`,
      );
    } catch (erro) {
      Dialogo.alert(
        editando ? 'Não foi possível salvar' : 'Não foi possível cadastrar',
        erro instanceof Error ? erro.message : 'Tente novamente.',
      );
    } finally {
      setSalvando(false);
    }
  };

  const confirmarRemocao = () => {
    if (!id) return;
    Dialogo.alert('Remover tarefa', `"${nome.trim()}" deixa de entrar nos próximos sorteios.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          setRemovendo(true);
          try {
            await excluirTarefa(perfil, id);
            router.back();
          } catch (erro) {
            Dialogo.alert('Não foi possível remover', erro instanceof Error ? erro.message : 'Tente novamente.');
          } finally {
            setRemovendo(false);
          }
        },
      },
    ]);
  };

  const titulo = editando ? 'Editar tarefa' : 'Nova tarefa';

  // Pré-condição do RF4
  if (!ehAdministrador(perfil)) {
    return (
      <TelaSecundaria titulo={titulo}>
        <Text style={styles.mensagem}>
          Só administradores da moradia cadastram tarefas. Peça a um administrador para liberar seu acesso.
        </Text>
      </TelaSecundaria>
    );
  }

  if (carregando) {
    return (
      <TelaSecundaria titulo={titulo}>
        <ActivityIndicator style={styles.carregando} color={colors.primary} />
      </TelaSecundaria>
    );
  }

  const textoDoBotao = editando
    ? salvando
      ? 'Salvando...'
      : 'Salvar alterações'
    : salvando
      ? 'Cadastrando...'
      : 'Cadastrar tarefa';

  return (
    <TelaSecundaria
      titulo={titulo}
      rodape={
        <BotaoPill titulo={textoDoBotao} onPress={salvar} desabilitado={salvando || removendo || erros.length > 0} />
      }
    >
      {/* O essencial: nome, frequência e peso */}
      <View style={styles.cartao}>
        <Input
          variant="outline"
          label="NOME DA TAREFA"
          labelStyle={styles.rotulo}
          containerStyle={styles.semMargem}
          placeholder="Ex.: Lavar a louça do jantar"
          value={nome}
          onChangeText={setNome}
          maxLength={80}
          autoCapitalize="sentences"
        />

        <View style={styles.secao}>
          <View style={styles.rotuloComContagem}>
            <Rotulo>DESCRIÇÃO (OPCIONAL)</Rotulo>
            <Text style={[styles.contagem, descricao.length > DESCRICAO_MAXIMO && styles.contagemExcedida]}>
              {descricao.length}/{DESCRICAO_MAXIMO}
            </Text>
          </View>
          <TextInput
            style={[styles.campoDescricao, descricaoEmFoco && styles.campoDescricaoEmFoco]}
            value={descricao}
            onChangeText={setDescricao}
            onFocus={() => setDescricaoEmFoco(true)}
            onBlur={() => setDescricaoEmFoco(false)}
            placeholder="Ex.: Lavar, secar e guardar a louça. Limpar a pia e passar pano no fogão."
            placeholderTextColor={colors.iconMuted}
            multiline
            textAlignVertical="top"
            maxLength={DESCRICAO_MAXIMO}
            autoCapitalize="sentences"
            accessibilityLabel="Descrição da tarefa"
          />
          <Ajuda>Aparece nos detalhes da tarefa. Em branco, vale um texto padrão.</Ajuda>
        </View>

        <View style={styles.secao}>
          <Rotulo>FREQUÊNCIA</Rotulo>
          <View style={styles.linhaChips} accessibilityRole="radiogroup">
            {TIPOS.map((item) => {
              const ativo = tipo === item.valor;
              return (
                <Pressable
                  key={item.valor}
                  style={[styles.chip, ativo && styles.chipAtivo]}
                  onPress={() => setTipo(item.valor)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: ativo }}
                >
                  <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{item.rotulo}</Text>
                </Pressable>
              );
            })}
          </View>

          {tipo === 'diaria' && (
            <View style={styles.detalheFrequencia}>
              <Text style={styles.subrotulo}>Quantas vezes por dia</Text>
              <View style={styles.gradeVezes} accessibilityRole="radiogroup">
                {VEZES_POR_DIA.map((vezes) => {
                  const ativo = vezesPorDia === vezes;
                  return (
                    <Pressable
                      key={vezes}
                      style={[styles.vez, ativo && styles.chipAtivo]}
                      onPress={() => setVezesPorDia(vezes)}
                      accessibilityRole="radio"
                      accessibilityLabel={`${vezes} ${vezes === 1 ? 'vez' : 'vezes'} por dia`}
                      accessibilityState={{ checked: ativo }}
                    >
                      <Text style={[styles.vezTexto, ativo && styles.chipTextoAtivo]}>{vezes}×</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {tipo === 'semanal' && (
            <View style={styles.detalheFrequencia}>
              <Text style={styles.subrotulo}>Em quais dias da semana</Text>
              <View style={styles.linhaDias}>
                {DIAS_SEMANA.map((rotulo, indice) => {
                  const ativo = diasSemana.includes(indice);
                  return (
                    <Pressable
                      key={rotulo}
                      style={[styles.dia, ativo && styles.chipAtivo]}
                      onPress={() => alternarDia(indice)}
                      accessibilityRole="checkbox"
                      accessibilityLabel={NOMES_DOS_DIAS[indice]}
                      accessibilityState={{ checked: ativo }}
                    >
                      <Text style={[styles.diaTexto, ativo && styles.chipTextoAtivo]}>{rotulo.charAt(0)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {/* Atalhos para as combinações mais comuns */}
              <View style={styles.atalhos}>
                {ATALHOS_DE_DIAS.map((atalho) => {
                  const ativo = mesmosDias(diasSemana, atalho.dias);
                  return (
                    <Pressable
                      key={atalho.rotulo}
                      style={[styles.atalho, ativo && styles.atalhoAtivo]}
                      onPress={() => setDiasSemana(atalho.dias)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: ativo }}
                    >
                      <Text style={[styles.atalhoTexto, ativo && styles.atalhoTextoAtivo]}>{atalho.rotulo}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {tipo === 'mensal' && (
            <View style={styles.detalheFrequencia}>
              <Text style={styles.subrotulo}>Em qual dia do mês</Text>
              <Pressable
                style={({ pressed }) => [styles.campoEscolha, pressed && styles.pressionado]}
                onPress={() => setEscolhendoDiaDoMes(true)}
                accessibilityRole="button"
                accessibilityLabel={`Todo dia ${diaDoMes}. Trocar o dia do mês`}
              >
                <View style={styles.campoEscolhaIcone}>
                  <AppIcon name="calendar" size={18} color={colors.primaryInk} strokeWidth={2.2} />
                </View>
                <Text style={styles.campoEscolhaTexto}>Todo dia {diaDoMes}</Text>
                <AppIcon name="chevronDown" size={18} color={colors.iconMuted} strokeWidth={2.4} />
              </Pressable>
              {diaDoMes > 28 && <Ajuda>Nos meses mais curtos, cai no último dia do mês.</Ajuda>}
            </View>
          )}
        </View>

        <View style={styles.secao}>
          <Rotulo>PESO</Rotulo>
          <View style={styles.linhaPesos} accessibilityRole="radiogroup">
            {PESOS.map((valor) => {
              const ativo = peso === valor;
              return (
                <Pressable
                  key={valor}
                  style={[styles.peso, ativo && styles.chipAtivo]}
                  onPress={() => setPeso(valor)}
                  accessibilityRole="radio"
                  accessibilityLabel={`Peso ${valor}, ${ROTULOS_PESO[valor]}`}
                  accessibilityState={{ checked: ativo }}
                >
                  <Text style={[styles.pesoTexto, ativo && styles.chipTextoAtivo]}>{valor}</Text>
                </Pressable>
              );
            })}
          </View>
          <Ajuda>{ROTULOS_PESO[peso]}. Quanto maior, mais trabalhosa e mais pontos vale.</Ajuda>
        </View>
      </View>

      {/* Opcionais */}
      <View style={[styles.cartao, styles.cartaoSeguinte]}>
        <LinhaOpcional
          titulo="PRAZO A MAIS"
          ajuda="Sem isso, a tarefa vence no fim do dia dela."
          ligado={usarPrazo}
          aoMudar={setUsarPrazo}
        />
        {usarPrazo && (
          <View style={styles.detalheOpcional}>
            <Contador
              titulo="Dias depois do dia da tarefa"
              valor={prazoDias}
              min={1}
              max={PRAZO_MAXIMO_DIAS}
              aoMudar={setPrazoDias}
              unidade={prazoDias === 1 ? 'dia' : 'dias'}
            />
          </View>
        )}

        <View style={styles.divisor} />

        <LinhaOpcional
          titulo="ANTECEDÊNCIA MÍNIMA"
          ajuda="Tempo mínimo entre o sorteio e a tarefa. Se não couber, ela fica para o sorteio seguinte."
          ligado={usarJanela}
          aoMudar={setUsarJanela}
        />
        {usarJanela && (
          <View style={styles.detalheOpcional}>
            <Contador
              titulo="Horas antes"
              valor={janelaHoras}
              min={1}
              max={JANELA_MAXIMA_HORAS}
              aoMudar={setJanelaHoras}
              unidade="h"
              passo={passoDasHoras}
            />
          </View>
        )}

        {/* Só no cadastro e com a semana já sorteada */}
        {!editando && semana && (
          <>
            <View style={styles.divisor} />
            <LinhaOpcional
              titulo="INCLUIR JÁ NESTA SEMANA"
              ajuda={
                diasNestaSemana.length === 0
                  ? 'Nenhum dos dias que faltam nesta semana serve para esta tarefa.'
                  : `Entra também em ${juntarComE(diasDistintos)}, dividida entre os moradores.`
              }
              ligado={entraNestaSemana}
              aoMudar={setIncluirNestaSemana}
              desabilitado={diasNestaSemana.length === 0}
            />
          </>
        )}
      </View>

      {/* Resumo */}
      <View style={[styles.cartao, styles.cartaoSeguinte, styles.resumo]}>
        <Rotulo>COMO VAI FICAR</Rotulo>
        <View style={styles.resumoLista}>
          <LinhaResumo icone="refresh">{descreverFrequencia(dados.frequencia)}</LinhaResumo>
          <LinhaResumo icone="star">
            Peso {dados.pesoDificuldade} ({ROTULOS_PESO[dados.pesoDificuldade]})
          </LinhaResumo>
          <LinhaResumo icone="clock">
            {dados.prazoConclusaoDias === null
              ? 'Vence no fim do dia da tarefa'
              : `Vence ${dados.prazoConclusaoDias} ${dados.prazoConclusaoDias === 1 ? 'dia' : 'dias'} ` +
                'depois do dia da tarefa'}
          </LinhaResumo>
          {dados.janelaAntecedenciaHoras !== null && (
            <LinhaResumo icone="alert">
              Pelo menos {dados.janelaAntecedenciaHoras} h entre o sorteio e a tarefa
            </LinhaResumo>
          )}
          <LinhaResumo icone="calendar" destaque>
            {editando
              ? mudouDescricao && !mudouResto
                ? 'A nova descrição muda na hora, já nesta semana'
                : mudouDescricao
                  ? `A descrição muda na hora; o resto vale a partir de ${quandoValem}`
                  : `Suas edições valem a partir de ${quandoValem}, exceto a descrição, que muda na hora`
              : entraNestaSemana
                ? 'Entra já nesta semana e segue nos sorteios seguintes'
                : `Entra no sorteio de ${formatarDataHora(sorteio)}`}
          </LinhaResumo>
        </View>
      </View>

      {erros.length > 0 && nome.trim().length > 0 && (
        <View style={styles.erros}>
          {erros.map((erro) => (
            <Text key={erro} style={styles.erroTexto}>
              {erro}
            </Text>
          ))}
        </View>
      )}

      {editando && (
        <Pressable
          style={({ pressed }) => [styles.remover, pressed && styles.pressionado]}
          onPress={confirmarRemocao}
          disabled={removendo || salvando}
          accessibilityRole="button"
        >
          <AppIcon name="trash" size={18} color={colors.coralFg} strokeWidth={2.2} />
          <Text style={styles.removerTexto}>{removendo ? 'Removendo...' : 'Remover tarefa'}</Text>
        </Pressable>
      )}

      <SeletorDiaDoMes
        visivel={escolhendoDiaDoMes}
        valor={diaDoMes}
        aoEscolher={setDiaDoMes}
        aoFechar={() => setEscolhendoDiaDoMes(false)}
      />
    </TelaSecundaria>
  );
}

const CAMPO_BORDA = '#DCE6F5';
const CAMPO_FUNDO = '#F7FAFF';

const styles = StyleSheet.create({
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
  cartao: {
    paddingTop: 20,
    paddingHorizontal: 18,
    paddingBottom: 22,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  cartaoSeguinte: {
    marginTop: 14,
  },
  semMargem: {
    marginBottom: 0,
  },
  rotuloComContagem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  contagem: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 11.5,
    color: colors.iconMuted,
  },
  contagemExcedida: {
    color: colors.coralFg,
  },
  campoDescricao: {
    marginTop: 8,
    minHeight: 96,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.stroke,
    backgroundColor: colors.inputBackground,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14.5,
    lineHeight: 20,
    color: colors.textDark,
  },
  campoDescricaoEmFoco: {
    borderColor: colors.primary,
  },
  secao: {
    marginTop: 20,
  },
  rotulo: {
    fontFamily: 'Manrope-Bold',
    fontSize: 11.5,
    letterSpacing: 0.8,
    color: '#344560',
  },
  ajuda: {
    marginTop: 8,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  },

  // Chips de frequência
  linhaChips: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: CAMPO_BORDA,
    backgroundColor: CAMPO_FUNDO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipAtivo: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  chipTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 13,
    color: '#344560',
  },
  chipTextoAtivo: {
    color: '#FFFFFF',
  },
  // Detalhe da frequência: separado dos chips por uma linha fina, sem caixa em volta
  detalheFrequencia: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  subrotulo: {
    fontFamily: 'Manrope-Bold',
    fontSize: 13,
    color: colors.textMuted,
  },

  // Vezes por dia: grade 5 × 2
  gradeVezes: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  vez: {
    width: '17%',
    flexGrow: 1,
    height: 42,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: CAMPO_BORDA,
    backgroundColor: CAMPO_FUNDO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vezTexto: {
    fontFamily: 'Sora-Bold',
    fontSize: 14,
    color: '#344560',
  },

  // Dias da semana: bolinhas com a inicial
  linhaDias: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  dia: {
    flex: 1,
    maxWidth: 42,
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: CAMPO_BORDA,
    backgroundColor: CAMPO_FUNDO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diaTexto: {
    fontFamily: 'Sora-Bold',
    fontSize: 14,
    color: '#344560',
  },
  atalhos: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  atalho: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: '#EEF3FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  atalhoAtivo: {
    backgroundColor: colors.blueBg,
  },
  atalhoTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },
  atalhoTextoAtivo: {
    color: colors.primaryInk,
  },

  // Dia do mês: campo que abre a folha
  campoEscolha: {
    marginTop: 10,
    height: 52,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: CAMPO_BORDA,
    backgroundColor: CAMPO_FUNDO,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  campoEscolhaIcone: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.blueBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campoEscolhaTexto: {
    flex: 1,
    fontFamily: 'Manrope-Bold',
    fontSize: 15,
    color: colors.textDark,
  },

  // Folha do dia do mês
  folhaCabecalho: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  folhaCabecalhoTexto: {
    flex: 1,
  },
  folhaTitulo: {
    fontFamily: 'Sora-ExtraBold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: colors.textDark,
  },
  folhaSubtitulo: {
    marginTop: 2,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    color: colors.textMuted,
  },
  folhaFechar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E3ECFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradeMes: {
    marginTop: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  celulaMes: {
    width: `${100 / 7}%`,
    padding: 4,
  },
  diaMes: {
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: CAMPO_BORDA,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diaMesTexto: {
    fontFamily: 'Sora-Bold',
    fontSize: 15,
    color: colors.textDark,
  },
  folhaNota: {
    marginTop: 14,
    textAlign: 'center',
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  },

  // Peso
  linhaPesos: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 8,
  },
  peso: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: CAMPO_BORDA,
    backgroundColor: CAMPO_FUNDO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pesoTexto: {
    fontFamily: 'Sora-Bold',
    fontSize: 15,
    color: '#344560',
  },

  // Contador (menos / valor / mais)
  contadorLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  contadorTitulo: {
    flex: 1,
    fontFamily: 'Manrope-Bold',
    fontSize: 13.5,
    color: colors.textDark,
  },
  contador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 4,
    borderRadius: 18,
    backgroundColor: '#EEF3FB',
  },
  contadorBotao: {
    width: 36,
    height: 36,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#143CAA',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 1,
  },
  contadorBotaoApagado: {
    opacity: 0.45,
  },
  contadorValor: {
    minWidth: 44,
    textAlign: 'center',
    fontFamily: 'Sora-Bold',
    fontSize: 17,
    color: colors.textDark,
  },
  contadorUnidade: {
    fontFamily: 'Manrope-Bold',
    fontSize: 12,
    color: colors.textMuted,
  },

  // Opcionais
  opcional: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  opcionalTexto: {
    flex: 1,
  },
  opcionalAjuda: {
    marginTop: 3,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  },
  detalheOpcional: {
    marginTop: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: CAMPO_FUNDO,
  },
  divisor: {
    height: 1,
    marginVertical: 16,
    backgroundColor: colors.line,
  },

  // Resumo
  resumo: {
    backgroundColor: '#F2F7FF',
    borderColor: '#D6E4FB',
  },
  resumoLista: {
    marginTop: 10,
    gap: 8,
  },
  resumoLinha: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  resumoTexto: {
    flex: 1,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.textDark,
  },
  resumoTextoDestaque: {
    fontFamily: 'Manrope-Bold',
    color: colors.primaryInk,
  },

  // Erros e remover
  erros: {
    marginTop: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: colors.coralBg,
    gap: 4,
  },
  erroTexto: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.coralFg,
  },
  remover: {
    marginTop: 16,
    alignSelf: 'center',
    height: 44,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  removerTexto: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: colors.coralFg,
  },
  pressionado: {
    opacity: 0.7,
  },
});
