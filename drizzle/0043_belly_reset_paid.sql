-- Paid 5-Day Belly Reset, ramp-up, giveaways, referrals, remarketing.
-- Boot helper ensureBellyResetSchema creates the same tables/columns if missing.

ALTER TABLE `belly_reset_settings`
  ADD COLUMN `rampStartDate` date NULL,
  ADD COLUMN `rampEndDate` date NULL,
  ADD COLUMN `remarketingEnabled` boolean NOT NULL DEFAULT false;

ALTER TABLE `belly_reset_signups`
  ADD COLUMN `paidAt` timestamp NULL,
  ADD COLUMN `stripeSessionId` varchar(255) NULL,
  ADD COLUMN `referralCode` varchar(24) NULL,
  ADD COLUMN `referredByCode` varchar(24) NULL,
  ADD COLUMN `scoreDay0Json` text NULL,
  ADD COLUMN `scoreDay1Json` text NULL,
  ADD COLUMN `scoreDay5Json` text NULL,
  ADD COLUMN `rewardEarnedAt` timestamp NULL,
  ADD COLUMN `rewardChoice` varchar(40) NULL;

CREATE TABLE IF NOT EXISTS `belly_reset_pending_checkouts` (
  `id` int AUTO_INCREMENT NOT NULL,
  `email` varchar(320) NOT NULL,
  `firstName` varchar(120) NULL,
  `bellyType` varchar(40) NULL,
  `referredByCode` varchar(24) NULL,
  `stripeSessionId` varchar(255) NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `belly_reset_pending_session` (`stripeSessionId`)
);

CREATE TABLE IF NOT EXISTS `belly_reset_ramp_signups` (
  `id` int AUTO_INCREMENT NOT NULL,
  `email` varchar(320) NOT NULL,
  `firstName` varchar(120) NULL,
  `bellyType` varchar(40) NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `belly_reset_ramp_email` (`email`)
);

CREATE TABLE IF NOT EXISTS `belly_reset_ramp_goals` (
  `dayIndex` int NOT NULL,
  `subject` varchar(255) NOT NULL,
  `body` text NOT NULL,
  `weekChallenge` text NULL,
  PRIMARY KEY (`dayIndex`)
);

CREATE TABLE IF NOT EXISTS `belly_reset_ramp_sends` (
  `id` int AUTO_INCREMENT NOT NULL,
  `signupId` int NOT NULL,
  `dayIndex` int NOT NULL,
  `sentAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `belly_reset_ramp_sends_day` (`signupId`, `dayIndex`)
);

CREATE TABLE IF NOT EXISTS `belly_reset_giveaway_entries` (
  `id` int AUTO_INCREMENT NOT NULL,
  `dayDate` date NOT NULL,
  `name` varchar(120) NOT NULL,
  `email` varchar(320) NOT NULL,
  `posted` text NOT NULL,
  `link` varchar(1000) NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);

CREATE TABLE IF NOT EXISTS `belly_reset_giveaway_draws` (
  `id` int AUTO_INCREMENT NOT NULL,
  `dayDate` date NOT NULL,
  `winnerEntryId` int NOT NULL,
  `winnerName` varchar(120) NOT NULL,
  `winnerEmail` varchar(320) NOT NULL,
  `drawnAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);

CREATE TABLE IF NOT EXISTS `belly_reset_remarketing_sends` (
  `id` int AUTO_INCREMENT NOT NULL,
  `email` varchar(320) NOT NULL,
  `step` int NOT NULL,
  `sentAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `belly_reset_remarketing_step` (`email`, `step`)
);
