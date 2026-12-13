-- Daily app push for seasonal gift campaigns. Also applied on boot by server/ensureCampaignPushSchema.ts.
ALTER TABLE `seasonal_campaigns` ADD `pushEnabled` boolean NOT NULL DEFAULT true;
--> statement-breakpoint
ALTER TABLE `seasonal_campaign_days` ADD `pushMessage` varchar(240) NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `seasonal_campaign_push_runs` (
  `id` int AUTO_INCREMENT NOT NULL,
  `campaignId` int NOT NULL,
  `dayNumber` int NOT NULL,
  `sentCount` int NOT NULL DEFAULT 0,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `seasonal_campaign_push_runs_id` PRIMARY KEY(`id`),
  UNIQUE KEY `seasonal_campaign_push_runs_day` (`campaignId`, `dayNumber`)
);
