import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, LoaderCircle, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { usePaymentCart } from "@/components/council-site";
import { checkPaynowOrder, initiatePaynowCheckout } from "@/lib/paynow";
import { paymentServices } from "@/lib/payments";
import { pageHead } from "@/lib/council";

export const Route = createFileRoute("/cart")({
  validateSearch: (search: Record<string, unknown>) => ({
    reference: typeof search["reference"] === "string" ? search["reference"] : undefined,
  }),
  head: () =>
    pageHead("Your Cart", "Review Council services and securely pay online through Paynow."),
  component: CartPage,
});

type PaymentStatus = Awaited<ReturnType<typeof checkPaynowOrder>>;

function CartPage() {
  const { cart, subtotal, removeItem, clearCart, persistenceError } = usePaymentCart();
  const { reference } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [payment, setPayment] = useState<PaymentStatus | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const items = cart.flatMap((id) => {
    const service = paymentServices.find((candidate) => candidate.id === id);
    return service ? [service] : [];
  });

  const refreshPayment = useCallback(async () => {
    if (!reference) return;
    setIsChecking(true);
    setPaymentError(null);
    try {
      const result = await checkPaynowOrder({ data: { reference } });
      setPayment(result);
      if (result.status === "paid") clearCart();
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "Unable to check this payment.");
    } finally {
      setIsChecking(false);
    }
  }, [reference, clearCart]);

  useEffect(() => {
    if (!reference) return;
    let attempts = 0;
    void refreshPayment();
    const timer = window.setInterval(() => {
      attempts += 1;
      if (attempts >= 12 || payment?.status === "paid") {
        window.clearInterval(timer);
        return;
      }
      void refreshPayment();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [reference, refreshPayment, payment?.status]);

  async function submitCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckoutError(null);
    setIsStarting(true);
    try {
      const response = await initiatePaynowCheckout({ data: { items: cart, email: email.trim() } });
      window.location.assign(response.redirectUrl);
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "Unable to start checkout.");
      setIsStarting(false);
    }
  }

  return (
    <main className="cart-page">
      <header className="cart-page-heading">
        <p className="eyebrow text-primary">Council payments</p>
        <h1>Your cart</h1>
        <p>Review your selected services and continue to Paynow to complete payment.</p>
      </header>

      {persistenceError && (
        <p className="cart-alert" role="alert">
          {persistenceError}
        </p>
      )}

      {reference ? (
        <section className="payment-result" aria-live="polite">
          <div className="payment-result-icon">
            {isChecking ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck aria-hidden="true" />
            )}
          </div>
          <h2>{payment?.status === "paid" ? "Payment confirmed" : "Checking your payment"}</h2>
          {payment?.status === "paid" ? (
            <>
              <p>Paynow has confirmed your payment of ${payment.amount} USD.</p>
              <p className="payment-reference">Reference: {payment.reference}</p>
              <ul className="payment-result-items">
                {payment.items.map((id) => {
                  const service = paymentServices.find((candidate) => candidate.id === id);
                  return service ? (
                    <li key={id}>
                      {service.name} <strong>${service.amount}</strong>
                    </li>
                  ) : null;
                })}
              </ul>
            </>
          ) : (
            <p>
              Payment is not yet confirmed. This page checks Paynow’s transaction status; returning
              from Paynow alone does not confirm payment.
            </p>
          )}
          {paymentError && (
            <p className="cart-alert" role="alert">
              {paymentError}
            </p>
          )}
          {payment?.status !== "paid" && (
            <Button variant="outline" onClick={() => void refreshPayment()} disabled={isChecking}>
              {isChecking ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
              Check payment status
            </Button>
          )}
          <Link to="/" className="cart-back-link">
            <ArrowLeft aria-hidden="true" /> Return to the Council website
          </Link>
        </section>
      ) : items.length === 0 ? (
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
                    <p>One-time Council fee</p>
                  </div>
                  <div className="cart-item-actions">
                    <strong>${item.amount}</strong>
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
            <h2 id="cart-summary-heading">Order summary</h2>
            <div className="cart-summary">
              <span>Subtotal</span>
              <strong>${subtotal} USD</strong>
            </div>
            <p className="cart-payment-note">
              You’ll securely choose an available payment method on Paynow.
            </p>
            <form onSubmit={submitCheckout}>
              <label className="cart-email-label" htmlFor="checkout-email">
                Email address
              </label>
              <input
                id="checkout-email"
                className="form-input"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
              {checkoutError && (
                <p className="cart-alert" role="alert">
                  {checkoutError}
                </p>
              )}
              <Button
                type="submit"
                variant="gold"
                size="lg"
                className="w-full cart-checkout"
                disabled={isStarting}
              >
                {isStarting ? <LoaderCircle className="animate-spin" /> : null}
                {isStarting ? "Connecting to Paynow..." : "Continue to Paynow"}
                {!isStarting && <ArrowRight aria-hidden="true" />}
              </Button>
            </form>
            <p className="cart-secure-note">
              <ShieldCheck aria-hidden="true" /> Payment details are handled by Paynow.
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}
