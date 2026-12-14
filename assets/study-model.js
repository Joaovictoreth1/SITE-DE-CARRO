export const questions = [
  {
    id: 'origem',
    group: 'História',
    prompt: 'Qual marco o lançamento do S2000 celebrava?',
    options: [
      '50º aniversário da Honda',
      'Fim da geração AP2',
      'Apresentação do estudo F.E.V.',
    ],
    answer: 0,
    explanation: 'O modelo foi revelado em 1999 para marcar o 50º aniversário da Honda.',
    source: 'linha-do-tempo.html#revelacao',
  },
  {
    id: 'motor',
    group: 'Gerações',
    prompt: 'Qual motor está registrado para o AP1?',
    options: [
      '2,2 L F22C1',
      '2,0 L F20C',
      'Dois motores axiais',
    ],
    answer: 1,
    explanation: 'O F20C consta na ficha da geração original; o F22C1 aparece na revisão AP2.',
    source: 'especificacoes.html#ap1',
  },
  {
    id: 'giro',
    group: 'Gerações',
    prompt: 'Qual geração tem o limite de giro mais alto registrado?',
    options: [
      'AP2',
      'O arquivo mostra o mesmo limite',
      'AP1',
    ],
    answer: 2,
    explanation: 'O comparativo indica 9.000 rpm para AP1 e 8.200 rpm para AP2.',
    source: 'comparativo.html',
  },
  {
    id: 'rodas',
    group: 'Gerações',
    prompt: 'Em qual geração o arquivo documenta rodas de 17 polegadas?',
    options: [
      'AP2',
      'AP1',
      'No manifesto F.E.V.',
    ],
    answer: 0,
    explanation: 'O tamanho está registrado para AP2. A ausência do dado para AP1 não prova ausência do equipamento.',
    source: 'especificacoes.html#ap2',
  },
  {
    id: 'estrutura',
    group: 'Engenharia',
    prompt: 'Que parte da estrutura ajuda a compensar a ausência de um teto fixo?',
    options: [
      'O diferencial traseiro',
      'O túnel central alto e rígido',
      'A roda de 17 polegadas',
    ],
    answer: 1,
    explanation: 'A estrutura central X-Bone dá rigidez à carroceria aberta.',
    source: 'engenharia.html#estrutura',
  },
  {
    id: 'peso',
    group: 'Engenharia',
    prompt: 'Qual proporção o arquivo associa ao S2000 de produção?',
    options: [
      '48:52',
      'Não consta',
      '50:50',
    ],
    answer: 2,
    explanation: 'A proporção 50:50 pertence ao S2000 descrito. 48:52 é meta conceitual do manifesto.',
    source: 'especificacoes.html#plataforma',
  },
  {
    id: 'energia',
    group: 'Conceito',
    prompt: 'O que o número de 850 kW representa no manifesto?',
    options: [
      'Uma medição de potência do AP2',
      'Uma meta de potência de pico',
      'Uma leitura do simulador',
    ],
    answer: 1,
    explanation: 'O manifesto propõe esse valor; não se trata de medição nem de ficha de produção.',
    source: 'especificacoes.html#fev',
  },
  {
    id: 'amostras',
    group: 'Simulação',
    prompt: 'De onde vêm as leituras do laboratório?',
    options: [
      'De amostras geradas localmente',
      'Do diferencial do carro',
      'Do Firebase',
    ],
    answer: 0,
    explanation: 'O laboratório gera números simulados localmente. O cadastro opcional em nuvem não alimenta as amostras.',
    source: 'laboratorio.html',
  },
];

export function createRound(group = '') {
  return {
    questionIds: questions.filter(question => !group || question.group === group).map(question => question.id),
    cursor: 0,
    answers: {},
    finished: false,
  };
}

export function currentQuestion(round) {
  if (round.finished) return null;
  return questions.find(question => question.id === round.questionIds[round.cursor]) ?? null;
}

export function submitAnswer(round, choice) {
  const question = currentQuestion(round);
  if (!question || Object.hasOwn(round.answers, question.id)) return round;
  if (!Number.isInteger(choice) || choice < 0 || choice >= question.options.length) return round;
  return { ...round, answers: { ...round.answers, [question.id]: choice } };
}

export function advance(round) {
  const question = currentQuestion(round);
  if (!question || !Object.hasOwn(round.answers, question.id)) return round;
  if (round.cursor === round.questionIds.length - 1) return { ...round, finished: true };
  return { ...round, cursor: round.cursor + 1 };
}

export function results(round) {
  return round.questionIds.flatMap(id => {
    const question = questions.find(item => item.id === id);
    if (!question || !Object.hasOwn(round.answers, id)) return [];
    const choice = round.answers[id];
    return [{ question, choice, correct: choice === question.answer }];
  });
}

export function retryMisses(round) {
  return {
    questionIds: results(round).filter(result => !result.correct).map(result => result.question.id),
    cursor: 0,
    answers: {},
    finished: false,
  };
}
