-- Gift calendar signups as a newsletter audience
ALTER TABLE `email_newsletters`
  MODIFY COLUMN `audienceGroup` ENUM('finance','health','all','snack_hack','real_food_reset','gift_calendar') NOT NULL DEFAULT 'health';
