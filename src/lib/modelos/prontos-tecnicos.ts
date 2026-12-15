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

export const MODELOS_PRONTOS_TECNICOS: ModeloPronto[] = [
  {
    id: 'vistoria-imovel',
    nome: 'Vistoria de imóvel (locação/compra)',
    categoria: 'Técnico',
    descricao:
      'Modelo de vistoria de imóvel para locação ou compra, com registro do estado, das instalações e das pendências.',
    campos: [
      {
        id: 1,
        rotulo: 'Endereço do imóvel',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 2,
        rotulo: 'Data da vistoria',
        tipo: 'Data e hora',
        obrigatorio: true,
      },
      {
        id: 3,
        rotulo: 'Tipo de imóvel',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Residencial', 'Comercial', 'Industrial', 'Rural'],
      },
      {
        id: 4,
        rotulo: 'Finalidade da vistoria',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Locação', 'Compra', 'Venda', 'Renovação de contrato', 'Manutenção predial'],
      },
      {
        id: 5,
        rotulo: 'Estado geral de conservação',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Ótimo', 'Bom', 'Regular', 'Precário', 'Inadequado ao uso'],
      },
      {
        id: 6,
        rotulo: 'Pintura e acabamento das áreas internas',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 7,
        rotulo: 'Instalações elétricas',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 8,
        rotulo: 'Instalações hidrossanitárias',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 9,
        rotulo: 'Área aproximada do imóvel (m²)',
        tipo: 'Número',
        obrigatorio: false,
      },
      {
        id: 10,
        rotulo: 'Quantidade de ambientes / cômodos',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 11,
        rotulo: 'Atende as condições combinadas?',
        tipo: 'Sim / não',
        obrigatorio: true,
      },
      {
        id: 12,
        rotulo: 'Pendências identificadas',
        tipo: 'Texto longo',
        obrigatorio: false,
      },
      {
        id: 13,
        rotulo: 'Conclusão',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 14,
        rotulo: 'Conclusão e parecer da vistoria',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
      {
        id: 15,
        rotulo: 'Observações',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 16,
        rotulo: 'Observações adicionais',
        tipo: 'Texto longo',
        obrigatorio: false,
      },
    ],
  },
  {
    id: 'infiltracao-umidade',
    nome: 'Laudo de infiltração e umidade',
    categoria: 'Técnico',
    descricao:
      'Laudo de infiltração e umidade com análise da origem, medições realizadas e recomendações de reparo.',
    campos: [
      {
        id: 1,
        rotulo: 'Endereço ou localização do imóvel',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 2,
        rotulo: 'Data da visita',
        tipo: 'Data e hora',
        obrigatorio: true,
      },
      {
        id: 3,
        rotulo: 'Ambiente afetado',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 4,
        rotulo: 'Tipo de ocorrência',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: [
          'Infiltração por cobertura',
          'Infiltração por tubulação',
          'Condensação',
          'Drenagem inadequada',
          'Infiltração por fachada',
        ],
      },
      {
        id: 5,
        rotulo: 'Origem provável',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
      {
        id: 6,
        rotulo: 'Extensão da área afetada',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 7,
        rotulo: 'Há mofo ou bolor?',
        tipo: 'Sim / não',
        obrigatorio: true,
      },
      {
        id: 8,
        rotulo: 'Umidade medida (%)',
        tipo: 'Número',
        obrigatorio: false,
      },
      {
        id: 9,
        rotulo: 'Método de medição',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 10,
        rotulo: 'Causa técnica identificada',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
      {
        id: 11,
        rotulo: 'Recomendações técnicas',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
      {
        id: 12,
        rotulo: 'Conclusão',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 13,
        rotulo: 'Conclusão do laudo',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
      {
        id: 14,
        rotulo: 'Recomendações complementares',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 15,
        rotulo: 'Recomendações de manutenção preventiva',
        tipo: 'Texto longo',
        obrigatorio: false,
      },
    ],
  },
  {
    id: 'manutencao-climatizacao',
    nome: 'Manutenção preventiva de climatização (HVAC)',
    categoria: 'Técnico',
    descricao:
      'Laudo de manutenção preventiva de climatização com checklist do atendimento, medições e peças trocadas.',
    campos: [
      {
        id: 1,
        rotulo: 'Identificação do equipamento',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 2,
        rotulo: 'Marca',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 3,
        rotulo: 'Modelo',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 4,
        rotulo: 'Número de série',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 5,
        rotulo: 'Capacidade (BTUs)',
        tipo: 'Número',
        obrigatorio: false,
      },
      {
        id: 6,
        rotulo: 'Local de instalação',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 7,
        rotulo: 'Data do atendimento',
        tipo: 'Data e hora',
        obrigatorio: true,
      },
      {
        id: 8,
        rotulo: 'Tipo de manutenção',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Preventiva', 'Corretiva', 'Preditiva', 'Higienização'],
      },
      {
        id: 9,
        rotulo: 'Limpeza de filtros, serpentina e turbina',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 10,
        rotulo: 'Troca de filtros realizada',
        tipo: 'Sim / não',
        obrigatorio: true,
      },
      {
        id: 11,
        rotulo: 'Verificação de gás / refrigeração',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 12,
        rotulo: 'Temperatura de insuflação (°C)',
        tipo: 'Número',
        obrigatorio: false,
      },
      {
        id: 13,
        rotulo: 'Pressões e correntes medidas',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 14,
        rotulo: 'Peças trocadas',
        tipo: 'Texto longo',
        obrigatorio: false,
      },
      {
        id: 15,
        rotulo: 'Próximo atendimento',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 16,
        rotulo: 'Data recomendada para o próximo atendimento',
        tipo: 'Data e hora',
        obrigatorio: false,
      },
      {
        id: 17,
        rotulo: 'Parecer técnico',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 18,
        rotulo: 'Parecer técnico sobre o estado do equipamento',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
    ],
  },
  {
    id: 'inspecao-eletrica',
    nome: 'Inspeção elétrica predial',
    categoria: 'Técnico',
    descricao:
      'Inspeção elétrica predial com verificação de quadros, aterramento, dispositivos diferenciais e conformidade normativa.',
    campos: [
      {
        id: 1,
        rotulo: 'Endereço da instalação',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 2,
        rotulo: 'Data da inspeção',
        tipo: 'Data e hora',
        obrigatorio: true,
      },
      {
        id: 3,
        rotulo: 'Quadro / circuito inspecionado',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 4,
        rotulo: 'Tensão nominal',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['127 V', '220 V', '380 V'],
      },
      {
        id: 5,
        rotulo: 'Estado dos disjuntores',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 6,
        rotulo: 'Sistema de aterramento',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 7,
        rotulo: 'Dispositivo diferencial (DR / DDR)',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 8,
        rotulo: 'Emendas e conexões',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 9,
        rotulo: 'Cargas instaladas e demanda estimada',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 10,
        rotulo: 'Condição geral da fiação e das canaletas',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 11,
        rotulo: 'Há sinal de aquecimento ou sobrecarga?',
        tipo: 'Sim / não',
        obrigatorio: true,
      },
      {
        id: 12,
        rotulo: 'Não conformidades identificadas',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
      {
        id: 13,
        rotulo: 'Em conformidade com a NBR 5410?',
        tipo: 'Sim / não',
        obrigatorio: true,
      },
      {
        id: 14,
        rotulo: 'Recomendações',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 15,
        rotulo: 'Recomendações de correção e adequação',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
      {
        id: 16,
        rotulo: 'Conclusão',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 17,
        rotulo: 'Conclusão e parecer da inspeção',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
    ],
  },
  {
    id: 'avaliacao-veiculo',
    nome: 'Laudo de avaliação de veículo usado',
    categoria: 'Técnico',
    descricao:
      'Avaliação de veículo usado com registro de estado geral, itens de segurança, histórico de sinistro e valor de referência.',
    campos: [
      {
        id: 1,
        rotulo: 'Placa do veículo',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 2,
        rotulo: 'Data da avaliação',
        tipo: 'Data e hora',
        obrigatorio: true,
      },
      {
        id: 3,
        rotulo: 'Marca',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 4,
        rotulo: 'Modelo',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 5,
        rotulo: 'Ano de fabricação',
        tipo: 'Número',
        obrigatorio: true,
      },
      {
        id: 6,
        rotulo: 'Número de chassi',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 7,
        rotulo: 'Quilometragem',
        tipo: 'Número',
        obrigatorio: true,
      },
      {
        id: 8,
        rotulo: 'Avaliação do veículo',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 9,
        rotulo: 'Estado geral do veículo',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Excelente', 'Bom', 'Regular', 'Ruim', 'Necessita revisão'],
      },
      {
        id: 10,
        rotulo: 'Estado dos pneus',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 11,
        rotulo: 'Estado da lataria',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 12,
        rotulo: 'Pintura',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 13,
        rotulo: 'Acabamento e estado interno',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 14,
        rotulo: 'Itens de segurança e equipamentos',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 15,
        rotulo: 'Houve sinistro?',
        tipo: 'Sim / não',
        obrigatorio: true,
      },
      {
        id: 16,
        rotulo: 'Valor de referência (R$)',
        tipo: 'Número',
        obrigatorio: true,
      },
      {
        id: 17,
        rotulo: 'Conclusão',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 18,
        rotulo: 'Conclusão e parecer de avaliação',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
    ],
  },
  {
    id: 'entrega-obra-servico',
    nome: 'Entrega de obra/serviço',
    categoria: 'Técnico',
    descricao:
      'Laudo de entrega de obra ou serviço com registro de materiais, acabamento, pendências, garantia e aceite.',
    campos: [
      {
        id: 1,
        rotulo: 'Identificação da obra',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 2,
        rotulo: 'Número do contrato',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 3,
        rotulo: 'Data de conclusão dos serviços',
        tipo: 'Data e hora',
        obrigatorio: true,
      },
      {
        id: 4,
        rotulo: 'Responsável técnico',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 5,
        rotulo: 'Registro profissional (CREA / CAU)',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 6,
        rotulo: 'Área executada',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 7,
        rotulo: 'Materiais aplicados',
        tipo: 'Texto longo',
        obrigatorio: true,
      },
      {
        id: 8,
        rotulo: 'Acabamento',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 9,
        rotulo: 'Instalações testadas',
        tipo: 'Texto curto',
        obrigatorio: false,
      },
      {
        id: 10,
        rotulo: 'Limpeza final realizada',
        tipo: 'Sim / não',
        obrigatorio: true,
      },
      {
        id: 11,
        rotulo: 'Itens pendentes',
        tipo: 'Texto longo',
        obrigatorio: false,
      },
      {
        id: 12,
        rotulo: 'Prazo de garantia',
        tipo: 'Texto curto',
        obrigatorio: true,
      },
      {
        id: 13,
        rotulo: 'Aceite do cliente',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 14,
        rotulo: 'Registro do aceite',
        tipo: 'Seleção',
        obrigatorio: true,
        opcoes: ['Aceito integralmente', 'Aceito com ressalvas', 'Não aceito', 'Aguardando aceite'],
      },
      {
        id: 15,
        rotulo: 'Observações',
        tipo: 'secao',
        obrigatorio: false,
      },
      {
        id: 16,
        rotulo: 'Observações da entrega',
        tipo: 'Texto longo',
        obrigatorio: false,
      },
    ],
  },
]
