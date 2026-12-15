import { describe, expect, it } from "vitest";
import { buildSeed } from "@/lib/mock/seed";
import {
  DemographicsFormSchema,
  EMPTY_DEMOGRAPHICS,
  formValuesToCreate,
  formValuesToPatch,
  patientToFormValues,
} from "./demographics";
import { ageFromBirthDate, formatAddress, formatBirthDate } from "./format";

const valid = {
  ...EMPTY_DEMOGRAPHICS,
  givenName: "Ada",
  familyName: "Lovelace",
  birthDate: "1990-04-05",
  gender: "female",
  phone: "(555) 010-2030",
};

const messages = (input: object) => {
  const r = DemographicsFormSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
};

describe("demographics validation", () => {
  it("accepts the minimum a receptionist needs", () => {
    expect(messages(valid)).toEqual([]);
  });

  it("gives friendly messages for the required fields", () => {
    const m = messages(EMPTY_DEMOGRAPHICS);
    expect(m).toContain("givenName: Enter a first name");
    expect(m).toContain("familyName: Enter a last name");
    expect(m).toContain("birthDate: Enter your date of birth");
    expect(m).toContain("gender: Choose an option");
    expect(m.some((x) => x.startsWith("phone:"))).toBe(true);
  });

  it("rejects future and impossible birth dates, bad phone and bad email", () => {
    expect(messages({ ...valid, birthDate: "2999-01-01" })).toContain(
      "birthDate: Date of birth cannot be in the future",
    );
    expect(messages({ ...valid, birthDate: "1850-01-01" })).toContain(
      "birthDate: Enter a date after 1900",
    );
    expect(messages({ ...valid, phone: "12ab" }).some((x) => x.startsWith("phone:"))).toBe(true);
    expect(messages({ ...valid, email: "nope" })).toContain("email: Enter a valid email address");
  });

  it("requires all three emergency contact fields once one is filled", () => {
    const m = messages({ ...valid, emergencyName: "Sam" });
    expect(m).toContain("emergencyRelationship: Enter how they are related to you");
    expect(m).toContain("emergencyPhone: Enter the contact's phone number");
    expect(
      messages({
        ...valid,
        emergencyName: "Sam",
        emergencyRelationship: "Brother",
        emergencyPhone: "555-0199",
      }),
    ).toEqual([]);
  });
});

describe("demographics mapping", () => {
  const seeded = () => buildSeed(new Date(2026, 2, 4)).patients[0];

  it("round-trips a seeded patient without losing data", () => {
    const p = seeded();
    const values = patientToFormValues(p);
    const patch = formValuesToPatch(values, p);
    expect(patch.name).toMatchObject({ given: p.name.given, family: p.name.family });
    expect(patch.birthDate).toBe(p.birthDate);
    expect(patch.gender).toBe(p.gender);
    expect(patch.telecom).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ system: "phone", value: values.phone }),
        expect.objectContaining({ system: "email", value: values.email }),
      ]),
    );
    expect(patch.emergencyContact).toEqual(p.emergencyContact);
    expect(patch.address?.line).toEqual(p.address?.line);
  });

  it("leaves an unchosen sex blank for a brand-new self-registered patient", () => {
    const p = { ...seeded(), gender: "unknown" as const, demographicsComplete: false };
    expect(patientToFormValues(p).gender).toBe("");
    expect(patientToFormValues({ ...p, demographicsComplete: true }).gender).toBe("unknown");
  });

  it("a step patch only touches that step's data", () => {
    const p = seeded();
    const personalOnly = formValuesToPatch({ givenName: "Zed", familyName: "Quinn" }, p);
    expect(Object.keys(personalOnly).sort()).toEqual(["name", "preferredLanguage"].sort());
    const contactOnly = formValuesToPatch({ phone: "555-0000" }, p);
    expect(contactOnly.name).toBeUndefined();
    expect(contactOnly.telecom?.find((t) => t.system === "phone")?.value).toBe("555-0000");
  });

  it("clears the address / emergency contact when the fields are emptied", () => {
    const p = seeded();
    const patch = formValuesToPatch(
      {
        ...patientToFormValues(p),
        addressLine: "",
        city: "",
        state: "",
        postalCode: "",
        emergencyName: "",
        emergencyRelationship: "",
        emergencyPhone: "",
      },
      p,
    );
    expect(patch.address).toBeUndefined();
    expect("address" in patch).toBe(true);
    expect(patch.emergencyContact).toBeUndefined();
    expect("emergencyContact" in patch).toBe(true);
  });

  it("builds a create payload that is active and complete", () => {
    const parsed = DemographicsFormSchema.parse(valid);
    const c = formValuesToCreate(parsed);
    expect(c).toMatchObject({
      name: { given: ["Ada"], family: "Lovelace" },
      gender: "female",
      status: "active",
      demographicsComplete: true,
    });
  });
});

describe("format helpers", () => {
  it("formats calendar dates without timezone shift", () => {
    expect(formatBirthDate("1990-04-05")).toBe("Apr 5, 1990");
    expect(formatBirthDate(undefined)).toBe("-");
  });

  it("computes age around the birthday", () => {
    const today = new Date(2026, 3, 4);
    expect(ageFromBirthDate("1990-04-05", today)).toBe(35);
    expect(ageFromBirthDate("1990-04-04", today)).toBe(36);
    expect(ageFromBirthDate("2999-01-01", today)).toBeNull();
  });

  it("formats an address on one line", () => {
    expect(
      formatAddress({ line: ["1 Main St"], city: "Testville", state: "TX", postalCode: "75001" }),
    ).toBe("1 Main St, Testville, TX 75001");
    expect(formatAddress(undefined)).toBe("");
  });
});
