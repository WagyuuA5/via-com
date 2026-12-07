import { describe, expect, it } from "vitest";
// @ts-expect-error ESM script module without .d.ts declarations
import { analyzeRpcCoverage, runRepoRpcCoverageAudit } from "../../../../scripts/check-rpc-coverage.mjs";

type RpcEntry = { name: string };

describe("scripts/check-rpc-coverage.mjs (migration-derived parser)", () => {
  it("mendeteksi fungsi client-callable baru yang belum memiliki tes", () => {
    const res = analyzeRpcCoverage(
      [
        {
          file: "0001_init.sql",
          sql: `
            CREATE OR REPLACE FUNCTION public.new_untested_rpc(p_id uuid)
            RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN RETURN true; END; $$;
            REVOKE ALL ON FUNCTION public.new_untested_rpc(uuid) FROM PUBLIC;
            GRANT EXECUTE ON FUNCTION public.new_untested_rpc(uuid) TO authenticated;
          `,
        },
      ],
      [{ file: "01_test.sql", sql: "SELECT 1;" }],
      {}
    );
    expect(res.clientFns.map((f: RpcEntry) => f.name)).toEqual([
      "new_untested_rpc",
    ]);
    expect(res.uncovered.map((f: RpcEntry) => f.name)).toEqual([
      "new_untested_rpc",
    ]);
  });

  it("tidak menghitung fungsi yang dihapus lewat DROP FUNCTION", () => {
    const res = analyzeRpcCoverage(
      [
        {
          file: "0001_create.sql",
          sql: `
            CREATE FUNCTION public.obsolete_rpc() RETURNS void LANGUAGE plpgsql AS $$ BEGIN END; $$;
          `,
        },
        {
          file: "0002_drop.sql",
          sql: `DROP FUNCTION IF EXISTS public.obsolete_rpc();`,
        },
      ],
      [],
      {}
    );
    expect(res.allFns).toHaveLength(0);
    expect(res.clientFns).toHaveLength(0);
    expect(res.uncovered).toHaveLength(0);
  });

  it("mengecualikan fungsi trigger dan fungsi yang di-REVOKE dari PUBLIC/anon/authenticated", () => {
    const res = analyzeRpcCoverage(
      [
        {
          file: "0001_internal.sql",
          sql: `
            CREATE FUNCTION public.trg_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
            CREATE FUNCTION public.internal_cron_job() RETURNS integer LANGUAGE plpgsql AS $$ BEGIN RETURN 0; END; $$;
            REVOKE ALL ON FUNCTION public.internal_cron_job() FROM PUBLIC, anon, authenticated;
          `,
        },
      ],
      [],
      {}
    );
    expect(res.clientFns).toHaveLength(0);
    expect(res.internalFns.map((f: RpcEntry) => f.name)).toEqual([
      "internal_cron_job",
    ]);
  });

  it("repositori nyata menghasilkan tepat 60/60 client-callable tertutup dan 0 belum tertutup", () => {
    const res = runRepoRpcCoverageAudit(process.cwd());
    expect(res.clientFns).toHaveLength(60);
    expect(res.covered).toHaveLength(60);
    expect(res.uncovered).toHaveLength(0);
    expect(res.internalFns).toHaveLength(12);
  });
});
