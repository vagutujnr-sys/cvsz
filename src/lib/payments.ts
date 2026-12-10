export const paymentServices = [
  { id: "registration-fee", name: "Registration fee", amount: 125 },
  { id: "certificate-of-registration", name: "Certificate of registration", amount: 25 },
  { id: "annual-fee", name: "Annual fee", amount: 150 },
  { id: "surgery-licencing-fee", name: "Surgery licencing fee", amount: 250 },
  { id: "hospital-licensing-fees", name: "Hospital Licensing fees", amount: 300 },
  { id: "letter-of-good-standing", name: "Letter of Good Standing", amount: 75 },
] as const;

export type PaymentServiceId = (typeof paymentServices)[number]["id"];
