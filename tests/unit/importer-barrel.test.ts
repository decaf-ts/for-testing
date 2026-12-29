import * as root from "../../src";
import * as importer from "../../src/importer";
import * as testImporter from "../../src/testImporter";

describe("importer module split", () => {
  it("keeps the testImporter barrel and importer split aligned", () => {
    const barrelExports = Object.keys(testImporter).sort();
    const splitExports = Object.keys(importer).sort();

    expect(barrelExports).toEqual(splitExports);
    expect(barrelExports).toHaveLength(31);
  });

  it("preserves the package root runtime export surface", () => {
    const rootExports = Object.keys(root);

    expect(rootExports).toHaveLength(34);
    expect(rootExports).toEqual(
      expect.arrayContaining([
        "it",
        "expect",
        "createExpect",
        "TestReporter",
        "itReportsOnFailure",
        "ReportExpect",
      ])
    );
  });
});
