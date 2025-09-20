import pool from '../config/db.js';

/**
 * Create new transaction
 * POST /api/transactions
 */
export const createTransaction = async (req, res) => {
  try {
    const {
      voucher_id,
      account_id,
      txn_date,
      debit_amount = 0,
      credit_amount = 0,
      narration = null,
    } = req.body;

    if (!voucher_id || !account_id || !txn_date) {
      return res.status(400).json({ ok: false, message: "voucher_id, account_id, and txn_date are required" });
    }

    if (Number(debit_amount) > 0 && Number(credit_amount) > 0) {
      return res.status(400).json({ ok: false, message: "A transaction line cannot have both debit and credit > 0" });
    }

    const [result] = await pool.query(
      `INSERT INTO transactions
        (voucher_id, account_id, txn_date, debit_amount, credit_amount, narration)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [voucher_id, account_id, txn_date, debit_amount, credit_amount, narration]
    );

    res.status(201).json({ ok: true, message: "Transaction created", txn_id: result.insertId });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
};

/**
 * Get all transactions with optional filters
 * GET /api/transactions?voucher_id=1&account_id=2&from=2025-01-01&to=2025-01-31
 */
export const getTransactions = async (req, res) => {
  try {
    const { voucher_id, account_id, from, to } = req.query;

    const where = [];
    const params = [];

    if (voucher_id) {
      where.push("t.voucher_id = ?");
      params.push(voucher_id);
    }
    if (account_id) {
      where.push("t.account_id = ?");
      params.push(account_id);
    }
    if (from) {
      where.push("t.txn_date >= ?");
      params.push(from);
    }
    if (to) {
      where.push("t.txn_date <= ?");
      params.push(to);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [rows] = await pool.query(
      `SELECT 
          t.*, 
          v.voucher_type, v.voucher_date, 
          a.account_name
       FROM transactions t
       LEFT JOIN vouchers v ON v.voucher_id = t.voucher_id
       LEFT JOIN accounts a ON a.account_id = t.account_id
       ${whereSql}
       ORDER BY t.txn_date DESC, t.txn_id DESC`,
      params
    );

    res.json({ ok: true, data: rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
};

/**
 * Get transaction by ID
 * GET /api/transactions/:id
 */
export const getTransactionById = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT 
          t.*, 
          v.voucher_type, v.voucher_date, 
          a.account_name
       FROM transactions t
       LEFT JOIN vouchers v ON v.voucher_id = t.voucher_id
       LEFT JOIN accounts a ON a.account_id = t.account_id
       WHERE t.txn_id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, message: "Transaction not found" });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
};

/**
 * Update transaction
 * PUT /api/transactions/:id
 */
export const updateTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      voucher_id,
      account_id,
      txn_date,
      debit_amount = 0,
      credit_amount = 0,
      narration = null,
    } = req.body;

    const [result] = await pool.query(
      `UPDATE transactions
       SET voucher_id=?, account_id=?, txn_date=?, debit_amount=?, credit_amount=?, narration=?
       WHERE txn_id=?`,
      [voucher_id, account_id, txn_date, debit_amount, credit_amount, narration, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: "Transaction not found" });
    }

    res.json({ ok: true, message: "Transaction updated" });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
};

/**
 * Delete transaction
 * DELETE /api/transactions/:id
 */
export const deleteTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.query(`DELETE FROM transactions WHERE txn_id=?`, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: "Transaction not found" });
    }

    res.json({ ok: true, message: "Transaction deleted" });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
};