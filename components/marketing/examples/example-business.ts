export type ExampleProps = {
  /** Shows the extra detail that only the services page has room for. */
  isDetailed?: boolean;
  className?: string;
};

// Made up, with a 555-01xx number that is reserved for fiction.
export const exampleBusiness = {
  name: "Juniper Hollow Plumbing",
  phone: "(256) 555-0142",
} as const;
