const results = {};

async function check() {
  try {
    const login = await fetch("http://localhost:3000/login");
    results.loginPage = login.status;
  } catch (e) {
    results.server = "DOWN: " + e.message;
    console.log(JSON.stringify(results, null, 2));
    process.exit(1);
  }

  const authRes = await fetch(
    "http://localhost:3000/api/sb/auth/v1/token?grant_type=password",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: "x" },
      body: JSON.stringify({
        email: "admin@cbep.demo",
        password: "DemoAdmin123!",
      }),
    }
  );
  const authBody = await authRes.json();
  results.auth = {
    status: authRes.status,
    ok: !!authBody.access_token,
    error: authBody.msg || authBody.error || null,
  };

  const token = authBody.access_token;
  if (!token) {
    console.log(JSON.stringify(results, null, 2));
    process.exit(1);
  }

  const prodRes = await fetch(
    "http://localhost:3000/api/sb/rest/v1/ocr_products?select=model_number,cbep_status&limit=5",
    { headers: { apikey: "x", Authorization: "Bearer " + token } }
  );
  const products = await prodRes.json();
  results.products = {
    status: prodRes.status,
    count: Array.isArray(products) ? products.length : 0,
    sample: Array.isArray(products) ? products.slice(0, 3) : products,
  };

  const profRes = await fetch(
    "http://localhost:3000/api/sb/rest/v1/ocr_profiles?select=email,role&email=eq.admin@cbep.demo",
    { headers: { apikey: "x", Authorization: "Bearer " + token } }
  );
  results.profile = {
    status: profRes.status,
    data: await profRes.json(),
  };

  console.log(JSON.stringify(results, null, 2));
}

check().catch((e) => {
  console.error(e);
  process.exit(1);
});
