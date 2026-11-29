import type { StoredFile } from "./store.ts";

// Which extractor a stored file needs. Kept apart from extract.ts (which pulls in unpdf) so the
// "Mis apuntes" page can filter files without bundling the PDF parser.

/** Extension of the last path segment, with the dot ("" if none), like node:path's extname. */
export function extname(path: string): string {
  const base = path.slice(path.lastIndexOf("/") + 1);
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot) : "";
}

export type FileKind = "pdf" | "pptx" | "docx" | "xlsx" | "text" | "other";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Plain text and code: every text and code type the extension downloads (extension/src/readable.ts
 * READABLE_EXT, "text" and "code"), so a stored file is never unreadable for the AI (SPEC 3.2).
 */
const TEXT_EXT = new Set(
  [
    "txt", "md", "csv", "tsv", "json", "xml", "html", "htm", "tex", "bib", "log", "yaml", "yml",
    "c", "h", "cc", "cpp", "hpp", "cs", "java", "kt", "py", "ipynb", "js", "mjs", "ts", "sql", "r", "m",
    "sh", "bat", "ps1", "php", "rb", "go", "rs", "swift", "css", "scss", "asm", "s", "pl", "hs", "scala",
  ].map((e) => `.${e}`),
);

export function kindOf(f: Pick<StoredFile, "path" | "contentType">): FileKind {
  const ext = extname(f.path).toLowerCase();
  if (ext === ".pdf" || f.contentType.includes("pdf")) return "pdf";
  if (ext === ".pptx") return "pptx";
  if (ext === ".docx") return "docx";
  // .xlsm is the same package with macros; binary .xls and OpenDocument .ods stay "other".
  if (ext === ".xlsx" || ext === ".xlsm" || f.contentType === XLSX_MIME) return "xlsx";
  if (TEXT_EXT.has(ext)) return "text";
  if (f.contentType.startsWith("text/")) return "text";
  return "other";
}
