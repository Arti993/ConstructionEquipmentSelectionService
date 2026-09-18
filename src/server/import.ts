import * as XLSX from "xlsx";
import mammoth from "mammoth";
import {
  RowsSchema,
  RowSchema,
  parseText,
  unitOf,
  type EstimateRow,
} from "../domain/estimate.ts";
import { decimalUnits } from "../domain/money.ts";
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
function guardZip(buffer: Buffer) {
  if (buffer.readUInt32LE(0) !== 0x04034b50)
    throw new Error("Формат файла не соответствует расширению");
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--)
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0) throw new Error("Некорректный ZIP-контейнер");
  const count = buffer.readUInt16LE(end + 10),
    offset = buffer.readUInt32LE(end + 16);
  if (count > 5000 || offset >= buffer.length)
    throw new Error("Слишком сложный файл");
  let total = 0,
    pos = offset;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > buffer.length || buffer.readUInt32LE(pos) !== 0x02014b50)
      throw new Error("Некорректный ZIP-каталог");
    if (buffer.readUInt16LE(pos + 8) & 1)
      throw new Error("Зашифрованные файлы не поддерживаются");
    total += buffer.readUInt32LE(pos + 24);
    if (total > 50 * 1024 * 1024)
      throw new Error("Распакованный файл слишком большой");
    pos +=
      46 +
      buffer.readUInt16LE(pos + 28) +
      buffer.readUInt16LE(pos + 30) +
      buffer.readUInt16LE(pos + 32);
  }
}
function clean(s: string) {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}
function gridRows(grid: unknown[][]): EstimateRow[] {
  const rows: EstimateRow[] = [];
  let columns: { name: number; qty: number; unit: number } | undefined;
  for (const row of grid) {
    const cells = row.map((v) => String(v ?? "").trim());
    const name = cells.findIndex((v) =>
      /^(наименование|название|name|description)$/i.test(v),
    );
    const qty = cells.findIndex((v) =>
      /^(количество|кол-во|qty|quantity)$/i.test(v),
    );
    const unit = cells.findIndex((v) =>
      /^(ед\.?|ед\.?\s*изм\.?|единица|unit)$/i.test(v),
    );
    if (name >= 0 && qty >= 0 && unit >= 0) {
      columns = { name, qty, unit };
      continue;
    }
    if (!columns || !cells[columns.name]) continue;
    rows.push(
      RowSchema.parse({
        name: cells[columns.name],
        quantityMilli: decimalUnits(cells[columns.qty], 3),
        unit: unitOf(cells[columns.unit]),
      }),
    );
  }
  return rows;
}
export async function parseFile(
  name: string,
  buffer: Buffer,
): Promise<EstimateRow[]> {
  if (!buffer.length || buffer.length > MAX_FILE_BYTES)
    throw new Error("Размер файла должен быть от 1 байта до 8 МБ");
  const ext = name.split(".").at(-1)?.toLowerCase();
  if (["xlsx", "xlsm", "docx"].includes(ext ?? "")) guardZip(buffer);
  if (["txt", "csv", "tsv"].includes(ext ?? "")) {
    if (buffer.includes(0)) throw new Error("Ожидался текстовый файл UTF-8");
    return parseText(new TextDecoder("utf-8", { fatal: true }).decode(buffer));
  }
  if (["xlsx", "xlsm", "xls"].includes(ext ?? "")) {
    const book = XLSX.read(buffer, {
      type: "buffer",
      cellFormula: false,
      cellHTML: false,
    });
    return RowsSchema.parse(
      book.SheetNames.flatMap((sheet) =>
        gridRows(
          XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[sheet], {
            header: 1,
            defval: "",
            blankrows: false,
          }),
        ),
      ),
    );
  }
  if (ext === "docx") {
    const { value } = await mammoth.convertToHtml({ buffer });
    const grid = [...value.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(
      (match) =>
        [...match[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(
          (cell) => clean(cell[1]),
        ),
    );
    if (grid.length) return RowsSchema.parse(gridRows(grid));
    return parseText(clean(value.replace(/<\/p>/g, "\n")));
  }
  throw new Error("Поддерживаются TXT, CSV, TSV, XLSX, XLSM, XLS и DOCX");
}
