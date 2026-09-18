import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  WidthType,
  TextRun,
} from "docx";
import type { Quote } from "../domain/quote.ts";
import { quoteTotals, validUntil } from "../domain/quote.ts";
import { money } from "../domain/money.ts";
export function csvCell(value: string | number) {
  let text = String(value);
  if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
export function quoteCsv(quote: Quote) {
  const rows: (string | number)[][] = [
    [
      "Наименование",
      "Количество",
      "Ед.",
      "Каталог",
      "Цена, руб.",
      "Сумма, руб.",
      "Статус",
    ],
  ];
  for (const line of quote.lines)
    rows.push([
      line.name,
      line.quantityMilli / 1000,
      line.unit,
      line.product?.name ?? "",
      line.product ? line.product.priceKopecks / 100 : "",
      line.totalKopecks !== undefined ? line.totalKopecks / 100 : "",
      line.reason,
    ]);
  const sums = quoteTotals(quote);
  rows.push([
    "Итого по оценённым позициям",
    "",
    "",
    "",
    "",
    sums.total / 100,
    sums.unresolved ? "Не оценено: " + sums.unresolved : "",
  ]);
  rows.push(
    ["Доставка, руб.", sums.delivery / 100],
    ["Срок поставки, дней", quote.leadTimeDays],
    ["Действительно до", validUntil(quote)],
    ["Скидка, руб.", sums.discount / 100],
    ["Налог, руб.", sums.vat / 100],
  );
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n");
}
export async function quoteDocx(quote: Quote) {
  const sums = quoteTotals(quote);
  const headers = ["Позиция", "Кол-во", "Ед.", "Цена, ₽", "Сумма, ₽"];
  const tableRows = [
    headers,
    ...quote.lines.map((line) => [
      line.name,
      String(line.quantityMilli / 1000),
      line.unit === "set" ? "компл" : "шт",
      line.product ? money(line.product.priceKopecks) : "Уточнить",
      line.totalKopecks !== undefined ? money(line.totalKopecks) : "—",
    ]),
  ];
  const doc = new Document({
    creator: "ConstructionEquipmentSelectionService",
    title: quote.name,
    sections: [
      {
        children: [
          new Paragraph({
            text: "Коммерческое предложение",
            heading: "Heading1",
          }),
          new Paragraph({ text: quote.name, heading: "Heading2" }),
          new Paragraph(
            "Дата: " +
              new Date(quote.createdAt).toLocaleDateString("ru-RU") +
              " · Версия каталога: " +
              quote.catalogVersion,
          ),
          ...(sums.unresolved
            ? [
                new Paragraph({
                  children: [
                    new TextRun({
                      text:
                        "ЧЕРНОВИК: " +
                        sums.unresolved +
                        " позиций требуют уточнения. Они не включены в итог.",
                      bold: true,
                      color: "9C3F10",
                    }),
                  ],
                }),
              ]
            : []),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows.map(
              (row, index) =>
                new TableRow({
                  tableHeader: index === 0,
                  children: row.map(
                    (text) =>
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({ text, bold: index === 0 }),
                            ],
                          }),
                        ],
                      }),
                  ),
                }),
            ),
          }),
          new Paragraph("Сумма: " + money(sums.subtotal)),
          new Paragraph("Скидка: " + money(sums.discount)),
          new Paragraph("Доставка: " + money(sums.delivery)),
          new Paragraph(
            "Срок поставки: " +
              quote.leadTimeDays +
              " дней. Действительно до: " +
              validUntil(quote),
          ),
          new Paragraph(
            "Налог (" + quote.vatBps / 100 + "%): " + money(sums.vat),
          ),
          new Paragraph({
            text: "Итого: " + money(sums.total),
            heading: "Heading2",
          }),
          new Paragraph(
            "Цены взяты из выбранной версии каталога. Неоценённые позиции:",
          ),
          ...quote.lines
            .filter((line) => !line.product)
            .map((line) => new Paragraph(line.name + " — " + line.reason)),
          new Paragraph(
            "Демонстрационные цены не являются предложением поставщика. Сроки и доставка указаны в условиях данного КП.",
          ),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
