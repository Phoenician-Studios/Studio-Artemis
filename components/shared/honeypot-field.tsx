type HoneypotFieldProps = {
  value: string;
  onChange: (value: string) => void;
};

// Off-screen and out of the tab order: people never see it, form-filling
// bots do, and a filled value marks the request as spam.
export const HoneypotField = ({ value, onChange }: HoneypotFieldProps) => (
  <div
    aria-hidden="true"
    className="absolute -left-[9999px] size-px overflow-hidden"
  >
    <label>
      Fax number
      <input
        type="text"
        name="fax"
        tabIndex={-1}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  </div>
);
