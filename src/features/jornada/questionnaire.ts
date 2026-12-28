/**
 * Questionário biográfico da Minha Jornada — banco de perguntas estável.
 * Ids nunca mudam entre versões; question_version permite evoluir o fluxo.
 * req = obrigatória no fluxo (deve ser respondida ou explicitamente dispensada).
 */

export const QUESTIONNAIRE_VERSION = 'v2';

export interface BioQuestion {
  id: string;
  text: string;
  req: boolean;
}

export interface BioSection {
  key: string;
  title: string;
  intro?: string;
  questions: BioQuestion[];
}

export const BIO_SECTIONS: BioSection[] = [
  {
    key: 'about_you',
    title: 'Sobre você e suas raízes',
    intro: 'Duas ou três frases bastam em cada resposta. Pode pular o que preferir.',
    questions: [
      { id: 'whoami_name', text: 'Como gostaria de ser chamada(o) durante a leitura?', req: true },
      { id: 'whoami_today', text: 'Como você se descreveria hoje e o que mais valoriza na vida?', req: true },
      { id: 'roots_childhood', text: 'Como foi sua infância e o ambiente familiar em que cresceu?', req: false },
      { id: 'roots_pattern', text: 'Que valor ou padrão da sua família você reconhece em você hoje?', req: false },
      { id: 'trans_decision', text: 'Qual acontecimento ou decisão mudou a direção da sua vida?', req: false },
    ],
  },
  {
    key: 'bonds_work_inner',
    title: 'Vínculos, trabalho e mundo interior',
    intro: 'Aqui entram amor, trabalho, dinheiro e o jeito como você atravessa a vida.',
    questions: [
      { id: 'love_now', text: 'Como está sua vida afetiva hoje?', req: true },
      { id: 'love_pattern', text: 'Que padrão se repete nos seus relacionamentos?', req: false },
      { id: 'career_now', text: 'Com o que você trabalha hoje e quanto se sente realizada(o)?', req: true },
      { id: 'career_talents', text: 'Que talentos reconhece em você e que atividade gostaria de explorar?', req: false },
      { id: 'money_relation', text: 'Como é sua relação com o dinheiro e o que gostaria de construir?', req: false },
      { id: 'inner_difficulties', text: 'Como você reage a dificuldades e o que ajuda você a se reequilibrar?', req: false },
      { id: 'spirit_meaning', text: 'O que a espiritualidade ou o sentido da vida significa para você hoje?', req: false },
    ],
  },
  {
    key: 'now_and_future',
    title: 'Seu momento e o futuro',
    intro: 'O que você viver aqui orienta os capítulos de ciclos e de caminho da leitura.',
    questions: [
      { id: 'now_phase', text: 'Que momento de vida você está atravessando e o que mais precisa da sua atenção?', req: true },
      { id: 'now_seek', text: 'O que você gostaria de compreender com a Minha Jornada e que decisão está considerando?', req: true },
      { id: 'future_five', text: 'Como gostaria que sua vida estivesse daqui a cinco anos?', req: true },
    ],
  },
];

export const FREE_STORY_ID = 'story_free';
export const FREE_STORY_TITLE = 'Se sua vida fosse um livro, o que você contaria sobre ela?';
export const FREE_STORY_DESC =
  'Este é um espaço livre. Conte sua história da maneira que desejar, sem se preocupar com a ordem dos acontecimentos ou com as palavras certas. Compartilhe tudo aquilo que considera importante para compreender quem você se tornou.';

export const ALL_QUESTIONS: BioQuestion[] = BIO_SECTIONS.flatMap((s) => s.questions);
export const REQUIRED_IDS = new Set(ALL_QUESTIONS.filter((q) => q.req).map((q) => q.id));

export const EVENT_CATEGORIES = [
  'infância', 'adolescência', 'formação', 'amor', 'família', 'carreira',
  'dinheiro', 'espiritualidade', 'saúde', 'mudança', 'conquista', 'outro',
] as const;
