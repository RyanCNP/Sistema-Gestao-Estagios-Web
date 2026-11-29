import { loginComCredenciais } from "../scripts/service/auth.service.js";

export async function renderLogin(container, { onLoginSuccess, mostrarAlerta, limparAlerta }) {
  container.innerHTML = `
    <section class="card" aria-labelledby="login-title">
      <div class="card-header">
        <div>
          <h1 id="login-title">Acesso ao Sistema de Estágios</h1>
          <p>Autenticação obrigatória para acessar o ambiente demonstrativo.</p>
        </div>
        <span class="badge-demo">API Integrada</span>
      </div>

      <form id="form-login" novalidate>
        <div class="form-group">
          <label for="login-email">E-mail institucional</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autocomplete="username"
            placeholder="*fulano@aluno.cps.sp.gov.br"
            required
          />
        </div>

        <div class="form-group">
          <label for="login-senha">Senha</label>
          <div class="password-input-wrapper">
            <input
              id="login-senha"
              name="senha"
              type="password"
              autocomplete="current-password"
              placeholder="*Digite sua senha"
              required
            />
            <button
              type="button"
              id="toggle-senha"
              class="password-toggle"
              aria-label="Mostrar senha"
              aria-controls="login-senha"
              aria-pressed="false"
              title="Mostrar senha"
            >
              <svg
                class="password-toggle-show"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg
                class="password-toggle-hide"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
                hidden
              >
                <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a14.8 14.8 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.7 10.7 0 0 0 3-.4" />
              </svg>
            </button>
          </div>
        </div>

        <button type="submit" class="btn btn-primary">
          Entrar
        </button>
      </form>
    </section>
  `;

  const form = container.querySelector("#form-login");
  const emailInput = container.querySelector("#login-email");
  const senhaInput = container.querySelector("#login-senha");
  const toggleSenha = container.querySelector("#toggle-senha");
  const iconeMostrarSenha = container.querySelector(".password-toggle-show");
  const iconeOcultarSenha = container.querySelector(".password-toggle-hide");

  toggleSenha.addEventListener("click", () => {
    const mostrarSenha = senhaInput.type === "password";
    senhaInput.type = mostrarSenha ? "text" : "password";
    toggleSenha.setAttribute(
      "aria-label",
      mostrarSenha ? "Ocultar senha" : "Mostrar senha"
    );
    toggleSenha.setAttribute(
      "title",
      mostrarSenha ? "Ocultar senha" : "Mostrar senha"
    );
    toggleSenha.setAttribute("aria-pressed", String(mostrarSenha));
    iconeMostrarSenha.hidden = mostrarSenha;
    iconeOcultarSenha.hidden = !mostrarSenha;
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    limparAlerta?.();

    const resultado = await loginComCredenciais(emailInput.value, senhaInput.value);
    if (!resultado.ok) {
      mostrarAlerta?.(resultado.mensagem, "error");
      return;
    }

    mostrarAlerta?.(`Bem-vindo, ${resultado.sessao.usuario.nome}.`, "success");
    onLoginSuccess?.(resultado.sessao);
  });
}