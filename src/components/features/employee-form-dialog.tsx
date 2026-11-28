"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FormField, SkillPicker } from "@/components/shared/form-field";
import { SKILL_OPTIONS } from "@/domain/labels";
import type { Employee, EmployeeInput } from "@/domain/types";
import { useData } from "@/lib/data/data-provider";

const empty: EmployeeInput = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  weeklyContractHours: 37.5,
  skills: ["Perussiivous"],
  isActive: true,
};

type Props = { open: boolean; onOpenChange: (open: boolean) => void; employee?: Employee | null };

export function EmployeeFormDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {props.open && <EmployeeForm key={props.employee?.id ?? "new"} {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function initialEmployee(employee?: Employee | null): EmployeeInput {
  return employee
    ? {
        firstName: employee.firstName,
        lastName: employee.lastName,
        phone: employee.phone,
        email: employee.email,
        weeklyContractHours: employee.weeklyContractHours,
        skills: employee.skills,
        isActive: employee.isActive,
      }
    : empty;
}

function EmployeeForm({ onOpenChange, employee }: Props) {
  const { api, run } = useData();
  const [form, setForm] = useState<EmployeeInput>(() => initialEmployee(employee));
  const [hoursText, setHoursText] = useState(() =>
    String(initialEmployee(employee).weeklyContractHours).replace(".", ","),
  );
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof EmployeeInput>(k: K, v: EmployeeInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const input = { ...form, weeklyContractHours: Number(hoursText.replace(",", ".")) };
    const res = employee
      ? await run(() => api.updateEmployee(employee.id, input), "Työntekijän tiedot tallennettu.")
      : await run(() => api.createEmployee(input), "Työntekijä lisätty.");
    setSaving(false);
    if (res.ok) onOpenChange(false);
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{employee ? "Muokkaa työntekijää" : "Uusi työntekijä"}</DialogTitle>
        <DialogDescription>Viikkotunnit määrittävät käyttöasteen ja keikkojen jaon järjestyksen.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Etunimi" htmlFor="emp-first">
          <Input id="emp-first" required value={form.firstName} onChange={(e) => set("firstName", e.target.value)} />
        </FormField>
        <FormField label="Sukunimi" htmlFor="emp-last">
          <Input id="emp-last" required value={form.lastName} onChange={(e) => set("lastName", e.target.value)} />
        </FormField>
        <FormField label="Puhelin" htmlFor="emp-phone">
          <Input id="emp-phone" type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
        </FormField>
        <FormField label="Sähköposti" htmlFor="emp-email">
          <Input id="emp-email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
        </FormField>
        <FormField label="Sopimustunnit / viikko" htmlFor="emp-hours" hint="Esim. 37,5">
          <Input
            id="emp-hours"
            inputMode="decimal"
            required
            value={hoursText}
            onChange={(e) => setHoursText(e.target.value)}
          />
        </FormField>
        <FormField label="Tila" htmlFor="emp-active">
          <label className="flex h-8 items-center gap-2 text-sm">
            <Switch id="emp-active" checked={form.isActive} onCheckedChange={(v) => set("isActive", v)} />
            {form.isActive ? "Aktiivinen" : "Ei aktiivinen"}
          </label>
        </FormField>
      </div>
      <FormField label="Osaaminen">
        <SkillPicker value={form.skills} onChange={(v) => set("skills", v)} options={SKILL_OPTIONS} />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Peruuta
        </Button>
        <Button type="submit" disabled={saving}>
          {employee ? "Tallenna" : "Lisää työntekijä"}
        </Button>
      </DialogFooter>
    </form>
  );
}
