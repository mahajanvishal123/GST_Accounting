import pool from '../config/db.js';

/**
 * Get Trial Balance Report
 * GET /api/reports/trial-balance?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export const getTrialBalance = async (req, res) => {
  try {
    const { from, to } = req.query;
    
    // if (!from || !to) {
    //   return res.status(400).json({ 
    //     success: false, 
    //     message: "Both 'from' and 'to' dates are required" 
    //   });
    // }

    // Get opening balances for all accounts as of the start date
    const [openingBalances] = await pool.query(`
      SELECT 
        a.account_id,
        a.account_name,
        a.subgroup_id,
        s.subgroup_name,
        g.group_id,
        g.group_name,
        COALESCE(SUM(t.debit_amount), 0) - COALESCE(SUM(t.credit_amount), 0) as opening_balance
      FROM accounts a
      LEFT JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      LEFT JOIN groups g ON s.group_id = g.group_id
      LEFT JOIN transactions t ON a.account_id = t.account_id AND t.txn_date < ?
      GROUP BY a.account_id, a.account_name, a.subgroup_id, s.subgroup_name, g.group_id, g.group_name
      ORDER BY g.group_name, s.subgroup_name, a.account_name
    `, [from]);

    // Get period transactions
    const [periodTransactions] = await pool.query(`
      SELECT 
        a.account_id,
        COALESCE(SUM(t.debit_amount), 0) as period_debit,
        COALESCE(SUM(t.credit_amount), 0) as period_credit
      FROM accounts a
      LEFT JOIN transactions t ON a.account_id = t.account_id AND t.txn_date BETWEEN ? AND ?
      GROUP BY a.account_id
    `, [from, to]);

    // Create a map for period transactions
    const periodMap = new Map();
    periodTransactions.forEach(t => {
      periodMap.set(t.account_id, {
        period_debit: t.period_debit,
        period_credit: t.period_credit
      });
    });

    // Calculate closing balances
    const trialBalance = openingBalances.map(account => {
      const period = periodMap.get(account.account_id) || { period_debit: 0, period_credit: 0 };
      
      const opening_balance = parseFloat(account.opening_balance);
      const period_debit = parseFloat(period.period_debit);
      const period_credit = parseFloat(period.period_credit);
      
      const closing_balance = opening_balance + period_debit - period_credit;
      
      return {
        account_id: account.account_id,
        account_name: account.account_name,
        subgroup_id: account.subgroup_id,
        subgroup_name: account.subgroup_name,
        group_id: account.group_id,
        group_name: account.group_name,
        opening_balance: opening_balance,
        period_debit: period_debit,
        period_credit: period_credit,
        closing_balance: closing_balance
      };
    });

    // Calculate totals
    const totals = {
      opening_debit: 0,
      opening_credit: 0,
      period_debit: 0,
      period_credit: 0,
      closing_debit: 0,
      closing_credit: 0
    };

    trialBalance.forEach(account => {
      if (account.opening_balance > 0) {
        totals.opening_debit += account.opening_balance;
      } else {
        totals.opening_credit += Math.abs(account.opening_balance);
      }
      
      totals.period_debit += account.period_debit;
      totals.period_credit += account.period_credit;
      
      if (account.closing_balance > 0) {
        totals.closing_debit += account.closing_balance;
      } else {
        totals.closing_credit += Math.abs(account.closing_balance);
      }
    });

    res.json({
      success: true,
      data: {
        report_title: "Trial Balance",
        from_date: from,
        to_date: to,
        accounts: trialBalance,
        totals: totals
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Get Profit & Loss Report
 * GET /api/reports/pl?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export const getProfitLoss = async (req, res) => {
  try {
    const { from, to } = req.query;
    
    // if (!from || !to) {
    //   return res.status(400).json({ 
    //     success: false, 
    //     message: "Both 'from' and 'to' dates are required" 
    //   });
    // }

    // Get income accounts (Revenue, Sales, etc.)
    const [incomeAccounts] = await pool.query(`
      SELECT 
        a.account_id,
        a.account_name,
        COALESCE(SUM(t.credit_amount), 0) - COALESCE(SUM(t.debit_amount), 0) as amount
      FROM accounts a
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      LEFT JOIN transactions t ON a.account_id = t.account_id AND t.txn_date BETWEEN ? AND ?
      WHERE g.group_name IN ('Income', 'Revenue', 'Sales')
      GROUP BY a.account_id, a.account_name
      ORDER BY a.account_name
    `, [from, to]);

    // Get expense accounts
    const [expenseAccounts] = await pool.query(`
      SELECT 
        a.account_id,
        a.account_name,
        COALESCE(SUM(t.debit_amount), 0) - COALESCE(SUM(t.credit_amount), 0) as amount
      FROM accounts a
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      LEFT JOIN transactions t ON a.account_id = t.account_id AND t.txn_date BETWEEN ? AND ?
      WHERE g.group_name IN ('Expenses', 'Purchase', 'Cost of Sales')
      GROUP BY a.account_id, a.account_name
      ORDER BY a.account_name
    `, [from, to]);

    // Calculate totals
    const totalIncome = incomeAccounts.reduce((sum, account) => sum + parseFloat(account.amount), 0);
    const totalExpense = expenseAccounts.reduce((sum, account) => sum + parseFloat(account.amount), 0);
    const netProfit = totalIncome - totalExpense;

    res.json({
      success: true,
      data: {
        report_title: "Profit & Loss Statement",
        from_date: from,
        to_date: to,
        income: {
          accounts: incomeAccounts,
          total: totalIncome
        },
        expenses: {
          accounts: expenseAccounts,
          total: totalExpense
        },
        net_profit: netProfit
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Get Balance Sheet Report
 * GET /api/reports/balance-sheet?date=YYYY-MM-DD
 */
