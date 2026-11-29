// LibreOffice files (OpenDocument .odt / .odp / .ods) and .ppsx: the AI reads their text (SPEC 3.2, 3.5).
import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { extractBytes, kindOf, odpText, odsText, odtText } from "../../shared/mcp/extract.ts";
import { uploadRefusal } from "../../extension/src/files/model.ts";

const ODF = "application/vnd.oasis.opendocument.";
const odf = (body: string) =>
  zipSync({
    mimetype: strToU8("application/vnd.oasis.opendocument.text"),
    "styles.xml": strToU8("<office:styles><text:p>no es texto del documento</text:p></office:styles>"),
    "content.xml": strToU8(`<?xml version="1.0"?><office:document-content><office:font-face-decls/><office:body>${body}</office:body></office:document-content>`),
  });

test("odf: kind by extension or type; .ppsx reads like .pptx; old binary formats stay unreadable", () => {
  assert.equal(kindOf({ path: "files/x/tema.odt", contentType: "application/octet-stream" }), "odt");
  assert.equal(kindOf({ path: "files/x/tema.ODP", contentType: "" }), "odp");
  assert.equal(kindOf({ path: "files/x/download", contentType: `${ODF}spreadsheet` }), "ods");
  assert.equal(kindOf({ path: "files/x/clase.ppsx", contentType: "application/octet-stream" }), "pptx");
  for (const f of ["a.doc", "a.ppt", "a.xls"]) assert.equal(kindOf({ path: `files/x/${f}`, contentType: "application/octet-stream" }), "other", f);
});

test("odt: headings and paragraphs in order, spans, spaces, tabs and entities", async () => {
  const bytes = odf(
    `<office:text><text:h text:outline-level="1">Tema 1: La fotosíntesis</text:h>` +
      `<text:p text:style-name="P1">Fase <text:span text:style-name="T1">luminosa</text:span>:<text:s text:c="2"/>agua &amp; luz</text:p>` +
      `<text:p/><text:p>a<text:tab/>b<text:line-break/>c &lt;d&gt;</text:p></office:text>`,
  );
  const expected = "Tema 1: La fotosíntesis\nFase luminosa:  agua & luz\na\tb\nc <d>";
  assert.equal(odtText(bytes), expected);
  assert.equal(await extractBytes("odt", bytes), expected);
});

test("odp: one block per slide, speaker notes after [notes]", () => {
  const bytes = odf(
    `<office:presentation>` +
      `<draw:page draw:name="p1"><draw:frame><draw:text-box><text:p>Introducción</text:p><text:p>Objetivos</text:p></draw:text-box></draw:frame>` +
      `<presentation:notes><draw:frame><draw:text-box><text:p>Decir hola</text:p></draw:text-box></draw:frame></presentation:notes></draw:page>` +
      `<draw:page draw:name="p2"><draw:frame><draw:text-box><text:p>Conclusiones</text:p></draw:text-box></draw:frame></draw:page>` +
      `</office:presentation>`,
  );
  assert.equal(odpText(bytes), "--- slide 1 ---\nIntroducción\nObjetivos\n[notes] Decir hola\n\n--- slide 2 ---\nConclusiones");
});

test("ods: sheets, rows, repeated and empty cells, like xlsx", () => {
  const cell = (t: string, attrs = "") => `<table:table-cell${attrs}><text:p>${t}</text:p></table:table-cell>`;
  const bytes = odf(
    `<office:spreadsheet>` +
      `<table:table table:name="Calendario"><table:table-column table:number-columns-repeated="3"/>` +
      `<table:table-row>${cell("Asignatura")}${cell("Fecha")}</table:table-row>` +
      `<table:table-row>${cell("Física")}<table:table-cell table:number-columns-repeated="2"/>${cell("12/01", ' office:value-type="date"')}<table:table-cell table:number-columns-repeated="16000"/></table:table-row>` +
      `<table:table-row table:number-rows-repeated="1000"><table:table-cell table:number-columns-repeated="1024"/></table:table-row>` +
      `<table:table-row>${cell("x", ' table:number-columns-repeated="2"')}</table:table-row>` +
      `</table:table>` +
      `<table:table table:name="Vacía"><table:table-row><table:table-cell/></table:table-row></table:table>` +
      `<table:table table:name="A &amp; B"><table:table-row>${cell("1")}</table:table-row></table:table>` +
      `</office:spreadsheet>`,
  );
  assert.equal(odsText(bytes), "--- sheet Calendario ---\nAsignatura | Fecha\nFísica |  |  | 12/01\nx | x\n\n--- sheet A & B ---\n1");
});

test("odf: damaged files give what they can and never throw", () => {
  assert.equal(odtText(new Uint8Array([1, 2, 3])), "");
  assert.equal(odsText(zipSync({ "content.xml": strToU8("<office:body><table:table><table:table-row><table:table-cell><text:p>roto") })), "--- sheet Hoja 1 ---\nroto");
  assert.equal(odpText(zipSync({ "other.xml": strToU8("<x/>") })), "");
  // Thousands of unclosed tags: linear, not stuck.
  const started = Date.now();
  odtText(zipSync({ "content.xml": strToU8(`<office:body>${"<text:p a".repeat(200_000)}`) }));
  assert.ok(Date.now() - started < 2000);
});

test("«Añadir archivo» accepts LibreOffice sheets; the old .xls still asks for .xlsx", () => {
  assert.equal(uploadRefusal({ name: "calendario.ods", size: 1000 }, 40), null);
  assert.equal(uploadRefusal({ name: "notas.odt", size: 1000 }, 40), null);
  assert.match(uploadRefusal({ name: "viejo.xls", size: 1000 }, 40) ?? "", /\.xlsx/);
});
