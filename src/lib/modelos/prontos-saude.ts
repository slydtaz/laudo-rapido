/**
 * Modelos prontos da categoria "Saúde".
 *
 * Os campos são propositalmente genéricos: descrevem apenas a estrutura
 * administrativa e clínica do documento. O conteúdo, a interpretação e o
 * cumprimento das exigências do conselho profissional ficam a cargo do
 * profissional responsável pela emissão.
 */

export type CampoModeloPronto = {
  id: number
  rotulo: string
  tipo: 'Texto curto' | 'Texto longo' | 'Número' | 'Data e hora' | 'Seleção' | 'Sim / não' | 'secao'
  obrigatorio: boolean
  opcoes?: string[]
}

export type ModeloPronto = {
  id: string
  nome: string
  categoria: string
  descricao: string
  campos: CampoModeloPronto[]
}

export const MODELOS_PRONTOS_SAUDE: ModeloPronto[] = [
  {
    id: 'laudo-medico-pericial',
    nome: 'Laudo médico pericial',
    categoria: 'Saúde',
    descricao:
      'Modelo genérico de laudo pericial com identificação do periciado, achados do exame e conclusão do perito.',
    campos: [
      { id: 1, rotulo: 'Identificação do periciado e dados da perícia', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Nome completo do periciado', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'Documento de identidade (CPF ou RG)', tipo: 'Texto curto', obrigatorio: true },
      { id: 4, rotulo: 'Data de nascimento', tipo: 'Data e hora', obrigatorio: true },
      {
        id: 5,
        rotulo: 'Sexo',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Feminino', 'Masculino', 'Outro', 'Não informado'],
      },
      { id: 6, rotulo: 'Data e hora da perícia', tipo: 'Data e hora', obrigatorio: true },
      { id: 7, rotulo: 'Local da perícia', tipo: 'Texto curto', obrigatorio: true },
      { id: 8, rotulo: 'Profissional examinador', tipo: 'Texto curto', obrigatorio: true },
      {
        id: 9,
        rotulo: 'Registro no conselho (CRM, CREFITO ou equivalente)',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      { id: 10, rotulo: 'Especialidade', tipo: 'Texto curto', obrigatorio: false },
      { id: 11, rotulo: 'Avaliação pericial', tipo: 'secao', obrigatorio: false },
      { id: 12, rotulo: 'Queixa principal', tipo: 'Texto longo', obrigatorio: true },
      { id: 13, rotulo: 'Histórico relatado', tipo: 'Texto longo', obrigatorio: false },
      { id: 14, rotulo: 'Exame físico objetivo', tipo: 'Texto longo', obrigatorio: true },
      { id: 15, rotulo: 'Exames complementares apresentados', tipo: 'Texto longo', obrigatorio: false },
      { id: 16, rotulo: 'Considerações e conclusão', tipo: 'Texto longo', obrigatorio: true },
      { id: 17, rotulo: 'Limitações e observações', tipo: 'Texto longo', obrigatorio: false },
    ],
  },
  {
    id: 'relatorio-atendimento-clinico',
    nome: 'Relatório de atendimento clínico',
    categoria: 'Saúde',
    descricao:
      'Registro de atendimento clínico com identificação do paciente, evolução, conduta, retorno e encaminhamento.',
    campos: [
      { id: 1, rotulo: 'Identificação do atendimento', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Nome do paciente', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'Número do prontuário', tipo: 'Texto curto', obrigatorio: true },
      { id: 4, rotulo: 'Data e hora do atendimento', tipo: 'Data e hora', obrigatorio: true },
      { id: 5, rotulo: 'Profissional responsável', tipo: 'Texto curto', obrigatorio: true },
      { id: 6, rotulo: 'Registro profissional', tipo: 'Texto curto', obrigatorio: true },
      { id: 7, rotulo: 'Unidade ou local do atendimento', tipo: 'Texto curto', obrigatorio: true },
      { id: 8, rotulo: 'Registro clínico', tipo: 'secao', obrigatorio: false },
      { id: 9, rotulo: 'Queixa principal', tipo: 'Texto longo', obrigatorio: true },
      { id: 10, rotulo: 'Evolução e descrição do atendimento', tipo: 'Texto longo', obrigatorio: true },
      { id: 11, rotulo: 'Conduta e orientações', tipo: 'Texto longo', obrigatorio: true },
      { id: 12, rotulo: 'Data e hora do retorno', tipo: 'Data e hora', obrigatorio: false },
      { id: 13, rotulo: 'Encaminhamento para outro profissional', tipo: 'Sim / não', obrigatorio: false },
    ],
  },
  {
    id: 'laudo-aptidao-fisica',
    nome: 'Laudo de aptidão física (ASO)',
    categoria: 'Saúde',
    descricao:
      'Laudo de aptidão física com tipo de exame, resultado, restrições e identificação do médico examinador.',
    campos: [
      { id: 1, rotulo: 'Identificação do avaliado', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Nome do funcionário ou candidato', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'CPF', tipo: 'Texto curto', obrigatorio: true },
      { id: 4, rotulo: 'Cargo ou função exercida', tipo: 'Texto curto', obrigatorio: true },
      { id: 5, rotulo: 'Empresa', tipo: 'Texto curto', obrigatorio: true },
      { id: 6, rotulo: 'Dados do exame', tipo: 'secao', obrigatorio: false },
      { id: 7, rotulo: 'Data do exame', tipo: 'Data e hora', obrigatorio: true },
      {
        id: 8,
        rotulo: 'Tipo de exame',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Admissional', 'Periódico', 'Demissional', 'Mudança de função', 'Retorno ao trabalho'],
      },
      { id: 9, rotulo: 'Exames realizados', tipo: 'Texto longo', obrigatorio: false },
      {
        id: 10,
        rotulo: 'Aptidão',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Apto', 'Apto com restrições', 'Inapto'],
      },
      {
        id: 11,
        rotulo: 'Restrições e condições para o exercício da função',
        tipo: 'Texto longo',
        obrigatorio: false,
      },
      { id: 12, rotulo: 'Emissão', tipo: 'secao', obrigatorio: false },
      { id: 13, rotulo: 'Médico examinador', tipo: 'Texto curto', obrigatorio: true },
      { id: 14, rotulo: 'CRM', tipo: 'Texto curto', obrigatorio: true },
      { id: 15, rotulo: 'Data de emissão', tipo: 'Data e hora', obrigatorio: true },
    ],
  },
  {
    id: 'relatorio-avaliacao-funcional-fisioterapia',
    nome: 'Relatório de avaliação funcional / fisioterapia',
    categoria: 'Saúde',
    descricao:
      'Avaliação funcional de fisioterapia com amplitude, força muscular, dor, plano terapêutico e data de reavaliação.',
    campos: [
      { id: 1, rotulo: 'Identificação', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Nome do paciente', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'Data da avaliação', tipo: 'Data e hora', obrigatorio: true },
      { id: 4, rotulo: 'Profissional avaliador', tipo: 'Texto curto', obrigatorio: true },
      { id: 5, rotulo: 'Registro profissional', tipo: 'Texto curto', obrigatorio: true },
      { id: 6, rotulo: 'Avaliação funcional', tipo: 'secao', obrigatorio: false },
      { id: 7, rotulo: 'Diagnóstico funcional', tipo: 'Texto longo', obrigatorio: true },
      { id: 8, rotulo: 'Amplitude de movimento', tipo: 'Texto longo', obrigatorio: true },
      {
        id: 9,
        rotulo: 'Força muscular',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Preservada', 'Parcialmente reduzida', 'Reduzida', 'Ausente'],
      },
      {
        id: 10,
        rotulo: 'Dor',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Ausente', 'Leve', 'Moderada', 'Intensa'],
      },
      { id: 11, rotulo: 'Plano terapêutico', tipo: 'Texto longo', obrigatorio: true },
      { id: 12, rotulo: 'Número de sessões', tipo: 'Número', obrigatorio: false },
      { id: 13, rotulo: 'Data da reavaliação', tipo: 'Data e hora', obrigatorio: false },
      { id: 14, rotulo: 'Observações', tipo: 'Texto longo', obrigatorio: false },
    ],
  },
  {
    id: 'evolucao-enfermagem',
    nome: 'Evolução de enfermagem',
    categoria: 'Saúde',
    descricao:
      'Evolução de enfermagem com sinais vitais, estado geral, cuidados realizados, intercorrências e plano de ação.',
    campos: [
      { id: 1, rotulo: 'Identificação', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Nome do paciente', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'Número do prontuário', tipo: 'Texto curto', obrigatorio: true },
      { id: 4, rotulo: 'Data e hora da evolução', tipo: 'Data e hora', obrigatorio: true },
      { id: 5, rotulo: 'Profissional de enfermagem', tipo: 'Texto curto', obrigatorio: true },
      { id: 6, rotulo: 'Registro profissional (COREN)', tipo: 'Texto curto', obrigatorio: true },
      { id: 7, rotulo: 'Setor ou unidade', tipo: 'Texto curto', obrigatorio: true },
      { id: 8, rotulo: 'Registro assistencial', tipo: 'secao', obrigatorio: false },
      { id: 9, rotulo: 'Sinais vitais', tipo: 'Texto longo', obrigatorio: true },
      { id: 10, rotulo: 'Estado geral', tipo: 'Texto curto', obrigatorio: true },
      { id: 11, rotulo: 'Cuidados realizados', tipo: 'Texto longo', obrigatorio: true },
      { id: 12, rotulo: 'Houve intercorrências', tipo: 'Sim / não', obrigatorio: true },
      { id: 13, rotulo: 'Descrição das intercorrências', tipo: 'Texto longo', obrigatorio: false },
      { id: 14, rotulo: 'Plano e observações', tipo: 'Texto longo', obrigatorio: false },
    ],
  },
]
