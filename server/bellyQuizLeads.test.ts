import { describe, expect, it } from "vitest";
import { createMemoryBellyQuizLeadStore, saveBellyQuizLead } from "./bellyQuizLeads";

const HORMONE_ANSWERS = ["H", "H", "H", "H", "C", "G", "F", "C"];
const TIE_ANSWERS = ["H", "H", "H", "H", "C", "C", "C", "C"];

describe("saveBellyQuizLead", () => {
  it("persists a new lead with the scored Belly Type tag", async () => {
    const store = createMemoryBellyQuizLeadStore();
    const result = await saveBellyQuizLead(store, {
      email: "Ava@Example.com",
      firstName: "Ava",
      answers: HORMONE_ANSWERS,
    });

    expect(result.created).toBe(true);
    expect(result.lead.email).toBe("ava@example.com");
    expect(result.lead.firstName).toBe("Ava");
    expect(result.lead.bellyType).toBe("belly-hormone");
    expect(result.scored.tag).toBe("belly-hormone");
    expect(JSON.parse(result.lead.answersJson)).toEqual(HORMONE_ANSWERS);
    expect(result.lead.resultToken).toHaveLength(24);

    const stored = await store.findByEmail("ava@example.com");
    expect(stored?.bellyType).toBe("belly-hormone");
  });

  it("stores Perfect Storm when two types tie", async () => {
    const store = createMemoryBellyQuizLeadStore();
    const result = await saveBellyQuizLead(store, {
      email: "brooke@example.com",
      firstName: "Brooke",
      answers: TIE_ANSWERS,
    });

    expect(result.lead.bellyType).toBe("belly-perfectstorm");
    expect((await store.findByToken(result.lead.resultToken))?.bellyType).toBe("belly-perfectstorm");
  });

  it("updates the tag on retake and keeps the same report token", async () => {
    const store = createMemoryBellyQuizLeadStore();
    const first = await saveBellyQuizLead(store, {
      email: "camila@example.com",
      firstName: "Camila",
      answers: HORMONE_ANSWERS,
    });
    const second = await saveBellyQuizLead(store, {
      email: "camila@example.com",
      firstName: "Cami",
      answers: ["G", "G", "G", "G", "G", "H", "C", "F"],
    });

    expect(second.created).toBe(false);
    expect(second.lead.id).toBe(first.lead.id);
    expect(second.lead.resultToken).toBe(first.lead.resultToken);
    expect(second.lead.firstName).toBe("Cami");
    expect(second.lead.bellyType).toBe("belly-gut");
    expect(await store.list()).toHaveLength(1);
  });
});
