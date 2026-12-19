import { createFileRoute } from "@tanstack/react-router";
import crest from "@/assets/cvsz-logo.png";
import { PageBanner } from "@/components/council-site";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { cvszConnectAppUrl, pageHead } from "@/lib/council";

export const Route = createFileRoute("/vet-registration")({
  head: () =>
    pageHead(
      "Register as a Legal Vet",
      "Information about registering with the Council of Veterinary Surgeons of Zimbabwe.",
    ),
  component: VetRegistration,
});

function VetRegistration() {
  return (
    <main>
      <PageBanner
        eyebrow="Veterinary registration"
        title="Register As A Legal Vet"
        description="Registration information for veterinary professionals."
      />
      <section className="section-wrap">
        <div className="vet-account-card">
          <img
            src={crest}
            alt="Council of Veterinary Surgeons of Zimbabwe crest"
            width="72"
            height="72"
            className="vet-account-crest"
          />
          <h2 className="text-xl font-medium text-primary">Professional registration</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Create an account or sign in to CVSZ Connect to begin or manage your professional
            registration. The app is the Council’s account and subscription platform.
          </p>
          <p className="mt-5 border-l-2 border-accent bg-surface p-4 text-sm font-medium text-foreground">
            A Registration Fee Will Be Required.
          </p>
          <aside
            aria-label="Registration eligibility notice"
            className="mt-5 border-l-2 border-destructive bg-surface p-4 text-sm leading-7 text-foreground"
          >
            CVSZ Connect registration is for qualified veterinary professionals only. If you are not
            a veterinary professional, do not submit an application or misrepresent your
            qualifications. The Council will refer false or fraudulent applications to the
            appropriate authorities for legal action.
          </aside>
          <Button asChild className="mt-6">
            <a href={cvszConnectAppUrl}>
              Continue in CVSZ Connect
              <ArrowRight />
            </a>
          </Button>
        </div>
      </section>
    </main>
  );
}
