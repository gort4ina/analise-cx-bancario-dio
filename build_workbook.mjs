import fs from "node:fs/promises";
import path from "node:path";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const root = path.resolve(".");
const outputDir = path.join(root, "outputs");
const previewDir = path.join(outputDir, "previews");
await fs.mkdir(outputDir, { recursive: true });
await fs.mkdir(previewDir, { recursive: true });
await fs.mkdir(path.join(root, "docs"), { recursive: true });

function parseSemicolonCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"' && quoted && next === '"') {
      field += '"';
      i += 1;
    } else if (ch === '"') {
      quoted = !quoted;
    } else if (ch === ";" && !quoted) {
      row.push(field);
      field = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && next === "\n") i += 1;
      row.push(field);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const csvText = await fs.readFile(
  path.join(outputDir, "feedbacks_classificados.csv"),
  "utf8",
);
const parsed = parseSemicolonCsv(csvText.replace(/^\uFEFF/, ""));
const headers = parsed[0];
const dataRows = parsed.slice(1).map((row) => [
  row[0],
  new Date(`${row[1]}T12:00:00`),
  row[2],
  row[3],
  Number(row[4]),
  row[5],
  row[6],
  row[7],
  row[8],
]);
const analysis = JSON.parse(
  await fs.readFile(path.join(outputDir, "analise.json"), "utf8"),
);

const workbook = Workbook.create();
const dashboard = workbook.worksheets.add("Dashboard");
const feedbacks = workbook.worksheets.add("Feedbacks Classificados");
const insightsSheet = workbook.worksheets.add("Insights");
const method = workbook.worksheets.add("Metodologia");
workbook.comments.setSelf({ displayName: "Carlos" });

const colors = {
  navy: "#0B1F3A",
  blue: "#176B87",
  teal: "#00A6A6",
  paleTeal: "#DDF5F3",
  red: "#D1495B",
  paleRed: "#FCE8EB",
  gold: "#F4B942",
  paleGold: "#FFF4D6",
  green: "#2E8B57",
  paleGreen: "#E8F5EC",
  ink: "#1D2A36",
  muted: "#5D6B78",
  line: "#D9E2E8",
  light: "#F4F7F9",
  white: "#FFFFFF",
};

for (const sheet of [dashboard, feedbacks, insightsSheet, method]) {
  sheet.showGridLines = false;
}

// Dashboard
dashboard.getRange("A1:H2").merge();
dashboard.getRange("A1").values = [["Análise de Experiência do Cliente — Canais Bancários"]];
dashboard.getRange("A1:H2").format = {
  fill: colors.navy,
  font: { bold: true, color: colors.white, size: 20 },
  verticalAlignment: "center",
  horizontalAlignment: "left",
};
dashboard.getRange("A3:H3").merge();
dashboard.getRange("A3").values = [[
  "BASE SIMULADA • Demonstração metodológica; não representa clientes ou resultados de uma instituição real.",
]];
dashboard.getRange("A3:H3").format = {
  fill: colors.paleGold,
  font: { bold: true, color: "#7A5200", size: 10 },
  verticalAlignment: "center",
};

const cards = [
  ["A5:B5", "A6:B7", "Feedbacks analisados", "=COUNTA('Feedbacks Classificados'!$A$2:$A$61)", "#,##0", colors.blue],
  ["C5:D5", "C6:D7", "Nota média", "=AVERAGE('Feedbacks Classificados'!$E$2:$E$61)", "0.00", colors.teal],
  ["E5:F5", "E6:F7", "Sentimento negativo", "=COUNTIF('Feedbacks Classificados'!$H$2:$H$61,\"Negativo\")/COUNTA('Feedbacks Classificados'!$A$2:$A$61)", "0.0%", colors.red],
  ["G5:H5", "G6:H7", "Urgência alta", "=COUNTIF('Feedbacks Classificados'!$I$2:$I$61,\"Alta\")/COUNTA('Feedbacks Classificados'!$A$2:$A$61)", "0.0%", colors.gold],
];
for (const [labelRange, valueRange, label, formula, format, accent] of cards) {
  dashboard.getRange(labelRange).merge();
  dashboard.getRange(valueRange).merge();
  dashboard.getRange(labelRange.split(":")[0]).values = [[label]];
  dashboard.getRange(valueRange.split(":")[0]).formulas = [[formula]];
  dashboard.getRange(labelRange).format = {
    fill: accent,
    font: { bold: true, color: colors.white, size: 10 },
    horizontalAlignment: "center",
    verticalAlignment: "center",
  };
  dashboard.getRange(valueRange).format = {
    fill: colors.white,
    font: { bold: true, color: colors.ink, size: 20 },
    numberFormat: format,
    horizontalAlignment: "center",
    verticalAlignment: "center",
    borders: { preset: "outside", style: "thin", color: colors.line },
  };
}

