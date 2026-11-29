"use client";

import { useState } from "react";

interface TourBookingFormProps {
  tourPostId: number;
  tourSlug: string;
  tourTitle: string;
  tourPrice: string;
  tourDepositAmount: string;
  tourCurrency: string;
  tourCapacity: number;
  tourSpotsBooked: number;
  tourEdition?: string;
  tourDates?: string;
}

export default function TourBookingForm({
  tourPostId,
  tourSlug,
  tourTitle,
  tourPrice,
  tourDepositAmount,
  tourCurrency = "USD",
  tourCapacity = 12,
  tourSpotsBooked = 0,
  tourEdition,
  tourDates,
}: TourBookingFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [payDepositOnly, setPayDepositOnly] = useState(true);

  const spotsLeft = Math.max(0, tourCapacity - tourSpotsBooked);
  const isFull = spotsLeft <= 0;
  const fillPct = tourCapacity > 0 ? Math.min(100, Math.round((tourSpotsBooked / tourCapacity) * 100)) : 0;

  const depositLabel = tourDepositAmount
    ? `${tourCurrency} ${tourDepositAmount}`
    : "deposit";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = e.currentTarget;
    const data = {
      tour_post_id: tourPostId,
      tour_slug: tourSlug,
      attendee_name: (form.elements.namedItem("name") as HTMLInputElement).value.trim(),
      attendee_email: (form.elements.namedItem("email") as HTMLInputElement).value.trim(),
      attendee_whatsapp: (form.elements.namedItem("whatsapp") as HTMLInputElement).value.trim(),
      travel_from: (form.elements.namedItem("from") as HTMLInputElement).value.trim(),
      ticket_type: (form.elements.namedItem("ticket_type") as HTMLSelectElement).value,
      notes: (form.elements.namedItem("notes") as HTMLTextAreaElement).value.trim(),
      is_deposit: payDepositOnly ? "1" : "0",
    };

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_WP_URL || "https://cms.themoveee.com"}/wp-json/culture/v1/tour/book`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      );

      const json = await res.json();

      if (!res.ok) {
        setError(json.message || "Something went wrong. Please try again.");
        setLoading(false);
        return;
      }

      // Redirect to payment gateway
      if (json.payment_url) {
        window.location.href = json.payment_url;
        return;
      }

      setError("No payment URL returned. Please contact us.");
      setLoading(false);
    } catch {
      setError("Could not connect to the booking system. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="journey-booking-card">
      <div className="journey-bc-header">
        <div className="journey-bc-edition">Reservation · {tourEdition || "Origins"}</div>
        <div className="journey-bc-price-large">{tourPrice || "On request"}</div>
        <div className="journey-bc-pricing-note">per person · all inclusive (exc. flights)</div>
      </div>

      <div className="journey-bc-member-note">
        ★ Moveee Pro member? Log in first — your 15% discount applies automatically
      </div>

      {isFull ? (
        <div className="journey-bc-sold-out">
          <p>This journey is fully booked.</p>
          <p>Email <strong>journeys@themoveee.com</strong> to join the waitlist.</p>
        </div>
      ) : (
        <form className="journey-bc-form" onSubmit={handleSubmit} noValidate>
          <input name="name" type="text" placeholder="Full name" required />
          <input name="email" type="email" placeholder="Email address" required />
          <input name="whatsapp" type="tel" placeholder="WhatsApp number (for coordination)" required />
          <input name="from" type="text" placeholder="I'm travelling from..." />
          <select name="ticket_type" required defaultValue="">
            <option value="" disabled>Ticket type</option>
            <option value="single">Single traveller</option>
            <option value="couple">Couple (2 people)</option>
            <option value="group">Group (3+)</option>
          </select>
          <textarea name="notes" placeholder="Anything we should know? (dietary needs, accessibility, questions)" rows={3} />

          {tourDepositAmount && (
            <label className="journey-bc-deposit-toggle">
              <input
                type="checkbox"
                checked={payDepositOnly}
                onChange={(e) => setPayDepositOnly(e.target.checked)}
              />
              <span>Pay deposit only now ({depositLabel})</span>
            </label>
          )}

          {error && <p className="journey-bc-error">{error}</p>}

          <button type="submit" className="journey-bc-submit" disabled={loading}>
            {loading ? "Redirecting to payment…" : `Reserve my spot${payDepositOnly && tourDepositAmount ? " — deposit now" : ""} →`}
          </button>

          <p className="journey-bc-terms">
            By reserving you agree to our booking terms. Full refund if Origins cancels. 50% refund for cancellations 21+ days before departure.
          </p>
        </form>
      )}

      <div className="journey-capacity-section" style={{ marginTop: "24px" }}>
        <div className="journey-capacity-label">Availability</div>
        <div className="journey-bar-track">
          <div className="journey-bar-fill" style={{ width: `${fillPct}%` }}></div>
        </div>
        <div className="journey-capacity-note">
          {isFull ? "Fully booked" : `${spotsLeft} of ${tourCapacity} spots remaining`}
        </div>
      </div>
    </div>
  );
}
