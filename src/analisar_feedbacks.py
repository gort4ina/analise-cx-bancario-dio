"""Análise demonstrativa de feedbacks bancários.

O projeto usa apenas regras explícitas e auditáveis. A base incluída no
repositório é inteiramente simulada e não representa clientes reais.
"""

from __future__ import annotations

import csv
import json
import re
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data" / "feedbacks_simulados.csv"
OUTPUT_DIR = ROOT / "outputs"
CLASSIFIED = OUTPUT_DIR / "feedbacks_classificados.csv"
ANALYSIS_JSON = OUTPUT_DIR / "analise.json"
REPORT = OUTPUT_DIR / "relatorio_executivo.md"


THEME_RULES = [
    ("Segurança e contestação", ("não reconheço", "compra suspeita", "possível golpe", "contest")),
    ("Instabilidade ou atraso do Pix", ("pix ficou", "pix está indisponível", "instabilidade do pix", "operação ficou pendente", "destinatário não recebeu", "tentei fazer o pix", "pix agendado", "agendado sumiu")),
    ("Comprovante do Pix", ("comprovante",)),
    ("Chaves e limites do Pix", ("chave", "limite noturno")),
    ("Compra recusada", ("compra foi recusada", "cartão foi recusado")),
    ("Cobranças e fatura", ("cobrança", "fatura", "anuidade")),
    ("Limite do cartão", ("limite",)),
    ("Cartão virtual, bloqueio e alertas", ("cartão virtual", "bloquear", "bloqueei", "desbloque", "aviso da compra", "notificação de vencimento")),
    ("Acesso e autenticação", ("biometria", "reconhecimento facial", "código de acesso", "acessar a conta", "entrar com")),
    ("Falhas e desempenho do app", ("encerra sozinho", "tela branca", "fecha quando", "muito lento", "pede atualização", "tela carrega")),
    ("Navegação e clareza no app", ("localizar", "organização da tela", "fácil de entender", "atalhos", "busca do aplicativo", "navegação está limpa", "segunda via", "atualizar meus dados")),
    ("Atendimento e resolução", ("atendimento", "atendente", "robô", "ligação caiu", "chat encerrou", "orientação diferente")),
    ("Notificações e acompanhamento", ("notificações chegam atrasadas", "movimentação em tempo real")),
]

POSITIVE_TERMS = (
    "foi rápido", "foi simples", "funcionou de primeira", "gostei", "com facilidade",
    "melhorou", "rapidamente", "fácil", "com clareza", "em segundos", "me ajudou",
    "sem dificuldade", "com objetividade", "consigo resolver",
)
NEGATIVE_TERMS = (
    "não consigo", "não reconheço", "recusado", "indisponível", "erro", "demorou",
    "atrasad", "cobrança duplicada", "duas cobranças", "sem previsão", "sem saber",
    "não encontrei", "não explicou", "não informaram", "tela branca", "encerra sozinho",
    "fica escondido", "não abre", "repete", "muito tempo", "muito lento", "bloqueado",
    "possível golpe", "não responde", "diminuiu", "reapareceu", "parou de funcionar",
)
HIGH_URGENCY_TERMS = (
    "não reconheço", "compra suspeita", "possível golpe", "valor saiu", "valor foi debitado",
    "destinatário não recebeu", "fora da conta", "não consigo acessar", "pix está indisponível",
    "cobrança duplicada", "duas cobranças", "reapareceu", "sem previsão",
)
MEDIUM_URGENCY_TERMS = (
    "recusado", "limite", "fatura", "comprovante", "lento", "fecha", "encerra",
    "biometria", "código de acesso", "notificações", "agendado",
)


def normalize(text: str) -> str:
    return text.casefold().strip()


def mask_sensitive(text: str) -> str:
    """Mascara padrões comuns, caso sejam adicionados a uma base futura."""
    text = re.sub(r"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b", "[CPF MASCARADO]", text)
    text = re.sub(r"\b(?:conta|ag[eê]ncia)\s*[:#-]?\s*\d[\d.-]{2,}\b", "[DADO BANCÁRIO MASCARADO]", text, flags=re.I)
    text = re.sub(r"\b(?:R\$\s*)?\d{1,3}(?:\.\d{3})*,\d{2}\b", "[VALOR MASCARADO]", text)
    return text


