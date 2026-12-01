require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error("Configure JWT_SECRET no arquivo .env com pelo menos 32 caracteres.");
  process.exit(1);
}

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:5173"
}));
app.use(express.json({ limit: "20kb" }));

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ erro: "Faça login para continuar." });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.userId = payload.userId;
    next();
  } catch {
    return res.status(401).json({ erro: "Token inválido ou expirado." });
  }
}

function moneyToCents(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  return Math.round(number * 100);
}

function validDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(value + "T00:00:00"));
}

app.get("/", (req, res) => {
  res.json({ mensagem: "API do Controle Financeiro funcionando." });
});

// Cadastro
app.post("/api/auth/register", async (req, res) => {
  try {
    const { nome, email, senha } = req.body || {};
    if (!nome || !email || !senha) {
      return res.status(400).json({ erro: "Informe nome, e-mail e senha." });
    }
    if (String(nome).trim().length < 2) {
      return res.status(400).json({ erro: "O nome precisa ter pelo menos 2 caracteres." });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ erro: "Informe um e-mail válido." });
    }
    if (String(senha).length < 8) {
      return res.status(400).json({ erro: "A senha precisa ter pelo menos 8 caracteres." });
    }

    const passwordHash = await bcrypt.hash(String(senha), 12);
    const result = db.prepare(
      "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)"
    ).run(String(nome).trim(), normalizedEmail, passwordHash);

    return res.status(201).json({
      mensagem: "Cadastro realizado com sucesso.",
      usuario: { id: result.lastInsertRowid, nome: String(nome).trim(), email: normalizedEmail }
    });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({ erro: "Este e-mail já está cadastrado." });
    }
    console.error(error);
    return res.status(500).json({ erro: "Erro interno ao cadastrar usuário." });
  }
});

// Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, senha } = req.body || {};
    if (!email || !senha) {
      return res.status(400).json({ erro: "Informe e-mail e senha." });
    }

    const usuario = db.prepare(
      "SELECT id, name, email, password_hash FROM users WHERE email = ?"
    ).get(String(email).trim().toLowerCase());

    if (!usuario || !(await bcrypt.compare(String(senha), usuario.password_hash))) {
      return res.status(401).json({ erro: "E-mail ou senha incorretos." });
    }

    const token = jwt.sign({ userId: usuario.id }, JWT_SECRET, { expiresIn: "8h" });
    return res.json({
      mensagem: "Login realizado com sucesso.",
      token,
      usuario: { id: usuario.id, nome: usuario.name, email: usuario.email }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ erro: "Erro interno ao fazer login." });
  }
});

// Dados do usuário autenticado
app.get("/api/auth/me", auth, (req, res) => {
  const usuario = db.prepare(
    "SELECT id, name AS nome, email FROM users WHERE id = ?"
  ).get(req.userId);

  if (!usuario) return res.status(404).json({ erro: "Usuário não encontrado." });
  res.json({ usuario });
});

