# Backend — Controle Financeiro

API em Node.js, Express e SQLite para cadastro/login de usuários e controle de entradas e saídas.

## 1. Requisitos
- Node.js 20 ou superior
- VS Code (opcional)

## 2. Instalação
Abra a pasta no VS Code e execute no terminal:

```bash
npm install
```

Copie `.env.example` para `.env` e altere `JWT_SECRET` para uma chave aleatória com pelo menos 32 caracteres.

Exemplo no Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

## 3. Iniciar
```bash
npm start
```

A API ficará em `http://localhost:3000`. O banco `financeiro.db` será criado automaticamente.

## 4. Rotas principais

| Método | Rota | Precisa de token? | Função |
|---|---|---:|---|
| POST | `/api/auth/register` | Não | Cadastrar usuário |
| POST | `/api/auth/login` | Não | Fazer login |
| GET | `/api/auth/me` | Sim | Dados do usuário |
| GET | `/api/dashboard` | Sim | Resumo financeiro |
| POST | `/api/transactions` | Sim | Criar entrada/saída |
| GET | `/api/transactions` | Sim | Listar lançamentos |
| PUT | `/api/transactions/:id` | Sim | Editar lançamento |
| DELETE | `/api/transactions/:id` | Sim | Excluir lançamento |

## 5. Exemplos de requisições

### Cadastro — POST `/api/auth/register`
```json
{
  "nome": "Maria",
  "email": "maria@email.com",
  "senha": "senha1234"
}
```

### Login — POST `/api/auth/login`
```json
{
  "email": "maria@email.com",
  "senha": "senha1234"
}
```

A resposta do login contém um `token`. Nas rotas protegidas, envie o cabeçalho:

```text
Authorization: Bearer SEU_TOKEN
```

### Criar entrada — POST `/api/transactions`
```json
{
  "descricao": "Salário",
  "valor": 2500.00,
  "tipo": "entrada",
  "data": "2026-12-01",
  "categoria": "Trabalho"
}
```

### Criar saída — POST `/api/transactions`
```json
{
  "descricao": "Conta de luz",
  "valor": 150.50,
  "tipo": "saida",
  "data": "2026-12-01",
  "categoria": "Moradia"
}
```

### Consultar dashboard — GET `/api/dashboard`
Retorna total de entradas, total de saídas, saldo e os cinco lançamentos mais recentes.

## 6. Ligação com o frontend
O frontend deve fazer requisições para `http://localhost:3000`.
Depois do login, guarde o token de forma segura e envie-o no cabeçalho `Authorization` nas chamadas autenticadas. Para produção, prefira cookies `HttpOnly`, HTTPS, proteção contra tentativas repetidas de login e uma política CORS restrita.

> Este projeto é um backend/API. As telas de cadastro, login e dashboard precisam ser criadas no frontend separadamente.
