/**
 * Helper logging error server terstruktur dan minimal.
 * DILARANG mencatat PII (email, telepon, alamat), token, cookie, atau isi body request.
 */

export interface ServerErrorLogInput {
  route: string;
  code: string;
  digest?: string;
}

export function formatServerErrorLog(input: ServerErrorLogInput): string {
  return JSON.stringify({
    level: "error",
    time: new Date().toISOString(),
    route: input.route.slice(0, 120),
    code: input.code.slice(0, 64),
    digest: input.digest ? input.digest.slice(0, 64) : undefined,
  });
}

export function logServerError(input: ServerErrorLogInput): void {
  console.error(formatServerErrorLog(input));
}
