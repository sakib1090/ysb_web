/**
 * Serialise structured data for a <script type="application/ld+json"> tag. `<`, `>` and `&` are escaped so
 * member-supplied text (a business name containing "</script>", say) can never close the tag and inject HTML.
 */
export function jsonLdHtml(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
