import { Router } from 'express';
import {
  getTrialBalance,
  getProfitLoss,
  getBalanceSheet,
  getLedgerReport,
  getCashFlow
} from '../controllers/report.controller.js';

const router = Router();

// Trial Balance Report
router.get('/trial-balance', getTrialBalance);

// Profit & Loss Report
router.get('/pl', getProfitLoss);

// Balance Sheet Report
router.get('/balance-sheet', getBalanceSheet);

// Ledger Report for a specific account
router.get('/ledger/:accountId', getLedgerReport);

// Cash Flow Statement
router.get('/cash-flow', getCashFlow);

export default router;