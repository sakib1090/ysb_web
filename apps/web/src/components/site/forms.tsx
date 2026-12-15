"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Upload, FileText, X, ShieldCheck } from "lucide-react";
import { divisions, districtsOf, formatDate } from "@ysb/shared";
import { actions, allBusinesses, currentPersona, demoMode, toast, useCatalog, useDemo } from "@/lib/store";
import { cn } from "@/lib/cn";
import { Alert, Button, Card, Checkbox, Field, Input, Select, Textarea } from "../ui/primitives";

type Errors = Record<string, string>;
const req = (v: string, label: string, min = 1) => (v.trim().length < min ? `${label} is required${min > 1 ? ` (min ${min} characters)` : ""}` : "");
const emailOk = (v: string) => /^\S+@\S+\.\S+$/.test(v);

export function ContactForm() {
  const [f, setF] = useState({ name: "", email: "", topic: "Partnership", message: "" });
  const [e, setE] = useState<Errors>({});
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  if (sent)
    return (
      <div className="py-10 text-center">
        <CheckCircle2 className="mx-auto size-10 text-brand-600" />
        <p className="mt-4 text-lg font-semibold">Message received</p>
        <p className="mt-1 text-sm text-ink-500">It's in the YSB team inbox. We usually reply within 3 working days.</p>
        <Button variant="outline" className="mt-6" onClick={() => setSent(false)}>
          Send another
        </Button>
      </div>
    );
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={async (ev) => {
        ev.preventDefault();
        const errs: Errors = { name: req(f.name, "Name"), email: emailOk(f.email) ? "" : "Enter a valid email", message: req(f.message, "Message", 20) };
        setE(errs);
        if (Object.values(errs).some(Boolean) || busy) return;
        setBusy(true);
        const r = await actions.sendContact(f);
        setBusy(false);
        if (!r.ok) {
          setE(r.fields ?? {});
          return toast("Couldn't send your message", r.error, "error");
        }
        setSent(true);
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" required error={e.name} htmlFor="c-name">
          <Input id="c-name" value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} aria-invalid={!!e.name} />
        </Field>
        <Field label="Email" required error={e.email} htmlFor="c-email">
          <Input id="c-email" type="email" value={f.email} onChange={(x) => setF({ ...f, email: x.target.value })} aria-invalid={!!e.email} />
        </Field>
      </div>
      <Field label="Topic">
        <Select value={f.topic} onChange={(x) => setF({ ...f, topic: x.target.value })}>
          {["Partnership", "Campus club", "Media", "Member support", "Safeguarding concern", "Other"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
      </Field>
      {f.topic === "Safeguarding concern" && <Alert tone="warning" title="Safeguarding reports are handled by our designated safeguarding lead">If a child is in immediate danger, contact emergency services (999) first.</Alert>}
      <Field label="Message" required error={e.message} htmlFor="c-msg">
        <Textarea id="c-msg" rows={6} value={f.message} onChange={(x) => setF({ ...f, message: x.target.value })} aria-invalid={!!e.message} />
      </Field>
      <Button type="submit" size="lg">
        Send message
      </Button>
    </form>
  );
}

function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="mb-8 flex items-center gap-2">
      {steps.map((s, i) => (
        <li key={s} className="flex flex-1 items-center gap-2">
          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold", i < current ? "bg-brand-600 text-white" : i === current ? "bg-navy text-white" : "bg-ink-100 text-ink-500")}>{i < current ? <Check className="size-3.5" /> : i + 1}</span>
          <span className={cn("hidden text-sm sm:block", i === current ? "font-medium text-ink-900" : "text-ink-500")}>{s}</span>
          {i < steps.length - 1 && <span className="h-px flex-1 bg-ink-200" />}
        </li>
      ))}
    </ol>
  );
}

