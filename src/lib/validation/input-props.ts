import type { ChangeEvent, HTMLAttributes } from "react";
import { INPUT_MAX_LENGTH, sanitizeInput, type FieldKind } from "./patterns";

type InputHints = {
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  maxLength?: number;
  autoComplete?: string;
  autoCapitalize?: string;
  spellCheck?: boolean;
  type?: string;
};

const HINTS: Record<FieldKind, InputHints> = {
  mobile: { inputMode: "numeric", autoComplete: "tel-national", type: "tel" },
  pincode: { inputMode: "numeric", autoComplete: "postal-code" },
  aadhaar: { inputMode: "numeric", autoComplete: "off" },
  bankAccount: { inputMode: "numeric", autoComplete: "off" },
  uan: { inputMode: "numeric", autoComplete: "off" },
  esic: { inputMode: "numeric", autoComplete: "off" },
  pan: { autoCapitalize: "characters", autoComplete: "off", spellCheck: false },
  ifsc: { autoCapitalize: "characters", autoComplete: "off", spellCheck: false },
  gstin: { autoCapitalize: "characters", autoComplete: "off", spellCheck: false },
  pf: { autoCapitalize: "characters", autoComplete: "off", spellCheck: false },
  email: { inputMode: "email", autoComplete: "email", autoCapitalize: "none", spellCheck: false, type: "email" },
  amount: { inputMode: "decimal", autoComplete: "off" },
  percent: { inputMode: "decimal", autoComplete: "off" },
  personName: { autoCapitalize: "words", autoComplete: "name" },
};

/** Keyboard, length and autofill hints for an <input> of this kind. */
export function inputPropsFor(kind: FieldKind): InputHints {
  return { ...HINTS[kind], maxLength: INPUT_MAX_LENGTH[kind] };
}

type Registration = { onChange: (e: ChangeEvent<HTMLInputElement>) => unknown };

/**
 * Hints + a live filter around a react-hook-form `register()` result:
 *   <Input {...fieldInput("mobile", register("phone"))} />
 * Impossible characters are dropped as the user types (letters in a mobile
 * number, lower case in a PAN, …).
 */
export function fieldInput<R extends Registration>(kind: FieldKind, registration: R): InputHints & R {
  return {
    ...inputPropsFor(kind),
    ...registration,
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const el = e.target;
      const next = sanitizeInput(kind, el.value);
      if (next !== el.value) el.value = next;
      return registration.onChange(e);
    },
  };
}

/** For plain-state inputs: `onChange={(e) => setX(sanitizeInput("pan", e.target.value))}` */
export { sanitizeInput };
