import * as Yup from "yup";
import { isValidUnicode } from "services/unicode";

export const remoteciIdSchema = Yup.string()
  .required("Remoteci is required")
  .uuid("Enter a valid remoteci UUID");

export const eventPatternSchema = Yup.string()
  .required("Event pattern is required")
  .test(
    "utf8-pattern",
    "Event pattern must contain 1 to 255 UTF-8 bytes",
    (value) =>
      !value ||
      (isValidUnicode(value) && new TextEncoder().encode(value).length <= 255),
  );
