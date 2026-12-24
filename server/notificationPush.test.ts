import { describe, expect, it, vi } from "vitest";
import { notifyAdminsOfIntake, notifyClientsOfForm } from "./notificationPush";

describe("admin and client push delivery", () => {
  it("sends an intake alert to admin device tokens and forgets dead ones", async () => {
    const send = vi.fn().mockResolvedValue({
      sent: 1,
      failed: 1,
      removed: ["bb".repeat(32)],
      skipped: false,
    });
    const forgetTokens = vi.fn().mockResolvedValue(undefined);
    await notifyAdminsOfIntake(
      { name: "Ava" },
      {
        tokens: async () => ["aa".repeat(32), "bb".repeat(32)],
        send,
        forgetTokens,
        config: null,
      }
    );
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].tokens).toEqual(["aa".repeat(32), "bb".repeat(32)]);
    expect(send.mock.calls[0][0].alert.title).toBe("New intake");
    expect(forgetTokens).toHaveBeenCalledWith(["bb".repeat(32)]);
  });

  it("sends a published form to each listed client", async () => {
    const send = vi.fn().mockResolvedValue({ sent: 1, failed: 0, removed: [], skipped: false });
    await notifyClientsOfForm(
      { formId: 9, title: "Week 1", userIds: [4, 4, 7] },
      {
        tokensForUser: async (userId) => (userId === 4 ? ["cc".repeat(32)] : []),
        send,
        forgetTokens: async () => {},
        config: null,
      }
    );
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0].data.formId).toBe(9);
  });
});
