import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAccessPlayerArea,
  normalizeAppRole,
  normalizeOnboardingRole,
} from "./user-role";

describe("normalizeAppRole", () => {
  it("normalizes supported role aliases", () => {
    assert.equal(normalizeAppRole("admin"), "admin");
    assert.equal(normalizeAppRole("owner"), "owner");
    assert.equal(normalizeAppRole("FUTSAL_OWNER"), "owner");
    assert.equal(normalizeAppRole("player"), "player");
  });

  it("rejects unknown or missing roles", () => {
    assert.equal(normalizeAppRole("superuser"), null);
    assert.equal(normalizeAppRole(undefined), null);
  });

  it("only migrates player and owner roles from onboarding metadata", () => {
    assert.equal(normalizeOnboardingRole("player"), "player");
    assert.equal(normalizeOnboardingRole("FUTSAL_OWNER"), "owner");
    assert.equal(normalizeOnboardingRole("admin"), null);
    assert.equal(normalizeOnboardingRole("unknown"), null);
  });

  it("allows only players into player features", () => {
    assert.equal(canAccessPlayerArea("player"), true);
    assert.equal(canAccessPlayerArea("owner"), false);
    assert.equal(canAccessPlayerArea("admin"), false);
    assert.equal(canAccessPlayerArea(null), false);
  });
});