dashboard.getRange("A9:H9").merge();
dashboard.getRange("A9").values = [["Resumo Executivo"]];
dashboard.getRange("A9:H9").format = {
  fill: colors.navy,
  font: { bold: true, color: colors.white, size: 12 },
  verticalAlignment: "center",
};
const summaryLines = [
  `A base simulada contém ${analysis.metadados.total_feedbacks} feedbacks, com nota média de ${analysis.indicadores.nota_media.toFixed(2)}/5.`,
  `Foram classificados ${analysis.indicadores.sentimentos.Negativo} comentários negativos, ${analysis.indicadores.sentimentos.Positivo} positivos e ${analysis.indicadores.sentimentos.Neutro} neutros.`,
  `${analysis.indicadores.urgencias.Alta} registros receberam urgência alta por menções a risco, acesso bloqueado, débito sem conclusão ou cobrança contestada.`,
  "Os pontos positivos concentram-se em autonomia digital, confirmações claras e recursos de segurança.",
  "As prioridades refletem somente frequência e gravidade textual presentes na amostra simulada.",
];
for (let i = 0; i < summaryLines.length; i += 1) {
  const row = 10 + i;
  dashboard.getRange(`A${row}:H${row}`).merge();
  dashboard.getRange(`A${row}`).values = [[summaryLines[i]]];
  dashboard.getRange(`A${row}:H${row}`).format = {
    fill: i % 2 === 0 ? colors.light : colors.white,
    font: { color: colors.ink, size: 10 },
    verticalAlignment: "center",
    wrapText: true,
  };
}

// Helper ranges for charts (formula-backed).
dashboard.getRange("J2:K2").values = [["Sentimento", "Quantidade"]];
dashboard.getRange("J3:J5").values = [["Negativo"], ["Positivo"], ["Neutro"]];
dashboard.getRange("K3").formulas = [["=COUNTIF('Feedbacks Classificados'!$H$2:$H$61,J3)"]];
dashboard.getRange("K3:K5").fillDown();
dashboard.getRange("J8:K8").values = [["Produto", "Feedbacks negativos"]];
dashboard.getRange("J9:J11").values = [["Pix"], ["Cartão"], ["Conta Corrente"]];
dashboard.getRange("K9").formulas = [["=COUNTIFS('Feedbacks Classificados'!$D$2:$D$61,J9,'Feedbacks Classificados'!$H$2:$H$61,\"Negativo\")"]];
dashboard.getRange("K9:K11").fillDown();
dashboard.getRange("J2:K5").format.borders = { preset: "all", style: "thin", color: colors.line };
dashboard.getRange("J8:K11").format.borders = { preset: "all", style: "thin", color: colors.line };

const sentimentChart = dashboard.charts.add("bar", dashboard.getRange("J2:K5"));
sentimentChart.title = "Distribuição de sentimento (quantidade)";
sentimentChart.hasLegend = false;
sentimentChart.yAxis = { numberFormatCode: "0" };
sentimentChart.setPosition("A17", "D31");
if (sentimentChart.series.items[0]) sentimentChart.series.items[0].fill = colors.red;

const productChart = dashboard.charts.add("bar", dashboard.getRange("J8:K11"));
productChart.title = "Feedbacks negativos por produto";
productChart.hasLegend = false;
productChart.yAxis = { numberFormatCode: "0" };
productChart.setPosition("E17", "H31");
if (productChart.series.items[0]) productChart.series.items[0].fill = colors.blue;

