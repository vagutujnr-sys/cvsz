import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { paymentServices } from "./payments";

const checkoutInput = z.object({
  items: z.array(z.string()).min(1).max(paymentServices.length),
  email: z.string().email().max(254),
});

const referenceInput = z.object({
  reference: z.string().regex(/^CVSZ-[0-9a-f-]{36}$/i),
});

export const initiatePaynowCheckout = createServerFn({ method: "POST" })
  .validator((input: unknown) => checkoutInput.parse(input))
  .handler(async ({ data }) => {
    const { initiatePaynowCheckout: initiate } = await import("./paynow.server");
    return initiate(data);
  });

export const checkPaynowOrder = createServerFn({ method: "POST" })
  .validator((input: unknown) => referenceInput.parse(input))
  .handler(async ({ data }) => {
    const { checkPaynowOrder: check } = await import("./paynow.server");
    return check(data);
  });
