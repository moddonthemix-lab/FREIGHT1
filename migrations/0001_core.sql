-- Initial schema. Apply via D1 console or wrangler d1 migrations apply.
CREATE TABLE IF NOT EXISTS companies (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, home_base TEXT, equipment TEXT,
 truck_count INTEGER NOT NULL DEFAULT 0 CHECK(truck_count >= 0),
 service_area TEXT, authority TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS members (
 company_id TEXT NOT NULL REFERENCES companies(id), subject TEXT NOT NULL,
 email TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('owner','admin','member')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(company_id,subject)
);
CREATE TABLE IF NOT EXISTS leads (
 id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id),
 name TEXT NOT NULL, industry TEXT, location TEXT, contact TEXT, email TEXT,
 phone TEXT, source_url TEXT, notes TEXT, followup_date TEXT,
 stage TEXT NOT NULL DEFAULT 'Discovered' CHECK(stage IN ('Discovered','Contacted','Responded','Negotiating','Won','Lost')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(company_id,id)
);
CREATE INDEX IF NOT EXISTS leads_company_stage ON leads(company_id,stage);
CREATE INDEX IF NOT EXISTS leads_company_followup ON leads(company_id,followup_date);
CREATE TABLE IF NOT EXISTS followups (
 id TEXT PRIMARY KEY, company_id TEXT NOT NULL, lead_id TEXT NOT NULL,
 due_at TEXT NOT NULL, notes TEXT, completed_at TEXT,
 FOREIGN KEY(company_id,lead_id) REFERENCES leads(company_id,id)
);
CREATE INDEX IF NOT EXISTS followups_due ON followups(company_id,due_at);
