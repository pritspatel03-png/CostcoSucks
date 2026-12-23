-- When the receipt was printed, as 24-hour HH:MM. Empty when it isn't on the receipt.
alter table expenses add column if not exists purchase_time text check (purchase_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
