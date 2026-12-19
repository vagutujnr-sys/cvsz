import { createFileRoute } from "@tanstack/react-router";
import crest from "@/assets/cvsz-logo.png";
import { Button } from "@/components/ui/button";
import { cvszConnectAppUrl, pageHead } from "@/lib/council";

export const Route = createFileRoute("/vet-account")({
  head: () =>
    pageHead(
      "Vet Account Access",
      "Create an account or sign in to CVSZ Connect to manage your veterinary membership.",
    ),
  component: VetAccount,
});

function VetAccount() {
  return (
    <main>
      <section className="vet-account-section">
        <div className="vet-account-card">
          <img
            src={crest}
            alt="Council of Veterinary Surgeons of Zimbabwe crest"
            width="72"
            height="72"
            className="vet-account-crest"
          />
          <h2 className="text-xl font-medium text-primary">Your CVSZ Connect account</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Create an account or sign in to the official app to manage your professional profile
            and subscriptions. This website does not collect account credentials.
          </p>
          <Button asChild className="mt-6 w-full">
            <a href={cvszConnectAppUrl}>Open CVSZ Connect</a>
          </Button>
        </div>
      </section>
    </main>
  );
}
