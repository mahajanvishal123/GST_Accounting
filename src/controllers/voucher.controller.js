import pool from '../config/db.js';
import { z } from 'zod';

const VoucherType = z.enum(['Sales','Purchase','Payment','Receipt','Contra','Journal']);
const EntrySchema = z.object({
  account_id: z.coerce.number().int().positive(),
  debit_amount: z.coerce.number().nonnegative().default(0),
  credit_amount: z.coerce.number().nonnegative().default(0)
});
const VoucherSchema = z.object({
  voucher_type: VoucherType,
  voucher_date: z.string().min(4),
  narration: z.string().optional(),
  reference_no: z.string().max(50).optional(),
  entries: z.array(EntrySchema).min(2)
});

export async function createVoucher(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const payload = VoucherSchema.parse(req.body);

    const totalDebit = payload.entries.reduce((s,e)=>s+(e.debit_amount||0),0);
    const totalCredit = payload.entries.reduce((s,e)=>s+(e.credit_amount||0),0);
    if (Number(totalDebit.toFixed(2)) !== Number(totalCredit.toFixed(2))) {
      return res.status(400).json({ success:false, message:'Total Debit must equal Total Credit' });
    }
    if (!payload.entries.some(e=>e.debit_amount>0) || !payload.entries.some(e=>e.credit_amount>0)) {
      return res.status(400).json({ success:false, message:'Provide at least one debit and one credit line' });
    }

    // Ensure accounts exist & active
    const ids = [...new Set(payload.entries.map(e=>e.account_id))];
    if (ids.length) {
      const [acc] = await pool.query(
        `SELECT account_id, status FROM accounts WHERE account_id IN (${ids.map(()=>'?').join(',')})`, ids
      );
      if (acc.length !== ids.length) return res.status(404).json({ success:false, message:'One or more accounts not found' });
      if (acc.some(a=>a.status!=='active')) return res.status(400).json({ success:false, message:'One or more accounts are inactive' });
    }

    await conn.beginTransaction();

    const [vr] = await conn.execute(
      `INSERT INTO vouchers (voucher_type, voucher_date, narration, reference_no)
       VALUES (:voucher_type, :voucher_date, :narration, :reference_no)`,
      {
        voucher_type: payload.voucher_type,
        voucher_date: payload.voucher_date,
        narration: payload.narration ?? null,
        reference_no: payload.reference_no ?? null
      }
    );
    const voucher_id = vr.insertId;

    for (const line of payload.entries) {
      await conn.execute(
        `INSERT INTO voucher_entries (voucher_id, account_id, debit_amount, credit_amount)
         VALUES (:voucher_id, :account_id, :debit_amount, :credit_amount)`,
        {
          voucher_id,
          account_id: line.account_id,
          debit_amount: line.debit_amount || 0,
          credit_amount: line.credit_amount || 0
        }
      );
    }

    await conn.commit();
    res.status(201).json({ success:true, voucher_id, total_debit: totalDebit, total_credit: totalCredit });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    next(err);
  } finally {
    conn.release();
  }
}

export async function listVouchers(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT v.voucher_id, v.voucher_type, v.voucher_date, v.narration, v.reference_no, v.created_at,
              SUM(e.debit_amount) AS total_debit, SUM(e.credit_amount) AS total_credit
       FROM vouchers v
       JOIN voucher_entries e ON e.voucher_id = v.voucher_id
       WHERE v.is_cancelled = 0
       GROUP BY v.voucher_id
       ORDER BY v.voucher_date DESC, v.voucher_id DESC`
    );
    res.json({ success:true, data: rows });
  } catch (err) { next(err); }
}

export async function getVoucherById(req, res, next) {
  try {
    const [head] = await pool.execute(
      `SELECT v.*, SUM(e.debit_amount) AS total_debit, SUM(e.credit_amount) AS total_credit
       FROM vouchers v
       JOIN voucher_entries e ON e.voucher_id = v.voucher_id
       WHERE v.voucher_id = :id
       GROUP BY v.voucher_id`, { id: req.params.id }
    );
    if (!head.length) return res.status(404).json({ success:false, message:'Voucher not found' });

    const [lines] = await pool.execute(
      `SELECT ve.entry_id, ve.account_id, a.account_name, ve.debit_amount, ve.credit_amount, ve.created_at
       FROM voucher_entries ve
       JOIN accounts a ON a.account_id = ve.account_id
       WHERE ve.voucher_id = :id
       ORDER BY ve.entry_id ASC`, { id: req.params.id }
    );
    res.json({ success:true, data: { header: head[0], entries: lines } });
  } catch (err) { next(err); }
}

export async function deleteVoucherSoft(req, res, next) {
  try {
    const [result] = await pool.execute(`UPDATE vouchers SET is_cancelled = 1 WHERE voucher_id = :id`, { id: req.params.id });
    if (!result.affectedRows) return res.status(404).json({ success:false, message:'Voucher not found' });
    res.json({ success:true, message:'Voucher cancelled' });
  } catch (err) { next(err); }
}