export const getBalanceSheet = async (req, res) => {
  try {
    const { date } = req.query;
    
    // if (!date) {
    //   return res.status(400).json({ 
    //     success: false, 
    //     message: "Date is required" 
    //   });
    // }

    // Get asset accounts
    const [assetAccounts] = await pool.query(`
      SELECT 
        a.account_id,
        a.account_name,
        COALESCE(SUM(t.debit_amount), 0) - COALESCE(SUM(t.credit_amount), 0) as amount
      FROM accounts a
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      LEFT JOIN transactions t ON a.account_id = t.account_id AND t.txn_date <= ?
      WHERE g.group_name IN ('Assets', 'Fixed Assets', 'Current Assets')
      GROUP BY a.account_id, a.account_name
      ORDER BY a.account_name
    `, [date]);

    // Get liability accounts
    const [liabilityAccounts] = await pool.query(`
      SELECT 
        a.account_id,
        a.account_name,
        COALESCE(SUM(t.credit_amount), 0) - COALESCE(SUM(t.debit_amount), 0) as amount
      FROM accounts a
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      LEFT JOIN transactions t ON a.account_id = t.account_id AND t.txn_date <= ?
      WHERE g.group_name IN ('Liabilities', 'Current Liabilities', 'Long-term Liabilities')
      GROUP BY a.account_id, a.account_name
      ORDER BY a.account_name
    `, [date]);

    // Get equity accounts
    const [equityAccounts] = await pool.query(`
      SELECT 
        a.account_id,
        a.account_name,
        COALESCE(SUM(t.credit_amount), 0) - COALESCE(SUM(t.debit_amount), 0) as amount
      FROM accounts a
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      LEFT JOIN transactions t ON a.account_id = t.account_id AND t.txn_date <= ?
      WHERE g.group_name IN ('Equity', 'Capital', 'Retained Earnings')
      GROUP BY a.account_id, a.account_name
      ORDER BY a.account_name
    `, [date]);

    // Calculate totals
    const totalAssets = assetAccounts.reduce((sum, account) => sum + parseFloat(account.amount), 0);
    const totalLiabilities = liabilityAccounts.reduce((sum, account) => sum + parseFloat(account.amount), 0);
    const totalEquity = equityAccounts.reduce((sum, account) => sum + parseFloat(account.amount), 0);
    
    // Calculate retained earnings (P&L up to the balance sheet date)
    const [retainedEarnings] = await pool.query(`
      SELECT 
        (COALESCE(SUM(CASE WHEN g.group_name IN ('Income', 'Revenue', 'Sales') THEN t.credit_amount - t.debit_amount ELSE 0 END), 0) -
         COALESCE(SUM(CASE WHEN g.group_name IN ('Expenses', 'Purchase', 'Cost of Sales') THEN t.debit_amount - t.credit_amount ELSE 0 END), 0)) as amount
      FROM transactions t
      JOIN accounts a ON t.account_id = a.account_id
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      WHERE t.txn_date <= ?
    `, [date]);
    
    const retainedEarningsAmount = parseFloat(retainedEarnings[0].amount);
    const adjustedEquity = totalEquity + retainedEarningsAmount;
    const totalLiabilitiesAndEquity = totalLiabilities + adjustedEquity;

    res.json({
      success: true,
      data: {
        report_title: "Balance Sheet",
        as_of_date: date,
        assets: {
          accounts: assetAccounts,
          total: totalAssets
        },
        liabilities: {
          accounts: liabilityAccounts,
          total: totalLiabilities
        },
        equity: {
          accounts: equityAccounts,
          retained_earnings: retainedEarningsAmount,
          total: adjustedEquity
        },
        totals: {
          assets: totalAssets,
          liabilities_and_equity: totalLiabilitiesAndEquity
        }
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Get Ledger Report for a specific account
 * GET /api/reports/ledger/:accountId?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export const getLedgerReport = async (req, res) => {
  try {
    const { accountId } = req.params;
    const { from, to } = req.query;
    
    // if (!from || !to) {
    //   return res.status(400).json({ 
    //     success: false, 
    //     message: "Both 'from' and 'to' dates are required" 
    //   });
    // }

    // Get account details
    const [accountDetails] = await pool.query(`
      SELECT 
        a.account_id,
        a.account_name,
        a.opening_balance,
        s.subgroup_name,
        g.group_name
      FROM accounts a
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      WHERE a.account_id = ?
    `, [accountId]);

    if (accountDetails.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: "Account not found" 
      });
    }

    // Get opening balance as of the start date
    const [openingBalance] = await pool.query(`
      SELECT 
        COALESCE(SUM(debit_amount), 0) as total_debit,
        COALESCE(SUM(credit_amount), 0) as total_credit
      FROM transactions
      WHERE account_id = ? AND txn_date < ?
    `, [accountId, from]);

    const openingDebit = parseFloat(openingBalance[0].total_debit);
    const openingCredit = parseFloat(openingBalance[0].total_credit);
    const accountOpeningBalance = parseFloat(accountDetails[0].opening_balance);
    const openingBalanceAmount = accountOpeningBalance + openingDebit - openingCredit;

    // Get transactions within the period
    const [transactions] = await pool.query(`
      SELECT 
        t.txn_id,
        t.txn_date,
        t.voucher_id,
        v.voucher_type,
        t.debit_amount,
        t.credit_amount,
        t.narration
      FROM transactions t
      LEFT JOIN vouchers v ON t.voucher_id = v.voucher_id
      WHERE t.account_id = ? AND t.txn_date BETWEEN ? AND ?
      ORDER BY t.txn_date, t.txn_id
    `, [accountId, from, to]);

    // Calculate running balance
    let runningBalance = openingBalanceAmount;
    const ledgerEntries = transactions.map(transaction => {
      const debitAmount = parseFloat(transaction.debit_amount);
      const creditAmount = parseFloat(transaction.credit_amount);
      
      runningBalance = runningBalance + debitAmount - creditAmount;
      
      return {
        txn_id: transaction.txn_id,
        txn_date: transaction.txn_date,
        voucher_id: transaction.voucher_id,
        voucher_type: transaction.voucher_type,
        debit_amount: debitAmount,
        credit_amount: creditAmount,
        narration: transaction.narration,
        balance: runningBalance
      };
    });

    // Calculate period totals
    const periodDebit = transactions.reduce((sum, t) => sum + parseFloat(t.debit_amount), 0);
    const periodCredit = transactions.reduce((sum, t) => sum + parseFloat(t.credit_amount), 0);

    res.json({
      success: true,
      data: {
        report_title: "Ledger Report",
        account: accountDetails[0],
        from_date: from,
        to_date: to,
        opening_balance: openingBalanceAmount,
        entries: ledgerEntries,
        totals: {
          debit: periodDebit,
          credit: periodCredit
        },
        closing_balance: runningBalance
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Get Cash Flow Statement
 * GET /api/reports/cash-flow?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export const getCashFlow = async (req, res) => {
  try {
    const { from, to } = req.query;
    
    // if (!from || !to) {
    //   return res.status(400).json({ 
    //     success: false, 
    //     message: "Both 'from' and 'to' dates are required" 
    //   });
    // }

    // Get cash account transactions (operating activities)
    const [operatingActivities] = await pool.query(`
      SELECT 
        a.account_name,
        SUM(CASE WHEN t.debit_amount > 0 THEN t.debit_amount ELSE 0 END) as inflow,
        SUM(CASE WHEN t.credit_amount > 0 THEN t.credit_amount ELSE 0 END) as outflow
      FROM transactions t
      JOIN accounts a ON t.account_id = a.account_id
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      WHERE t.txn_date BETWEEN ? AND ? 
        AND g.group_name IN ('Cash', 'Bank', 'Operating Activities')
      GROUP BY a.account_name
      ORDER BY a.account_name
    `, [from, to]);

    // Get investing activities
    const [investingActivities] = await pool.query(`
      SELECT 
        a.account_name,
        SUM(CASE WHEN t.credit_amount > 0 THEN t.credit_amount ELSE 0 END) as inflow,
        SUM(CASE WHEN t.debit_amount > 0 THEN t.debit_amount ELSE 0 END) as outflow
      FROM transactions t
      JOIN accounts a ON t.account_id = a.account_id
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      WHERE t.txn_date BETWEEN ? AND ? 
        AND g.group_name IN ('Fixed Assets', 'Investments', 'Investing Activities')
      GROUP BY a.account_name
      ORDER BY a.account_name
    `, [from, to]);

    // Get financing activities
    const [financingActivities] = await pool.query(`
      SELECT 
        a.account_name,
        SUM(CASE WHEN t.credit_amount > 0 THEN t.credit_amount ELSE 0 END) as inflow,
        SUM(CASE WHEN t.debit_amount > 0 THEN t.debit_amount ELSE 0 END) as outflow
      FROM transactions t
      JOIN accounts a ON t.account_id = a.account_id
      JOIN subgroups s ON a.subgroup_id = s.subgroup_id
      JOIN groups g ON s.group_id = g.group_id
      WHERE t.txn_date BETWEEN ? AND ? 
        AND g.group_name IN ('Loans', 'Capital', 'Financing Activities')
      GROUP BY a.account_name
      ORDER BY a.account_name
    `, [from, to]);

    // Calculate net cash flows
    const operatingNet = operatingActivities.reduce((sum, activity) => 
      sum + parseFloat(activity.inflow) - parseFloat(activity.outflow), 0);
    const investingNet = investingActivities.reduce((sum, activity) => 
      sum + parseFloat(activity.inflow) - parseFloat(activity.outflow), 0);
    const financingNet = financingActivities.reduce((sum, activity) => 
      sum + parseFloat(activity.inflow) - parseFloat(activity.outflow), 0);
    const netCashFlow = operatingNet + investingNet + financingNet;

    res.json({
      success: true,
      data: {
        report_title: "Cash Flow Statement",
        from_date: from,
        to_date: to,
        operating_activities: {
          items: operatingActivities,
          net: operatingNet
        },
        investing_activities: {
          items: investingActivities,
          net: investingNet
        },
        financing_activities: {
          items: financingActivities,
          net: financingNet
        },
        net_cash_flow: netCashFlow
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};