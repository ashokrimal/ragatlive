import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "The rules for using RagatLive: blood requests, donor registration, the public donor directory, certificates, alerts and moderation.",
  path: "/terms-of-service",
});

const UPDATED = "19 December 2026";

export default function TermsOfServicePage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated={UPDATED}
      intro="RagatLive is a free, open-source platform that helps people in Nepal ask for blood and helps willing donors find those requests. These terms explain what you may expect from us and what we expect from you. By using the site or the bots, you agree to them."
      sections={[
        {
          heading: "What RagatLive is, and what it is not",
          body: (
            <>
              <p>
                RagatLive is a coordination service. It is not a hospital, a
                blood bank, a medical provider or an emergency service. We do
                not collect, test, store, transport or supply blood.
              </p>
              <p>
                We do not guarantee that a request will receive a donor, that a
                donor will arrive, or that a message will be delivered. In a
                medical emergency, contact a hospital or blood bank immediately.
                Do not delay treatment while you wait for a reply here.
              </p>
            </>
          ),
        },
        {
          heading: "Who may use it",
          body: (
            <>
              <p>
                You may post a request if you are the patient, a family member,
                a friend or someone acting for the patient with their knowledge.
                You must be old enough to act for them under Nepali law.
              </p>
              <p>
                Blood donors must be at least 18 years old. You must give true
                information about yourself, including your blood group, phone
                number and district. One donor record per phone number.
              </p>
              <p>
                You may use the service without an account. A phone number is
                required to post a request or register as a donor. A phone
                code is optional: where SMS is set up, it can verify the number
                or claim this browser for a donor record. A claim is a
                convenience, not a login, and anyone with the phone and the
                code can claim a device.
              </p>
            </>
          ),
        },
        {
          heading: "Requests and contact numbers",
          body: (
            <>
              <p>
                By posting a request, you confirm that you have permission to
                share the contact number in it, and that the number belongs to
                someone who knows about the request.
              </p>
              <p>
                The contact number on an active request is visible to anyone
                with the link, so that donors can call the family. We hide it
                automatically when the request is fulfilled, cancelled or
                expires after 24 hours. Do not post a number that must stay
                private.
              </p>
              <p>
                Do not post fake, duplicate, misleading or abusive requests. Do
                not use the platform to advertise, sell, harass or collect
                numbers. A request that receives three distinct community
                reports is closed automatically while it is reviewed.
              </p>
            </>
          ),
        },
        {
          heading: "Donors, eligibility and cooldown",
          body: (
            <>
              <p>
                A donor record means you are willing to be contacted about
                matching requests. It does not mean you are medically eligible
                on a given day. The hospital or blood bank decides that, after
                its own screening.
              </p>
              <p>
                We apply a 90-day cooldown after a reported donation and do not
                alert donors inside it. You can report a donation with the
                DONATED command. Report it honestly: a false date can send an
                unsafe alert.
              </p>
              <p>
                The donation certificate is based on what the donor reports. It
                is a thank-you record, not medical proof of a transfusion.
              </p>
            </>
          ),
        },
        {
          heading: "Public donor directory",
          body: (
            <>
              <p>
                The directory is optional. A donor appears in it only after
                turning on the public profile and verifying a phone number or
                email. It shows a name, blood group, city, district and
                availability. It never shows a phone number, email or donation
                count.
              </p>
              <p>
                Donors are listed alphabetically, not ranked. You can leave the
                directory at any time with PUBLIC OFF in the bot, the donor page,
                or the manage panel on a claimed device.
              </p>
            </>
          ),
        },
        {
          heading: "Claiming a device",
          body: (
            <>
              <p>
                A device claim is optional and needs SMS to be set up on this
                deployment. It uses a phone code and a signed cookie. It is tied
                to one browser, not to the physical device, and it ends when you
                clear cookies or choose “Forget this device”. Anyone with your
                phone and the code can claim a device, so keep the code
                private.
              </p>
            </>
          ),
        },
        {
          heading: "Alerts and service availability",
          body: (
            <>
              <p>
                Donor alerts depend on WhatsApp, Telegram, Discord or email
                providers and on the deployment's configuration. Alerts may be
                delayed, fail or be unavailable. The live board remains the source
                of truth.
              </p>
              <p>
                The service is offered as it is. We may change, pause or stop a
                feature, and we may remove content that breaks these terms.
              </p>
            </>
          ),
        },
        {
          heading: "Prohibited use",
          body: (
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Posting false requests or impersonating another person.</li>
              <li>Harassing donors, families or moderators.</li>
              <li>Scraping, mass-registering or automating requests.</li>
              <li>Trying to access data that is not yours.</li>
              <li>Bypassing rate limits, signatures or other safeguards.</li>
              <li>Using the RagatLive name or logo to mislead people.</li>
            </ul>
          ),
        },
        {
          heading: "Intellectual property",
          body: (
            <p>
              The source code is released under the MIT License. You may study,
              change and self-host it under that licence. The RagatLive name and
              logo identify this project; do not use them to suggest that a
              different service is official.
            </p>
          ),
        },
        {
          heading: "Limitation of liability",
          body: (
            <p>
              To the extent the law allows, RagatLive and its contributors are
              not liable for indirect or consequential loss, for a donor who
              does not respond, for information a user posts, or for a medical
              outcome. Nothing here limits a liability that Nepali law does not
              allow us to limit.
            </p>
          ),
        },
        {
          heading: "Changes and contact",
          body: (
            <>
              <p>
                We may update these terms. The date at the top shows the latest
                version. Continuing to use the service after a change means you
                accept the new terms.
              </p>
              <p>
                Questions and reports go to the{" "}
                <a
                  className="font-semibold text-blood underline underline-offset-4"
                  href="https://github.com/ashokrimal/ragatlive/issues"
                >
                  project issue tracker
                </a>
                . Security problems must go through the{" "}
                <Link
                  className="font-semibold text-blood underline underline-offset-4"
                  href="https://github.com/ashokrimal/ragatlive/security/advisories/new"
                >
                  private security report
                </Link>
                , not a public issue.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
