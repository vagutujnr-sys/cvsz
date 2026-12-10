import { paymentServices } from "./payments";

export type CheckoutInput = { items: string[]; email: string };
export type PaymentReferenceInput = { reference: string };

type PaymentOrder = {
  reference: string;
  amount: number;
  items: string[];
  pollUrl: string;
  status: string;
};

async function openOrdersDatabase() {
  const [{ DatabaseSync }, { mkdirSync }, { dirname, resolve }] = await Promise.all([
    import("node:sqlite"),
    import("node:fs"),
    import("node:path"),
  ]);
  const databasePath = resolve(process.env["PAYNOW_DATABASE_PATH"] || ".data/payments.sqlite");
  mkdirSync(dirname(databasePath), { recursive: true });

  const database = new DatabaseSync(databasePath);
  database.exec(`
    CREATE TABLE IF NOT EXISTS paynow_orders (
      reference TEXT PRIMARY KEY,
      amount REAL NOT NULL,
      items_json TEXT NOT NULL,
      poll_url TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  return database;
}

function getPaynowCredentials() {
  const integrationId = process.env["PAYNOW_INTEGRATION_ID"];
  const integrationKey = process.env["PAYNOW_INTEGRATION_KEY"];
  const appUrl = process.env["PUBLIC_APP_URL"];

  if (!integrationId || !integrationKey || !appUrl) {
    throw new Error(
      "Paynow checkout is not configured. Set PAYNOW_INTEGRATION_ID, PAYNOW_INTEGRATION_KEY, and PUBLIC_APP_URL on the server.",
    );
  }

  const baseUrl = new URL(appUrl);
  if (
    (baseUrl.protocol !== "https:" &&
      baseUrl.hostname !== "localhost" &&
      baseUrl.hostname !== "127.0.0.1") ||
    baseUrl.username ||
    baseUrl.password
  ) {
    throw new Error(
      "PUBLIC_APP_URL must be an HTTPS URL (HTTP is allowed for localhost development).",
    );
  }

  return { integrationId, integrationKey, baseUrl };
}

function assertPaynowPollUrl(value: string) {
  const pollUrl = new URL(value);
  if (
    pollUrl.protocol !== "https:" ||
    pollUrl.hostname !== "www.paynow.co.zw" ||
    pollUrl.pathname !== "/interface/polltransaction" ||
    pollUrl.username ||
    pollUrl.password
  ) {
    throw new Error("Paynow returned an invalid payment status URL.");
  }
  return pollUrl.toString();
}

function assertPaynowRedirectUrl(value: string) {
  const redirectUrl = new URL(value);
  if (
    redirectUrl.protocol !== "https:" ||
    !redirectUrl.hostname.endsWith(".paynow.co.zw") ||
    redirectUrl.username ||
    redirectUrl.password
  ) {
    throw new Error("Paynow returned an invalid checkout URL.");
  }
  return redirectUrl.toString();
}

async function readOrder(reference: string): Promise<PaymentOrder | undefined> {
  const database = await openOrdersDatabase();
  try {
    const row = database
      .prepare(
        "SELECT reference, amount, items_json, poll_url, status FROM paynow_orders WHERE reference = ?",
      )
      .get(reference) as
      | {
          reference: string;
          amount: number;
          items_json: string;
          poll_url: string;
          status: string;
        }
      | undefined;
    if (!row) return undefined;
    return {
      reference: row.reference,
      amount: row.amount,
      items: JSON.parse(row.items_json) as string[],
      pollUrl: row.poll_url,
      status: row.status,
    };
  } finally {
    database.close();
  }
}

export async function initiatePaynowCheckout(data: CheckoutInput) {
  const { integrationId, integrationKey, baseUrl } = getPaynowCredentials();
  const items = [...new Set(data.items)];
  const selectedServices = items.map((id) => {
    const service = paymentServices.find((candidate) => candidate.id === id);
    if (!service) throw new Error("The cart contains an invalid payment service.");
    return service;
  });
  const amount = selectedServices.reduce((total, service) => total + service.amount, 0);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("The cart total is invalid.");
  }

  const reference = `CVSZ-${crypto.randomUUID()}`;
  const { Paynow } = await import("paynow");
  const paynow = new Paynow(integrationId, integrationKey);
  paynow.resultUrl = new URL("/api/paynow/itn", baseUrl).toString();
  paynow.returnUrl = new URL(
    `/cart?reference=${encodeURIComponent(reference)}`,
    baseUrl,
  ).toString();
  const payment = paynow.createPayment(reference, data.email);
  for (const service of selectedServices) payment.add(service.name, service.amount);
  const database = await openOrdersDatabase();

  try {
    database
      .prepare(
        "INSERT INTO paynow_orders (reference, amount, items_json, poll_url, status) VALUES (?, ?, ?, ?, ?)",
      )
      .run(reference, amount, JSON.stringify(items), "", "initiating");

    const response = await paynow.send(payment);
    if (!response?.success || !response.redirectUrl || !response.pollUrl) {
      database
        .prepare(
          "UPDATE paynow_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE reference = ? AND status != 'paid'",
        )
        .run("failed", reference);
      throw new Error(response?.error || "Paynow could not start this payment. Please try again.");
    }

    const redirectUrl = assertPaynowRedirectUrl(response.redirectUrl);
    const pollUrl = assertPaynowPollUrl(response.pollUrl);
    database
      .prepare(
        "UPDATE paynow_orders SET poll_url = ?, status = CASE WHEN status = 'paid' THEN status ELSE ? END, updated_at = CURRENT_TIMESTAMP WHERE reference = ?",
      )
      .run(pollUrl, "pending", reference);

    return { redirectUrl };
  } finally {
    database.close();
  }
}

export async function checkPaynowOrder(data: PaymentReferenceInput) {
  const order = await readOrder(data.reference);
  if (!order) throw new Error("This payment reference was not found.");

  const { integrationId, integrationKey } = getPaynowCredentials();
  const pollUrl = assertPaynowPollUrl(order.pollUrl);
  const { Paynow } = await import("paynow");
  const paynow = new Paynow(integrationId, integrationKey);
  const status = await paynow.pollTransaction(pollUrl);

  const statusText = String(status.status || "").toLowerCase();
  if (!statusText) throw new Error("Paynow returned an empty payment status.");
  const orderStatus = statusText === "paid" ? "paid" : statusText;
  if (orderStatus !== order.status) {
    const database = await openOrdersDatabase();
    try {
      database
        .prepare(
          "UPDATE paynow_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE reference = ? AND status != 'paid'",
        )
        .run(orderStatus, order.reference);
    } finally {
      database.close();
    }
  }

  return {
    reference: order.reference,
    amount: order.amount,
    items: order.items,
    status: orderStatus,
  };
}

export async function processPaynowNotification(body: string) {
  const { integrationId, integrationKey } = getPaynowCredentials();
  const { Paynow } = await import("paynow");
  const paynow = new Paynow(integrationId, integrationKey);
  const update = paynow.parseStatusUpdate(body);
  if (!update.reference || !update.status || !update.amount) {
    throw new Error("Paynow notification is missing required payment details.");
  }

  const database = await openOrdersDatabase();
  try {
    const order = database
      .prepare("SELECT amount FROM paynow_orders WHERE reference = ?")
      .get(update.reference) as { amount: number } | undefined;
    if (!order || Number(update.amount) !== order.amount) {
      throw new Error("Paynow notification did not match a known order.");
    }

    const status = String(update.status).toLowerCase();
    if (status === "paid") {
      database
        .prepare(
          "UPDATE paynow_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE reference = ?",
        )
        .run("paid", update.reference);
    }
  } finally {
    database.close();
  }
}
