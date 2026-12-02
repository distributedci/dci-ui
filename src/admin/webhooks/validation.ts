import * as Yup from "yup";
import { isValidUnicode } from "services/unicode";

export const githubNameSchema = Yup.string()
  .label("Name")
  .required("${path} is required")
  .test(
    "github-name",
    "Enter a name of 1 to 255 Unicode characters without / or NUL",
    (value) =>
      !value ||
      (isValidUnicode(value) &&
        !value.includes("/") &&
        !value.includes("\0") &&
        Array.from(value).length <= 255),
  );
const secretSchema = Yup.string()
  .defined()
  .test(
    "github-secret",
    "Secret must be valid UTF-8 without NUL",
    (value) => isValidUnicode(value) && !value.includes("\0"),
  );
const baseSchema = Yup.object({
  name: githubNameSchema,
  organization_name: Yup.string().defined(),
  secret: secretSchema,
  state: Yup.mixed<"active" | "inactive">()
    .oneOf(["active", "inactive"])
    .required(),
});
export const createOrganizationSchema = baseSchema.shape({
  secret: secretSchema.required("Secret is required"),
});
export const createRepositorySchema = createOrganizationSchema.shape({
  organization_name: githubNameSchema.label("Owner"),
});
export const editWebhookSchema = baseSchema;
