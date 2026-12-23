import assert from "node:assert/strict";
import { test } from "node:test";
import { isSeedListing } from "../lib/seedListing";

test("seed/scale URIs are not sellable listings", () => {
  assert.equal(isSeedListing("test://scale/45"), true);
  assert.equal(isSeedListing("demo://seed/1"), true);
  assert.equal(isSeedListing("ipfs://bafkreiabc"), false);
  assert.equal(isSeedListing("local-vault://0xabc"), false);
  assert.equal(isSeedListing(undefined), false);
});