dashboard.getRange("A33:H33").merge();
dashboard.getRange("A33").values = [["Top 3 Prioridades de Negócio"]];
dashboard.getRange("A33:H33").format = {
  fill: colors.navy,
  font: { bold: true, color: colors.white, size: 12 },
};
dashboard.getRange("A34:H34").values = [[
  "#", "Tema", "Produto", "Urgência", "Volume", "Evidência", "Ação para Produto", "Ação para Atendimento",
]];
dashboard.getRange("A34:H34").format = {
  fill: colors.blue,
  font: { bold: true, color: colors.white, size: 9 },
  wrapText: true,
  horizontalAlignment: "center",
  verticalAlignment: "center",
};
const priorityRows = analysis.prioridades.map((item, index) => {
  const [productAction, serviceAction] = item["Ação Sugerida"].split(" Atendimento:");
  return [
    index + 1,
    item.Tema,
    item.Produto,
    item["Nível de Urgência"],
    item.Quantidade,
    item.Evidência,
    productAction.replace(/^Produto:\s*/, ""),
    serviceAction || "",
  ];
});
dashboard.getRange("A35:H37").values = priorityRows;
dashboard.getRange("A35:H37").format = {
  font: { color: colors.ink, size: 9 },
  wrapText: true,
  verticalAlignment: "top",
  borders: {
    insideHorizontal: { style: "thin", color: colors.line },
    bottom: { style: "thin", color: colors.line },
  },
};
dashboard.getRange("D35:D37").conditionalFormats.add("containsText", {
  text: "Alta",
  format: { fill: colors.paleRed, font: { bold: true, color: colors.red } },
});

dashboard.getRange("A39:H39").merge();
dashboard.getRange("A39").values = [["Padrões observados"]];
dashboard.getRange("A39:H39").format = {
  fill: colors.navy,
  font: { bold: true, color: colors.white, size: 12 },
};
dashboard.getRange("A40:D40").merge();
dashboard.getRange("E40:H40").merge();
dashboard.getRange("A40").values = [["Reclamações mais frequentes"]];
dashboard.getRange("E40").values = [["Elogios mais frequentes"]];
dashboard.getRange("A40:D40").format = {
  fill: colors.paleRed,
  font: { bold: true, color: colors.red },
};
dashboard.getRange("E40:H40").format = {
  fill: colors.paleGreen,
  font: { bold: true, color: colors.green },
};
for (let i = 0; i < 3; i += 1) {
  const row = 41 + i;
  const complaint = analysis.reclamacoes_mais_frequentes[i];
  const praise = analysis.elogios_mais_frequentes[i];
  dashboard.getRange(`A${row}:D${row}`).merge();
  dashboard.getRange(`E${row}:H${row}`).merge();
  dashboard.getRange(`A${row}`).values = [[
    `${i + 1}. ${complaint.Tema} (${complaint.Quantidade}) — ${complaint.Evidência}`,
  ]];
  dashboard.getRange(`E${row}`).values = [[
    `${i + 1}. ${praise.Tema} (${praise.Quantidade}) — ${praise.Evidência}`,
  ]];
  dashboard.getRange(`A${row}:H${row}`).format = {
    fill: i % 2 === 0 ? colors.light : colors.white,
    font: { color: colors.ink, size: 9 },
    wrapText: true,
    verticalAlignment: "top",
  };
}
dashboard.getRange("A45:H46").merge();
dashboard.getRange("A45").values = [[
  "Limitação decisória: os comentários registram sintomas e percepções, não causas técnicas. Qualquer causa estrutural deve ser validada por telemetria, logs e investigação operacional.",
]];
dashboard.getRange("A45:H46").format = {
  fill: colors.paleGold,
  font: { italic: true, color: "#6A4A00", size: 9 },
  wrapText: true,
  verticalAlignment: "center",
  borders: { preset: "outside", style: "thin", color: colors.gold },
};

