-- Non-deployable migration rehearsal, no network listener or payment API.
-- No credentials, identities or sessions imported into this shadow database.
CREATE SCHEMA nova_sandbox_shadow;
REVOKE ALL ON SCHEMA nova_sandbox_shadow FROM PUBLIC;
SET search_path TO nova_sandbox_shadow, pg_catalog;
CREATE TABLE metadata(key text PRIMARY KEY,value text NOT NULL);
INSERT INTO metadata VALUES('environment','sandbox-shadow-only-v1');
CREATE TABLE accounts(id uuid PRIMARY KEY);
CREATE TABLE receipts(id text PRIMARY KEY CHECK(id ~ '^[0-9]{1,30}$'),account uuid NOT NULL REFERENCES accounts(id),
  product text NOT NULL CHECK(product IN ('com.farhaaz.novastreak.sandbox.coins500','com.farhaaz.novastreak.sandbox.coins2500')),
  amount integer NOT NULL CHECK((product LIKE '%.coins500' AND amount=500) OR (product LIKE '%.coins2500' AND amount=2500)),
  credited boolean NOT NULL,blocked boolean NOT NULL,life_time bigint NOT NULL CHECK (life_time>=0),life_kind text NOT NULL,
  UNIQUE(id,account));
CREATE TABLE receipt_accounting(receipt text PRIMARY KEY REFERENCES receipts(id),
  credited_coins integer NOT NULL CHECK(credited_coins>=0),
  refunded_coins integer NOT NULL CHECK(refunded_coins BETWEEN 0 AND credited_coins),
  target_percentage integer CHECK(target_percentage BETWEEN 0 AND 100000),
  snapshot_time bigint NOT NULL CHECK(snapshot_time>=0));
CREATE TABLE refund_events(id bigint PRIMARY KEY,receipt text NOT NULL REFERENCES receipts(id),
  kind text NOT NULL,event_time bigint NOT NULL CHECK(event_time>0),
  percentage integer NOT NULL CHECK(percentage BETWEEN 0 AND 100000),
  coin_delta integer NOT NULL,notification_id text,transaction_signed_date bigint NOT NULL,
  UNIQUE(receipt,kind,event_time,percentage));
CREATE TABLE entries(id bigint PRIMARY KEY,account uuid NOT NULL REFERENCES accounts(id),event_key text UNIQUE NOT NULL,
  delta bigint NOT NULL CHECK(delta<>0));
CREATE INDEX entries_by_account ON entries(account);
CREATE TABLE notifications(id text PRIMARY KEY,fingerprint text NOT NULL,result text NOT NULL);
CREATE TABLE review(id text PRIMARY KEY,reason text NOT NULL,receipt text,account uuid);
CREATE TABLE orders(account uuid NOT NULL REFERENCES accounts(id),action uuid NOT NULL,item text NOT NULL,
  price integer NOT NULL CHECK((item='magnet' AND price=200) OR (item='shield' AND price=450)),PRIMARY KEY(account,action));
CREATE TABLE inventory(account uuid NOT NULL REFERENCES accounts(id),item text NOT NULL CHECK(item IN ('magnet','shield')),
  count integer NOT NULL CHECK(count BETWEEN 0 AND 9),PRIMARY KEY(account,item));
CREATE VIEW wallet_totals AS
  SELECT a.id, COALESCE(SUM(e.delta),0)::bigint AS balance
  FROM accounts a LEFT JOIN entries e ON e.account=a.id GROUP BY a.id;
