import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { SignJWT } from "jose";
import next from "next";

const TEST_SECRET = "integration-test-key-only-not-for-real-sessions";
const DEMO_PASSWORD = "catalog-demo-2022";
const previousSecret = process.env.SESSION_SECRET;

let app;
let server;
let origin;

before(async () => {
  process.env.SESSION_SECRET = TEST_SECRET;
  app = next({ dev: false, hostname: "127.0.0.1", port: 0 });
  await app.prepare();

  const handler = app.getRequestHandler();
  server = createServer((request, response) => {
    handler(request, response).catch((error) => {
      console.error("Test server request failed:", error);
      if (!response.headersSent) {
        response.writeHead(500);
      }
      response.end();
    });
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  origin = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  if (app) {
    await app.close();
  }
  if (previousSecret === undefined) {
    delete process.env.SESSION_SECRET;
  } else {
    process.env.SESSION_SECRET = previousSecret;
  }
});

function request(path, options = {}) {
  return fetch(new URL(path, origin), { redirect: "manual", ...options });
}

function signIn(email, password = DEMO_PASSWORD) {
  return request("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

function productInput(sku) {
  return {
    sku,
    name: "Integration Test Product",
    description: "Created by the product API integration test.",
    productType: "Product",
    familyId: "family-nutrition",
    status: "draft",
  };
}

function bundleInput(sku, overrides = {}) {
  return {
    sku,
    name: "Integration Bundle",
    description: "A test bundle with fixed product quantities.",
    status: "draft",
    items: [
      {
        id: "integration-item",
        productId: "product-1001",
        quantity: 1,
      },
    ],
    markets: [
      {
        id: "integration-market",
        marketCode: "us",
        sku: `${sku}-us`,
        currency: "usd",
        enabled: true,
      },
    ],
    ...overrides,
  };
}

function variantInput(overrides = {}) {
  return {
    productId: "product-1001",
    sku: "ISA10001-CHOC-250",
    status: "draft",
    attributes: {
      flavor: "Chocolate",
      packageSize: "250 g",
      servings: 8,
      plantBased: false,
    },
    ...overrides,
  };
}

function cookieFrom(response) {
  const setCookie = response.headers.get("set-cookie");
  assert.ok(setCookie);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  return setCookie.split(";")[0];
}

function redirectPath(response) {
  const location = response.headers.get("location");
  assert.ok(location);
  return new URL(location, origin).pathname;
}

test("protected pages redirect anonymous visitors to login", async () => {
  for (const path of [
    "/dashboard",
    "/admin",
    "/markets",
    "/packs",
    "/pricing",
    "/availability",
    "/bundles",
  ]) {
    const response = await request(path);
    assert.equal(response.status, 307);
    assert.equal(redirectPath(response), "/login");
  }
});

test("invalid or malformed credentials never create a session", async () => {
  const invalid = await signIn("admin@catalog.example", "incorrect");
  assert.equal(invalid.status, 401);
  assert.equal(invalid.headers.get("set-cookie"), null);
  assert.deepEqual(await invalid.json(), {
    message: "Invalid email address or password.",
  });

  const malformed = await request("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{",
  });
  assert.equal(malformed.status, 400);
  assert.equal(malformed.headers.get("set-cookie"), null);
});

test("demo roles can sign in, but only Admin can access the Admin page", async () => {
  const accounts = [
    { email: "ADMIN@catalog.example", role: "admin" },
    { email: "merchandiser@catalog.example", role: "merchandiser" },
    { email: "analyst@catalog.example", role: "analyst" },
  ];

  for (const account of accounts) {
    const login = await signIn(account.email);
    assert.equal(login.status, 200);
    assert.equal(login.headers.get("cache-control"), "no-store");
    const cookie = cookieFrom(login);
    const payload = await login.json();
    assert.equal(payload.user.role, account.role);
    assert.deepEqual(Object.keys(payload.user).sort(), [
      "email",
      "id",
      "name",
      "role",
    ]);

    const dashboard = await request("/dashboard", {
      headers: { cookie },
    });
    assert.equal(dashboard.status, 200);
    assert.match(await dashboard.text(), /Workspace overview/);

    const admin = await request("/admin", { headers: { cookie } });
    if (account.role === "admin") {
      assert.equal(admin.status, 200);
      assert.match(await admin.text(), /Admin-only demonstration/);
    } else {
      assert.equal(admin.status, 307);
      assert.equal(redirectPath(admin), "/forbidden");
    }
  }
});

test("tampered and expired session cookies are rejected", async () => {
  const login = await signIn("admin@catalog.example");
  const cookie = cookieFrom(login);
  const [name, token] = cookie.split("=");
  const [header, payload, signature] = token.split(".");
  const changedSignature =
    (signature[0] === "A" ? "B" : "A") + signature.slice(1);
  const tampered = await request("/dashboard", {
    headers: { cookie: `${name}=${header}.${payload}.${changedSignature}` },
  });
  assert.equal(tampered.status, 307);
  assert.equal(redirectPath(tampered), "/login");

  const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
  const expiredToken = await new SignJWT({ user: claims.user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(claims.iss)
    .setAudience(claims.aud)
    .setIssuedAt()
    .setExpirationTime("-1s")
    .sign(new TextEncoder().encode(TEST_SECRET));
  const expired = await request("/dashboard", {
    headers: { cookie: `${name}=${expiredToken}` },
  });
  assert.equal(expired.status, 307);
  assert.equal(redirectPath(expired), "/login");
});

test("logout expires the browser session cookie", async () => {
  const login = await signIn("admin@catalog.example");
  const cookie = cookieFrom(login);
  const logout = await request("/api/auth/logout", {
    method: "POST",
    headers: { cookie },
  });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie") ?? "", /Max-Age=0/i);

  const anonymous = await request("/dashboard");
  assert.equal(anonymous.status, 307);
  assert.equal(redirectPath(anonymous), "/login");
});

test("product API validates inputs, enforces roles, and supports CRUD", async () => {
  const analystLogin = await signIn("analyst@catalog.example");
  const analystCookie = cookieFrom(analystLogin);
  const analystList = await request("/api/products", {
    headers: { cookie: analystCookie },
  });
  assert.equal(analystList.status, 200);

  const productInput = {
    sku: "TEST-PHASE2-001",
    name: "Integration Test Product",
    description: "Created by the product API integration test.",
    productType: "Product",
    familyId: "family-nutrition",
    status: "draft",
  };
  const analystCreate = await request("/api/products", {
    method: "POST",
    headers: {
      cookie: analystCookie,
      "content-type": "application/json",
    },
    body: JSON.stringify(productInput),
  });
  assert.equal(analystCreate.status, 403);

  const merchandiserLogin = await signIn("merchandiser@catalog.example");
  const merchandiserCookie = cookieFrom(merchandiserLogin);
  const invalidFamily = await request("/api/products", {
    method: "POST",
    headers: {
      cookie: merchandiserCookie,
      "content-type": "application/json",
    },
    body: JSON.stringify({ ...productInput, familyId: "missing-family" }),
  });
  assert.equal(invalidFamily.status, 422);

  const create = await request("/api/products", {
    method: "POST",
    headers: {
      cookie: merchandiserCookie,
      "content-type": "application/json",
    },
    body: JSON.stringify(productInput),
  });
  assert.equal(create.status, 201);
  assert.equal(create.headers.get("cache-control"), "no-store");
  const created = (await create.json()).product;
  assert.equal(created.sku, productInput.sku);

  const duplicate = await request("/api/products", {
    method: "POST",
    headers: {
      cookie: merchandiserCookie,
      "content-type": "application/json",
    },
    body: JSON.stringify(productInput),
  });
  assert.equal(duplicate.status, 409);

  const detail = await request(`/api/products/${created.id}`, {
    headers: { cookie: analystCookie },
  });
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).product.name, productInput.name);

  const update = await request(`/api/products/${created.id}`, {
    method: "PUT",
    headers: {
      cookie: merchandiserCookie,
      "content-type": "application/json",
    },
    body: JSON.stringify({ ...productInput, name: "Updated Test Product" }),
  });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).product.name, "Updated Test Product");

  const remove = await request(`/api/products/${created.id}`, {
    method: "DELETE",
    headers: { cookie: merchandiserCookie },
  });
  assert.equal(remove.status, 204);

  const missing = await request(`/api/products/${created.id}`, {
    headers: { cookie: analystCookie },
  });
  assert.equal(missing.status, 404);
});

test("family-first workflow supports family CRUD, prevents cycles/orphans, and opens six product tabs", async () => {
  const adminCookie = cookieFrom(await signIn("admin@catalog.example"));
  const analystCookie = cookieFrom(await signIn("analyst@catalog.example"));
  const headers = { cookie: adminCookie, "content-type": "application/json" };
  const definition = {
    name: "Integration parent",
    description: "Invented test family",
    parentId: null,
    sortOrder: 5,
  };
  assert.equal(
    (
      await request("/api/families", {
        method: "POST",
        headers: { ...headers, cookie: analystCookie },
        body: JSON.stringify(definition),
      })
    ).status,
    403,
  );
  const created = await request("/api/families", {
    method: "POST",
    headers,
    body: JSON.stringify(definition),
  });
  assert.equal(created.status, 201);
  const parent = (await created.json()).family;
  assert.equal(
    (
      await request("/api/families", {
        method: "POST",
        headers,
        body: JSON.stringify({ ...definition, name: "INTEGRATION PARENT" }),
      })
    ).status,
    409,
  );
  const childInput = {
    ...definition,
    name: "Integration child",
    parentId: parent.id,
  };
  const childResponse = await request("/api/families", {
    method: "POST",
    headers,
    body: JSON.stringify(childInput),
  });
  assert.equal(childResponse.status, 201);
  const child = (await childResponse.json()).family;
  assert.equal(
    (
      await request(`/api/families/${parent.id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ ...definition, parentId: child.id }),
      })
    ).status,
    422,
  );
  assert.equal(
    (await request(`/api/families/${parent.id}`, { method: "DELETE", headers }))
      .status,
    409,
  );
  for (const familyId of [null, "", "missing-family"]) {
    assert.equal(
      (
        await request("/api/products", {
          method: "POST",
          headers,
          body: JSON.stringify({
            ...productInput("FAMILY-REQUIRED-1"),
            familyId,
          }),
        })
      ).status,
      familyId === "missing-family" ? 422 : 400,
    );
  }
  const productResponse = await request("/api/products", {
    method: "POST",
    headers,
    body: JSON.stringify({
      ...productInput("FAMILY-FIRST-1"),
      familyId: child.id,
    }),
  });
  assert.equal(productResponse.status, 201);
  const product = (await productResponse.json()).product;
  assert.equal(
    (await request(`/api/families/${child.id}`, { method: "DELETE", headers }))
      .status,
    409,
  );
  const page = await request(`/products/${product.id}`, { headers });
  assert.equal(page.status, 200);
  const html = await page.text();
  for (const tab of [
    "Details",
    "Markets",
    "Price Cards",
    "Facets",
    "Promotions",
    "Availability",
  ])
    assert.ok(
      html.includes(`role="tab"`) && html.includes(`>${tab}</button>`),
      tab,
    );
  assert.equal(
    (
      await request(`/api/products/${product.id}`, {
        method: "DELETE",
        headers,
      })
    ).status,
    204,
  );
  assert.equal(
    (
      await request(`/api/families/${child.id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ ...childInput, name: "Renamed child" }),
      })
    ).status,
    200,
  );
  assert.equal(
    (await request(`/api/families/${child.id}`, { method: "DELETE", headers }))
      .status,
    204,
  );
  assert.equal(
    (await request(`/api/families/${parent.id}`, { method: "DELETE", headers }))
      .status,
    204,
  );
  assert.equal(
    (await request(`/api/families/${parent.id}`, { method: "DELETE", headers }))
      .status,
    404,
  );
});