dashboard.getRange("A1:H46").format.font.name = "Aptos";
dashboard.getRange("A:A").format.columnWidth = 5;
dashboard.getRange("B:B").format.columnWidth = 23;
dashboard.getRange("C:C").format.columnWidth = 15;
dashboard.getRange("D:D").format.columnWidth = 12;
dashboard.getRange("E:E").format.columnWidth = 10;
dashboard.getRange("F:F").format.columnWidth = 38;
dashboard.getRange("G:H").format.columnWidth = 28;
dashboard.getRange("1:2").format.rowHeight = 28;
dashboard.getRange("3:3").format.rowHeight = 24;
dashboard.getRange("5:7").format.rowHeight = 25;
dashboard.getRange("9:14").format.rowHeight = 23;
dashboard.getRange("33:34").format.rowHeight = 28;
dashboard.getRange("35:37").format.rowHeight = 74;
dashboard.getRange("39:40").format.rowHeight = 26;
dashboard.getRange("41:43").format.rowHeight = 58;
dashboard.getRange("45:46").format.rowHeight = 28;
dashboard.freezePanes.freezeRows(3);

// Classified feedbacks
feedbacks.getRange("A1:I1").values = [headers];
feedbacks.getRange(`A2:I${dataRows.length + 1}`).values = dataRows;
feedbacks.getRange("A1:I1").format = {
  fill: colors.navy,
  font: { bold: true, color: colors.white, size: 10 },
  wrapText: true,
  horizontalAlignment: "center",
  verticalAlignment: "center",
};
feedbacks.getRange(`A2:I${dataRows.length + 1}`).format = {
  font: { color: colors.ink, size: 9 },
  verticalAlignment: "top",
};
feedbacks.getRange(`B2:B${dataRows.length + 1}`).format.numberFormat = "yyyy-mm-dd";
feedbacks.getRange(`E2:E${dataRows.length + 1}`).format.numberFormat = "0";
feedbacks.getRange(`F2:G${dataRows.length + 1}`).format.wrapText = true;
feedbacks.getRange(`A1:I${dataRows.length + 1}`).format.borders = {
  insideHorizontal: { style: "thin", color: "#E8EDF1" },
  bottom: { style: "thin", color: colors.line },
};
feedbacks.getRange(`H2:H${dataRows.length + 1}`).conditionalFormats.add("containsText", {
  text: "Negativo",
  format: { fill: colors.paleRed, font: { color: colors.red } },
});
feedbacks.getRange(`H2:H${dataRows.length + 1}`).conditionalFormats.add("containsText", {
  text: "Positivo",
  format: { fill: colors.paleGreen, font: { color: colors.green } },
});
feedbacks.getRange(`I2:I${dataRows.length + 1}`).conditionalFormats.add("containsText", {
  text: "Alta",
  format: { fill: colors.paleRed, font: { bold: true, color: colors.red } },
});
feedbacks.getRange(`I2:I${dataRows.length + 1}`).conditionalFormats.add("containsText", {
  text: "Média",
  format: { fill: colors.paleGold, font: { color: "#7A5200" } },
});
feedbacks.getRange(`C2:C${dataRows.length + 1}`).dataValidation = {
  rule: { type: "list", values: ["App", "Redes Sociais", "SAC"] },
};
feedbacks.getRange(`D2:D${dataRows.length + 1}`).dataValidation = {
  rule: { type: "list", values: ["Pix", "Cartão", "Conta Corrente"] },
};
feedbacks.getRange(`E2:E${dataRows.length + 1}`).dataValidation = {
  rule: { type: "whole", operator: "between", formula1: 1, formula2: 5 },
};
feedbacks.getRange(`H2:H${dataRows.length + 1}`).dataValidation = {
  rule: { type: "list", values: ["Positivo", "Neutro", "Negativo"] },
};
feedbacks.getRange(`I2:I${dataRows.length + 1}`).dataValidation = {
  rule: { type: "list", values: ["Baixa", "Média", "Alta"] },
};
const feedbackTable = feedbacks.tables.add(`A1:I${dataRows.length + 1}`, true, "FeedbacksTable");
feedbackTable.style = "TableStyleMedium2";
feedbacks.getRange("A:A").format.columnWidth = 11;
feedbacks.getRange("B:B").format.columnWidth = 13;
feedbacks.getRange("C:C").format.columnWidth = 16;
feedbacks.getRange("D:D").format.columnWidth = 17;
feedbacks.getRange("E:E").format.columnWidth = 12;
feedbacks.getRange("F:F").format.columnWidth = 62;
feedbacks.getRange("G:G").format.columnWidth = 30;
feedbacks.getRange("H:I").format.columnWidth = 17;
feedbacks.getRange("1:1").format.rowHeight = 38;
feedbacks.getRange(`2:${dataRows.length + 1}`).format.rowHeight = 42;
feedbacks.freezePanes.freezeRows(1);
feedbacks.freezePanes.freezeColumns(2);

