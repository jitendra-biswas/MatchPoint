import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canUsePlayerFeatures } from "./client-authorization";

describe("canUsePlayerFeatures", () => {
  it("allows verified players with a trusted or onboarding role", () => {
    assert.equal(
      canUsePlayerFeatures({
        publicMetadata: { role: "player" },
        primaryEmailAddress: { verification: { status: "verified" } },
      }),
      true,
    );
    assert.equal(
      canUsePlayerFeatures({
        unsafeMetadata: { role: "player" },
        primaryEmailAddress: { verification: { status: "verified" } },
      }),
      true,
    );
  });

  it("rejects owners, admins, and players without a verified primary email", () => {
    const verifiedEmail = {
      primaryEmailAddress: { verification: { status: "verified" } },
    };
    assert.equal(
      canUsePlayerFeatures({
        ...verifiedEmail,
        publicMetadata: { role: "owner" },
      }),
      false,
    );
    assert.equal(
      canUsePlayerFeatures({
        ...verifiedEmail,
        publicMetadata: { role: "admin" },
      }),
      false,
    );
    assert.equal(
      canUsePlayerFeatures({
        publicMetadata: { role: "player" },
        primaryEmailAddress: { verification: { status: "unverified" } },
      }),
      false,
    );
  });
});
