export function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

export function queryOf(req) {
  if (req.query) return req.query;
  const url = new URL(req.url, "http://local");
  return Object.fromEntries(url.searchParams);
}

export function onlyMethods(req, res, methods) {
  if (methods.includes(req.method)) return true;
  res.setHeader("Allow", methods.join(", "));
  send(res, 405, { error: "method_not_allowed" });
  return false;
}

export function fail(res, err) {
  console.error(err);
  send(res, 500, { error: "server_error" });
}
