# Análise de Feedbacks Bancários com Ciência de Dados e CX

Projeto de portfólio que transforma comentários de clientes sobre **Pix, cartão de crédito e conta corrente/app** em informações executivas para priorização de Produto e Atendimento.

> **Aviso importante:** todos os dados incluídos neste repositório são **fictícios e simulados**. O projeto demonstra uma metodologia e não representa clientes, indicadores ou problemas de uma instituição financeira real.

![Prévia do dashboard](docs/dashboard_preview.png)

## Objetivo

Classificar feedbacks por tema central, sentimento e urgência; identificar padrões de reclamações e elogios; preservar evidências textuais anonimizadas; e converter os achados em ações práticas para o backlog do próximo trimestre.

## Entregas

- Base simulada com 60 feedbacks.
- Classificação auditável por regras e palavras-chave.
- Mascaramento preventivo de CPF, conta/agência e valores.
- Relatório executivo com evidências textuais.
- Planilha Excel com dashboard, base classificada, insights e metodologia.
- Top 3 prioridades calculado pela combinação de urgência textual e frequência.

## Estrutura do projeto

```text
analise-cx-bancario/
├── data/
│   └── feedbacks_simulados.csv
├── docs/
│   └── dashboard_preview.png
├── outputs/
│   ├── analise.json
│   ├── analise_cx_bancario.xlsx
│   ├── feedbacks_classificados.csv
│   └── relatorio_executivo.md
├── src/
│   └── analisar_feedbacks.py
├── .gitignore
├── LICENSE
├── README.md
├── build_workbook.mjs
└── requirements.txt
```

## Campos analisados

| Campo | Descrição |
|---|---|
| Data do feedback | Data de registro do comentário |
| Canal de origem | App, Redes Sociais ou SAC |
| Produto relacionado | Pix, Cartão ou Conta Corrente |
| Nota de satisfação | Escala de 1 a 5 |
| Texto descritivo | Relato livre do cliente |

O processamento acrescenta `Tema Central`, `Sentimento` e `Urgência de Resolução`.

## Como executar

Requisito: Python 3.11 ou superior.

```bash
python src/analisar_feedbacks.py
```

O script usa somente a biblioteca padrão do Python e gera:

- `outputs/feedbacks_classificados.csv`
- `outputs/analise.json`
- `outputs/relatorio_executivo.md`

A planilha pronta está disponível em `outputs/analise_cx_bancario.xlsx`.

## Metodologia

1. Leitura e validação dos campos obrigatórios.
2. Mascaramento de padrões sensíveis, caso existam.
3. Classificação temática pela primeira regra textual compatível.
4. Classificação de sentimento combinando nota e termos do comentário.
5. Classificação de urgência apenas quando há evidência textual explícita.
6. Consolidação por tema, produto e gravidade.
7. Seleção de comentários representativos como evidência.
8. Priorização sem inferir causa raiz técnica.

As regras estão documentadas diretamente em `src/analisar_feedbacks.py`, permitindo auditoria e ajustes.

## Resultado da demonstração

Na base simulada, o Top 3 de prioridades foi:

1. Instabilidade ou atraso do Pix.
2. Segurança e contestação de transações.
3. Acesso e autenticação no aplicativo.

Essas prioridades são válidas **somente para o conjunto fictício incluído no projeto**.

## Como usar uma base real

Substitua o conteúdo de `data/feedbacks_simulados.csv`, preservando os mesmos cabeçalhos. Antes do processamento, confirme a autorização de uso, minimize dados pessoais e revise os resultados classificados por uma pessoa responsável.

## Limitações

- Regras por palavras-chave não capturam toda a ambiguidade da linguagem natural.
- Comentários não comprovam causas técnicas; mostram sintomas e percepções.
- A amostra simulada não permite extrapolação estatística.
- Decisões de alto impacto exigem validação com telemetria, logs, operações e pesquisa adicional.

## Tecnologias

- Python
- CSV e JSON
- Excel
- Análise de sentimento baseada em regras
- Customer Experience (CX)
- Priorização de Produto

## Autor

Carlos — projeto de portfólio em Ciência de Dados, Experiência do Cliente e produtos digitais.
