import {
  createOrganizationSchema,
  createRepositorySchema,
  editWebhookSchema,
  githubNameSchema,
} from "./validation";

test.each([
  "",
  "owner/repo",
  "bad\0name",
  "\ud800",
  "\udfff",
  "a".repeat(256),
  "😀".repeat(256),
])("rejects invalid GitHub name %j", (value) => {
  expect(githubNameSchema.isValidSync(value)).toBe(false);
});

test.each(["Owner.Name", " repo ", "dépôt", "😀".repeat(255), "a".repeat(255)])(
  "preserves a valid GitHub name",
  (value) => {
    expect(githubNameSchema.validateSync(value)).toBe(value);
  },
);

const values = {
  name: "Repo",
  organization_name: "Owner",
  state: "active" as const,
  secret: "secret/é😀",
};
test("create requires identities and a secret, while edit accepts a blank secret", () => {
  expect(createRepositorySchema.isValidSync(values)).toBe(true);
  expect(
    createRepositorySchema.isValidSync({ ...values, organization_name: "" }),
  ).toBe(false);
  expect(
    createOrganizationSchema.isValidSync({ ...values, organization_name: "" }),
  ).toBe(true);
  expect(createOrganizationSchema.isValidSync({ ...values, secret: "" })).toBe(
    false,
  );
  expect(editWebhookSchema.isValidSync({ ...values, secret: "" })).toBe(true);
});
test.each(["bad\0secret", "\ud800", "\udfff"])(
  "rejects invalid secrets on create and edit",
  (secret) => {
    expect(createRepositorySchema.isValidSync({ ...values, secret })).toBe(
      false,
    );
    expect(editWebhookSchema.isValidSync({ ...values, secret })).toBe(false);
  },
);
