import 'dotenv/config';
import express from 'express';
import groupsRouter from './src/routes/group.routes.js';
import subgroupsRouter from './src/routes/subgroup.routes.js';
import accountsRouter from './src/routes/account.routes.js';
import vouchersRouter from './src/routes/voucher.routes.js';
import transactionsRouter from './src/routes/transactions.routes.js';
import reportsRoutes from './src/routes/reports.routes.js';
const app = express();
app.use(express.json());

// Health
app.get('/health', (req, res) => res.json({ ok: true }));

// Routes
app.use('/api/groups', groupsRouter);
app.use('/api/subgroups', subgroupsRouter);
app.use('/api/accounts', accountsRouter);
app.use('/api/vouchers', vouchersRouter);
app.use('/api/transaction', transactionsRouter);// Import the reports routes


// Add this line after your other app.use() statements
app.use('/api/reports', reportsRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
