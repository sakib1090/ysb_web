"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff, Flag, Handshake, CheckCircle2, CalendarPlus, Users, ExternalLink, Send, ShieldAlert, Check } from "lucide-react";
import { daysUntil, formatBDT, type Founder, type Mentor, type Opportunity, type YsbEvent } from "@ysb/shared";
import { actions, currentPersona, demoMode, toast, useDemo } from "@/lib/store";
import { Alert, Badge, Button, Card, Checkbox, Field, Input, Modal, Select, Textarea } from "../ui/primitives";

function useRequireLogin() {
  const router = useRouter();
  const p = useDemo(currentPersona);
  return (msg = "Log in to continue") => {
    if (p) return true;
    toast(msg, demoMode ? "Pick any demo account — no password needed." : "Log in or create a free account to continue.", "info");
    router.push("/login");
    return false;
  };
}

export function FollowButton({ founder }: { founder: Founder }) {
  const following = useDemo((s) => s.follows.includes(founder.id));
  const req = useRequireLogin();
  return (
    <Button
      variant="outline"
      onClick={() => {
        if (!req("Log in to follow founders")) return;
        actions.toggleFollow(founder.id);
        toast(following ? `Unfollowed ${founder.name}` : `Following ${founder.name}`);
      }}
    >
      {following ? <BellOff className="size-4" /> : <Bell className="size-4" />}
      {following ? "Following" : "Follow"}
    </Button>
  );
}

export function CollaborateButton({ founder }: { founder: Founder }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("Co-founder search");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const req = useRequireLogin();
  return (
    <>
      <Button variant="outline" onClick={() => req("Log in to send collaboration requests") && setOpen(true)}>
        <Handshake className="size-4" /> Collaborate
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Collaboration request to ${founder.name}`}
        description="Requests go through YSB. Your contact details are shared only if they accept."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (msg.trim().length < 20) return setErr("Please write at least 20 characters so they have context.");
                const r = await actions.collaborate(founder.id, kind, msg.trim());
                if (!r.ok) return;
                setOpen(false);
                setMsg("");
                setErr("");
                toast("Collaboration request sent", `${founder.name} will be notified.`);
              }}
            >
              <Send className="size-4" /> Send request
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Type of collaboration">
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              {["Co-founder search", "Partnership", "Supplier / buyer", "Knowledge exchange", "Event collaboration"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </Select>
          </Field>
          <Field label="Message" required error={err} hint="Be specific about what you're proposing.">
            <Textarea value={msg} onChange={(e) => setMsg(e.target.value)} aria-invalid={!!err} placeholder="Hi — I'm building… and I think we could…" />
          </Field>
        </div>
      </Modal>
    </>
  );
}

export function ReportButton({ subject, subjectType, subjectId }: { subject: string; subjectType?: "founder" | "business" | "mentor" | "event" | "story" | "other"; subjectId?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("Inappropriate content");
  return (
    <>
      <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-red-600">
        <Flag className="size-4" /> Report
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Report ${subject}`}
        description="Reports are reviewed by the YSB moderation team. The person is not told who reported them."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                const r = await actions.reportContent({ subject, subjectType: subjectType ?? "other", subjectId, reason });
                if (!r.ok) return;
                setOpen(false);
                toast("Report submitted", "Moderators review reports within 48 hours.");
              }}
            >
              Submit report
            </Button>
          </>
        }
      >
        <Field label="Reason">
          <Select value={reason} onChange={(e) => setReason(e.target.value)}>
            {["Inappropriate content", "Impersonation or fake profile", "Harassment or unwanted contact", "Safeguarding concern (minor involved)", "Spam or scam", "Other"].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
        {reason.startsWith("Safeguarding") && (
          <Alert tone="warning" className="mt-4" title="Safeguarding concerns are escalated immediately">
            If a child is in immediate danger, contact local emergency services first.
          </Alert>
        )}
      </Modal>
    </>
  );
}

