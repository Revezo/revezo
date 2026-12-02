/**
 * Textos dos Termos de uso e da Política de privacidade, exibidos no app
 * (Sobre o app e cadastro). Ao mudar algo relevante, atualize a data de vigência.
 */

export const RESPONSAVEL = 'Revezo Corporation';
export const EMAIL_CONTATO = 'contato@revezo.com.br';
export const VIGENCIA = '2 de dezembro de 2026';

/** Um bloco da seção: parágrafo ou lista de itens. */
export type Bloco = string | { itens: string[] };

export interface SecaoDocumento {
  titulo: string;
  blocos: Bloco[];
}

export interface DocumentoLegal {
  titulo: string;
  introducao: string;
  secoes: SecaoDocumento[];
}

export const TERMOS_DE_USO: DocumentoLegal = {
  titulo: 'Termos de uso',
  introducao:
    `Estes Termos regem o uso do aplicativo Revezo, oferecido por ${RESPONSAVEL}. ` +
    'Ao criar uma conta ou usar o app, você declara que leu e concorda com eles e com a nossa Política de privacidade.',
  secoes: [
    {
      titulo: '1. O que é o Revezo',
      blocos: [
        'O Revezo ajuda quem mora junto a dividir as tarefas da casa. Toda semana o app sorteia quem faz cada ' +
          'tarefa, ' +
          'acompanha as entregas com fotos de comprovação, permite trocar tarefas entre moradores e mostra um ' +
          'ranking de pontos.',
        'Os pontos e o ranking servem só para organizar a casa e motivar os moradores. Eles não têm valor em ' +
        'dinheiro ' +
          'e não podem ser trocados por prêmios oferecidos pelo Revezo.',
      ],
    },
    {
      titulo: '2. Sua conta',
      blocos: [
        {
          itens: [
            'Para usar o app, você cria uma conta com nome, e-mail e senha. As informações precisam ser verdadeiras.',
            'A conta é pessoal: não compartilhe sua senha. Você responde pelo que for feito com ela.',
            'Se você tiver menos de 18 anos, só use o app com a autorização dos seus pais ou responsáveis.',
            `Se perceber um uso indevido da sua conta, avise pelo ${EMAIL_CONTATO}.`,
          ],
        },
      ],
    },
    {
      titulo: '3. Moradias e papéis',
      blocos: [
        'Cada moradia reúne pessoas que dividem as tarefas. Quem cria a moradia é o fundador e convida os outros ' +
          'pelo código de convite.',
        {
          itens: [
            'Fundador: administra a moradia, é o único que pode rebaixar administradores e não pode ser rebaixado ' +
              'nem removido.',
            'Administradores: cadastram e editam tarefas, gerenciam moradores e convites e podem encerrar a moradia.',
            'Moradores: fazem as tarefas sorteadas, enviam as fotos de comprovação e propõem trocas.',
          ],
        },
        'Encerrar uma moradia apaga suas tarefas, semanas e histórico para todos os participantes. Essa ação não ' +
        'pode ser desfeita.',
      ],
    },
    {
      titulo: '4. Fotos e conteúdo que você envia',
      blocos: [
        'As fotos de comprovação e a foto de perfil continuam sendo suas. Ao enviá-las, você nos autoriza a ' +
          'guardá-las ' +
          'e a mostrá-las aos participantes da sua moradia, só para o funcionamento do app.',
        'Não envie:',
        {
          itens: [
            'fotos de pessoas que não autorizaram ou que mostrem alguém em situação íntima ou constrangedora;',
            'documentos, dados bancários ou outras informações sensíveis;',
            'conteúdo ilegal, ofensivo, violento, discriminatório ou que viole direitos de terceiros.',
          ],
        },
        'Podemos remover conteúdo e suspender contas que descumprirem estas regras.',
      ],
    },
    {
      titulo: '5. Uso adequado',
      blocos: [
        'Você concorda em não usar o app para assediar ou prejudicar outros moradores, não tentar acessar dados de ' +
          'moradias ' +
          'das quais não participa e não tentar burlar, sobrecarregar ou copiar o funcionamento do app.',
      ],
    },
    {
      titulo: '6. Combinados entre moradores',
      blocos: [
        'O Revezo organiza as tarefas, mas não é parte dos combinados entre moradores. Desentendimentos sobre a ' +
          'divisão ' +
          'das tarefas, a qualidade de uma entrega ou qualquer acordo da casa devem ser resolvidos entre vocês.',
      ],
    },
    {
      titulo: '7. Disponibilidade e responsabilidade',
      blocos: [
        'Trabalhamos para manter o app funcionando bem, mas ele pode ficar indisponível por manutenção, falhas de ' +
          'internet ' +
          'ou de serviços de terceiros. Funções podem ser alteradas, acrescentadas ou retiradas.',
        'Na medida permitida pela lei, não respondemos por prejuízos indiretos causados por indisponibilidade, ' +
        'perda de dados ' +
          'ou pelo uso que os moradores fazem do app. Nada nestes Termos limita os direitos que o Código de Defesa ' +
          'do Consumidor garante.',
      ],
    },
    {
      titulo: '8. Propriedade intelectual',
      blocos: [
        `A marca, o nome, o visual e o código do Revezo pertencem a ${RESPONSAVEL}. Os componentes de código ` +
          'aberto usados ' +
          'no app seguem as próprias licenças, listadas em Sobre o app > Licenças de código aberto.',
      ],
    },
    {
      titulo: '9. Encerramento',
      blocos: [
        `Você pode parar de usar o app quando quiser e pedir a exclusão da sua conta pelo ${EMAIL_CONTATO}. ` +
          'Podemos suspender ou encerrar contas que violem estes Termos ou a lei.',
      ],
    },
    {
      titulo: '10. Mudanças nestes Termos',
      blocos: [
        'Podemos atualizar estes Termos. Quando a mudança for relevante, avisaremos pelo app. Continuar usando o app ' +
          'depois da atualização significa concordar com a nova versão.',
      ],
    },
    {
      titulo: '11. Lei e foro',
      blocos: [
        'Estes Termos seguem as leis do Brasil. Eventuais disputas serão resolvidas no foro do domicílio do usuário.',
      ],
    },
    {
      titulo: '12. Contato',
      blocos: [`Dúvidas sobre estes Termos: ${EMAIL_CONTATO}.`],
    },
  ],
};

