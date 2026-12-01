# Frontend — Meu Financeiro

Frontend simples em HTML, CSS e JavaScript para usar com o backend `controle-financeiro-backend`.

## Como executar

1. Primeiro inicie o backend na porta 3000 com `npm start`.
2. Abra esta pasta no VS Code.
3. Instale a extensão **Live Server** no VS Code.
4. Clique com o botão direito em `index.html` e escolha **Open with Live Server**.
5. O navegador abrirá o sistema. Cadastre uma conta, faça login e registre entradas e saídas.

O frontend usa `http://localhost:3000` como endereço da API. Se o backend estiver em outro endereço, altere `API_URL` no começo de `script.js`.

## Funcionalidades
- Cadastro e login conectados ao backend.
- Dashboard com saldo, entradas e saídas.
- Cadastro de movimentações com descrição, valor, tipo, data e categoria.
- Lista e exclusão de lançamentos.
- Atualização dos totais após cada alteração.

## Atenção
Este é um frontend de estudo. O token fica no `localStorage` para facilitar o desenvolvimento local. Para produção, considere autenticação por cookie `HttpOnly`, HTTPS e outras medidas de segurança.
