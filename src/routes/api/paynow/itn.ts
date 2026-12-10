import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/paynow/itn")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.text();
          const { processPaynowNotification } = await import("@/lib/paynow.server");
          await processPaynowNotification(body);
          return new Response("OK", { status: 200, headers: { "content-type": "text/plain" } });
        } catch (error) {
          console.error("Paynow payment notification rejected.", error);
          return new Response("Invalid payment notification.", {
            status: 400,
            headers: { "content-type": "text/plain" },
          });
        }
      },
    },
  },
});
