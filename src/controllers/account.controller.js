import pool from '../config/db.js';
import { z } from 'zod';

const StatusEnum = z.enum(['active','inactive']).default('active');
const AccountSchema = z.object({
  account_name: z.string().min(2).max(150),
  subgroup_id: z.coerce.number().int().positive(),
  parent_id: z.coerce.number().int().positive().nullable().optional(),
  opening_balance: z.coerce.number().default(0),
  gst_number: z.string().max(20).optional(),
  status: StatusEnum.optional()
});

export async function createAccount(req, res, next) {
  try {
    const parsed = AccountSchema.parse(req.body);
    const [sg] = await pool.execute(`SELECT subgroup_id FROM subgroups WHERE subgroup_id=:sid`, { sid: parsed.subgroup_id });
    if (!sg.length) return res.status(404).json({ success:false, message:'Subgroup not found' });
    if (parsed.parent_id) {
      const [p] = await pool.execute(`SELECT account_id FROM accounts WHERE account_id=:pid`, { pid: parsed.parent_id });
      if (!p.length) return res.status(404).json({ success:false, message:'Parent account not found' });
    }
    const [result] = await pool.execute(
      `INSERT INTO accounts (account_name, subgroup_id, parent_id, opening_balance, gst_number, status)
       VALUES (:account_name,:subgroup_id,:parent_id,:opening_balance,:gst_number,:status)`,
      {
        account_name: parsed.account_name,
        subgroup_id: parsed.subgroup_id,
        parent_id: parsed.parent_id ?? null,
        opening_balance: parsed.opening_balance ?? 0,
        gst_number: parsed.gst_number ?? null,
        status: parsed.status ?? 'active'
      }
    );
    res.status(201).json({ success:true, id: result.insertId });
  } catch (err) { next(err); }
}

export async function listAccounts(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT a.account_id,a.account_name,a.parent_id,a.subgroup_id,a.opening_balance,a.gst_number,a.status,a.created_at,
              s.subgroup_name,g.group_id,g.group_name
       FROM accounts a
       JOIN subgroups s ON s.subgroup_id=a.subgroup_id
       JOIN groups g ON g.group_id=s.group_id
       ORDER BY a.account_name ASC`
    );
    res.json({ success:true, data: rows });
  } catch (err) { next(err); }
}

export async function getAccountById(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT a.account_id,a.account_name,a.parent_id,a.subgroup_id,a.opening_balance,a.gst_number,a.status,a.created_at,
              s.subgroup_name,g.group_id,g.group_name
       FROM accounts a
       JOIN subgroups s ON s.subgroup_id=a.subgroup_id
       JOIN groups g ON g.group_id=s.group_id
       WHERE a.account_id=:id`, { id: req.params.id }
    );
    if (!rows.length) return res.status(404).json({ success:false, message:'Account not found' });
    res.json({ success:true, data: rows[0] });
  } catch (err) { next(err); }
}

export async function updateAccount(req, res, next) {
  try {
    const parsed = AccountSchema.partial().parse(req.body);
    const fields = []; const params = { id: req.params.id };
    if (parsed.account_name!==undefined){ fields.push('account_name=:account_name'); params.account_name=parsed.account_name; }
    if (parsed.subgroup_id!==undefined){ fields.push('subgroup_id=:subgroup_id'); params.subgroup_id=parsed.subgroup_id; }
    if (parsed.parent_id!==undefined){ fields.push('parent_id=:parent_id'); params.parent_id=parsed.parent_id; }
    if (parsed.opening_balance!==undefined){ fields.push('opening_balance=:opening_balance'); params.opening_balance=parsed.opening_balance; }
    if (parsed.gst_number!==undefined){ fields.push('gst_number=:gst_number'); params.gst_number=parsed.gst_number; }
    if (parsed.status!==undefined){ fields.push('status=:status'); params.status=parsed.status; }
    if (!fields.length) return res.status(400).json({ success:false, message:'No valid fields' });
    const [result] = await pool.execute(`UPDATE accounts SET ${fields.join(', ')} WHERE account_id=:id`, params);
    res.json({ success:true, affectedRows: result.affectedRows });
  } catch (err) { next(err); }
}

export async function deleteAccount(req, res, next) {
  try {
    const [child] = await pool.execute(`SELECT COUNT(*) AS cnt FROM accounts WHERE parent_id=:id`, { id: req.params.id });
    if (child[0].cnt>0) return res.status(409).json({ success:false, message:'Cannot delete account with children' });
    const [result] = await pool.execute(`DELETE FROM accounts WHERE account_id=:id`, { id: req.params.id });
    if (!result.affectedRows) return res.status(404).json({ success:false, message:'Account not found' });
    res.json({ success:true });
  } catch (err) { next(err); }
}

export async function listAccountsBySubgroup(req, res, next) {
  try {
    const [rows] = await pool.execute(`SELECT * FROM accounts WHERE subgroup_id=:sid ORDER BY account_name ASC`, { sid: req.params.subgroup_id });
    res.json({ success:true, data: rows });
  } catch (err) { next(err); }
}

export async function accountTree(req, res, next) {
  try {
    const [rows] = await pool.execute(`SELECT account_id, account_name, parent_id, subgroup_id FROM accounts ORDER BY account_name ASC`);
    const map = new Map(); rows.forEach(r=>map.set(r.account_id, { ...r, children: [] }));
    const roots = [];
    rows.forEach(r=>{
      const node = map.get(r.account_id);
      if (r.parent_id && map.has(r.parent_id)) map.get(r.parent_id).children.push(node);
      else roots.push(node);
    });
    res.json({ success:true, data: roots });
  } catch (err) { next(err); }
}
