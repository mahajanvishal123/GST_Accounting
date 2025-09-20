import pool from '../config/db.js';
import { z } from 'zod';

const SubgroupSchema = z.object({
  subgroup_name: z.string().min(2).max(100),
  group_id: z.coerce.number().int().positive(),
  description: z.string().max(1000).optional()
});

export async function createSubgroup(req, res, next) {
  try {
    const parsed = SubgroupSchema.parse({ description: '', ...req.body });
    const [g] = await pool.execute(`SELECT group_id FROM groups WHERE group_id = :group_id`, { group_id: parsed.group_id });
    if (!g.length) { const e = new Error('Group not found'); e.status = 404; throw e; }
    const [result] = await pool.execute(
      `INSERT INTO subgroups (subgroup_name, group_id, description) VALUES (:subgroup_name, :group_id, :description)`, parsed
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) { next(err); }
}

export async function listSubgroups(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT s.subgroup_id, s.subgroup_name, s.description, s.created_at, g.group_id, g.group_name
       FROM subgroups s JOIN groups g ON g.group_id = s.group_id
       ORDER BY g.group_name ASC, s.subgroup_name ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
}

export async function getSubgroupById(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT s.subgroup_id, s.subgroup_name, s.description, s.created_at, g.group_id, g.group_name
       FROM subgroups s JOIN groups g ON g.group_id = s.group_id
       WHERE s.subgroup_id = :id`, { id: req.params.id }
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Subgroup not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

export async function updateSubgroup(req, res, next) {
  try {
    const parsed = SubgroupSchema.partial().parse(req.body);
    const fields = []; const params = { id: req.params.id };
    if (parsed.subgroup_name !== undefined) { fields.push('subgroup_name = :subgroup_name'); params.subgroup_name = parsed.subgroup_name; }
    if (parsed.description !== undefined) { fields.push('description = :description'); params.description = parsed.description; }
    if (parsed.group_id !== undefined) {
      const [g] = await pool.execute(`SELECT group_id FROM groups WHERE group_id = :group_id`, { group_id: parsed.group_id });
      if (!g.length) { const e = new Error('Group not found'); e.status = 404; throw e; }
      fields.push('group_id = :group_id'); params.group_id = parsed.group_id;
    }
    if (!fields.length) return res.status(400).json({ success: false, message: 'No valid fields to update' });
    const [result] = await pool.execute(`UPDATE subgroups SET ${fields.join(', ')} WHERE subgroup_id = :id`, params);
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (err) { next(err); }
}

export async function deleteSubgroup(req, res, next) {
  try {
    const [result] = await pool.execute(`DELETE FROM subgroups WHERE subgroup_id = :id`, { id: req.params.id });
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Subgroup not found' });
    res.json({ success: true });
  } catch (err) { next(err); }
}