// Insights
insightsSheet.getRange("A1:G2").merge();
insightsSheet.getRange("A1").values = [["Tabela de Insights para Priorização"]];
insightsSheet.getRange("A1:G2").format = {
  fill: colors.navy,
  font: { bold: true, color: colors.white, size: 18 },
  verticalAlignment: "center",
};
insightsSheet.getRange("A3:G3").merge();
insightsSheet.getRange("A3").values = [[
  "Cada linha consolida somente o que aparece na base simulada; causas não explícitas não foram inferidas.",
]];
insightsSheet.getRange("A3:G3").format = {
  fill: colors.paleGold,
  font: { italic: true, color: "#6A4A00", size: 9 },
};
insightsSheet.getRange("A5:G5").values = [[
  "Tema", "Produto", "Sentimento", "Nível de Urgência", "Quantidade", "Evidência", "Ação Sugerida",
]];
const insightRows = analysis.insights.map((item) => [
  item.Tema,
  item.Produto,
  item.Sentimento,
  item["Nível de Urgência"],
  null,
  item.Evidência,
  item["Ação Sugerida"],
]);
insightsSheet.getRange(`A6:G${5 + insightRows.length}`).values = insightRows;
for (let i = 0; i < insightRows.length; i += 1) {
  const row = 6 + i;
  insightsSheet.getRange(`E${row}`).formulas = [[
    `=COUNTIF('Feedbacks Classificados'!$G$2:$G$61,A${row})`,
  ]];
}
insightsSheet.getRange("A5:G5").format = {
  fill: colors.blue,
  font: { bold: true, color: colors.white, size: 9 },
  wrapText: true,
  horizontalAlignment: "center",
  verticalAlignment: "center",
};
insightsSheet.getRange(`A6:G${5 + insightRows.length}`).format = {
  font: { color: colors.ink, size: 9 },
  wrapText: true,
  verticalAlignment: "top",
  borders: {
    insideHorizontal: { style: "thin", color: colors.line },
    bottom: { style: "thin", color: colors.line },
  },
};
insightsSheet.getRange(`C6:C${5 + insightRows.length}`).conditionalFormats.add("containsText", {
  text: "Negativo",
  format: { fill: colors.paleRed, font: { color: colors.red } },
});
insightsSheet.getRange(`C6:C${5 + insightRows.length}`).conditionalFormats.add("containsText", {
  text: "Positivo",
  format: { fill: colors.paleGreen, font: { color: colors.green } },
});
insightsSheet.getRange(`D6:D${5 + insightRows.length}`).conditionalFormats.add("containsText", {
  text: "Alta",
  format: { fill: colors.paleRed, font: { bold: true, color: colors.red } },
});
insightsSheet.getRange("A:A").format.columnWidth = 31;
insightsSheet.getRange("B:B").format.columnWidth = 17;
insightsSheet.getRange("C:D").format.columnWidth = 17;
insightsSheet.getRange("E:E").format.columnWidth = 12;
insightsSheet.getRange("F:F").format.columnWidth = 54;
insightsSheet.getRange("G:G").format.columnWidth = 68;
insightsSheet.getRange("1:2").format.rowHeight = 28;
insightsSheet.getRange("3:3").format.rowHeight = 25;
insightsSheet.getRange("5:5").format.rowHeight = 34;
insightsSheet.getRange(`6:${5 + insightRows.length}`).format.rowHeight = 72;
insightsSheet.freezePanes.freezeRows(5);