export const POLITICA_DE_PRIVACIDADE: DocumentoLegal = {
  titulo: 'Política de privacidade',
  introducao:
    `Esta Política explica quais dados o Revezo coleta, para que usa e com quem compartilha, conforme a Lei Geral de ` +
    `Proteção de Dados (Lei nº 13.709/2018, LGPD). O controlador dos dados é ${RESPONSAVEL}.`,
  secoes: [
    {
      titulo: '1. Dados que coletamos',
      blocos: [
        'Dados que você informa:',
        {
          itens: [
            'Conta: nome, e-mail e senha. A senha é guardada pelo serviço de autenticação de forma protegida e não ' +
              'temos acesso a ela.',
            'Perfil: apelido na moradia e, se você quiser, uma foto de perfil.',
            'Moradia: nome e endereço da moradia, código de convite e o seu papel (fundador, administrador ou ' +
            'morador).',
            'Tarefas: tarefas cadastradas, descrições, fotos de comprovação, propostas de troca e as respostas a elas.',
          ],
        },
        'Dados gerados pelo uso:',
        {
          itens: [
            'Quem ficou com cada tarefa em cada semana, quando ela foi concluída e se foi no prazo.',
            'Pontos e posição no ranking, calculados a partir das tarefas concluídas.',
          ],
        },
        'Guardadas só no seu aparelho: as preferências do app (como formato de hora e notificações).',
        'O Revezo não usa publicidade, não coleta sua localização e não usa ferramentas de rastreamento ou análise ' +
        'de comportamento.',
      ],
    },
    {
      titulo: '2. Permissões do aparelho',
      blocos: [
        {
          itens: [
            'Câmera: para tirar as fotos de comprovação das tarefas e a foto de perfil.',
            'Fotos (galeria): para escolher uma foto de perfil já salva.',
          ],
        },
        'O app só acessa a câmera e as fotos quando você toca na opção correspondente, e você pode negar ou revogar ' +
          'essas permissões nos ajustes do aparelho.',
      ],
    },
    {
      titulo: '3. Para que usamos os dados',
      blocos: [
        {
          itens: [
            'Criar e manter sua conta e permitir o acesso a ela.',
            'Fazer o sorteio semanal, mostrar suas tarefas, prazos, trocas e notificações dentro do app.',
            'Mostrar aos participantes da moradia as entregas, as fotos de comprovação, o histórico e o ranking.',
            'Manter a segurança do app, evitar fraudes e cumprir obrigações legais.',
          ],
        },
        'As bases legais são a execução do contrato com você (estes serviços), o legítimo interesse em manter o ' +
        'app seguro ' +
          'e o cumprimento de obrigação legal. Não vendemos seus dados.',
      ],
    },
    {
      titulo: '4. Quem vê seus dados',
      blocos: [
        'Dentro do app, só os participantes da sua moradia veem seu nome ou apelido, sua foto de perfil, as tarefas ' +
          'concluídas, as fotos de comprovação e os pontos. Durante a semana em andamento, o responsável por cada ' +
          'tarefa ' +
          'fica oculto para os outros moradores e aparece no histórico quando a semana termina.',
        'Para funcionar, o app usa estes fornecedores, que tratam os dados em nosso nome:',
        {
          itens: [
            'Google Firebase (Authentication e Cloud Firestore): conta, perfil, moradias, tarefas e trocas.',
            'Cloudflare R2: armazenamento das fotos de perfil e de comprovação.',
          ],
        },
        'Esses serviços podem guardar os dados em servidores fora do Brasil. Nesse caso, a transferência segue as ' +
          'garantias previstas na LGPD. Também podemos compartilhar dados quando a lei ou uma autoridade exigir.',
      ],
    },
    {
      titulo: '5. Por quanto tempo guardamos',
      blocos: [
        {
          itens: [
            'Os dados da conta ficam guardados enquanto ela existir.',
            'As tarefas, fotos e o histórico de uma moradia ficam guardados enquanto a moradia existir. Quando um ' +
              'administrador encerra a moradia, esses dados são apagados.',
            'Se você sair de uma moradia, as tarefas que já concluiu podem continuar no histórico dela, com o nome ' +
              'que você usava.',
            'Ao trocar ou remover a foto de perfil, a anterior é apagada.',
          ],
        },
        'Depois de um pedido de exclusão, apagamos ou anonimizamos os dados, exceto os que a lei obrigar a guardar.',
      ],
    },
    {
      titulo: '6. Seus direitos',
      blocos: [
        'Pela LGPD, você pode a qualquer momento:',
        {
          itens: [
            'confirmar se tratamos seus dados e ter acesso a eles;',
            'corrigir dados incompletos ou desatualizados (nome, apelido, e-mail e foto podem ser alterados em Meu ' +
            'perfil);',
            'pedir a anonimização, o bloqueio ou a exclusão de dados desnecessários;',
            'pedir a portabilidade dos seus dados;',
            'pedir a exclusão da sua conta e dos seus dados;',
            'saber com quem compartilhamos seus dados;',
            'revogar um consentimento que tenha dado.',
          ],
        },
        `Para exercer esses direitos, escreva para ${EMAIL_CONTATO}. Você também pode reclamar à Autoridade Nacional ` +
          'de Proteção de Dados (ANPD).',
      ],
    },
    {
      titulo: '7. Segurança',
      blocos: [
        'Usamos conexões criptografadas, regras de acesso que limitam cada moradia aos seus participantes e fotos ' +
          'guardadas de forma privada, abertas só por links temporários. Nenhum sistema é totalmente imune a falhas: ' +
          'se acontecer um incidente que possa causar risco a você, avisaremos você e a ANPD, como manda a lei.',
      ],
    },
    {
      titulo: '8. Crianças e adolescentes',
      blocos: [
        'O Revezo não é voltado a crianças. Adolescentes só devem usar o app com a autorização dos pais ou ' +
          'responsáveis.',
      ],
    },
    {
      titulo: '9. Mudanças nesta Política',
      blocos: [
        'Podemos atualizar esta Política. Quando a mudança for relevante, avisaremos pelo app. A data de vigência no ' +
          'topo mostra a versão atual.',
      ],
    },
    {
      titulo: '10. Contato',
      blocos: [`Encarregado de dados e dúvidas sobre privacidade: ${RESPONSAVEL}, ${EMAIL_CONTATO}.`],
    },
  ],
};