function FileDrop({ files, setFiles, label }: { files: string[]; setFiles: (f: string[]) => void; label: string }) {
  return (
    <div>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-ink-300 bg-ink-50 px-4 py-8 text-center hover:border-brand-600">
        <Upload className="size-5 text-ink-500" />
        <span className="mt-2 text-sm font-medium">{label}</span>
        <span className="text-xs text-ink-500">PDF, JPG or PNG · max 5 MB · {demoMode ? "files stay in your browser in this demo" : "file upload is not connected yet — keep documents ready for the reviewer"}</span>
        <input
          type="file"
          className="sr-only"
          multiple
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={(e) => {
            const ok = [...(e.target.files ?? [])].filter((f) => f.size <= 5 * 1024 * 1024 && /pdf|jpe?g|png/i.test(f.type));
            if (ok.length < (e.target.files?.length ?? 0)) toast("Some files were rejected", "Only PDF/JPG/PNG up to 5 MB.", "error");
            setFiles([...files, ...ok.map((f) => f.name)]);
          }}
        />
      </label>
      {files.length > 0 && (
        <ul className="mt-3 space-y-2">
          {files.map((f) => (
            <li key={f} className="flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm">
              <FileText className="size-4 text-ink-400" /> <span className="flex-1 truncate">{f}</span>
              <button type="button" onClick={() => setFiles(files.filter((x) => x !== f))} aria-label={`Remove ${f}`}>
                <X className="size-4 text-ink-400 hover:text-ink-900" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CampusApplicationForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ institution: "", type: "University", division: "", district: "", clubName: "", organiser: "", organiserRole: "", advisor: "", advisorDept: "", motivation: "", activities: "", approval: false, safeguarding: false, consent: false });
  const [files, setFiles] = useState<string[]>([]);
  const [e, setE] = useState<Errors>({});
  const [done, setDone] = useState(false);
  const isSchool = f.type === "School";
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v, ...(k === "division" ? { district: "" } : {}) }));

  const validate = () => {
    let errs: Errors = {};
    if (step === 0) errs = { institution: req(f.institution, "Institution name"), division: f.division ? "" : "Select a division", district: f.district ? "" : "Select a district", clubName: req(f.clubName, "Club name") };
    if (step === 1) errs = { organiser: req(f.organiser, "Organiser name"), advisor: req(f.advisor, "Faculty advisor") };
    if (step === 2) errs = { motivation: req(f.motivation, "Motivation", 40), activities: req(f.activities, "Proposed activities", 20) };
    if (step === 3) errs = { consent: f.consent ? "" : "Please confirm", approval: isSchool && !f.approval ? "Institutional approval is required for schools" : "", safeguarding: isSchool && !f.safeguarding ? "A safeguarding lead is required for schools" : "" };
    setE(errs);
    return !Object.values(errs).some(Boolean);
  };

  if (done)
    return (
      <Card className="p-10 text-center">
        <CheckCircle2 className="mx-auto size-12 text-brand-600" />
        <h2 className="mt-4 text-2xl font-semibold tracking-tight">Application submitted</h2>
        <p className="mx-auto mt-2 max-w-md text-ink-500">Status: <span className="font-medium text-ink-900">Submitted</span> → Under review → Approved / More information required. {demoMode ? "You can follow it in the admin review queue (log in as National Admin)." : "We'll notify you in your dashboard as it moves through review."}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Button href="/campus" variant="outline">
            Back to Campus Network
          </Button>
          <Button onClick={() => router.push("/login")}>Log in to track</Button>
        </div>
      </Card>
    );

  return (
    <Card className="p-6 md:p-8">
      <Stepper steps={["Institution", "People", "Plan", "Documents & consent"]} current={step} />
      <div className="space-y-5">
        {step === 0 && (
          <>
            <Field label="Institution name" required error={e.institution}>
              <Input value={f.institution} onChange={(x) => set("institution", x.target.value)} aria-invalid={!!e.institution} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Institution type">
                <Select value={f.type} onChange={(x) => set("type", x.target.value)}>
                  {["University", "College", "Polytechnic", "School"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Division" required error={e.division}>
                <Select value={f.division} onChange={(x) => set("division", x.target.value)}>
                  <option value="">Select…</option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="District" required error={e.district}>
                <Select value={f.district} onChange={(x) => set("district", x.target.value)} disabled={!f.division}>
                  <option value="">Select…</option>
                  {f.division &&
                    districtsOf(f.division).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                </Select>
              </Field>
            </div>
            <Field label="Proposed club name" required error={e.clubName} hint="e.g. “Rupsha Founders Circle”">
              <Input value={f.clubName} onChange={(x) => set("clubName", x.target.value)} aria-invalid={!!e.clubName} />
            </Field>
            {isSchool && <Alert tone="warning" title="School clubs follow additional safeguarding steps">You'll need written approval from the head teacher and a named safeguarding lead. Student details are never shown publicly.</Alert>}
          </>
        )}
        {step === 1 && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Student organiser" required error={e.organiser}>
                <Input value={f.organiser} onChange={(x) => set("organiser", x.target.value)} aria-invalid={!!e.organiser} />
              </Field>
              <Field label="Organiser's class / department">
                <Input value={f.organiserRole} onChange={(x) => set("organiserRole", x.target.value)} />
              </Field>
              <Field label="Faculty advisor" required error={e.advisor}>
                <Input value={f.advisor} onChange={(x) => set("advisor", x.target.value)} aria-invalid={!!e.advisor} />
              </Field>
              <Field label="Advisor's department">
                <Input value={f.advisorDept} onChange={(x) => set("advisorDept", x.target.value)} />
              </Field>
            </div>
            <p className="text-xs text-ink-500">Contact details are collected only after review, via the institution's official channel.</p>
          </>
        )}
        {step === 2 && (
          <>
            <Field label="Why do you want to start a club?" required error={e.motivation}>
              <Textarea rows={4} value={f.motivation} onChange={(x) => set("motivation", x.target.value)} aria-invalid={!!e.motivation} />
            </Field>
            <Field label="Proposed activities for the first 6 months" required error={e.activities} hint="e.g. monthly Startup Market, pitch night, founder talks">
              <Textarea rows={4} value={f.activities} onChange={(x) => set("activities", x.target.value)} aria-invalid={!!e.activities} />
            </Field>
          </>
        )}
        {step === 3 && (
          <>
            <FileDrop files={files} setFiles={setFiles} label="Upload supporting documents (endorsement letter, advisor consent)" />
            <div className="space-y-3 rounded-xl border border-ink-200 p-4">
              {isSchool && (
                <>
                  <Checkbox checked={f.approval} onChange={(v) => set("approval", v)} label="The head of institution has approved this application in writing." />
                  {e.approval && <p className="text-xs text-red-600">{e.approval}</p>}
                  <Checkbox checked={f.safeguarding} onChange={(v) => set("safeguarding", v)} label="A named staff safeguarding lead will supervise club activities involving students under 18." />
                  {e.safeguarding && <p className="text-xs text-red-600">{e.safeguarding}</p>}
                </>
              )}
              <Checkbox checked={f.consent} onChange={(v) => set("consent", v)} label="I confirm the information is accurate and agree to the YSB Code of Conduct and Child Safeguarding Policy." />
              {e.consent && <p className="text-xs text-red-600">{e.consent}</p>}
            </div>
          </>
        )}
      </div>
      <div className="mt-8 flex justify-between border-t border-ink-100 pt-5">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
          Back
        </Button>
        {step < 3 ? (
          <Button onClick={() => validate() && setStep((s) => s + 1)}>Continue</Button>
        ) : (
          <Button
            onClick={async () => {
              if (!validate()) return;
              const r = await actions.submitClubApp({ institution: f.institution, type: f.type, districtId: f.district, clubName: f.clubName, organiser: f.organiser, advisor: f.advisor, motivation: f.motivation, activities: f.activities, minorsInvolved: isSchool, institutionalApproval: isSchool ? f.approval : undefined, safeguardingConfirmed: isSchool ? f.safeguarding : undefined });
              if (!r.ok) return toast("Couldn't submit the application", r.error, "error");
              setDone(true);
              toast("Campus application submitted");
            }}
          >
            Submit application
          </Button>
        )}
      </div>
    </Card>
  );
}

export function NominationForm() {
  const router = useRouter();
  const s = useDemo((s) => ({ p: currentPersona(s), biz: allBusinesses(s), apps: s.awardApps }));
  const { awardCategories, awardEdition } = useCatalog();
  const mine = s.biz.filter((b) => s.p?.founderId && b.founderIds.includes(s.p.founderId));
  const [f, setF] = useState({ categoryId: awardCategories[0]?.id ?? "", businessId: "", statement: "", coi: false, rules: false });
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const [e, setE] = useState<Errors>({});
  if (!s.p)
    return (
      <Card className="p-8 text-center">
        <ShieldCheck className="mx-auto size-8 text-brand-700" />
        <p className="mt-4 font-semibold">Log in to submit a nomination</p>
        <p className="mt-1 text-sm text-ink-500">Self-nominations are linked to a founder and business profile.</p>
        <Button href="/login" className="mt-5">
          {demoMode ? "Log in with a demo account" : "Log in"}
        </Button>
      </Card>
    );
  if (!mine.length)
    return (
      <Card className="p-8 text-center">
        <p className="font-semibold">You need a business profile first</p>
        <p className="mt-1 text-sm text-ink-500">Nominations are tied to a venture. {demoMode ? "Log in as the Founder demo account, or add a business." : "Add your business first."}</p>
        <Button href="/dashboard/businesses/new" className="mt-5">
          Add a business
        </Button>
      </Card>
    );
  const cat = awardCategories.find((c) => c.id === f.categoryId);
  if (!cat) return <Card className="p-8 text-center"><p className="font-semibold">Nominations are not open</p><p className="mt-1 text-sm text-ink-500">Award categories will appear here when the next edition opens.</p></Card>;
  const closes = awardEdition.timeline.find((t) => /close/i.test(t.label))?.date ?? awardEdition.timeline[1]?.date;
  return (
    <Card className="p-6 md:p-8">
      <div className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Award category" required>
            <Select value={f.categoryId} onChange={(x) => setF({ ...f, categoryId: x.target.value })}>
              {awardCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Business" required error={e.businessId}>
            <Select value={f.businessId} onChange={(x) => setF({ ...f, businessId: x.target.value })} aria-invalid={!!e.businessId}>
              <option value="">Select your business…</option>
              {mine.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Alert tone="info" title={cat.name}>
          {cat.description} Judged on: {cat.criteria.join(", ")}.
        </Alert>
        <Field label="Nomination statement" required error={e.statement} hint="What has your venture achieved, and why does it fit this category? (min 80 characters)">
          <Textarea rows={6} value={f.statement} onChange={(x) => setF({ ...f, statement: x.target.value })} aria-invalid={!!e.statement} />
        </Field>
        <FileDrop files={files} setFiles={setFiles} label="Supporting documents (optional): trade licence, impact evidence, media" />
        <div className="space-y-3 rounded-xl border border-ink-200 p-4">
          <Checkbox checked={f.rules} onChange={(v) => setF({ ...f, rules: v })} label={`I have read the eligibility rules and award policy.${closes ? ` Nominations close ${formatDate(closes)}.` : ""}`} />
          <Checkbox checked={f.coi} onChange={(v) => setF({ ...f, coi: v })} label="I will declare any relationship with YSB staff, jury members or sponsors (conflict-of-interest declaration)." />
          {e.consent && <p className="text-xs text-red-600">{e.consent}</p>}
        </div>
      </div>
      <div className="mt-8 flex justify-end gap-3 border-t border-ink-100 pt-5">
        <Button variant="outline" href="/awards">
          Cancel
        </Button>
        <Button
          onClick={async () => {
            const errs: Errors = { businessId: f.businessId ? "" : "Select a business", statement: req(f.statement, "Statement", 80), consent: f.rules && f.coi ? "" : "Please confirm both declarations" };
            if (s.apps.some((a) => a.businessId === f.businessId && a.categoryId === f.categoryId)) errs.businessId = "This business is already nominated in this category";
            setE(errs);
            if (Object.values(errs).some(Boolean) || busy) return;
            setBusy(true);
            const r = await actions.submitAward({ categoryId: f.categoryId, businessId: f.businessId, statement: f.statement, coi: f.coi });
            setBusy(false);
            if (!r.ok) return setE({ ...errs, ...(r.fields ?? {}) });
            toast("Nomination submitted", "Track its status in your dashboard.");
            router.push("/dashboard/awards");
          }}
        >
          Submit nomination
        </Button>
      </div>
    </Card>
  );
}
