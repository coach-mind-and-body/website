import { mkdirSync, writeFileSync } from "fs";
import { REMARKETING_EMAIL_DEFAULTS, sampleRemarketingMergeValues } from "../shared/bellyResetRemarketing";
import { renderDefaultRemarketingEmail } from "../server/emails/bellyResetRemarketing";

const outDir = "email-previews";
mkdirSync(outDir, { recursive: true });
const values = sampleRemarketingMergeValues();

for (const email of REMARKETING_EMAIL_DEFAULTS) {
  const rendered = renderDefaultRemarketingEmail(email.step, values);
  writeFileSync(`${outDir}/${email.emailKey}.html`, rendered.html);
  console.log(`${email.emailKey}\t${rendered.subject}\t${email.imageFile}`);
}