// Methodology
method.getRange("A1:F2").merge();
method.getRange("A1").values = [["Metodologia, Regras e Limitações"]];
method.getRange("A1:F2").format = {
  fill: colors.navy,
  font: { bold: true, color: colors.white, size: 18 },
  verticalAlignment: "center",
};
const methodRows = [
  ["Status da base", "SIMULADA", "Os registros foram criados para demonstrar o fluxo analítico e não representam clientes reais."],
  ["Período", `${analysis.metadados.periodo_inicial} a ${analysis.metadados.periodo_final}`, "Datas fazem parte do cenário fictício."],
  ["Sentimento", "Positivo / Neutro / Negativo", "Combinação transparente entre nota e termos presentes no comentário."],
  ["Urgência", "Baixa / Média / Alta", "Alta apenas quando o texto negativo menciona risco, acesso, débito sem conclusão ou contestação relevante."],
  ["Tema central", "Primeira regra compatível", "As palavras-chave e a ordem de aplicação estão visíveis em src/analisar_feedbacks.py."],
  ["Anonimização", "Expressões regulares", "CPF, conta/agência e valores monetários são substituídos por marcadores quando encontrados."],
  ["Causa raiz", "Não determinada", "Comentários descrevem sintomas. Logs, telemetria e investigação são necessários para confirmar causas."],
  ["Extrapolação", "Não realizada", "A amostra não foi usada para estimar a população de clientes."],
  ["Revisão humana", "Recomendada", "Comentários ambíguos e prioridades de alto impacto devem ser revisados antes de decisões definitivas."],
];
method.getRange("A4:C4").values = [["Item", "Regra", "Aplicação / Limitação"]];
method.getRange(`A5:C${4 + methodRows.length}`).values = methodRows;
method.getRange("A4:C4").format = {
  fill: colors.blue,
  font: { bold: true, color: colors.white },
};
method.getRange(`A5:C${4 + methodRows.length}`).format = {
  font: { color: colors.ink, size: 10 },
  wrapText: true,
  verticalAlignment: "top",
  borders: {
    insideHorizontal: { style: "thin", color: colors.line },
    bottom: { style: "thin", color: colors.line },
  },
};
method.getRange("A:A").format.columnWidth = 24;
method.getRange("B:B").format.columnWidth = 31;
method.getRange("C:C").format.columnWidth = 82;
method.getRange("1:2").format.rowHeight = 28;
method.getRange("4:4").format.rowHeight = 28;
method.getRange(`5:${4 + methodRows.length}`).format.rowHeight = 48;
method.freezePanes.freezeRows(4);

// Compact verification and previews.
const dashboardCheck = await workbook.inspect({
  kind: "table",
  range: "Dashboard!A1:H46",
  include: "values,formulas",
  tableMaxRows: 46,
  tableMaxCols: 8,
  maxChars: 12000,
});
console.log(dashboardCheck.ndjson);

const errors = await workbook.inspect({
  kind: "match",
  searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",
  options: { useRegex: true, maxResults: 100 },
  summary: "final formula error scan",
});
console.log(errors.ndjson);

for (const [sheetName, fileName] of [
  ["Dashboard", "dashboard.png"],
  ["Feedbacks Classificados", "feedbacks.png"],
  ["Insights", "insights.png"],
  ["Metodologia", "metodologia.png"],
]) {
  const preview = await workbook.render({
    sheetName,
    ...(sheetName === "Dashboard"
      ? { range: "A1:H46" }
      : { autoCrop: "all" }),
    scale: sheetName === "Dashboard" ? 1.2 : 0.8,
    format: "png",
  });
  const bytes = new Uint8Array(await preview.arrayBuffer());
  await fs.writeFile(path.join(previewDir, fileName), bytes);
  if (sheetName === "Dashboard") {
    await fs.writeFile(path.join(root, "docs", "dashboard_preview.png"), bytes);
  }
}

const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(path.join(outputDir, "analise_cx_bancario.xlsx"));
console.log(path.join(outputDir, "analise_cx_bancario.xlsx"));
