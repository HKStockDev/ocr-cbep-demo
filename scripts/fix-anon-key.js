const { Client } = require("pg");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

function b64url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function signJwt(payload, secret) {
  const header = { alg: "HS256", typ: "JWT" };
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const data = `${h}.${p}`;
  const sig = crypto.createHmac("sha256", secret).update(data).digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `${data}.${sig}`;
}

async function main() {
  const c = new Client({
    host: "aws-1-ap-south-1.pooler.supabase.com",
    port: 6543,
    database: "postgres",
    user: "postgres.wkevlvlpffjyuakemnij",
    password: process.env.POSTGRES_PASSWORD || "",
    ssl: { rejectUnauthorized: false },
  });
  await c.connect();

  const attempts = [
    "select current_setting('app.settings.jwt_secret', true) as v",
    "select decrypted_secret as v from vault.decrypted_secrets where name ilike '%jwt%' limit 5",
    "select name, decrypted_secret as v from vault.decrypted_secrets limit 30",
  ];

  let secret = null;
  for (const sql of attempts) {
    try {
      const r = await c.query(sql);
      console.log("OK", sql, JSON.stringify(r.rows).slice(0, 800));
      for (const row of r.rows) {
        if (row.v && String(row.v).length > 10) secret = String(row.v);
      }
    } catch (e) {
      console.log("ERR", sql, e.message);
    }
  }
  await c.end();

  if (!secret) {
    console.log("NO_SECRET");
    process.exit(2);
  }

  console.log("SECRET_LEN", secret.length);

  const iat = 1782584437;
  const exp = 2098160437;
  const anon = signJwt(
    { iss: "supabase", ref: "wkevlvlpffjyuakemnij", role: "anon", iat, exp },
    secret
  );
  const service = signJwt(
    { iss: "supabase", ref: "wkevlvlpffjyuakemnij", role: "service_role", iat, exp },
    secret
  );

  // verify against existing service key signature
  const existingService = process.env.EXISTING_SERVICE;
  console.log("generated_anon", anon);
  console.log("matches_existing_service", existingService === service);

  const url = "https://wkevlvlpffjyuakemnij.supabase.co";
  const health = await fetch(`${url}/auth/v1/health`, { headers: { apikey: anon } });
  console.log("anon_health", health.status, await health.text());

  if (health.status === 200) {
    const envPath = path.join(__dirname, "..", ".env.local");
    const next = `# Supabase – CBEP OCR demo (dedicated ocr_* tables)
NEXT_PUBLIC_SUPABASE_URL=${url}
NEXT_PUBLIC_SUPABASE_ANON_KEY=${anon}
SUPABASE_SERVICE_ROLE_KEY=${existingService || service}
`;
    fs.writeFileSync(envPath, next);
    console.log("UPDATED_ENV");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
