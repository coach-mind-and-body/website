-- Cloudflare Stream fields for paywalled follow-along workouts.
-- YouTube/Vimeo rows keep videoUrl; Stream rows may leave videoUrl empty.
ALTER TABLE `workout_videos`
  ADD COLUMN `streamUid` varchar(64) NULL,
  ADD COLUMN `visibility` ENUM('members','teaser') NOT NULL DEFAULT 'members',
  ADD COLUMN `durationSeconds` int NULL,
  ADD COLUMN `thumbnailUrl` varchar(1000) NULL,
  ADD COLUMN `streamStatus` ENUM('pending','ready','error') NULL;
