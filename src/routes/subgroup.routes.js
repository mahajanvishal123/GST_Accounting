import { Router } from 'express';
import * as SubgroupController from '../controllers/subgroup.controller.js';
const router = Router();

router.post('/', SubgroupController.createSubgroup);
router.get('/', SubgroupController.listSubgroups);
router.get('/:id', SubgroupController.getSubgroupById);
router.patch('/:id', SubgroupController.updateSubgroup);
router.delete('/:id', SubgroupController.deleteSubgroup);

export default router;
