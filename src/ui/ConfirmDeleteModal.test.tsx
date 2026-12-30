import { screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";
import { render } from "__tests__/renders";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

test("legacy trigger opens, cancels, and closes on confirmation", async () => {
  const onOk = vi.fn();
  const { user } = render(
    <ConfirmDeleteModal onOk={onOk}>
      {(open) => <button onClick={open}>Open</button>}
    </ConfirmDeleteModal>,
  );
  await user.click(screen.getByText("Open"));
  await user.click(within(screen.getByRole("dialog")).getByText("No"));
  expect(onOk).not.toHaveBeenCalled();
  await user.click(screen.getByText("Open"));
  await user.click(within(screen.getByRole("dialog")).getByText("Yes"));
  expect(onOk).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});

test("controlled confirmation waits for success and prevents duplicate requests", async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const onOk = vi.fn(() => pending);
  const onClose = vi.fn();
  const { user } = render(
    <ConfirmDeleteModal isOpen onClose={onClose} onOk={onOk} />,
  );
  await user.click(screen.getByText("Yes"));
  await user.click(screen.getByText("Yes"));
  expect(onOk).toHaveBeenCalledTimes(1);
  expect(onClose).not.toHaveBeenCalled();
  finish();
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});

test("controlled errors remain visible and pending controls cannot close the dialog", async () => {
  const onClose = vi.fn();
  const onOk = vi.fn().mockRejectedValue(new Error("Failed"));
  const { user, rerender } = render(
    <ConfirmDeleteModal
      isOpen
      onClose={onClose}
      onOk={onOk}
      error={{ status: 503, data: { message: "Unable to delete" } }}
    />,
  );
  await user.click(screen.getByText("Yes"));
  expect(await screen.findByText("Unable to delete")).toBeVisible();
  expect(onClose).not.toHaveBeenCalled();
  rerender(
    <ConfirmDeleteModal isOpen isSaving onClose={onClose} onOk={onOk} />,
  );
  expect(screen.getByText("Yes").closest("button")).toBeDisabled();
  expect(screen.getByText("No").closest("button")).toBeDisabled();
  await user.keyboard("{Escape}");
  expect(onClose).not.toHaveBeenCalled();
});
