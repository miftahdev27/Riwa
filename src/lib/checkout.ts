import { z } from "zod";

/** Normalises a Bangladesh mobile number to the 01XXXXXXXXX form where possible. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[\s-]/g, "");
  return digits.replace(/^(\+?88)/, "");
}

export const DEFAULT_PHONE_PATTERN = "^(?:\\+?88)?01[3-9]\\d{8}$";

export function isValidPhone(raw: string, pattern = DEFAULT_PHONE_PATTERN): boolean {
  try {
    return new RegExp(pattern).test(raw.replace(/[\s-]/g, ""));
  } catch {
    return new RegExp(DEFAULT_PHONE_PATTERN).test(raw.replace(/[\s-]/g, ""));
  }
}

export function checkoutSchema(phonePattern: string, zoneIds: string[]) {
  return z.object({
    name: z.string().trim().min(2, "Enter your full name.").max(80, "Keep your name under 80 characters."),
    phone: z.string().trim().refine((v) => isValidPhone(v, phonePattern), "Enter a valid Bangladesh mobile number, e.g. 01712345678."),
    email: z.string().trim().max(200, "Keep your email under 200 characters.").refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email or leave it empty."),
    address: z.string().trim().min(8, "Enter your full delivery address.").max(500, "Keep your address under 500 characters."),
    zoneId: z.string().refine((v) => zoneIds.includes(v), "Choose a delivery zone."),
    couponCode: z.string().trim().optional(),
    /** Free-text note the customer writes at checkout (delivery instructions, gift message...). */
    notes: z.string().trim().max(500, "Keep your note under 500 characters.").optional(),
  });
}
export type CheckoutInput = z.infer<ReturnType<typeof checkoutSchema>>;

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const k = String(issue.path[0] ?? "form");
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}
