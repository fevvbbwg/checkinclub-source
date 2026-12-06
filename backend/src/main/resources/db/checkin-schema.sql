-- Keep existing local check-ins and add the optional difficulty answer.
ALTER TABLE IF EXISTS checkins ADD COLUMN IF NOT EXISTS difficulty VARCHAR(20);