test("pack quote API uses saved prices and validates selected groups and product availability", async () => {
  const cookie = cookieFrom(await signIn("analyst@catalog.example"));
  const headers = { cookie, "content-type": "application/json" };
  const configuration = {
    marketCode: "CA",
    date: "2026-06-15",
    selections: [
      { groupId: "pack-group-shakes", itemIds: ["pack-option-chocolate"] },
      { groupId: "pack-group-daily", itemIds: ["pack-option-daily"] },
    ],
    retailMinor: 0,
  };
  const quoteRequest = (body, id = "pack-3001", requestHeaders = headers) =>
    request(`/api/packs/${id}/configuration`, {
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify(body),
    });
  assert.equal(
    (
      await quoteRequest(configuration, "pack-3001", {
        "content-type": "application/json",
      })
    ).status,
    401,
  );
  const response = await quoteRequest(configuration);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const { quote } = await response.json();
  assert.equal(quote.retailMinor, 13900);
  assert.equal(quote.memberMinor, 11900);
  assert.equal(quote.currency, "CAD");
  assert.deepEqual(
    quote.lines.map((line) => line.retail.totalMinor),
    [9730, 4170],
  );
  for (const tier of ["retail", "member"]) {
    assert.equal(
      quote.lines.reduce((sum, line) => sum + line[tier].totalMinor, 0),
      quote[`${tier}Minor`],
    );
    quote.lines.forEach((line) =>
      assert.equal(
        line[tier].unitBaseMinor * line.quantity +
          line[tier].unitsWithExtraCent,
        line[tier].totalMinor,
      ),
    );
  }
  assert.equal(
    (await quoteRequest({ ...configuration, selections: [] })).status,
    422,
  );
  assert.equal(
    (await quoteRequest({ ...configuration, marketCode: "US" })).status,
    422,
  );
  assert.equal(
    (await quoteRequest({ ...configuration, marketCode: "FR" })).status,
    422,
  );
  assert.equal(
    (await quoteRequest({ ...configuration, date: "2026-02-30" })).status,
    400,
  );
  assert.equal((await quoteRequest(configuration, "missing")).status, 404);
});