export function EventRegistration({ e }: { e: YsbEvent }) {
  const reg = useDemo((s) => s.eventRegs[e.slug]);
  const req = useRequireLogin();
  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState("");
  const [consent, setConsent] = useState(false);
  const [cancel, setCancel] = useState(false);
  const past = daysUntil(e.date) < 0;
  const closed = daysUntil(e.deadline) < 0;
  const full = e.registered >= e.capacity;
  const active = reg && reg.status !== "Cancelled";
  const pct = Math.min(100, Math.round((e.registered / e.capacity) * 100));
  return (
    <Card className="p-6">
      <p className="text-sm text-ink-500">Registration</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{e.feeBDT ? formatBDT(e.feeBDT) : "Free"}</p>
      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs text-ink-500">
          <span>{e.registered.toLocaleString("en-IN")} registered</span>
          <span>{e.capacity.toLocaleString("en-IN")} seats</span>
        </div>
        <div className="h-1.5 rounded-full bg-ink-100">
          <div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="mt-5 space-y-2">
        {past ? (
          <Alert tone="info">This event has ended.{reg?.attended && " Your attendance was recorded."}</Alert>
        ) : active ? (
          <>
            <Alert tone="success" title={reg.status === "Waitlisted" ? "You're on the waitlist" : "You're registered"}>
              {reg.team ? `Team: ${reg.team}. ` : ""}Your QR ticket appears in your dashboard.
            </Alert>
            <Button variant="outline" className="w-full" onClick={() => setCancel(true)}>
              Cancel registration
            </Button>
          </>
        ) : closed ? (
          <Alert tone="warning">Registration closed on the deadline.</Alert>
        ) : (
          <Button className="w-full" size="lg" onClick={() => req("Log in to register for events") && setOpen(true)}>
            <CalendarPlus className="size-4" /> {full ? "Join waitlist" : "Register"}
          </Button>
        )}
      </div>
      <p className="mt-4 text-xs text-ink-500">Deadline: {e.deadline} · {e.teamRegistration ? "Team registration available" : "Individual registration"}</p>
      {e.feeBDT > 0 && <p className="mt-2 text-xs text-amber-700">Online payment is not available yet — the organiser confirms how to pay.</p>}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={full ? "Join the waitlist" : `Register for ${e.title}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!consent || (!!e.teamRegistration && !team.trim())}
              onClick={async () => {
                const r = await actions.registerEvent(e.slug, e.title, full, e.teamRegistration ? team : undefined);
                if (!r.ok) return;
                setOpen(false);
                toast(r.data.status === "Waitlisted" ? "Added to waitlist" : "Registration confirmed", "Your ticket is in your dashboard.");
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {e.teamRegistration && (
            <Field label="Team / venture name" required>
              <Input value={team} onChange={(ev) => setTeam(ev.target.value)} placeholder="e.g. CampusKart" />
            </Field>
          )}
          <p className="text-sm text-ink-700">
            <span className="font-medium">Eligibility:</span> {e.eligibility}
          </p>
          <Checkbox checked={consent} onChange={setConsent} label="I agree to the event code of conduct. If I'm under 18, a parent or guardian has consented." />
        </div>
      </Modal>
      <Modal
        open={cancel}
        onClose={() => setCancel(false)}
        title="Cancel registration?"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCancel(false)}>
              Keep my seat
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                setCancel(false);
                if ((await actions.cancelEvent(e.slug)).ok) toast("Registration cancelled");
              }}
            >
              Cancel registration
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-700">Your seat will be released to the waitlist.</p>
      </Modal>
    </Card>
  );
}

export function MentorRequest({ m }: { m: Mentor }) {
  const req = useRequireLogin();
  const existing = useDemo((s) => s.mentorship.find((r) => r.mentorId === m.id && ["Pending", "Accepted", "Scheduled"].includes(r.status)));
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState(m.topics[0]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  return (
    <>
      {existing ? (
        <Alert tone="success" title={`Request ${existing.status.toLowerCase()}`}>
          Topic: {existing.topic}. Track it in your dashboard.
        </Alert>
      ) : (
        <Button size="lg" className="w-full" disabled={m.availability === "paused"} onClick={() => req("Log in to request mentorship") && setOpen(true)}>
          {m.availability === "paused" ? "Not accepting requests" : "Request mentorship"}
        </Button>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Request mentorship from ${m.name}`}
        description="Mentors decide based on their availability. Sessions happen via approved channels."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (msg.trim().length < 30) return setErr("Add a bit more context (30+ characters).");
                const r = await actions.requestMentorship(m.id, m.name, topic, msg);
                if (!r.ok) return;
                setOpen(false);
                toast("Mentorship request sent", "You'll be notified when they respond.");
              }}
            >
              Send request
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Topic">
            <Select value={topic} onChange={(e) => setTopic(e.target.value)}>
              {m.topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="What would you like help with?" required error={err}>
            <Textarea value={msg} onChange={(e) => setMsg(e.target.value)} aria-invalid={!!err} placeholder="Describe your venture, where you're stuck and what a good outcome looks like." />
          </Field>
        </div>
      </Modal>
    </>
  );
}

