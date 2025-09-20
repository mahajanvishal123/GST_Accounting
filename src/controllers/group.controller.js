import pool from '../config/db.js';
import { z } from 'zod';

const GroupSchema = z.object({
  group_name: z.string().min(2).max(100),
  description: z.string().max(1000).optional()
});

export async function createGroup(req, res, next) {
  try {
    const parsed = GroupSchema.parse({ description: '', ...req.body });
    const [result] = await pool.execute(
      `INSERT INTO groups (group_name, description) VALUES (:group_name, :description)`,
      parsed
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) { next(err); }
}

export async function listGroups(req, res, next) {
  try {
    const [rows] = await pool.execute(`SELECT group_id, group_name, description, created_at FROM groups ORDER BY group_name ASC`);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
}

export async function getGroupById(req, res, next) {
  try {
    const [rows] = await pool.execute(`SELECT group_id, group_name, description, created_at FROM groups WHERE group_id = :id`, { id: req.params.id });
    if (!rows.length) return res.status(404).json({ success: false, message: 'Group not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

export async function updateGroup(req, res, next) {
  try {
    const parsed = GroupSchema.partial().parse(req.body);
    const fields = []; const params = { id: req.params.id };
    if (parsed.group_name !== undefined) { fields.push('group_name = :group_name'); params.group_name = parsed.group_name; }
    if (parsed.description !== undefined) { fields.push('description = :description'); params.description = parsed.description; }
    if (!fields.length) return res.status(400).json({ success: false, message: 'No valid fields to update' });
    const [result] = await pool.execute(`UPDATE groups SET ${fields.join(', ')} WHERE group_id = :id`, params);
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (err) { next(err); }
}

export async function deleteGroup(req, res, next) {
  try {
    const [rows] = await pool.execute(`SELECT COUNT(*) AS cnt FROM subgroups WHERE group_id = :id`, { id: req.params.id });
    if (rows[0].cnt > 0) {
      const e = new Error('Cannot delete group with existing subgroups. Delete or move subgroups first.');
      e.status = 409; throw e;
    }
    const [result] = await pool.execute(`DELETE FROM groups WHERE group_id = :id`, { id: req.params.id });
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Group not found' });
    res.json({ success: true });
  } catch (err) { next(err); }
}

export async function listSubgroupsByGroup(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT subgroup_id, subgroup_name, description, created_at
       FROM subgroups WHERE group_id = :group_id ORDER BY subgroup_name ASC`,
      { group_id: req.params.group_id }
    );
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
}
