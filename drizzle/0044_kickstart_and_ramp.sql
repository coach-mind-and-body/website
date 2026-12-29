-- Single-use Kickstart tokens and personal ramp-up start for paid challenge signups.
ALTER TABLE `belly_reset_signups`
  ADD COLUMN `kickstartToken` varchar(64) NULL,
  ADD COLUMN `kickstartUsedAt` timestamp NULL;

ALTER TABLE `belly_reset_ramp_signups`
  ADD COLUMN `source` varchar(24) NOT NULL DEFAULT 'free',
  ADD COLUMN `rampStartedAt` timestamp NULL;