test("product promotions enforce roles, currency, no stacking, updates, and deletion references", async () => {
  const cookie = cookieFrom(await signIn("admin@catalog.example"));
  const analystCookie = cookieFrom(await signIn("analyst@catalog.example"));
  const headers = { cookie, "content-type": "application/json" };
  const created = await request("/api/products", {
    method: "POST",
    headers,
    body: JSON.stringify(productInput("PROMO-PRODUCT-1")),
  });
  assert.equal(created.status, 201);
  const product = (await created.json()).product;
  const promotion = {
    name: "Integration sale",
    target: { kind: "product", id: product.id },
    marketCode: "US",
    currency: "USD",
    enabled: true,
    discountType: "percentage",
    discountValue: 15,
    validFrom: "2027-01-01",
    validTo: "2027-01-31",
  };
  const save = (input, id, requestHeaders = headers) =>
    request(id ? `/api/commerce/promotion/${id}` : "/api/commerce/promotion", {
      method: id ? "PUT" : "POST",
      headers: requestHeaders,
      body: JSON.stringify(input),
    });
  assert.equal(
    (await save(promotion, undefined, { ...headers, cookie: analystCookie }))
      .status,
    403,
  );
  assert.equal((await save({ ...promotion, currency: "EUR" })).status, 400);
  assert.equal(
    (await save({ ...promotion, target: { kind: "product", id: "missing" } }))
      .status,
    422,
  );
  const response = await save(promotion);
  assert.equal(response.status, 201);
  const promo = (await response.json()).records.promotions.find(
    (entry) => entry.target.id === product.id,
  );
  assert.ok(promo);
  assert.equal(
    (await save({ ...promotion, validFrom: "2027-01-31", validTo: null }))
      .status,
    409,
  );
  assert.equal(
    (await save({ ...promotion, discountValue: 20 }, promo.id)).status,
    200,
  );
  const disabledResponse = await save({
    ...promotion,
    enabled: false,
    discountType: "fixed",
    discountValue: 500,
  });
  assert.equal(disabledResponse.status, 201);
  const disabled = (await disabledResponse.json()).records.promotions.find(
    (entry) => entry.target.id === product.id && !entry.enabled,
  );
  assert.ok(disabled);
  assert.equal(
    (await save({ ...disabled, enabled: true }, disabled.id)).status,
    409,
  );
  assert.equal(
    (
      await request(`/api/products/${product.id}`, {
        method: "DELETE",
        headers,
      })
    ).status,
    409,
  );
  for (const id of [promo.id, disabled.id])
    assert.equal(
      (
        await request(`/api/commerce/promotion/${id}`, {
          method: "DELETE",
          headers,
        })
      ).status,
      200,
    );
  assert.equal(
    (
      await request(`/api/products/${product.id}`, {
        method: "DELETE",
        headers,
      })
    ).status,
    204,
  );
});

