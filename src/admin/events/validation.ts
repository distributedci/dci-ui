import * as Yup from "yup";

export const remoteciIdSchema = Yup.string()
  .required("Remoteci is required")
  .uuid("Enter a valid remoteci UUID");

export function isValidRepositoryId(value: string) {
  return (
    /^\d+$/.test(value) &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) > 0
  );
}

export const repositoryIdSchema = Yup.string()
  .required("GitHub repository ID is required")
  .test(
    "repository-id",
    "Enter a positive whole number no greater than 9007199254740991",
    (value) => !value || isValidRepositoryId(value),
  );
