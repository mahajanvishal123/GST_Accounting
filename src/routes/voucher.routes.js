import { Router } from 'express';
import * as VoucherController from '../controllers/voucher.controller.js';
const router = Router();

router.post('/', VoucherController.createVoucher);
router.get('/', VoucherController.listVouchers);
router.get('/:id', VoucherController.getVoucherById);
router.delete('/:id', VoucherController.deleteVoucherSoft);

export default router;
