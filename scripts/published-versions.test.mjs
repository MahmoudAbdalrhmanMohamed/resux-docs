// The version the pages print is now read from the registry, so the parts worth holding are the ones
// that decide what gets printed: which strings count as a version, what happens when the registry
// answers with something else, and that an unknown placeholder fails instead of shipping.
import assert from "node:assert/strict";
import test from "node:test";
import {
  assertStableVersion,
  fetchLatestVersion,
  loadPublishedVersions,
} from "../docs/.vitepress/published-versions.mjs";
import {
  replaceVersionTokens,
  versionTokenValues,
} from "../docs/.vitepress/version-tokens.mjs";

function registryAnswer(payload, { status = 200 } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: status >= 200 && status < 300,
      status,
      async json() {
        return payload;
      },
    };
  };
  return { fetchImpl, calls };
}

test("only a stable semver version is printable", () => {
  assert.equal(assertStableVersion("1.11.1", "test"), "1.11.1");
  for (const rejected of ["latest", "1.11", "v1.11.1", "1.11.1-rc.1", "", undefined, 111]) {
    assert.throws(() => assertStableVersion(rejected, "test"), /not a stable semver version/);
  }
});

test("the registry version is read from the fixed registry origin and validated", async () => {
  const { fetchImpl, calls } = registryAnswer({ version: "1.11.1" });
  assert.equal(await fetchLatestVersion("resuxjs", { fetchImpl }), "1.11.1");
  assert.equal(calls[0].url, "https://registry.npmjs.org/resuxjs/latest");
});

test("a registry answer that is not a version fails instead of being printed", async () => {
  const { fetchImpl } = registryAnswer({ version: "1.11.1-rc.2" });
  await assert.rejects(() => fetchLatestVersion("resuxjs", { fetchImpl }), /not a stable semver version/);
});

test("an unavailable registry fails the build rather than falling back to a literal", async () => {
  const { fetchImpl } = registryAnswer({}, { status: 503 });
  await assert.rejects(
    () => loadPublishedVersions({ fetchImpl }),
    /will not print one it could not verify: the npm registry answered HTTP 503/
  );
});

test("both packages the pages name are read", async () => {
  const fetchImpl = async (url) => ({
    ok: true,
    status: 200,
    async json() {
      return { version: url.includes("create-resuxjs") ? "1.12.0" : "1.11.1" };
    },
  });
  assert.deepEqual(await loadPublishedVersions({ fetchImpl }), {
    resux: "1.11.1",
    createResux: "1.12.0",
  });
});

test("tokens carry the version, the minor line and the scaffolder version", () => {
  const values = versionTokenValues({ resux: "1.11.1", createResux: "1.12.0" });
  assert.deepEqual(values, {
    RESUX_VERSION: "1.11.1",
    RESUX_VERSION_LINE: "1.11.x",
    CREATE_RESUX_VERSION: "1.12.0",
  });
  assert.equal(
    replaceVersionTokens("Current release: %%RESUX_VERSION%%, line %%RESUX_VERSION_LINE%%", values),
    "Current release: 1.11.1, line 1.11.x"
  );
  assert.equal(
    replaceVersionTokens("npx create-resuxjs@%%CREATE_RESUX_VERSION%% my-app", values),
    "npx create-resuxjs@1.12.0 my-app"
  );
});

test("an unknown token fails the build instead of reaching a reader", () => {
  const values = versionTokenValues({ resux: "1.11.1", createResux: "1.11.1" });
  assert.throws(() => replaceVersionTokens("%%RESUX_VERSOIN%%", values), /unknown documentation version token/);
});

test("text without tokens is left alone", () => {
  const values = versionTokenValues({ resux: "1.11.1", createResux: "1.11.1" });
  assert.equal(replaceVersionTokens("nothing to fill", values), "nothing to fill");
  assert.equal(replaceVersionTokens(undefined, values), undefined);
});
