/**
 * Tipos do sorteio semanal de tarefas.
 *
 * Um "Ciclo" é uma semana da moradia (do dia de início escolhido pelo admin, às 8h,
 * até o mesmo dia da semana seguinte). Uma "InstanciaTarefa" é uma ocorrência de
 * tarefa nessa semana, atribuída a um morador.
 *
 * Ciclos antigos (antes do sorteio semanal) dividiam o mês em 4 e não têm `tipo`.
 */

export type StatusInstancia = 'pendente' | 'concluida' | 'atrasada';
export type StatusCiclo = 'futuro' | 'ativo' | 'encerrado';

export interface Ciclo {
  id: string;
  moradiaId: string;
  /** 'semanal' no modelo atual; ausente nos ciclos antigos (mês dividido em 4). */
  tipo?: 'semanal';
  mes: number; // 0–11, do início do ciclo
  ano: number;
  /** Semana do mês em que o ciclo começa (1–5). Nos ciclos antigos, 1–4. */
  numeroCiclo: number;
  inicioCiclo: Date;
  fimCiclo: Date;
  geradoEm: Date;
  status: StatusCiclo;
  /** Quem participou do sorteio desta semana. Ausente nos ciclos antigos. */
  participantes?: string[];
}

/**
 * Ocorrência de uma tarefa atribuída a um morador numa semana.
 * É o "documento de trabalho" que o morador enxerga e marca como concluído.
 */
export interface InstanciaTarefa {
  id: string;
  cicloId: string;
  numeroCiclo: number;
  tarefaId: string;
  tarefaNome: string;
  tarefaPeso: number;
  moradiaId: string;
  usuarioId: string;
  usuarioNome: string;
  status: StatusInstancia;
  fotos: string[];
  atribuidaEm: Date;
  concluidaEm: Date | null;
  prazoFim: Date | null;
  /** Dia em que a tarefa deve ser feita. Ausente nas instâncias antigas. */
  dataPrevista: Date | null;
  descricao?: string;
}

/** Perfil mínimo de um morador necessário para o sorteio. */
export interface MembroParaSorteio {
  uid: string;
  nome: string;
}
