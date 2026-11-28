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
import { FormField } from "@/components/shared/form-field";
import { SimpleSelect } from "@/components/shared/simple-select";
import type { Site } from "@/domain/types";
import { useData } from "@/lib/data/data-provider";

const NEW_CUSTOMER = "__new__";

/** Create a cleaning site, optionally together with a new customer. */
type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCustomerId?: string;
  onCreated?: (site: Site) => void;
};

export function SiteFormDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">{props.open && <SiteForm {...props} />}</DialogContent>
    </Dialog>
  );
}

function SiteForm({ onOpenChange, defaultCustomerId, onCreated }: Props) {
  const { snapshot, api, run } = useData();
  const [customerId, setCustomerId] = useState<string>(
    () => defaultCustomerId || snapshot.customers[0]?.id || NEW_CUSTOMER,
  );
  const [customer, setCustomer] = useState({ name: "", contactPerson: "", phone: "", email: "" });
  const [site, setSite] = useState({ name: "", address: "", city: "Helsinki", notes: "" });
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    let cid = customerId;
    if (cid === NEW_CUSTOMER) {
      const res = await run(() => api.createCustomer(customer), "Asiakas lisätty.");
      if (!res.ok) return setSaving(false);
      cid = res.data.id;
    }
    const res = await run(() => api.createSite({ ...site, customerId: cid }), "Siivouskohde lisätty.");
    setSaving(false);
    if (res.ok) {
      onCreated?.(res.data);
      onOpenChange(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Uusi siivouskohde</DialogTitle>
        <DialogDescription>Lisää kohde olemassa olevalle tai uudelle asiakkaalle.</DialogDescription>
      </DialogHeader>
      <FormField label="Asiakas">
        <SimpleSelect
          value={customerId}
          onChange={setCustomerId}
          aria-label="Asiakas"
          options={[
            ...snapshot.customers.map((c) => ({ value: c.id, label: c.name })),
            { value: NEW_CUSTOMER, label: "+ Uusi asiakas" },
          ]}
        />
      </FormField>
      {customerId === NEW_CUSTOMER && (
        <div className="grid gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-2">
          <FormField label="Asiakkaan nimi" htmlFor="cus-name" className="sm:col-span-2">
            <Input
              id="cus-name"
              required
              value={customer.name}
              onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
            />
          </FormField>
          <FormField label="Yhteyshenkilö" htmlFor="cus-contact">
            <Input
              id="cus-contact"
              value={customer.contactPerson}
              onChange={(e) => setCustomer({ ...customer, contactPerson: e.target.value })}
            />
          </FormField>
          <FormField label="Puhelin" htmlFor="cus-phone">
            <Input
              id="cus-phone"
              value={customer.phone}
              onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
            />
          </FormField>
          <FormField label="Sähköposti" htmlFor="cus-email" className="sm:col-span-2">
            <Input
              id="cus-email"
              type="email"
              value={customer.email}
              onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
            />
          </FormField>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Kohteen nimi" htmlFor="site-name" className="sm:col-span-2">
          <Input
            id="site-name"
            required
            value={site.name}
            onChange={(e) => setSite({ ...site, name: e.target.value })}
          />
        </FormField>
        <FormField label="Osoite" htmlFor="site-address">
          <Input
            id="site-address"
            required
            value={site.address}
            onChange={(e) => setSite({ ...site, address: e.target.value })}
          />
        </FormField>
        <FormField label="Kaupunki" htmlFor="site-city">
          <Input
            id="site-city"
            required
            value={site.city}
            onChange={(e) => setSite({ ...site, city: e.target.value })}
          />
        </FormField>
        <FormField label="Lisätiedot" htmlFor="site-notes" className="sm:col-span-2">
          <Input id="site-notes" value={site.notes} onChange={(e) => setSite({ ...site, notes: e.target.value })} />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Peruuta
        </Button>
        <Button type="submit" disabled={saving}>
          Lisää kohde
        </Button>
      </DialogFooter>
    </form>
  );
}
