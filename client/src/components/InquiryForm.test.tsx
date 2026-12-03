import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { InquiryForm } from "./InquiryForm";
import { ApiError } from "@/lib/api";
import type { Inquiry } from "@/lib/types";

describe("InquiryForm", () => {
  it("guides the user with inline validation errors and blocks submission when fields are missing or invalid", async () => {
    const user = userEvent.setup();
    const onSubmitInquiry = vi.fn();

    render(<InquiryForm onSubmitInquiry={onSubmitInquiry} />);

    await user.click(screen.getByRole("button", { name: /record inquiry/i }));

    expect(
      await screen.findByText(/customer name must be at least 2 characters/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/contact email or phone number is required/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/subject must be at least 3 characters/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/description must be at least 10 characters/i)
    ).toBeInTheDocument();
    expect(onSubmitInquiry).not.toHaveBeenCalled();
  });

  it("validates fields on blur and clears errors immediately once corrected", async () => {
    const user = userEvent.setup();
    render(<InquiryForm onSubmitInquiry={vi.fn()} />);

    const nameInput = screen.getByLabelText(/customer name/i);
    const contactInput = screen.getByLabelText(/contact/i);

    await user.type(nameInput, "12345");
    await user.tab();
    expect(
      await screen.findByText(/customer name should contain only letters/i)
    ).toBeInTheDocument();

    await user.clear(nameInput);
    await user.type(nameInput, "Amina Perera");
    expect(
      screen.queryByText(/customer name should contain only letters/i)
    ).not.toBeInTheDocument();

    await user.type(contactInput, "+++++++");
    await user.tab();
    expect(
      await screen.findByText(/enter a valid email address/i)
    ).toBeInTheDocument();

    await user.clear(contactInput);
    await user.type(contactInput, "+94 77 123 4567");
    expect(
      screen.queryByText(/enter a valid email address/i)
    ).not.toBeInTheDocument();
  });

  it("submits valid data and surfaces server errors clearly when a save fails", async () => {
    const user = userEvent.setup();
    const onSubmitInquiry = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError(
          409,
          "DUPLICATE_INQUIRY",
          "An identical inquiry for this customer and subject was just recorded."
        )
      )
      .mockResolvedValueOnce({
        id: "11111111-1111-4111-8111-111111111111",
        customerName: "Amina Jayasinghe",
        customerContact: "amina@example.com",
        subject: "Wholesale espresso beans",
        description: "Looking for monthly wholesale pricing for 25kg bags.",
        status: "NEW",
        version: 1,
        createdById: "22222222-2222-4222-8222-222222222222",
        createdByName: "Maya Perera",
        createdAt: "2026-01-01T10:00:00Z",
        updatedAt: "2026-01-01T10:00:00Z",
      } satisfies Inquiry);

    const onSuccess = vi.fn();

    render(
      <InquiryForm
        onSubmitInquiry={onSubmitInquiry}
        onSuccess={onSuccess}
      />
    );

    await user.type(screen.getByLabelText(/customer name/i), "Amina Jayasinghe");
    await user.type(screen.getByLabelText(/contact/i), "amina@example.com");
    await user.type(
      screen.getByLabelText(/subject/i),
      "Wholesale espresso beans"
    );
    await user.type(
      screen.getByLabelText(/description/i),
      "Looking for monthly wholesale pricing for 25kg bags."
    );

    // First attempt surfaces backend 409 error
    await user.click(screen.getByRole("button", { name: /record inquiry/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /identical inquiry/i
    );
    expect(onSuccess).not.toHaveBeenCalled();

    // Retry succeeds and triggers onSuccess
    await user.click(screen.getByRole("button", { name: /record inquiry/i }));
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
});
