import type { Dictionary } from './types';

/**
 * English.
 *
 * Guest-facing copy addresses the reader directly and stays warm rather than
 * transactional: the Hebrew says "we are waiting to see you", not "your response has
 * been recorded", and the English should not be colder than the invitation it belongs
 * to. Host-facing admin copy is plainer, because that reader is working.
 */
export const en: Dictionary = {
  rsvp: {
    submitting: 'Sending…',
    submit: 'Send my reply',
    successTitle: 'Thank you!',
    successAttending: "Your reply is in. We can't wait to see you!",
    successNotAttending: "You've let us know you can't make it. Thank you for telling us.",
    successMaybe: "We've got your reply. Let us know once you're sure.",
    otherDeviceNote:
      'Already replied from another device? A reply can only be changed from the device that sent it, or by the hosts.',
    updated: 'Your update has been saved.',
    genericAcknowledgement: 'Your reply has been received. Thank you!',
    networkError: "The request didn't go through because of a network problem. You can try again.",
    rateLimited: 'Too many requests. Please try again in a few minutes.',
    unknownError:
      'Something went wrong saving your reply. Please try again, and get in touch if it keeps happening.',
  },
  invite: {
    invalidToken:
      'This link is not valid or has expired. Please ask the hosts for an up-to-date one.',
    sessionExpired: 'Your session has expired. Please open your personal link again.',
  },
  admin: {
    loginFailed: 'Those sign-in details are not correct.',
    notAuthorized: 'You do not have permission to view this page.',
    saved: 'Your changes have been saved.',
    deleted: 'The record has been deleted.',
    linkCopied: 'Link copied.',
    linkRevoked: 'The link has been revoked.',
    linkRegenerated: 'A new link has been created. The previous one no longer works.',
    exportEmpty: 'There is nothing to export.',
    responseRateUnavailable: 'Not available',
    actionFailed: 'That did not work. Please try again.',
  },
  validation: {
    required: 'Required',
    fullNameTooShort: 'Please enter a full name (at least 2 characters)',
    fullNameTooLong: 'That name is too long',
    phoneInvalid: 'That is not a valid Israeli phone number',
    attendanceRequired: 'Please choose whether you are coming',
    countNegative: 'This cannot be a negative number',
    countTooLarge: 'That number is too high',
    attendeesRequired: 'Please choose at least one person who is coming',
    consentRequired: 'Please agree to your details being used before sending',
    notesTooLong: 'That note is too long',
    dietaryTooLong: 'That is too long',
  },
  errors: {
    notFoundTitle: 'Page not found',
    notFoundBody: 'The link may be wrong, or the page may have been removed.',
    notFoundEyebrow: 'Error 404',
    notFoundInviteHint: 'If this was an invitation link, ask the hosts for an up-to-date one.',
    notFoundHome: 'Back to the home page',
    notFoundLogin: 'Sign in to your account',
    genericTitle: 'Something went wrong',
    genericBody: 'A temporary problem. Try refreshing the page.',
    offlineTitle: 'No internet connection',
    offlineBody: 'The page will load again once you are back online.',
  },
  a11y: {
    skipToContent: 'Skip to main content',
    loading: 'Loading…',
    requiredField: 'Required',
    externalLink: 'Opens in a new window',
  },
  header: {
    homeAria: 'Home — Arrival Confirmations',
    navAria: 'Main navigation',
    pricing: 'Pricing',
    guide: 'Guide',
    login: 'Log in',
    signup: 'Create an event',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
  },
  flow: {
    eyebrow: 'What happens after you send the link?',
    title: 'Three simple steps to an RSVP',
    demoPlay: 'Play the demo clip',
    demoCaption: 'Tap to watch · 20 seconds',
    demoClose: 'Close the clip',
    steps: [
      {
        title: 'Your guest opens it from WhatsApp',
        body: 'No sign-up and nothing to install.',
      },
      {
        title: 'They fill in a reply',
        body: 'Name, phone, how many are coming and the preferences that matter.',
      },
      {
        title: 'The reply lands on your dashboard',
        body: 'Everything updates at once, ready to total up and export.',
      },
    ],
  },
  pricing: {
    highlightedBadge: 'The advanced plan',
    trialNote: 'No credit card',
    oneTimeNote: 'Paid once, per event',
    refundNote: 'Cancel within 14 days, before the event date, for a full refund.',
    trialCta: 'Create a trial event',
    choosePlan: 'Choose {plan}',
    whatsappIntro:
      'Hi Nisan, I would like to activate the {plan} plan for my event on Arrival Confirmations.',
    showMoreFeatures: '{count} more included',
    showFewerFeatures: 'Show fewer',
  },
  authNotice: {
    otpExpired:
      'This link has expired or has already been used. Reset links work once and only for a limited time.',
    accessDenied:
      'The request was denied. If you asked to reset your password, request a new link.',
    generic: 'Something went wrong during sign-in. Please try again.',
    requestNewLink: 'Request a new link',
  },
  auth: {
    aside: {
      eyebrow: 'For hosts',
      title: 'Every RSVP in one place',
      points: [
        'A digital invitation sent on WhatsApp, opened without an app',
        'A dashboard that updates the moment a guest replies',
        'A free trial run, and a single payment only when you activate',
      ],
    },
    fields: {
      email: 'Email address',
      password: 'Password',
      newPassword: 'New password',
      confirmPassword: 'Confirm the new password',
      passwordHint: 'At least {min} characters',
    },
    forgotPassword: 'Forgot your password?',
    googleSignIn: 'Sign in with Google',
    checkInbox: 'Check your inbox',
    backToLogin: 'Back to sign in',
    modes: {
      signIn: {
        title: 'Sign in to your account',
        subtitle: 'Manage your events and the replies that come in.',
        submit: 'Sign in',
        pending: 'Signing in…',
        footerPrompt: 'No account yet?',
        footerLink: 'Sign up free',
      },
      signUp: {
        title: 'Create an account',
        subtitle: 'Free, no credit card, with up to 10 trial replies.',
        submit: 'Create an account',
        pending: 'Creating…',
        footerPrompt: 'Already have an account?',
        footerLink: 'Sign in',
      },
      requestReset: {
        title: 'Reset your password',
        subtitle:
          "Enter the account's email address and we'll send a link to choose a new password.",
        submit: 'Send a reset link',
        pending: 'Sending…',
        footerPrompt: 'Remembered it?',
        footerLink: 'Back to sign in',
      },
      setPassword: {
        title: 'Choose a new password',
        subtitle:
          'If you also use this account on the business site, your new password will apply to both sites and you may need to sign in again there.',
        submit: 'Save the password',
        pending: 'Saving…',
      },
    },
    errors: {
      loginFailed: 'Those sign-in details are not correct.',
      invalidEmail: 'That email address is not valid',
      passwordTooShort: 'The password must be at least {min} characters',
      passwordsMismatch: 'The two passwords do not match',
      linkExpired: 'The link has expired. Request a new reset link.',
      passwordReused: 'That is your current password. Choose a new one.',
      passwordWeak: 'That password is too easy to guess. Choose another.',
      passwordBreached:
        'That password appears in public lists of passwords leaked from other sites. Choose another.',
      tooManyAttempts: 'Too many attempts. Please try again later.',
      signupFailed:
        'Your sign-up was not completed and no confirmation email was sent. Continue with Google, or try again later.',
      signupMailLimit:
        'We cannot send another confirmation email right now. If one has already reached you, open the link in it. Otherwise continue with Google, or try again in an hour.',
    },
    sent: {
      signup:
        'If this address is not registered yet, we have sent it a confirmation email. Open the link in it to finish signing up.',
      signupHelp:
        'No email after a few minutes? Check your spam folder. If you already have an account, sign in or reset your password.',
      resetLink: 'If an account exists for this address, we have sent it a password-reset link.',
      resetHelp:
        'No email after a few minutes? Check your spam folder. If this address belongs to a Google account, you can sign in with Google without a password.',
    },
    loginNotice: {
      confirmed:
        'Your email address is confirmed and your sign-up is complete. Sign in with the email and password you chose.',
      expiredLead:
        'This link has expired or has already been used. Reset links work once and only for a limited time —',
      expiredLink: 'request a new one',
      authFailed:
        "We couldn't complete the sign-in. Please try again, and request a new link if it keeps happening.",
    },
    resetExpired: {
      title: 'The link has expired',
      body: 'Reset links work once and only for a limited time. Request a new one and we will send it again.',
      cta: 'Request a new link',
    },
    callback: {
      heading: 'One moment…',
      subtitle: 'Verifying the link',
      verifyingSr: 'Verifying the link…',
      failedSr: 'Verification failed',
      noscript:
        'Completing the link requires JavaScript. Enable it in your browser and open the link again.',
    },
  },
  languageSwitch: {
    label: 'עב',
    ariaLabel: 'עב – מעבר לעברית',
  },
  site: {
    name: 'Arrival Confirmations',
    description: 'A digital invitation and RSVP for your event',
    publisherDescription:
      'An Israeli software studio building websites, management systems and automations for businesses, and the operator of this event RSVP service.',
  },
  footer: {
    builtBy: 'Designed and built by',
    builderName: 'Nisan Sinai Technologies',
    navAria: 'Required links',
    pricing: 'Plans and pricing',
    privacy: 'Privacy policy',
    terms: 'Terms and cancellation',
    accessibility: 'Accessibility statement',
    tagline:
      'A digital invitation, WhatsApp sharing and a live RSVP dashboard — no subscription, no per-guest fee.',
    productHeading: 'Product',
    legalHeading: 'Information and policies',
    login: 'Sign in to your account',
    signup: 'Create a trial event',
  },
  landing: {
    meta: {
      title: 'RSVPs for your event | Nisan Sinai Technologies',
      description:
        'A digital invitation and RSVPs for your event. Start with a free trial run, then choose Basic at ₪99, Premium at ₪199 or Pro at ₪349 — paid once.',
      ogTitle: 'RSVPs for your event | Nisan Sinai Technologies',
      ogDescription:
        'Build an invitation, try it for free, and pay once when you activate the event.',
    },
    hero: {
      eyebrow: 'RSVPs for your event',
      titleLead: 'Manage your guest list',
      titleAccent: 'without chasing replies',
      lead: 'Build a digital invitation, share it on WhatsApp, and see every reply in one place. Start with a free trial run and only pay when you activate the event.',
      ctaPrimary: 'Create a trial event',
      ctaSecondary: 'See the plans',
      facts: ['10 free replies', 'Paid once', 'No monthly billing'],
    },
    invitationPreview: {
      // A mock Jewish-Israeli wedding invitation. The Hebrew opens with the
      // traditional blessing; the English keeps the ceremony without transliterating
      // abbreviations that would mean nothing to an English reader.
      blessing: 'With God’s help',
      introFirstLine: 'With praise and thanks to the Almighty',
      introSecondLine: 'we joyfully invite you to the wedding of',
      occasion: 'Wedding',
      dateLabel: 'Date',
      dateValue: '14 Elul',
      timeLabel: 'Time',
      timeValue: '19:00',
      placeLabel: 'Venue',
      placeValue: 'Hadar Hall',
      countdownDays: 'days',
      countdownHours: 'hours',
      countdownMinutes: 'minutes',
      captionLead: 'This is the invitation',
      captionAccent: 'that goes out on WhatsApp',
    },
    benefits: {
      eyebrow: 'What you get',
      title: 'Everything a well-run event needs',
      items: [
        {
          title: 'A designed digital invitation',
          body: 'Hebrew date, a countdown, Waze and Google Maps — on a page that looks like an invitation rather than a form.',
        },
        {
          title: 'A live dashboard',
          body: 'See who is coming, how many adults and children, dietary needs and notes — from any phone.',
        },
        {
          title: 'Hebrew and RTL from the ground up',
          body: 'The forms, tables and screens were built for an Israeli audience and for reading comfortably inside WhatsApp.',
        },
      ],
    },
    plans: {
      eyebrow: 'Plans',
      title: 'Start free, activate when you are ready',
      lead: 'Basic at ₪99, Premium at ₪199 or Pro at ₪349 — paid once, per event.',
    },
    faq: {
      eyebrow: 'Common questions',
      title: 'Before you start',
      items: [
        {
          question: 'Can I try it before paying?',
          answer:
            'Yes. Build a complete event and collect up to 10 replies as a trial run. Payment is only needed to open it up beyond that.',
        },
        {
          question: 'Is this a monthly subscription?',
          answer: 'No. You pay once per event, with no commitment and no recurring charge.',
        },
        {
          question: 'How do I pay?',
          answer:
            'Get in touch by phone or WhatsApp and pay directly. The plan is then activated for your event.',
        },
        {
          question: 'Do guests need to register?',
          answer:
            'No. Guests open the link, fill in their details and confirm — no account, nothing to install.',
        },
        {
          question: 'Can every guest get a personal link?',
          answer:
            'Yes, on Premium and Pro. Each guest gets a personal link that you send from your own WhatsApp with a prepared message. You can see who opened the invitation and who has already replied.',
        },
        {
          question: 'Can I import my guest list from Excel?',
          answer:
            'Yes. Premium and Pro import Excel, CSV and TSV files, including table, seat, side and meal. On Basic you add guests by hand.',
        },
        {
          question: 'Can a guest change a reply they already sent?',
          answer:
            'Yes, and the dashboard follows. A personal link changes the reply from any device. With the general link, the guest opens it again on the same device and submits the form with the same phone number.',
        },
        {
          question: 'Can I print a QR code on a paper invitation?',
          answer:
            'Yes. The event page shows a QR code for the invitation link. Download it as an image and print it on the invitation or on a sign, and guests scan it to reply from their phone.',
        },
        {
          question: 'What happens to guest details after the event?',
          answer:
            'Guest details are deleted or anonymised automatically at the end of the retention period set out in the privacy policy. They are not passed to third parties for marketing and are not used for advertising.',
        },
      ],
    },
    occasions: {
      lead: 'Made for every celebration',
      items: [
        'Brit milah',
        'Zeved habat',
        'Pidyon haben',
        'Upsherin',
        'Bar mitzvah',
        'Bat mitzvah',
        'Engagement',
        'Henna',
        'Wedding',
        'Birthday',
        'Family event',
      ],
    },
    closing: {
      eyebrow: 'Get started',
      title: 'Your next invitation is a few minutes away',
      body: 'Create an event, design the invitation and test it with up to 10 replies — free, with no credit card. Pay only when you activate.',
      cta: 'Create a trial event',
      secondary: 'Talk to us on WhatsApp',
    },
  },
};
