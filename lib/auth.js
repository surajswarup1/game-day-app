// Optional shared access code so strangers can't spend your API credits.
export function allowed(req) {
  const code = process.env.ACCESS_CODE;
  return !code || req.headers['x-access-code'] === code;
}
