CREATE TABLE IF NOT EXISTS `seasonal_campaigns` (
  `id` int AUTO_INCREMENT NOT NULL,
  `slug` varchar(80) NOT NULL,
  `title` varchar(255) NOT NULL,
  `subtitle` text NULL,
  `theme` varchar(40) NOT NULL DEFAULT 'christmas',
  `startDate` date NOT NULL,
  `timezone` varchar(64) NOT NULL DEFAULT 'America/Denver',
  `isActive` boolean NOT NULL DEFAULT true,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `seasonal_campaigns_id` PRIMARY KEY(`id`),
  UNIQUE KEY `seasonal_campaigns_slug` (`slug`)
);

CREATE TABLE IF NOT EXISTS `seasonal_campaign_days` (
  `id` int AUTO_INCREMENT NOT NULL,
  `campaignId` int NOT NULL,
  `dayNumber` int NOT NULL,
  `title` varchar(255) NOT NULL,
  `teaser` varchar(255) NULL,
  `description` text NULL,
  `giftType` varchar(16) NOT NULL DEFAULT 'pdf',
  `giftUrl` varchar(1000) NULL,
  `recipeBody` text NULL,
  `imageUrl` varchar(1000) NULL,
  `isBonus` boolean NOT NULL DEFAULT false,
  CONSTRAINT `seasonal_campaign_days_id` PRIMARY KEY(`id`),
  UNIQUE KEY `seasonal_campaign_days_day` (`campaignId`, `dayNumber`, `isBonus`)
);

CREATE TABLE IF NOT EXISTS `seasonal_campaign_signups` (
  `id` int AUTO_INCREMENT NOT NULL,
  `campaignId` int NOT NULL,
  `email` varchar(320) NOT NULL,
  `firstName` varchar(120) NULL,
  `source` varchar(8) NOT NULL DEFAULT 'web',
  `userId` int NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `seasonal_campaign_signups_id` PRIMARY KEY(`id`),
  UNIQUE KEY `seasonal_campaign_signups_email` (`campaignId`, `email`)
);
