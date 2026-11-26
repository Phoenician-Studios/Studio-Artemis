type JsonLdProps = {
  data: Record<string, unknown>;
};

// JSON.stringify leaves "<" alone, so a value containing "</script>" would
// end the tag early; the unicode escape keeps the JSON identical.
const serializeJsonLd = (data: JsonLdProps["data"]) =>
  JSON.stringify(data).replace(/</g, "\\u003c");

export const JsonLd = ({ data }: JsonLdProps) => (
  <script
    type="application/ld+json"
    dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
  />
);
