-- For a disposable fixture only, run as schema owner.
CREATE ROLE nova_fixture_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
GRANT USAGE ON SCHEMA nova_payment_lab TO nova_fixture_runtime;
GRANT SELECT ON ALL TABLES IN SCHEMA nova_payment_lab TO nova_fixture_runtime;
GRANT INSERT ON nova_payment_lab.accounts,nova_payment_lab.identities,nova_payment_lab.challenges,nova_payment_lab.sessions,nova_payment_lab.receipts,nova_payment_lab.receipt_accounting,nova_payment_lab.refund_events,nova_payment_lab.entries,nova_payment_lab.notifications,nova_payment_lab.review,nova_payment_lab.orders,nova_payment_lab.inventory TO nova_fixture_runtime;
GRANT UPDATE(credited,blocked,life_time,life_kind) ON nova_payment_lab.receipts TO nova_fixture_runtime;
GRANT UPDATE(credited_coins,refunded_coins,target_percentage,snapshot_time) ON nova_payment_lab.receipt_accounting TO nova_fixture_runtime;
GRANT UPDATE(count) ON nova_payment_lab.inventory TO nova_fixture_runtime;
GRANT DELETE ON nova_payment_lab.challenges,nova_payment_lab.sessions TO nova_fixture_runtime;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA nova_payment_lab TO nova_fixture_runtime;
