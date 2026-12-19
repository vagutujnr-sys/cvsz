import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ShieldCheck, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { usePaymentCart } from "@/components/council-site";
import { cvszConnectAppUrl, pageHead } from "@/lib/council";
import { paymentServices } from "@/lib/payments";

export const Route = createFileRoute("/cart")({
  validateSearch: (search: Record<string, unknown>) => ({
    reference: typeof search["reference"] === "string" ? search["reference"] : undefined,
  }),
  head: () =>
    pageHead("Your Cart", "Review Council services and continue to CVSZ Connect to create an account and subscribe."),
  component: CartPage,
});

function CartPage() {
  const { cart, removeItem, persistenceError } = usePaymentCart();
  const items = cart.flatMap((id) => {
    const service = paymentServices.find((candidate) => candidate.id === id);
    return service ? [service] : [];
  });

  return (
    <main className="cart-page">
      <header className="cart-page-heading">
        <p className="eyebrow text-primary">CVSZ Connect</p>
        <h1>Your cart</h1>
        <p>Continue to CVSZ Connect to create an account and manage your subscription.</p>
      </header>

      {persistenceError && (
        <p className="cart-alert" role="alert">
          {persistenceError}
        </p>
      )}

      {items.length === 0 ? (
        <section className="cart-empty-page">
          <h2>Your cart is empty</h2>
          <p>Choose a Council service from the Payments menu to get started.</p>
          <Button asChild variant="gold">
            <Link to="/">Return to the Council website</Link>
          </Button>
        </section>
      ) : (
        <div className="cart-layout">
          <section className="cart-card" aria-labelledby="cart-services-heading">
            <div className="cart-card-heading">
              <h2 id="cart-services-heading">Selected services</h2>
              <span>
                {items.length} {items.length === 1 ? "service" : "services"}
              </span>
            </div>
            <ul className="cart-items">
              {items.map((item) => (
                <li className="cart-item" key={item.id}>
                  <div>
                    <h3>{item.name}</h3>
                    <p>Confirm current fees in CVSZ Connect</p>
                  </div>
                  <div className="cart-item-actions">
                    <span className="text-sm text-muted-foreground">Fee varies</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${item.name} from cart`}
                      onClick={() => removeItem(item.id)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <Link to="/" className="cart-back-link">
              <ArrowLeft aria-hidden="true" /> Continue browsing
            </Link>
          </section>

          <aside className="cart-card cart-checkout-card" aria-labelledby="cart-summary-heading">
            <h2 id="cart-summary-heading">Subscribe through CVSZ Connect</h2>
            <p className="cart-payment-note">
              This website does not create member accounts or take subscription payments. Your
              selected services are not transferred to the app; sign in or create an account there
              to review your membership and current amount due.
            </p>
            <Button asChild variant="gold" size="lg" className="w-full cart-checkout">
              <a href={cvszConnectAppUrl}>
                Create an account and subscribe <ArrowRight aria-hidden="true" />
              </a>
            </Button>
            <p className="cart-secure-note">
              <ShieldCheck aria-hidden="true" /> Account and subscription services are managed by
              the official CVSZ Connect app.
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}
