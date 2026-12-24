-- $29/mo Alumni Continuity memberships and Day-42 review email dedupe.
-- Boot helper ensureAlumniContinuitySchema creates the same tables if missing.
CREATE TABLE IF NOT EXISTS `alumni_continuity_memberships` (
  `id` int AUTO_INCREMENT NOT NULL,
  `userId` int NOT NULL,
  `email` varchar(320) NOT NULL,
  `status` ENUM('active','paused','cancelled') NOT NULL DEFAULT 'cancelled',
  `source` ENUM('stripe','manual') NOT NULL DEFAULT 'stripe',
  `stripeCustomerId` varchar(255) NULL,
  `stripeSubscriptionId` varchar(255) NULL,
  `stripeCheckoutSessionId` varchar(255) NULL,
  `currentPeriodEnd` timestamp NULL,
  `notes` text NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `alumni_continuity_memberships_user` (`userId`)
);

CREATE TABLE IF NOT EXISTS `day42_review_sends` (
  `id` int AUTO_INCREMENT NOT NULL,
  `enrollmentId` int NOT NULL,
  `userId` int NOT NULL,
  `email` varchar(320) NOT NULL,
  `sentAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `day42_review_sends_enrollment` (`enrollmentId`)
);
