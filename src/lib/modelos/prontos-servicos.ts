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

export const MODELOS_PRONTOS_SERVICOS: ModeloPronto[] = [
  {
    id: 'prestacao-servico-pagamento',
    nome: 'Comprovante de prestação de serviço e pagamento',
    categoria: 'Serviços',
    descricao:
      'Modelo para registrar a prestação de serviço, os valores cobrados e a confirmação do pagamento, com conferência do cliente.',
    campos: [
      { id: 1, rotulo: 'Identificação', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Prestador', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'Documento do prestador (CPF/CNPJ)', tipo: 'Texto curto', obrigatorio: true },
      { id: 4, rotulo: 'Cliente', tipo: 'Texto curto', obrigatorio: true },
      { id: 5, rotulo: 'Documento do cliente', tipo: 'Texto curto', obrigatorio: false },
      { id: 6, rotulo: 'Serviço prestado', tipo: 'secao', obrigatorio: false },
      { id: 7, rotulo: 'Descrição do serviço', tipo: 'Texto longo', obrigatorio: true },
      { id: 8, rotulo: 'Data de execução do serviço', tipo: 'Data e hora', obrigatorio: true },
      { id: 9, rotulo: 'Local da execução', tipo: 'Texto curto', obrigatorio: false },
      { id: 10, rotulo: 'Valores e pagamento', tipo: 'secao', obrigatorio: false },
      { id: 11, rotulo: 'Valor total do serviço (R$)', tipo: 'Número', obrigatorio: true },
      {
        id: 12,
        rotulo: 'Forma de pagamento',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Boleto'],
      },
      { id: 13, rotulo: 'Número de parcelas', tipo: 'Número', obrigatorio: false },
      { id: 14, rotulo: 'Serviço pago', tipo: 'Sim / não', obrigatorio: true },
      { id: 15, rotulo: 'Data do pagamento', tipo: 'Data e hora', obrigatorio: false },
      { id: 16, rotulo: 'Conferência', tipo: 'secao', obrigatorio: false },
      { id: 17, rotulo: 'Observações', tipo: 'Texto longo', obrigatorio: false },
      {
        id: 18,
        rotulo: 'Conferência do cliente',
        tipo: 'Seleção',
        obrigatorio: false,
        opcoes: ['Conferido', 'Conferido com ressalvas', 'Não conferido'],
      },
    ],
  },
  {
    id: 'termo-vistoria-entrada-locacao',
    nome: 'Termo de vistoria de entrada e locação',
    categoria: 'Serviços',
    descricao:
      'Termo de vistoria de entrada para registrar as condições do imóvel na locação, com ressalvas e parecer.',
    campos: [
      { id: 1, rotulo: 'Imóvel e responsáveis', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Identificação do imóvel', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'Endereço completo', tipo: 'Texto curto', obrigatorio: true },
      { id: 4, rotulo: 'Locador', tipo: 'Texto curto', obrigatorio: true },
      { id: 5, rotulo: 'Locatário', tipo: 'Texto curto', obrigatorio: true },
      { id: 6, rotulo: 'Estado de conservação', tipo: 'secao', obrigatorio: false },
      { id: 7, rotulo: 'Pintura', tipo: 'Texto curto', obrigatorio: false },
      { id: 8, rotulo: 'Pisos', tipo: 'Texto curto', obrigatorio: false },
      { id: 9, rotulo: 'Paredes', tipo: 'Texto curto', obrigatorio: false },
      { id: 10, rotulo: 'Louças e metais', tipo: 'Texto curto', obrigatorio: false },
      { id: 11, rotulo: 'Portas e janelas', tipo: 'Texto curto', obrigatorio: false },
      { id: 12, rotulo: 'Leituras e entrega de chaves', tipo: 'secao', obrigatorio: false },
      { id: 13, rotulo: 'Data da vistoria', tipo: 'Data e hora', obrigatorio: true },
      { id: 14, rotulo: 'Leitura de água e energia', tipo: 'Texto curto', obrigatorio: false },
      { id: 15, rotulo: 'Chaves entregues ao locatário', tipo: 'Número', obrigatorio: true },
      { id: 16, rotulo: 'Ressalvas e parecer', tipo: 'secao', obrigatorio: false },
      { id: 17, rotulo: 'Itens ressalvados', tipo: 'Texto longo', obrigatorio: false },
      { id: 18, rotulo: 'Parecer sobre o estado do imóvel', tipo: 'Texto longo', obrigatorio: true },
    ],
  },
  {
    id: 'vistoria-entrega-chaves-saida',
    nome: 'Vistoria de entrega de chaves (saída)',
    categoria: 'Serviços',
    descricao:
      'Modelo de vistoria de saída para registrar o estado do imóvel na devolução das chaves e as pendências encontradas.',
    campos: [
      { id: 1, rotulo: 'Imóvel e locatário', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Identificação do imóvel', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'Endereço completo', tipo: 'Texto curto', obrigatorio: true },
      { id: 4, rotulo: 'Locatário', tipo: 'Texto curto', obrigatorio: true },
      { id: 5, rotulo: 'Data da entrega das chaves', tipo: 'Data e hora', obrigatorio: true },
      { id: 6, rotulo: 'Estado do imóvel', tipo: 'secao', obrigatorio: false },
      { id: 7, rotulo: 'Estado geral do imóvel', tipo: 'Texto curto', obrigatorio: true },
      { id: 8, rotulo: 'Limpeza', tipo: 'Seleção', obrigatorio: true, opcoes: ['Boa', 'Regular', 'Ruim'] },
      { id: 9, rotulo: 'Pintura', tipo: 'Texto curto', obrigatorio: false },
      { id: 10, rotulo: 'Pisos', tipo: 'Texto curto', obrigatorio: false },
      { id: 11, rotulo: 'Instalações elétricas e hidráulicas', tipo: 'Texto curto', obrigatorio: false },
      { id: 12, rotulo: 'Chaves e pendências', tipo: 'secao', obrigatorio: false },
      { id: 13, rotulo: 'Chaves devolvidas', tipo: 'Número', obrigatorio: true },
      { id: 14, rotulo: 'Pendências identificadas', tipo: 'Texto longo', obrigatorio: false },
      { id: 15, rotulo: 'Há débitos pendentes', tipo: 'Sim / não', obrigatorio: true },
      { id: 16, rotulo: 'Encerramento', tipo: 'secao', obrigatorio: false },
      { id: 17, rotulo: 'Observações', tipo: 'Texto longo', obrigatorio: false },
      { id: 18, rotulo: 'Parecer final', tipo: 'Texto longo', obrigatorio: true },
    ],
  },
  {
    id: 'relatorio-assistencia-tecnica',
    nome: 'Relatório de assistência técnica',
    categoria: 'Serviços',
    descricao:
      'Relatório de assistência técnica com diagnóstico, serviço executado, garantia e valores do atendimento.',
    campos: [
      { id: 1, rotulo: 'Identificação do atendimento', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Cliente', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'Equipamento atendido', tipo: 'Texto curto', obrigatorio: true },
      { id: 4, rotulo: 'Marca e modelo', tipo: 'Texto curto', obrigatorio: true },
      { id: 5, rotulo: 'Número de série', tipo: 'Texto curto', obrigatorio: false },
      { id: 6, rotulo: 'Data de abertura do chamado', tipo: 'Data e hora', obrigatorio: true },
      { id: 7, rotulo: 'Diagnóstico e execução', tipo: 'secao', obrigatorio: false },
      { id: 8, rotulo: 'Defeito relatado', tipo: 'Texto longo', obrigatorio: true },
      { id: 9, rotulo: 'Diagnóstico técnico', tipo: 'Texto longo', obrigatorio: true },
      { id: 10, rotulo: 'Serviço executado', tipo: 'Texto longo', obrigatorio: true },
      { id: 11, rotulo: 'Peças substituídas', tipo: 'Texto curto', obrigatorio: false },
      { id: 12, rotulo: 'Garantia, valores e encerramento', tipo: 'secao', obrigatorio: false },
      { id: 13, rotulo: 'Garantia (dias)', tipo: 'Número', obrigatorio: true },
      {
        id: 14,
        rotulo: 'Equipamento funcionando ao final do atendimento',
        tipo: 'Sim / não',
        obrigatorio: true,
      },
      { id: 15, rotulo: 'Valor do serviço (R$)', tipo: 'Número', obrigatorio: true },
      {
        id: 16,
        rotulo: 'Forma de pagamento',
        tipo: 'Seleção',
        obrigatorio: false,
        opcoes: ['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Boleto'],
      },
      { id: 17, rotulo: 'Observações', tipo: 'Texto longo', obrigatorio: false },
    ],
  },
  {
    id: 'laudo-avaliacao-equipamento-patrimonio',
    nome: 'Laudo de avaliação de equipamento ou patrimônio',
    categoria: 'Serviços',
    descricao:
      'Laudo de avaliação de equipamento ou bem de patrimônio, com estado de conservação, avarias e valor de referência.',
    campos: [
      { id: 1, rotulo: 'Identificação do bem', tipo: 'secao', obrigatorio: false },
      { id: 2, rotulo: 'Proprietário', tipo: 'Texto curto', obrigatorio: true },
      { id: 3, rotulo: 'Equipamento avaliado', tipo: 'Texto curto', obrigatorio: true },
      { id: 4, rotulo: 'Marca e modelo', tipo: 'Texto curto', obrigatorio: true },
      { id: 5, rotulo: 'Ano de fabricação', tipo: 'Número', obrigatorio: false },
      { id: 6, rotulo: 'Número de série', tipo: 'Texto curto', obrigatorio: false },
      { id: 7, rotulo: 'Condições e avarias', tipo: 'secao', obrigatorio: false },
      {
        id: 8,
        rotulo: 'Estado de conservação',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Ótimo', 'Bom', 'Regular', 'Ruim'],
      },
      { id: 9, rotulo: 'Equipamento em funcionamento', tipo: 'Sim / não', obrigatorio: true },
      { id: 10, rotulo: 'Acessórios incluídos', tipo: 'Texto curto', obrigatorio: false },
      { id: 11, rotulo: 'Avarias identificadas', tipo: 'Texto longo', obrigatorio: false },
      { id: 12, rotulo: 'Valor e conclusão', tipo: 'secao', obrigatorio: false },
      { id: 13, rotulo: 'Valor de referência (R$)', tipo: 'Número', obrigatorio: true },
      { id: 14, rotulo: 'Data da avaliação', tipo: 'Data e hora', obrigatorio: true },
      { id: 15, rotulo: 'Conclusão', tipo: 'Texto longo', obrigatorio: true },
    ],
  },
]
