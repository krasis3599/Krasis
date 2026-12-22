import { describe, expect, it } from "vitest";
import { pickAmount, readOrderMail } from "./order-mail";

const read = (from: string, subject: string, text: string, brandAddresses?: string[]) => readOrderMail({ from, subject, text, brandAddresses });

describe("order emails", () => {
  it("reads a Razorpay payment receipt with its payment id", () => {
    const o = read("no-reply@razorpay.com", "Payment of ₹1,250.00 received", "You've received a payment\nAmount: ₹1,250.00\nPayment ID: pay_N8xYz12AbCdEfG\nPaid by: Riya Sharma");
    expect(o).toMatchObject({ source: "razorpay", channel: "Razorpay", ref: "pay_N8xYz12AbCdEfG", amountPaise: 125000, status: "paid", needsCheck: false });
  });

  it("reads a Shopify new-order email with the order number and the grand total, not the subtotal", () => {
    const o = read("mailer@shopify.com", "[Asha Bakes] Order #1042 placed by Kabir Mehta", "Order summary\nSubtotal ₹1,800.00\nShipping ₹99.00\nTotal ₹1,899.00");
    expect(o).toMatchObject({ source: "shopify", channel: "Shopify", ref: "#1042", amountPaise: 189900, needsCheck: false });
    expect(o?.customerName).toBe("Kabir Mehta");
  });

  it("reads Swiggy and Zomato orders but not their payouts", () => {
    expect(read("partner@swiggy.in", "New order 1234567 received", "Order total: Rs. 640")).toMatchObject({ channel: "Swiggy", amountPaise: 64000, needsCheck: false });
    expect(read("noreply@zomato.com", "Order #78812 — ₹455", "Thanks")).toMatchObject({ channel: "Zomato", amountPaise: 45500 });
    expect(read("partner@swiggy.in", "Your weekly payout of Rs. 24,000 is processed", "Settlement")).toBeNull();
    expect(read("noreply@zomato.com", "Payout statement", "Total ₹12,000")).toBeNull();
  });

  it("keeps a payment from an unknown sender for the owner to check", () => {
    const o = read("accounts@clientco.in", "Payment received for invoice 22", "Hi, we have paid INR 15,000 today.");
    expect(o).toMatchObject({ source: "email", channel: "Email", amountPaise: 1500000, needsCheck: true });
  });

  it("marks a known refund as refunded and ignores an unknown one", () => {
    expect(read("no-reply@razorpay.com", "Refund of ₹300 processed", "Payment ID: pay_N8xYz12AbCdEfG")?.status).toBe("refunded");
    expect(read("someone@shop.in", "Refund for order #44", "₹300 refunded")).toBeNull();
  });

  it("ignores reminders, failed payments, offers, cancellations and mail without an amount", () => {
    expect(read("no-reply@razorpay.com", "Payment failed", "Amount ₹500")).toBeNull();
    expect(read("billing@saas.com", "Payment due: ₹999", "Your payment is due")).toBeNull();
    expect(read("deals@shop.com", "50% off — order now ₹199", "Sale")).toBeNull();
    expect(read("mailer@shopify.com", "Order #1043 cancelled", "Total ₹500")).toBeNull();
    expect(read("friend@gmail.com", "New order idea", "Let's talk tomorrow")).toBeNull();
    expect(read("friend@gmail.com", "Lunch?", "It was ₹400")).toBeNull();
  });

  it("never counts mail the brand sent itself", () => {
    expect(read("hello@ashabakes.in", "New order #12", "Total ₹500", ["hello@ashabakes.in"])).toBeNull();
  });

  it("an email from Razorpay without a payment id isn't tied to the webhook's number", () => {
    expect(read("no-reply@razorpay.com", "Payment received ₹700", "Thanks")).toMatchObject({ source: "email", ref: null, amountPaise: 70000 });
  });
});

describe("pickAmount", () => {
  it("handles Indian grouping, Rs., INR before or after, and decimals", () => {
    expect(pickAmount("", "Total: ₹1,23,456.50")).toBe(12345650);
    expect(pickAmount("", "Amount Rs.499")).toBe(49900);
    expect(pickAmount("", "Total 2,000.00 INR")).toBe(200000);
    expect(pickAmount("", "Grand Total\n₹ 750")).toBe(75000);
    expect(pickAmount("", "nothing here")).toBeNull();
  });
});
