import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "What RagatLive collects, what is public, who sees contact numbers, how long data is kept, and how to change or remove your information.",
  path: "/privacy-policy",
});

const UPDATED = "19 December 2026";

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated={UPDATED}
      intro="RagatLive handles information that can be sensitive: a person at a hospital, a family contact number, a donor's phone. This page explains what we collect, what other people can see, and how long we keep it. We do not sell data and we do not run advertising."
      sections={[
        {
          heading: "Short version",
          body: (
            <ul className="list-disc space-y-1.5 pl-5">
              <li>An active request shows its contact number so donors can call.</li>
              <li>The number is hidden when the request closes or expires.</li>
              <li>A donor's number and email are never shown publicly.</li>
              <li>The public donor directory is opt-in and shows no contact details.</li>
              <li>Closed requests lose their personal fields after 90 days.</li>
              <li>You can pause alerts, leave the directory, or ask us to delete your data.</li>
            </ul>
          ),
        },
        {
          heading: "What we collect",
          body: (
            <>
              <p>
                <strong className="text-ink">Blood requests:</strong> blood
                group, units needed, urgency, hospital, city, district, contact
                number, optional patient name, optional notes, the source
                (web, WhatsApp, Telegram or Discord) and the requester's channel
                id. Web requests also store whether the phone and hospital are
                verified.
              </p>
              <p>
                <strong className="text-ink">Donors:</strong> name, phone
                number, blood group, city and district, availability, last
                donation date, alert channel, optional email, alert district and
                blood group preferences, optional coarse location if you turn it
                on, and whether you chose the public directory.
              </p>
              <p>
                <strong className="text-ink">Device claim:</strong> if you claim
                a device, we store a signed cookie in your browser for 180 days.
                It is not a MAC address or a fingerprint.
              </p>
              <p>
                <strong className="text-ink">Safety records:</strong> SMS codes
                (stored as a hash), abuse reports, donor alert delivery status,
                and short-lived message ids that stop a webhook retry from
                creating a duplicate. Message text sent to the bot is stored in
                a message log for a short time.
              </p>
              <p>
                <strong className="text-ink">Voice input:</strong> the request and
                donor forms can use your browser&apos;s speech recognition. Your
                browser or its speech provider may process the audio. We do not
                receive or store the recording. We only use the text you confirm
                in the form. WhatsApp voice notes sent to the bot are not
                downloaded, stored or transcribed; we reply with a short button
                form and keep only the message id.
              </p>
            </>
          ),
        },
        {
          heading: "Why we use it",
          body: (
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Match a request with compatible, available donors nearby.</li>
              <li>Send the alert you asked for on WhatsApp, Telegram, Discord or email.</li>
              <li>Let a requester close a request and hide the number.</li>
              <li>Stop spam, fake requests and abuse.</li>
              <li>Show the optional public profile.</li>
              <li>Keep the service working and measure delivery failures.</li>
            </ul>
          ),
        },
        {
          heading: "What other people can see",
          body: (
            <>
              <p>
                <strong className="text-ink">Public request page:</strong> blood
                group, units, urgency, hospital, city, district, status, time and
                the contact number while the request is active. The patient name
                and notes appear if the requester entered them. When the request
                is fulfilled, cancelled or expired, the contact number is removed
                from the public response.
              </p>
              <p>
                <strong className="text-ink">Live board:</strong> active requests
                with the same fields. Closed requests stay out of the active
                list.
              </p>
              <p>
                <strong className="text-ink">Donor directory:</strong> only if the
                donor opts in and has a verified phone number or email. It shows
                name, blood group, city, district and availability. It never shows
                a phone number, email, donation count or exact location.
              </p>
              <p>
                <strong className="text-ink">Moderators:</strong> people with an
                approved admin account can sign in to see reports, including a
                reporter number if one was given, and failed alert details.
              </p>
            </>
          ),
        },
        {
          heading: "Who receives data",
          body: (
            <>
              <p>
                We share only what a provider needs to do its job: WhatsApp
                (Meta), Telegram and Discord to deliver messages, an email
                provider for email alerts, an SMS provider for the phone code, and
                our hosting, database and rate-limit providers to run the site. The
                contributors page reads public GitHub data.
              </p>
              <p>
                We do not sell personal data. We may disclose data if the law
                requires it, or to protect a person from serious harm.
              </p>
            </>
          ),
        },
        {
          heading: "How long we keep it",
          body: (
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Closed request contact number, patient name, notes and requester
                id: removed after 90 days.
              </li>
              <li>Abuse-report text and reporter number: removed after 90 days.</li>
              <li>Message logs and contact relay codes: deleted after 30 days.</li>
              <li>SMS codes and webhook ids: deleted after 7 days.</li>
              <li>
                Donors who switched availability off: removed 2 years after
                registration if they stay switched off.
              </li>
              <li>Device claim cookie: 180 days, or until you forget the device.</li>
            </ul>
          ),
        },
        {
          heading: "Cookies and local storage",
          body: (
            <>
              <p>
                We set a language cookie to remember your choice. We set a
                signed, HttpOnly cookie only when you claim a device for donor
                profile management, or when an approved admin signs in. Language,
                accessibility settings and recent district choices are stored in
                your browser.
              </p>
              <p>
                To recover from a slow or interrupted connection, the request and
                donor forms save a draft in local storage on your device for up to
                24 hours. You can discard the draft from the form. The chat widget
                keeps a tab session id in session storage. We do not use
                advertising cookies or third-party trackers.
              </p>
            </>
          ),
        },
        {
          heading: "Security",
          body: (
            <p>
              Webhook signatures, secret headers, rate limits, hashed SMS codes
              and automatic data removal protect the service. No system is
              perfect. If you find a security problem, report it privately
              through the{" "}
              <Link
                className="font-semibold text-blood underline underline-offset-4"
                href="https://github.com/ashokrimal/ragatlive/security/advisories/new"
              >
                security advisory page
              </Link>
              . Do not include real patient or donor data in a report.
            </p>
          ),
        },
        {
          heading: "Your choices and rights",
          body: (
            <>
              <p>
                You can pause donor alerts with PAUSE, leave the public directory
                with PUBLIC OFF, or forget a claimed device on the donor page.
                You can close a request from its status page or with DONE in the
                bot chat.
              </p>
              <p>
                If your name is on the supporter wall and you want to change or
                remove it, use the{" "}
                <Link
                  className="font-semibold text-blood underline underline-offset-4"
                  href="/support#name-request"
                >
                  name change or removal form
                </Link>
                . You do not need an account. We act within 3 working days, and
                the old name comes off the wall or your new name replaces it.
              </p>
              <p>
                To ask for a copy, correction or deletion of your data, open a
                request in the{" "}
                <a
                  className="font-semibold text-blood underline underline-offset-4"
                  href="https://github.com/ashokrimal/ragatlive/issues"
                >
                  issue tracker
                </a>{" "}
                without posting a real phone number, or contact the maintainer
                through{" "}
                <a
                  className="font-semibold text-blood underline underline-offset-4"
                  href="https://github.com/ashokrimal"
                >
                  github.com/ashokrimal
                </a>
                . We may ask you to prove control of the number before we act.
              </p>
            </>
          ),
        },
        {
          heading: "Children",
          body: (
            <p>
              Donors must be 18 or older. The service is not directed at
              children. A request for a child patient must be posted by a parent,
              guardian or adult acting for the family.
            </p>
          ),
        },
        {
          heading: "Changes and contact",
          body: (
            <p>
              We may update this policy. The date at the top shows the latest
              version. For a privacy question, use the contact route above. For a
              security problem, use the private advisory page.
            </p>
          ),
        },
      ]}
    />
  );
}
