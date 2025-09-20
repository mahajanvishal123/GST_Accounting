CREATE DATABASE IF NOT EXISTS gst_accounting CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gst_accounting;

-- Groups
CREATE TABLE IF NOT EXISTS groups (
  group_id INT AUTO_INCREMENT PRIMARY KEY,
  group_name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Subgroups
CREATE TABLE IF NOT EXISTS subgroups (
  subgroup_id INT AUTO_INCREMENT PRIMARY KEY,
  subgroup_name VARCHAR(100) NOT NULL,
  group_id INT NOT NULL,
  description TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (group_id) REFERENCES groups(group_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Seed top-level groups
INSERT IGNORE INTO groups (group_name, description) VALUES
  ('Assets','Resources owned by the company'),
  ('Liabilities','Obligations payable by the company'),
  ('Income','Revenue accounts'),
  ('Expenses','Cost accounts');

-- Accounts
CREATE TABLE IF NOT EXISTS accounts (
  account_id INT AUTO_INCREMENT PRIMARY KEY,
  account_name VARCHAR(150) NOT NULL,
  subgroup_id INT NOT NULL,
  parent_id INT NULL,
  opening_balance DECIMAL(18,2) NOT NULL DEFAULT 0,
  gst_number VARCHAR(20),
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (subgroup_id) REFERENCES subgroups(subgroup_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (parent_id) REFERENCES accounts(account_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  UNIQUE (subgroup_id, account_name)
) ENGINE=InnoDB;

-- Vouchers (header) with soft-delete flag
CREATE TABLE IF NOT EXISTS vouchers (
  voucher_id INT AUTO_INCREMENT PRIMARY KEY,
  voucher_type ENUM('Sales','Purchase','Payment','Receipt','Contra','Journal') NOT NULL,
  voucher_date DATE NOT NULL,
  narration TEXT,
  reference_no VARCHAR(50),
  is_cancelled TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Voucher Entries (lines)
CREATE TABLE IF NOT EXISTS voucher_entries (
  entry_id INT AUTO_INCREMENT PRIMARY KEY,
  voucher_id INT NOT NULL,
  account_id INT NOT NULL,
  debit_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  credit_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (voucher_id) REFERENCES vouchers(voucher_id)
    ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES accounts(account_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;
