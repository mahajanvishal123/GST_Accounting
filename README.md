# GST Accounting API — Step 3 Complete (Groups, Subgroups, Accounts, Vouchers)

## Setup
1) npm i
2) Copy .env.example -> .env (set DB creds)
3) Import sql/schema.sql in phpMyAdmin (DB: gst_accounting)
4) npm run dev
5) Health: http://localhost:4000/health

## Key Endpoints
- Groups:      /api/groups  (POST, GET, GET/:id, PATCH/:id, DELETE/:id, GET/:group_id/subgroups)
- Subgroups:   /api/subgroups  (POST, GET, GET/:id, PATCH/:id, DELETE/:id)
- Accounts:    /api/accounts  (POST, GET, GET/:id, PATCH/:id, DELETE/:id, GET:/tree, GET:/by-subgroup/:subgroup_id)
- Vouchers:    /api/vouchers  (POST, GET, GET/:id, DELETE/:id soft cancel)

## Notes
- Sum(Debit) must equal Sum(Credit) for vouchers.
- Accounts must be active to be used in vouchers.
- Soft delete vouchers via DELETE /api/vouchers/:id (marks is_cancelled=1).
