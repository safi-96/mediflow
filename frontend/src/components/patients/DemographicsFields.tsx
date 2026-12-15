"use client";

import { useFormContext } from "react-hook-form";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GENDER_OPTIONS,
  LANGUAGES,
  todayIso,
  type DemographicsFormInput,
} from "@/lib/patients/demographics";

type FieldName = keyof DemographicsFormInput;

function TextField({
  name,
  label,
  description,
  ...input
}: {
  name: FieldName;
  label: string;
  description?: string;
} & Omit<React.ComponentProps<typeof Input>, "name" | "value" | "onChange" | "onBlur" | "ref">) {
  const { control } = useFormContext<DemographicsFormInput>();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input {...input} {...field} />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function SelectField({
  name,
  label,
  placeholder,
  options,
}: {
  name: FieldName;
  label: string;
  placeholder: string;
  options: readonly { value: string; label: string }[];
}) {
  const { control } = useFormContext<DemographicsFormInput>();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select
            items={options}
            value={field.value || null}
            onValueChange={(v) => field.onChange(v ?? "")}
          >
            <FormControl>
              <SelectTrigger className="w-full" onBlur={field.onBlur}>
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

const LANGUAGE_OPTIONS = LANGUAGES.map((l) => ({ value: l, label: l }));

/** Wizard step 1. */
export function PersonalFields() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField name="givenName" label="First name" autoComplete="given-name" />
      <TextField name="familyName" label="Last name" autoComplete="family-name" />
      <TextField
        name="birthDate"
        label="Date of birth"
        type="date"
        max={todayIso()}
        autoComplete="bday"
      />
      <SelectField name="gender" label="Sex" placeholder="Choose one" options={GENDER_OPTIONS} />
      <div className="sm:col-span-2">
        <SelectField
          name="preferredLanguage"
          label="Preferred language (optional)"
          placeholder="Choose a language"
          options={LANGUAGE_OPTIONS}
        />
      </div>
    </div>
  );
}

/** Wizard step 2. */
export function ContactFields() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="phone" label="Phone" type="tel" autoComplete="tel" />
        <TextField
          name="email"
          label="Contact email (optional)"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
        />
      </div>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Address (optional)</legend>
        <div className="grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-6">
            <TextField name="addressLine" label="Street" autoComplete="address-line1" />
          </div>
          <div className="sm:col-span-3">
            <TextField name="city" label="City" autoComplete="address-level2" />
          </div>
          <div className="sm:col-span-1">
            <TextField name="state" label="State" autoComplete="address-level1" />
          </div>
          <div className="sm:col-span-2">
            <TextField name="postalCode" label="Postal code" autoComplete="postal-code" />
          </div>
        </div>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Emergency contact (optional)</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField name="emergencyName" label="Name" />
          <TextField name="emergencyRelationship" label="Relationship" placeholder="e.g. Sister" />
          <TextField name="emergencyPhone" label="Phone" type="tel" />
        </div>
      </fieldset>
    </div>
  );
}
