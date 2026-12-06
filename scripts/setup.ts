import sample from "../examples/riya.json" with { type: "json" };
import { openCatalog, openRuntime, seedSample } from "../src/server/storage.ts";

const catalog = openCatalog();
try {
  const runtime = openRuntime();
  try {
    seedSample(runtime, sample);
    const counts = catalog
      .prepare(
        `
      SELECT (SELECT count(*) FROM company) AS companies, (SELECT count(*) FROM founder) AS founders
    `,
      )
      .get();
    const projects = runtime
      .prepare("SELECT count(*) AS n FROM project WHERE profile_id = ?")
      .get(sample.id);
    console.log(
      `Catalog ready: ${counts?.companies} companies, ${counts?.founders} founders.`,
    );
    console.log(
      `Private runtime ready: ${sample.label}, ${projects?.n} saved projects.`,
    );
  } finally {
    runtime.close();
  }
} finally {
  catalog.close();
}
