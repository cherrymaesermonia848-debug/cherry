import { describe, expect, it } from "vitest";
import { administratorCsv } from "@/lib/admin-export";

describe("administratorCsv", () => {
  it("quotes fields and escapes embedded quotes", () => {
    expect(administratorCsv([["Name", "Email"], ["A, \"B\"", "admin@example.test"]]))
      .toBe('"Name","Email"\r\n"A, ""B""","admin@example.test"');
  });

  it("neutralizes spreadsheet formulas including whitespace-prefixed values", () => {
    expect(administratorCsv([["=1+1", " +SUM(A1:A2)", "@cmd", "-2"]]))
      .toBe('"\'=1+1","\' +SUM(A1:A2)","\'@cmd","\'-2"');
  });
});