test("commercial configuration enforces roles, references, pricing periods, and CRUD", async () => {
  assert.equal((await request("/api/commerce")).status, 401);
  const analyst = cookieFrom(await signIn("analyst@catalog.example"));
  const headers = {
    cookie: cookieFrom(await signIn("merchandiser@catalog.example")),
    "content-type": "application/json",
  };
  const initial = await request("/api/commerce", {
    headers: { cookie: analyst },
  });
  assert.equal(initial.status, 200);
  assert.equal(initial.headers.get("cache-control"), "no-store");
  assert.ok(
    (await initial.json()).packs.some((pack) => pack.id === "pack-3001"),
  );

  for (const path of ["/markets", "/packs", "/pricing", "/availability"]) {
    assert.equal(
      (await request(path, { headers: { cookie: analyst } })).status,
      200,
    );
  }
  for (const kind of ["pack", "price-card", "unavailability"]) {
    for (const method of ["POST", "PUT", "DELETE"]) {
      const path = `/api/commerce/${kind}${method === "POST" ? "" : "/anything"}`;
      assert.equal(
        (
          await request(path, {
            method,
            headers: { ...headers, cookie: analyst },
            body: method === "DELETE" ? undefined : "{}",
          })
        ).status,
        403,
      );
    }
  }
  assert.equal(
    (
      await request("/api/commerce/not-a-kind", {
        method: "POST",
        headers,
        body: "{}",
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request("/api/commerce/pack", {
        method: "POST",
        headers,
        body: "{",
      })
    ).status,
    400,
  );

  const packInput = {
    sku: "test-market-pack",
    name: "Market test pack",
    status: "active",
    marketCodes: ["US", "CA", "DE", "FR", "NL"],
    groups: [
      {
        id: "test-group",
        name: "Products",
        minSelection: 1,
        maxSelection: 1,
        allocationPercent: 100,
        items: [{ id: "test-option", productId: "product-1006", quantity: 3 }],
      },
    ],
  };
  const missingProduct = await request("/api/commerce/pack", {
    method: "POST",
    headers,
    body: JSON.stringify({
      ...packInput,
      groups: [
        {
          ...packInput.groups[0],
          items: [{ id: "missing-option", productId: "missing", quantity: 1 }],
        },
      ],
    }),
  });
  assert.equal(missingProduct.status, 422);
  const createdPack = await request("/api/commerce/pack", {
    method: "POST",
    headers,
    body: JSON.stringify(packInput),
  });
  assert.equal(createdPack.status, 201);
  const pack = (await createdPack.json()).records.packs.find(
    (record) => record.sku === "TEST-MARKET-PACK",
  );
  assert.ok(pack);
  assert.equal(
    (
      await request("/api/commerce/pack", {
        method: "POST",
        headers,
        body: JSON.stringify(packInput),
      })
    ).status,
    409,
  );

  const updatePack = await request(`/api/commerce/pack/${pack.id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ ...packInput, name: "Edited pack" }),
  });
  assert.equal(updatePack.status, 200);
  assert.equal(
    (await updatePack.json()).records.packs.find(
      (record) => record.id === pack.id,
    ).name,
    "Edited pack",
  );

  const target = { kind: "pack", id: pack.id };
  const priceInput = {
    target,
    marketCode: "DE",
    currency: "EUR",
    retailMinor: 6000,
    memberMinor: 5000,
    validFrom: "2026-01-01",
    validTo: "2026-01-31",
  };
  assert.equal(
    (
      await request("/api/commerce/price-card", {
        method: "POST",
        headers,
        body: JSON.stringify({ ...priceInput, currency: "USD" }),
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/api/commerce/price-card", {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...priceInput,
          target: { kind: "pack", id: "missing" },
        }),
      })
    ).status,
    422,
  );

  const concurrent = await Promise.all(
    [1, 2].map(() =>
      request("/api/commerce/price-card", {
        method: "POST",
        headers,
        body: JSON.stringify(priceInput),
      }),
    ),
  );
  assert.deepEqual(
    concurrent.map((response) => response.status).sort(),
    [201, 409],
  );
  const createdPrice = concurrent.find((response) => response.status === 201);
  const priceCard = (await createdPrice.json()).records.priceCards.find(
    (record) => record.target.id === pack.id,
  );
  assert.ok(priceCard);

  const updatedPrice = await request(
    `/api/commerce/price-card/${priceCard.id}`,
    {
      method: "PUT",
      headers,
      body: JSON.stringify({ ...priceInput, memberMinor: 4500 }),
    },
  );
  assert.equal(updatedPrice.status, 200);
  assert.equal(
    (await updatedPrice.json()).records.priceCards.find(
      (record) => record.id === priceCard.id,
    ).memberMinor,
    4500,
  );

  const periodInput = {
    target,
    marketCode: "FR",
    validFrom: "2026-02-01",
    validTo: null,
    reason: "Temporarily paused for relabeling",
  };
  assert.equal(
    (
      await request("/api/commerce/unavailability", {
        method: "POST",
        headers,
        body: JSON.stringify({ ...periodInput, validTo: "2026-01-01" }),
      })
    ).status,
    400,
  );
  const createdPeriod = await request("/api/commerce/unavailability", {
    method: "POST",
    headers,
    body: JSON.stringify(periodInput),
  });
  assert.equal(createdPeriod.status, 201);
  const period = (await createdPeriod.json()).records.unavailability.find(
    (record) => record.target.id === pack.id,
  );
  const updatedPeriod = await request(
    `/api/commerce/unavailability/${period.id}`,
    {
      method: "PUT",
      headers,
      body: JSON.stringify({
        ...periodInput,
        validTo: "2026-02-28",
        reason: "Updated pause",
      }),
    },
  );
  assert.equal(updatedPeriod.status, 200);
  assert.equal(
    (await updatedPeriod.json()).records.unavailability.find(
      (record) => record.id === period.id,
    ).reason,
    "Updated pause",
  );

  assert.equal(
    (
      await request(`/api/commerce/pack/${pack.id}`, {
        method: "DELETE",
        headers,
      })
    ).status,
    409,
  );
  for (const [kind, id] of [
    ["price-card", priceCard.id],
    ["unavailability", period.id],
    ["pack", pack.id],
  ]) {
    assert.equal(
      (
        await request(`/api/commerce/${kind}/${id}`, {
          method: "DELETE",
          headers,
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await request(`/api/commerce/${kind}/${id}`, {
          method: "DELETE",
          headers,
        })
      ).status,
      404,
    );
  }
});

test("product routes require a session and Analysts have read-only access", async () => {
  const anonymousPage = await request("/products");
  assert.equal(anonymousPage.status, 307);
  assert.equal(redirectPath(anonymousPage), "/login");

  const anonymousApi = await request("/api/products");
  assert.equal(anonymousApi.status, 401);

  const analystLogin = await signIn("analyst@catalog.example");
  const analystCookie = cookieFrom(analystLogin);
  const listing = await request("/api/products", {
    headers: { cookie: analystCookie },
  });
  assert.equal(listing.status, 200);
  assert.equal((await listing.json()).products.length, 12);

  const create = await request("/api/products", {
    method: "POST",
    headers: {
      cookie: analystCookie,
      "content-type": "application/json",
    },
    body: JSON.stringify(productInput("ANALYST-TEST-1")),
  });
  assert.equal(create.status, 403);
  assert.deepEqual(await create.json(), {
    message: "Analysts have read-only product access.",
  });
});

test("product API validates inputs and completes CRUD with unique SKUs", async () => {
  const adminLogin = await signIn("admin@catalog.example");
  const cookie = cookieFrom(adminLogin);
  const headers = { cookie, "content-type": "application/json" };

  const invalid = await request("/api/products", {
    method: "POST",
    headers,
    body: JSON.stringify(productInput("x")),
  });
  assert.equal(invalid.status, 400);

  const unknownFamily = await request("/api/products", {
    method: "POST",
    headers,
    body: JSON.stringify({
      ...productInput("UNKNOWN-FAMILY-1"),
      familyId: "family-does-not-exist",
    }),
  });
  assert.equal(unknownFamily.status, 422);

  const duplicate = await request("/api/products", {
    method: "POST",
    headers,
    body: JSON.stringify(productInput("isa10001")),
  });
  assert.equal(duplicate.status, 409);

  const createdResponse = await request("/api/products", {
    method: "POST",
    headers,
    body: JSON.stringify(productInput("it-crud-2026")),
  });
  assert.equal(createdResponse.status, 201);
  const created = (await createdResponse.json()).product;
  assert.equal(created.sku, "IT-CRUD-2026");

  const fetched = await request(`/api/products/${created.id}`, {
    headers: { cookie },
  });
  assert.equal(fetched.status, 200);
  assert.equal((await fetched.json()).product.id, created.id);

  const updatedInput = {
    ...productInput("it-crud-2026"),
    name: "Updated Integration Product",
    status: "active",
  };
  const updatedResponse = await request(`/api/products/${created.id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify(updatedInput),
  });
  assert.equal(updatedResponse.status, 200);
  const updated = (await updatedResponse.json()).product;
  assert.equal(updated.name, "Updated Integration Product");
  assert.equal(updated.status, "active");

  const deleted = await request(`/api/products/${created.id}`, {
    method: "DELETE",
    headers: { cookie },
  });
  assert.equal(deleted.status, 204);

  const missing = await request(`/api/products/${created.id}`, {
    headers: { cookie },
  });
  assert.equal(missing.status, 404);
});

test("family assignments validate roles and keep product-family links consistent", async () => {
  const anonymousFamilies = await request("/api/families");
  assert.equal(anonymousFamilies.status, 401);

  const analystLogin = await signIn("analyst@catalog.example");
  const analystCookie = cookieFrom(analystLogin);
  const familiesResponse = await request("/api/families", {
    headers: { cookie: analystCookie },
  });
  assert.equal(familiesResponse.status, 200);
  const families = (await familiesResponse.json()).families;
  assert.equal(families.length, 7);
  assert.ok(
    families.some(
      (family) =>
        family.id === "family-shakes" && family.parentId === "family-nutrition",
    ),
  );

  const deniedAssignment = await request(
    "/api/families/family-shakes/products",
    {
      method: "POST",
      headers: {
        cookie: analystCookie,
        "content-type": "application/json",
      },
      body: JSON.stringify({ productId: "product-1004" }),
    },
  );
  assert.equal(deniedAssignment.status, 403);

  const adminLogin = await signIn("admin@catalog.example");
  const adminCookie = cookieFrom(adminLogin);
  const headers = { cookie: adminCookie, "content-type": "application/json" };
  const assigned = await request("/api/families/family-shakes/products", {
    method: "POST",
    headers,
    body: JSON.stringify({ productId: "product-1004" }),
  });
  assert.equal(assigned.status, 200);
  assert.equal((await assigned.json()).product.familyId, "family-shakes");

  const removed = await request(
    "/api/families/family-shakes/products/product-1004",
    { method: "DELETE", headers: { cookie: adminCookie } },
  );
  assert.equal(removed.status, 409);
  assert.match((await removed.json()).message, /require a family/);
  const moved = await request("/api/families/family-supplements/products", {
    method: "POST",
    headers,
    body: JSON.stringify({ productId: "product-1004" }),
  });
  assert.equal(moved.status, 200);
  assert.equal((await moved.json()).product.familyId, "family-supplements");

  const wrongFamily = await request(
    "/api/families/family-bars/products/product-1004",
    { method: "DELETE", headers: { cookie: adminCookie } },
  );
  assert.equal(wrongFamily.status, 409);

  const unknownFamily = await request("/api/families/family-missing/products", {
    method: "POST",
    headers,
    body: JSON.stringify({ productId: "product-1004" }),
  });
  assert.equal(unknownFamily.status, 404);
});

test("facet definitions drive validated variant creation with role enforcement", async () => {
  assert.equal((await request("/api/facets")).status, 401);
  assert.equal((await request("/api/variants")).status, 401);

  const analystLogin = await signIn("analyst@catalog.example");
  const analystCookie = cookieFrom(analystLogin);
  const facetsResponse = await request("/api/facets", {
    headers: { cookie: analystCookie },
  });
  assert.equal(facetsResponse.status, 200);
  assert.equal((await facetsResponse.json()).facets.length, 4);

  const variantsResponse = await request("/api/variants", {
    headers: { cookie: analystCookie },
  });
  assert.equal(variantsResponse.status, 200);
  assert.equal((await variantsResponse.json()).variants.length, 4);

  const denied = await request("/api/variants", {
    method: "POST",
    headers: {
      cookie: analystCookie,
      "content-type": "application/json",
    },
    body: JSON.stringify(variantInput()),
  });
  assert.equal(denied.status, 403);

  const adminLogin = await signIn("admin@catalog.example");
  const headers = {
    cookie: cookieFrom(adminLogin),
    "content-type": "application/json",
  };

  const invalidFacetValue = await request("/api/variants", {
    method: "POST",
    headers,
    body: JSON.stringify(
      variantInput({
        attributes: {
          flavor: "Chartreuse",
          packageSize: "250 g",
          servings: 8,
          plantBased: false,
        },
      }),
    ),
  });
  assert.equal(invalidFacetValue.status, 400);

  const invalidRange = await request("/api/variants", {
    method: "POST",
    headers,
    body: JSON.stringify(
      variantInput({
        attributes: {
          flavor: "Chocolate",
          packageSize: "250 g",
          servings: 80,
          plantBased: false,
        },
      }),
    ),
  });
  assert.equal(invalidRange.status, 400);

  const duplicate = await request("/api/variants", {
    method: "POST",
    headers,
    body: JSON.stringify(variantInput({ sku: "isa10001-choc-500" })),
  });
  assert.equal(duplicate.status, 409);

  const unknownProduct = await request("/api/variants", {
    method: "POST",
    headers,
    body: JSON.stringify(variantInput({ productId: "product-missing" })),
  });
  assert.equal(unknownProduct.status, 404);

  const createdResponse = await request("/api/variants", {
    method: "POST",
    headers,
    body: JSON.stringify(variantInput({ sku: "isa10001-choc-250" })),
  });
  assert.equal(createdResponse.status, 201);
  const created = (await createdResponse.json()).variant;
  assert.equal(created.sku, "ISA10001-CHOC-250");
  assert.equal(created.attributes.servings, 8);
});

test("bundle API validates fixed quantities, market settings, and permissions", async () => {
  assert.equal((await request("/api/bundles")).status, 401);

  const analystLogin = await signIn("analyst@catalog.example");
  const analystCookie = cookieFrom(analystLogin);
  const listing = await request("/api/bundles", {
    headers: { cookie: analystCookie },
  });
  assert.equal(listing.status, 200);
  assert.equal((await listing.json()).bundles.length, 2);

  const analystWrite = await request("/api/bundles", {
    method: "POST",
    headers: {
      cookie: analystCookie,
      "content-type": "application/json",
    },
    body: JSON.stringify(bundleInput("ANALYST-BUNDLE-1")),
  });
  assert.equal(analystWrite.status, 403);
  assert.deepEqual(await analystWrite.json(), {
    message: "Analysts have read-only bundle access.",
  });

  const merchandiserLogin = await signIn("merchandiser@catalog.example");
  const headers = {
    cookie: cookieFrom(merchandiserLogin),
    "content-type": "application/json",
  };

  const invalidQuantity = await request("/api/bundles", {
    method: "POST",
    headers,
    body: JSON.stringify(
      bundleInput("INVALID-QUANTITY-1", {
        items: [
          {
            id: "invalid-item",
            productId: "product-1001",
            quantity: 0,
          },
        ],
      }),
    ),
  });
  assert.equal(invalidQuantity.status, 400);

  const duplicateMarket = await request("/api/bundles", {
    method: "POST",
    headers,
    body: JSON.stringify(
      bundleInput("DUPLICATE-MARKET-1", {
        markets: [
          {
            id: "market-one",
            marketCode: "us",
            sku: "DUPLICATE-MARKET-US-1",
            currency: "usd",
            enabled: true,
          },
          {
            id: "market-two",
            marketCode: "US",
            sku: "DUPLICATE-MARKET-US-2",
            currency: "usd",
            enabled: true,
          },
        ],
      }),
    ),
  });
  assert.equal(duplicateMarket.status, 400);

  const unknownProduct = await request("/api/bundles", {
    method: "POST",
    headers,
    body: JSON.stringify(
      bundleInput("UNKNOWN-PRODUCT-1", {
        items: [
          {
            id: "unknown-product-item",
            productId: "product-missing",
            quantity: 1,
          },
        ],
      }),
    ),
  });
  assert.equal(unknownProduct.status, 422);

  const duplicate = await request("/api/bundles", {
    method: "POST",
    headers,
    body: JSON.stringify(bundleInput("bnd-starter-01")),
  });
  assert.equal(duplicate.status, 409);

  const createdResponse = await request("/api/bundles", {
    method: "POST",
    headers,
    body: JSON.stringify(bundleInput("bundle-test-2026")),
  });
  assert.equal(createdResponse.status, 201);
  assert.equal(createdResponse.headers.get("cache-control"), "no-store");
  const created = (await createdResponse.json()).bundle;
  assert.equal(created.sku, "BUNDLE-TEST-2026");
  assert.equal(created.markets[0].marketCode, "US");
  assert.equal(created.markets[0].currency, "USD");

  const detail = await request(`/api/bundles/${created.id}`, {
    headers: { cookie: analystCookie },
  });
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).bundle.id, created.id);

  const updatedResponse = await request(`/api/bundles/${created.id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify(
      bundleInput("bundle-test-2026", {
        name: "Updated Integration Bundle",
        items: [
          {
            id: "updated-item",
            productId: "product-1002",
            quantity: 2,
          },
        ],
      }),
    ),
  });
  assert.equal(updatedResponse.status, 200);
  const updated = (await updatedResponse.json()).bundle;
  assert.equal(updated.name, "Updated Integration Bundle");
  assert.equal(updated.items[0].quantity, 2);

  const deleted = await request(`/api/bundles/${created.id}`, {
    method: "DELETE",
    headers: { cookie: headers.cookie },
  });
  assert.equal(deleted.status, 204);
  const missing = await request(`/api/bundles/${created.id}`, {
    headers: { cookie: analystCookie },
  });
  assert.equal(missing.status, 404);
});

test("product facet assignments control variants and cannot invalidate existing variants", async () => {
  const headers = {
    cookie: cookieFrom(await signIn("admin@catalog.example")),
    "content-type": "application/json",
  };
  const input = {
    ...productInput("FACET-ASSIGNMENT-TEST"),
    facetKeys: ["plantBased"],
    marketCodes: ["US", "DE"],
  };
  const unknownFacet = await request("/api/products", {
    method: "POST",
    headers,
    body: JSON.stringify({ ...input, facetKeys: ["missing-facet"] }),
  });
  assert.equal(unknownFacet.status, 422);
  const response = await request("/api/products", {
    method: "POST",
    headers,
    body: JSON.stringify(input),
  });
  assert.equal(response.status, 201);
  const product = (await response.json()).product;
  assert.deepEqual(product.facetKeys, ["plantBased"]);
  assert.deepEqual(product.marketCodes, ["US", "DE"]);
  const invalidVariant = await request("/api/variants", {
    method: "POST",
    headers,
    body: JSON.stringify(
      variantInput({
        productId: product.id,
        sku: "ASSIGNED-VARIANT-1",
        attributes: { flavor: "Chocolate" },
      }),
    ),
  });
  assert.equal(invalidVariant.status, 400);
  const validVariant = await request("/api/variants", {
    method: "POST",
    headers,
    body: JSON.stringify(
      variantInput({
        productId: product.id,
        sku: "ASSIGNED-VARIANT-1",
        attributes: { plantBased: false },
      }),
    ),
  });
  assert.equal(validVariant.status, 201);
  const invalidatingAssignment = await request(`/api/products/${product.id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ ...input, facetKeys: [] }),
  });
  assert.equal(invalidatingAssignment.status, 409);
  assert.equal(
    (
      await request(`/api/products/${product.id}`, {
        method: "DELETE",
        headers,
      })
    ).status,
    409,
  );
  assert.equal((await request("/api/variants", { headers })).status, 200);
});
