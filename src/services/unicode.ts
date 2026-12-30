// With Unicode mode, paired surrogates form a code point and do not match.
export function isValidUnicode(value: string) {
  return !/[\uD800-\uDFFF]/u.test(value);
}
