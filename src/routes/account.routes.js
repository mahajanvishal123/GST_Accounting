import { Router } from 'express';
import * as AccountController from '../controllers/account.controller.js';
const router = Router();

router.post('/', AccountController.createAccount);
router.get('/', AccountController.listAccounts);
router.get('/tree', AccountController.accountTree);
router.get('/:id', AccountController.getAccountById);
router.patch('/:id', AccountController.updateAccount);
router.delete('/:id', AccountController.deleteAccount);
router.get('/by-subgroup/:subgroup_id', AccountController.listAccountsBySubgroup);

export default router;