// Criar uma entrada ou saída
app.post("/api/transactions", auth, (req, res) => {
  const { descricao, valor, tipo, data, categoria } = req.body || {};
  const cents = moneyToCents(valor);

  if (!descricao || String(descricao).trim().length < 2) {
    return res.status(400).json({ erro: "Informe uma descrição válida." });
  }
  if (!cents) return res.status(400).json({ erro: "Informe um valor maior que zero." });
  if (!["entrada", "saida"].includes(tipo)) {
    return res.status(400).json({ erro: "O tipo deve ser 'entrada' ou 'saida'." });
  }
  if (!validDate(data)) return res.status(400).json({ erro: "Data inválida. Use AAAA-MM-DD." });

  const result = db.prepare(`
    INSERT INTO transactions (user_id, description, amount_cents, type, date, category)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    req.userId,
    String(descricao).trim(),
    cents,
    tipo,
    data,
    categoria ? String(categoria).trim().slice(0, 60) : "Geral"
  );

  res.status(201).json({
    mensagem: "Lançamento cadastrado.",
    lancamento: {
      id: result.lastInsertRowid,
      descricao: String(descricao).trim(),
      valor: cents / 100,
      tipo,
      data,
      categoria: categoria || "Geral"
    }
  });
});

// Listar lançamentos do usuário logado
app.get("/api/transactions", auth, (req, res) => {
  const { tipo, inicio, fim } = req.query;
  if (tipo && !["entrada", "saida"].includes(tipo)) {
    return res.status(400).json({ erro: "Tipo de lançamento inválido." });
  }

  let sql = `
    SELECT id, description AS descricao, amount_cents / 100.0 AS valor,
           type AS tipo, date AS data, category AS categoria
    FROM transactions WHERE user_id = ?
  `;
  const params = [req.userId];

  if (tipo) { sql += " AND type = ?"; params.push(tipo); }
  if (inicio) {
    if (!validDate(inicio)) return res.status(400).json({ erro: "Data inicial inválida." });
    sql += " AND date >= ?"; params.push(inicio);
  }
  if (fim) {
    if (!validDate(fim)) return res.status(400).json({ erro: "Data final inválida." });
    sql += " AND date <= ?"; params.push(fim);
  }

  sql += " ORDER BY date DESC, id DESC";
  res.json({ lancamentos: db.prepare(sql).all(...params) });
});

// Dashboard: totais e saldo
app.get("/api/dashboard", auth, (req, res) => {
  const totals = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'entrada' THEN amount_cents ELSE 0 END), 0) AS entradas,
      COALESCE(SUM(CASE WHEN type = 'saida' THEN amount_cents ELSE 0 END), 0) AS saidas,
      COUNT(*) AS quantidade
    FROM transactions WHERE user_id = ?
  `).get(req.userId);

  const recentes = db.prepare(`
    SELECT id, description AS descricao, amount_cents / 100.0 AS valor,
           type AS tipo, date AS data, category AS categoria
    FROM transactions WHERE user_id = ?
    ORDER BY date DESC, id DESC LIMIT 5
  `).all(req.userId);

  const entradas = totals.entradas / 100;
  const saidas = totals.saidas / 100;

  res.json({
    resumo: {
      totalEntradas: entradas,
      totalSaidas: saidas,
      saldo: entradas - saidas,
      quantidadeLancamentos: totals.quantidade
    },
    recentes
  });
});

// Editar lançamento (somente do próprio usuário)
app.put("/api/transactions/:id", auth, (req, res) => {
  const { descricao, valor, tipo, data, categoria } = req.body || {};
  const cents = moneyToCents(valor);

  if (!descricao || String(descricao).trim().length < 2 || !cents ||
      !["entrada", "saida"].includes(tipo) || !validDate(data)) {
    return res.status(400).json({ erro: "Confira descrição, valor, tipo e data." });
  }

  const result = db.prepare(`
    UPDATE transactions
    SET description = ?, amount_cents = ?, type = ?, date = ?, category = ?
    WHERE id = ? AND user_id = ?
  `).run(
    String(descricao).trim(), cents, tipo, data,
    categoria ? String(categoria).trim().slice(0, 60) : "Geral",
    req.params.id, req.userId
  );

  if (!result.changes) return res.status(404).json({ erro: "Lançamento não encontrado." });
  res.json({ mensagem: "Lançamento atualizado." });
});

// Excluir lançamento (somente do próprio usuário)
app.delete("/api/transactions/:id", auth, (req, res) => {
  const result = db.prepare(
    "DELETE FROM transactions WHERE id = ? AND user_id = ?"
  ).run(req.params.id, req.userId);

  if (!result.changes) return res.status(404).json({ erro: "Lançamento não encontrado." });
  res.json({ mensagem: "Lançamento excluído." });
});

app.use((req, res) => res.status(404).json({ erro: "Rota não encontrada." }));

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
