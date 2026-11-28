import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { documentosAguardamConferencia } from "../screens/documentos.js";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

async function findJavaScriptModules(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return findJavaScriptModules(entryPath);
      return entry.isFile() && entry.name.endsWith(".js") ? [entryPath] : [];
    })
  );
  return nested.flat();
}

test("frontend modules resolve their imports", async () => {
  globalThis.document = { addEventListener() {} };

  const modulePaths = (
    await Promise.all(
      ["scripts", "screens"].map((directory) =>
        findJavaScriptModules(path.join(projectRoot, directory))
      )
    )
  ).flat();

  assert.ok(modulePaths.length > 0, "No frontend JavaScript modules found.");
  for (const modulePath of modulePaths) {
    await import(pathToFileURL(modulePath).href);
  }
});

test("a nova versão de um tipo de documento exige nova conferência", () => {
  const documents = [
    {
      tipo: "PAE",
      avaliacoes: [
        { resultado: "APROVADO", perfil_avaliador: "SECRETARIA" },
      ],
    },
    { tipo: "PAE", avaliacoes: [] },
  ];

  assert.equal(documentosAguardamConferencia(documents), true);
  assert.equal(
    documentosAguardamConferencia([
      {
        tipo: "PAE",
        avaliacoes: [
          { resultado: "APROVADO", perfil_avaliador: "SECRETARIA" },
        ],
      },
    ]),
    false
  );
});
