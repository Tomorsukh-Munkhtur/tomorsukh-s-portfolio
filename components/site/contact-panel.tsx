"use client";

import { useActionState, useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { sendMessage, type ContactState } from "@/lib/actions/contact";
import type { SocialLink } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-provider";
import { ThreadEnd } from "./thread-end";

type Direct = { email: string; phone: string; socials: SocialLink[] };

const redButton =
  "group flex items-center gap-[0.5em] rounded-full bg-red leading-none text-cream shadow-[0_6px_16px_rgb(247_56_89/0.25)] transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream disabled:cursor-wait disabled:brightness-90";
const small = "text-xs tracking-[0.14em] text-cream/55 uppercase";

function Arrow({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} className={cn("size-[1em] transition-transform group-hover:translate-x-0.5", className)}>
      <path d="M2 8h11M9 4l4 4-4 4" />
    </svg>
  );
}

/**
 * The red «Холбогдох» button and the panel it opens: a short message form (name, email,
 * message) whose messages land in the admin's inbox, and the direct ways to get in touch.
 * The panel slides in from the right, or rises from the bottom on phones (.contact-panel in
 * globals.css). Esc, the × button or a click outside closes it.
 */
export function ContactPanel({ label, text, className, direct }: { label: string; text: string; className?: string; direct: Direct }) {
  const { dict } = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // A sent form starts fresh the next time the panel opens; an unsent one keeps its text.
  const [round, setRound] = useState(0);
  const sent = useRef(false);

  const close = () => ref.current?.close();

  // A click on the dimmed page around the panel closes it.
  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  };

  const hasDirect = direct.email || direct.phone || direct.socials.length > 0;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
        className={cn(text, redButton, "px-[1.5em] py-[1.05em] max-sm:px-[0.95em] max-sm:text-[10px]", className)}
      >
        {label}
        <Arrow className="max-sm:hidden" />
      </button>

      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className="contact-panel"
        onClick={onClick}
        onClose={() => {
          if (!sent.current) return;
          sent.current = false;
          setRound((r) => r + 1);
        }}
      >
        <div className="flex min-h-full flex-col px-[clamp(20px,2.6vw,40px)] pt-[clamp(14px,3svh,36px)] pb-[clamp(24px,4svh,40px)]">
          {/* Phones: a grip at the top of the sheet. */}
          <span aria-hidden className="mx-auto mb-4 block h-1 w-10 rounded-full bg-cream/25 sm:hidden" />

          <div className="flex items-center justify-between gap-4">
            <p className="flex items-center gap-3 text-xs tracking-[0.18em] text-cream/65 uppercase">
              <ThreadEnd />
              <span aria-hidden className="-ml-1 h-px w-8 bg-cream/35" />
              {dict.contact.eyebrow}
            </p>
            <button
              type="button"
              onClick={close}
              aria-label={dict.nav.close}
              className="grid size-10 shrink-0 place-items-center rounded-full border border-cream/25 text-cream transition-colors hover:border-cream hover:bg-cream hover:text-bg"
            >
              <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} className="size-4">
                <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
              </svg>
            </button>
          </div>

          <h2 id={titleId} className="mt-[clamp(18px,3svh,32px)] font-display text-[clamp(26px,2.6vw,40px)] leading-tight text-balance text-cream">
            {dict.contact.title}
          </h2>
          <p className="mt-3 max-w-[42ch] text-[15px] leading-relaxed text-muted">{dict.contact.lead}</p>

          <ContactForm key={round} onSent={() => (sent.current = true)} onClose={close} />

          {hasDirect && (
            <div className="mt-auto pt-[clamp(28px,5svh,48px)]">
              <div className="border-t border-cream/15 pt-6">
                <p className={small}>{dict.contact.direct}</p>
                <ul className="mt-3 grid gap-2 font-display text-[clamp(14px,1.1vw,17px)] text-cream">
                  {direct.email && (
                    <li>
                      <a href={`mailto:${direct.email}`} className="group inline-flex items-center gap-2 break-all transition-colors hover:text-red">
                        {direct.email}
                        <Arrow className="text-cream/50" />
                      </a>
                    </li>
                  )}
                  {direct.phone && (
                    <li>
                      <a href={`tel:${direct.phone.replace(/[^\d+]/g, "")}`} className="group inline-flex items-center gap-2 transition-colors hover:text-red">
                        {direct.phone}
                        <Arrow className="text-cream/50" />
                      </a>
                    </li>
                  )}
                </ul>
                {direct.socials.length > 0 && (
                  <ul aria-label={dict.contact.socials} className="mt-5 flex flex-wrap gap-2">
                    {direct.socials.map((s) => (
                      <li key={s.url}>
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-full border border-cream/25 px-4 py-2 text-sm text-cream/85 transition-colors hover:border-cream hover:text-cream"
                        >
                          {s.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

/** The form itself; once sent it shows a thank-you instead. */
function ContactForm({ onSent, onClose }: { onSent: () => void; onClose: () => void }) {
  const { dict } = useLocale();
  const [state, action, pending] = useActionState<ContactState, FormData>(sendMessage, { status: "idle" });

  useEffect(() => {
    if (state.status === "success") onSent();
  }, [state.status, onSent]);

  if (state.status === "success") {
    return (
      <div role="status" className="mt-[clamp(24px,4svh,40px)] rounded-2xl border border-cream/20 p-6">
        <span aria-hidden className="grid size-11 place-items-center rounded-full bg-cream text-bg">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} className="size-5">
            <path d="M3 8.5l3.2 3L13 4.5" />
          </svg>
        </span>
        <p className="mt-5 font-display text-[clamp(17px,1.5vw,22px)] leading-snug text-cream">{dict.contact.sent}</p>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 rounded-full border border-cream/30 px-5 py-2.5 text-sm text-cream transition-colors hover:border-cream hover:bg-cream hover:text-bg"
        >
          {dict.nav.close}
        </button>
      </div>
    );
  }

  const field =
    "w-full rounded-xl border border-cream/20 bg-cream/[0.04] px-4 py-3 text-[15px] text-cream outline-none transition-colors placeholder:text-cream/35 hover:border-cream/35 focus:border-cream/70";

  return (
    // The messages are checked on the server, so every visitor sees them in the site's language.
    <form action={action} noValidate className="relative mt-[clamp(24px,4svh,40px)] grid gap-[clamp(14px,2.2svh,20px)]">
      <label className="grid gap-2">
        <span className={small}>{dict.contact.name}</span>
        <input name="name" autoComplete="name" required maxLength={120} defaultValue={state.fields?.name} className={field} />
      </label>
      <label className="grid gap-2">
        <span className={small}>{dict.contact.email}</span>
        <input name="email" type="email" inputMode="email" autoComplete="email" required maxLength={200} defaultValue={state.fields?.email} className={field} />
      </label>
      <label className="grid gap-2">
        <span className={small}>{dict.contact.message}</span>
        <textarea
          name="body"
          rows={5}
          required
          maxLength={5000}
          placeholder={dict.contact.messagePlaceholder}
          defaultValue={state.fields?.body}
          className={cn(field, "min-h-32 resize-y")}
        />
      </label>

      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {(state.status === "invalid" || state.status === "error") && (
        <p role="alert" className="rounded-xl border border-red/50 bg-red/10 px-4 py-3 text-sm text-cream">
          {state.status === "invalid" ? dict.contact.invalid : dict.contact.error}
        </p>
      )}

      <button type="submit" disabled={pending} className={cn(redButton, "mt-1 justify-center px-6 py-4 font-display text-[clamp(13px,1vw,15px)]")}>
        {pending ? dict.contact.sending : dict.contact.send}
        {!pending && <Arrow />}
      </button>
    </form>
  );
}
