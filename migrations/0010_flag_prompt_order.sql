-- The server shuffles a Flag It run once. Its ordered country ids are kept for replay at finish.
ALTER TABLE blitz ADD COLUMN flag_order TEXT;
