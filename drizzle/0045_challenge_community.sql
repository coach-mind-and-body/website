-- Challenge hub, group feed, group challenges, and push controls.
-- Boot helper ensureChallengeHubSchema creates the same tables if missing.
-- Push channels default OFF. Deploy never sends.

CREATE TABLE IF NOT EXISTS `challenge_hub_settings` (
  `id` int NOT NULL,
  `facebookGroupUrl` varchar(500) NULL,
  `dailyReminderEnabled` boolean NOT NULL DEFAULT false,
  `dailyReminderTime` varchar(5) NOT NULL DEFAULT '08:00',
  `liveEventEnabled` boolean NOT NULL DEFAULT false,
  `coachPostEnabled` boolean NOT NULL DEFAULT false,
  `scheduledPushEnabled` boolean NOT NULL DEFAULT false,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);

CREATE TABLE IF NOT EXISTS `belly_reset_day_content` (
  `dayNumber` int NOT NULL,
  `myth` varchar(255) NOT NULL,
  `truth` varchar(255) NOT NULL,
  `practice` varchar(255) NOT NULL,
  `fuel` text NOT NULL,
  `move` text NOT NULL,
  `reset` text NOT NULL,
  `videoUrl` varchar(1000) NULL,
  `action` text NULL,
  `liveTime` varchar(120) NULL,
  `liveUrl` varchar(1000) NULL,
  PRIMARY KEY (`dayNumber`)
);

ALTER TABLE `belly_reset_giveaway_draws`
  ADD COLUMN `announcedAt` timestamp NULL;

CREATE TABLE IF NOT EXISTS `challenge_groups` (
  `id` int AUTO_INCREMENT NOT NULL,
  `slug` varchar(80) NOT NULL,
  `title` varchar(160) NOT NULL,
  `kind` varchar(24) NOT NULL,
  `description` text NULL,
  `startDate` date NULL,
  `endDate` date NULL,
  `dailyGoal` varchar(255) NULL,
  `joinOpen` boolean NOT NULL DEFAULT true,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `challenge_groups_slug` (`slug`)
);

CREATE TABLE IF NOT EXISTS `challenge_group_members` (
  `id` int AUTO_INCREMENT NOT NULL,
  `groupId` int NOT NULL,
  `userId` int NULL,
  `email` varchar(320) NOT NULL,
  `joinedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `challenge_group_members_email` (`groupId`, `email`)
);

CREATE TABLE IF NOT EXISTS `challenge_posts` (
  `id` int AUTO_INCREMENT NOT NULL,
  `groupId` int NOT NULL,
  `userId` int NOT NULL,
  `email` varchar(320) NOT NULL,
  `displayName` varchar(80) NOT NULL,
  `body` text NOT NULL,
  `photoUrl` varchar(1000) NULL,
  `pinned` boolean NOT NULL DEFAULT false,
  `hidden` boolean NOT NULL DEFAULT false,
  `deleted` boolean NOT NULL DEFAULT false,
  `coachPost` boolean NOT NULL DEFAULT false,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);

CREATE TABLE IF NOT EXISTS `challenge_post_likes` (
  `id` int AUTO_INCREMENT NOT NULL,
  `postId` int NOT NULL,
  `userId` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `challenge_post_likes_user` (`postId`, `userId`)
);

CREATE TABLE IF NOT EXISTS `challenge_post_comments` (
  `id` int AUTO_INCREMENT NOT NULL,
  `postId` int NOT NULL,
  `userId` int NOT NULL,
  `displayName` varchar(80) NOT NULL,
  `body` text NOT NULL,
  `hidden` boolean NOT NULL DEFAULT false,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);

CREATE TABLE IF NOT EXISTS `challenge_post_reports` (
  `id` int AUTO_INCREMENT NOT NULL,
  `postId` int NOT NULL,
  `userId` int NOT NULL,
  `reason` varchar(280) NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);

CREATE TABLE IF NOT EXISTS `challenge_group_checkins` (
  `id` int AUTO_INCREMENT NOT NULL,
  `groupId` int NOT NULL,
  `email` varchar(320) NOT NULL,
  `dayDate` date NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `challenge_group_checkins_day` (`groupId`, `email`, `dayDate`)
);

CREATE TABLE IF NOT EXISTS `challenge_hub_push_jobs` (
  `id` int AUTO_INCREMENT NOT NULL,
  `title` varchar(160) NOT NULL,
  `body` varchar(280) NOT NULL,
  `audience` varchar(40) NOT NULL,
  `groupId` int NULL,
  `sendAt` timestamp NULL,
  `status` varchar(24) NOT NULL DEFAULT 'draft',
  `sentCount` int NOT NULL DEFAULT 0,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);

CREATE TABLE IF NOT EXISTS `challenge_hub_push_runs` (
  `id` int AUTO_INCREMENT NOT NULL,
  `runKey` varchar(80) NOT NULL,
  `sentCount` int NOT NULL DEFAULT 0,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `challenge_hub_push_runs_key` (`runKey`)
);
