import { Router } from 'express';
import * as GroupController from '../controllers/group.controller.js';
const router = Router();

router.post('/', GroupController.createGroup);
router.get('/', GroupController.listGroups);
router.get('/:id', GroupController.getGroupById);
router.patch('/:id', GroupController.updateGroup);
router.delete('/:id', GroupController.deleteGroup);
router.get('/:group_id/subgroups', GroupController.listSubgroupsByGroup);

export default router;
