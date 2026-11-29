import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { documentosAguardamConferencia } from "../screens/documentos.js";
import { renderLogin } from "../screens/login.js";
import { formatarData } from "../scripts/utils.js";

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

test("datas ISO são exibidas no padrão brasileiro sem aceitar datas inválidas", () => {
  assert.equal(formatarData("2026-03-07"), "07/03/2026");
  assert.equal(formatarData("2026-02-31"), "2026-02-31");
  assert.equal(formatarData(null), "—");
});

test("login alterna a visibilidade da senha e encaminha erros de validação", async () => {
  const listeners = {};
  const attributes = new Map();
  const senhaInput = { type: "password", value: "" };
  const emailInput = { value: "" };
  const alerts = [];
  const toggleButton = {
    addEventListener: (eventName, listener) => {
      listeners[`toggle:${eventName}`] = listener;
    },
    setAttribute: (name, value) => attributes.set(name, value),
  };
  const iconeMostrar = { hidden: false };
  const iconeOcultar = { hidden: true };
  const form = {
    addEventListener: (eventName, listener) => {
      listeners[`form:${eventName}`] = listener;
    },
  };
  const elements = new Map([
    ["#form-login", form],
    ["#login-email", emailInput],
    ["#login-senha", senhaInput],
    ["#toggle-senha", toggleButton],
    [".password-toggle-show", iconeMostrar],
    [".password-toggle-hide", iconeOcultar],
  ]);
  const container = {
    set innerHTML(markup) {
      this.markup = markup;
    },
    querySelector: (selector) => elements.get(selector),
  };

  await renderLogin(container, {
    mostrarAlerta: (message, type) => alerts.push({ message, type }),
    limparAlerta: () => {},
  });
  listeners["toggle:click"]();
  assert.equal(senhaInput.type, "text");
  assert.equal(attributes.get("aria-label"), "Ocultar senha");
  assert.equal(attributes.get("aria-pressed"), "true");
  assert.equal(iconeMostrar.hidden, true);
  assert.equal(iconeOcultar.hidden, false);

  listeners["toggle:click"]();
  assert.equal(senhaInput.type, "password");
  assert.equal(attributes.get("aria-label"), "Mostrar senha");
  assert.equal(attributes.get("aria-pressed"), "false");

  await listeners["form:submit"]({ preventDefault() {} });
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].type, "error");
  assert.ok(alerts[0].message);
});