def classify_theme(text: str) -> str:
    lowered = normalize(text)
    for theme, terms in THEME_RULES:
        if any(term in lowered for term in terms):
            return theme
    return "Outros / causa não determinada"


def classify_sentiment(text: str, score: int) -> str:
    lowered = normalize(text)
    positive = any(term in lowered for term in POSITIVE_TERMS)
    negative = any(term in lowered for term in NEGATIVE_TERMS)
    if score >= 4 and not negative:
        return "Positivo"
    if score <= 2 or negative:
        return "Negativo"
    if positive and score >= 3:
        return "Positivo"
    return "Neutro"


def classify_urgency(text: str, sentiment: str) -> str:
    lowered = normalize(text)
    if sentiment == "Negativo" and any(term in lowered for term in HIGH_URGENCY_TERMS):
        return "Alta"
    if sentiment == "Negativo" and any(term in lowered for term in MEDIUM_URGENCY_TERMS):
        return "Média"
    return "Baixa"


def action_for(theme: str) -> str:
    actions = {
        "Instabilidade ou atraso do Pix": "Produto: exibir status, prazo e orientação acionável para transações pendentes. Atendimento: roteiro único para rastreio e prazo de retorno.",
        "Segurança e contestação": "Produto: destacar bloqueio e contestação no app. Atendimento: priorizar suspeita de fraude e explicar etapas e prazos.",
        "Cobranças e fatura": "Produto: tornar cobranças, taxas e contestação mais visíveis. Atendimento: padronizar respostas e acompanhamento até o desfecho.",
        "Acesso e autenticação": "Produto: oferecer recuperação de acesso e alternativa à biometria. Atendimento: roteiro específico para desbloqueio e falhas pós-atualização.",
        "Falhas e desempenho do app": "Produto: corrigir encerramentos, tela branca e lentidão nos fluxos citados. Atendimento: registrar versão, aparelho e etapa da falha.",
        "Atendimento e resolução": "Produto: preservar contexto ao transferir do bot para humano. Atendimento: reduzir repetição e adotar confirmação explícita da resolução.",
        "Comprovante do Pix": "Produto: corrigir abertura e compartilhamento do comprovante. Atendimento: disponibilizar caminho alternativo para emissão.",
        "Compra recusada": "Produto: apresentar motivo compreensível e próximos passos. Atendimento: consultar status e evitar respostas genéricas.",
        "Limite do cartão": "Produto: esclarecer prazo de recomposição e alterações de limite. Atendimento: informar regra aplicável ao caso sem prometer causa não confirmada.",
        "Navegação e clareza no app": "Produto: melhorar busca, atalhos e rotulagem das opções citadas. Atendimento: orientar por passos curtos e atualizados.",
        "Cartão virtual, bloqueio e alertas": "Produto: preservar e destacar os fluxos elogiados de autonomia e segurança. Atendimento: incentivar o autosserviço quando adequado.",
        "Chaves e limites do Pix": "Produto: manter confirmações claras e revisar mensagens contraditórias. Atendimento: roteiro de cadastro e alteração de limites.",
        "Notificações e acompanhamento": "Produto: revisar atraso de alertas e indicar horário da última atualização. Atendimento: explicar canais alternativos de consulta.",
        "Outros / causa não determinada": "Produto e Atendimento: coletar mais contexto antes de priorizar; os comentários atuais não determinam uma causa comum.",
    }
    return actions[theme]


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    rows: list[dict[str, object]] = []

    with INPUT.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source, delimiter=";")
        for index, item in enumerate(reader, start=1):
            score = int(item["Nota de satisfação"])
            masked = mask_sensitive(item["Texto descritivo do cliente"])
            theme = classify_theme(masked)
            sentiment = classify_sentiment(masked, score)
            urgency = classify_urgency(masked, sentiment)
            rows.append(
                {
                    "ID": f"FB-{index:03d}",
                    "Data do feedback": item["Data do feedback"],
                    "Canal de origem": item["Canal de origem"],
                    "Produto relacionado": item["Produto relacionado"],
                    "Nota de satisfação": score,
                    "Texto descritivo do cliente": masked,
                    "Tema Central": theme,
                    "Sentimento": sentiment,
                    "Urgência de Resolução": urgency,
                }
            )

    fields = list(rows[0].keys())
    with CLASSIFIED.open("w", encoding="utf-8-sig", newline="") as target:
        writer = csv.DictWriter(target, fieldnames=fields, delimiter=";")
        writer.writeheader()
        writer.writerows(rows)

    sentiment_counts = Counter(str(row["Sentimento"]) for row in rows)
    urgency_counts = Counter(str(row["Urgência de Resolução"]) for row in rows)
    product_counts = Counter(str(row["Produto relacionado"]) for row in rows)
    note_sum = sum(int(row["Nota de satisfação"]) for row in rows)

    by_theme: dict[str, list[dict[str, object]]] = defaultdict(list)
    for row in rows:
        by_theme[str(row["Tema Central"])].append(row)

    insights = []
    for theme, theme_rows in by_theme.items():
        dominant_sentiment = Counter(str(row["Sentimento"]) for row in theme_rows).most_common(1)[0][0]
        dominant_rows = [
            row for row in theme_rows if str(row["Sentimento"]) == dominant_sentiment
        ]
        representative = sorted(
            dominant_rows,
            key=lambda row: (
                {"Alta": 0, "Média": 1, "Baixa": 2}[str(row["Urgência de Resolução"])],
                int(row["Nota de satisfação"])
                if dominant_sentiment != "Positivo"
                else -int(row["Nota de satisfação"]),
            ),
        )[0]
        max_urgency = min(
            (str(row["Urgência de Resolução"]) for row in dominant_rows),
            key=lambda level: {"Alta": 0, "Média": 1, "Baixa": 2}[level],
        )
        dominant_product = Counter(str(row["Produto relacionado"]) for row in theme_rows).most_common(1)[0][0]
        insights.append(
            {
                "Tema": theme,
                "Produto": dominant_product,
                "Sentimento": dominant_sentiment,
                "Nível de Urgência": max_urgency,
                "Quantidade": len(theme_rows),
                "Evidência": f"“{representative['Texto descritivo do cliente']}”",
                "Ação Sugerida": action_for(theme),
            }
        )

    urgency_rank = {"Alta": 3, "Média": 2, "Baixa": 1}
    priorities = sorted(
        insights,
        key=lambda item: (
            urgency_rank[str(item["Nível de Urgência"])],
            int(item["Quantidade"]),
            1 if item["Sentimento"] == "Negativo" else 0,
        ),
        reverse=True,
    )[:3]
    insights.sort(
        key=lambda item: (
            urgency_rank[str(item["Nível de Urgência"])],
            int(item["Quantidade"]),
        ),
        reverse=True,
    )
    complaints = sorted(
        (
            {
                "Tema": theme,
                "Quantidade": sum(
                    1 for row in theme_rows if row["Sentimento"] == "Negativo"
                ),
                "Evidência": next(
                    (
                        f"“{row['Texto descritivo do cliente']}”"
                        for row in theme_rows
                        if row["Sentimento"] == "Negativo"
                    ),
                    "",
                ),
            }
            for theme, theme_rows in by_theme.items()
        ),
        key=lambda item: int(item["Quantidade"]),
        reverse=True,
    )[:3]
    praises = sorted(
        (
            {
                "Tema": theme,
                "Quantidade": sum(
                    1 for row in theme_rows if row["Sentimento"] == "Positivo"
                ),
                "Evidência": next(
                    (
                        f"“{row['Texto descritivo do cliente']}”"
                        for row in theme_rows
                        if row["Sentimento"] == "Positivo"
                    ),
                    "",
                ),
            }
            for theme, theme_rows in by_theme.items()
        ),
        key=lambda item: int(item["Quantidade"]),
        reverse=True,
    )[:3]

    summary = {
        "metadados": {
            "base": "SIMULADA",
            "periodo_inicial": min(row["Data do feedback"] for row in rows),
            "periodo_final": max(row["Data do feedback"] for row in rows),
            "total_feedbacks": len(rows),
            "metodo": "Classificação determinística por regras e palavras-chave visíveis no código.",
        },
        "indicadores": {
            "nota_media": round(note_sum / len(rows), 2),
            "sentimentos": dict(sentiment_counts),
            "urgencias": dict(urgency_counts),
            "produtos": dict(product_counts),
        },
        "insights": insights,
        "prioridades": priorities,
        "reclamacoes_mais_frequentes": complaints,
        "elogios_mais_frequentes": praises,
    }
    ANALYSIS_JSON.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    negative = sentiment_counts.get("Negativo", 0)
    high = urgency_counts.get("Alta", 0)
    positive = sentiment_counts.get("Positivo", 0)
    report_lines = [
        "# Análise Executiva de Feedbacks Bancários",
        "",
        "> **Atenção:** esta análise utiliza exclusivamente uma base **simulada**, criada para demonstração. Não representa clientes nem resultados de uma instituição real.",
        "",
        "## Resumo Executivo",
        "",
        f"A base simulada contém {len(rows)} feedbacks, com nota média de {note_sum / len(rows):.2f}/5.",
        f"Foram classificados {negative} comentários negativos, {positive} positivos e {sentiment_counts.get('Neutro', 0)} neutros.",
        f"{high} registros receberam urgência alta por mencionarem risco, acesso bloqueado, débito sem conclusão ou cobrança contestada.",
        f"Os pontos positivos concentram-se em autonomia digital, confirmações claras e recursos de segurança.",
        "As prioridades abaixo refletem somente a frequência e a gravidade textual presentes nesta base simulada.",
        "",
        "## Padrões Mais Frequentes",
        "",
        "### Reclamações",
        "",
    ]
    for item in complaints:
        report_lines.append(
            f"- **{item['Tema']} ({item['Quantidade']} registros negativos):** {item['Evidência']}"
        )
    report_lines.extend(["", "### Elogios", ""])
    for item in praises:
        report_lines.append(
            f"- **{item['Tema']} ({item['Quantidade']} registros positivos):** {item['Evidência']}"
        )
    report_lines.extend(
        [
        "",
        "## Tabela de Insights",
        "",
        "| Tema | Produto | Sentimento | Nível de Urgência | Evidência | Ação Sugerida |",
        "|---|---|---|---|---|---|",
        ]
    )
    for item in insights:
        evidence = str(item["Evidência"]).replace("|", "\\|")
        action = str(item["Ação Sugerida"]).replace("|", "\\|")
        report_lines.append(
            f"| {item['Tema']} | {item['Produto']} | {item['Sentimento']} | "
            f"{item['Nível de Urgência']} | {evidence} | {action} |"
        )
    report_lines.extend(["", "## Top 3 Prioridades de Negócio", ""])
    for position, item in enumerate(priorities, start=1):
        report_lines.append(
            f"{position}. **{item['Tema']} ({item['Produto']})** — "
            f"{item['Quantidade']} registros; urgência {str(item['Nível de Urgência']).lower()}. "
            f"{item['Ação Sugerida']}"
        )
    report_lines.extend(
        [
            "",
            "## Limitações",
            "",
            "- Os dados são simulados e não permitem concluir a saúde real de nenhum banco.",
            "- As causas técnicas não foram inferidas: os textos registram sintomas e percepções, não diagnósticos de sistemas.",
            "- A classificação é baseada em regras transparentes; comentários ambíguos devem ser revisados por uma pessoa.",
            "- O volume da amostra não foi usado para extrapolar resultados para uma população maior.",
        ]
    )
    REPORT.write_text("\n".join(report_lines) + "\n", encoding="utf-8")

    print(f"Processados: {len(rows)} feedbacks")
    print(f"Classificados: {CLASSIFIED}")
    print(f"Relatório: {REPORT}")


if __name__ == "__main__":
    main()
