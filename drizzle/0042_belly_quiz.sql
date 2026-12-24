-- Belly quiz leads, answers, Belly Type tag, and report token.
CREATE TABLE IF NOT EXISTS `belly_quiz_leads` (
  `id` int AUTO_INCREMENT NOT NULL,
  `email` varchar(320) NOT NULL,
  `firstName` varchar(120) NULL,
  `bellyType` varchar(40) NOT NULL,
  `answersJson` text NOT NULL,
  `scoresJson` text NOT NULL,
  `resultToken` varchar(64) NOT NULL,
  `subscriberId` int NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `belly_quiz_leads_id` PRIMARY KEY(`id`),
  UNIQUE KEY `belly_quiz_leads_email` (`email`),
  UNIQUE KEY `belly_quiz_leads_token` (`resultToken`)
);