export function OpportunityActions({ o }: { o: Opportunity }) {
  const s = useDemo((s) => ({ saved: s.savedOpps.includes(o.slug), applied: s.oppApplied[o.slug] }));
  const req = useRequireLogin();
  return (
    <Card className="space-y-3 p-6">
      {s.applied && <Badge tone="green">Status: {s.applied}</Badge>}
      <Button
        className="w-full"
        size="lg"
        disabled={o.status === "Closed"}
        onClick={() => {
          if (!req("Log in to track applications")) return;
          actions.markOppApplied(o.slug, "Applied (external)");
          toast("Marked as applied", "Track it under Opportunities in your dashboard. Apply on the organiser's own site.", "info");
        }}
      >
        <ExternalLink className="size-4" /> {o.status === "Closed" ? "Applications closed" : "Apply on organiser's site"}
      </Button>
      <Button
        variant="outline"
        className="w-full"
        onClick={() => {
          if (!req("Log in to save opportunities")) return;
          actions.toggleSaveOpp(o.slug);
          toast(s.saved ? "Removed from saved" : "Saved");
        }}
      >
        {s.saved ? <Check className="size-4" /> : null}
        {s.saved ? "Saved" : "Save for later"}
      </Button>
      <p className="text-xs text-ink-500">YSB lists this opportunity for information. Selection decisions are made by {o.org}.</p>
    </Card>
  );
}

export function JoinClubButton({ clubId, clubName }: { clubId: string; clubName: string }) {
  const st = useDemo((s) => s.clubJoin[clubId]);
  const req = useRequireLogin();
  if (st)
    return (
      <Badge tone="amber" className="h-9 px-3">
        <Users className="size-3.5" /> Membership {st.toLowerCase()} approval
      </Badge>
    );
  return (
    <Button
      onClick={() => {
        if (!req("Log in to join a club")) return;
        void actions.joinClub(clubId).then((r) => r.ok && toast(`Request sent to ${clubName}`, "The club executive committee approves new members."));
      }}
    >
      <Users className="size-4" /> Request to join
    </Button>
  );
}

export function SafeContactNote({ minor }: { minor?: boolean }) {
  return (
    <div className="flex gap-2 rounded-xl bg-ink-50 p-3 text-xs text-ink-500">
      <ShieldAlert className="size-4 shrink-0" />
      {minor ? "This profile belongs to a member under 18. Direct contact is disabled; reach out through their institution or club." : "Email and phone are private by default. Connect first; contact details are shared only with consent."}
    </div>
  );
}

export function DoneIcon() {
  return <CheckCircle2 className="size-4 text-brand-600" />;
}
