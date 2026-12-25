import type { Metadata } from 'next';

import { formatPlanPrice, getPlanDefinition } from '@/app/_lib/plans';
import { appConfig } from '@/config/event.config';
import { buildLegalMetadata, LegalPageBody, type LegalContent } from '@/features/legal/LegalPage';
import { type Locale } from '@/lib/i18n';

/**
 * Terms of use, with the cancellation and refund policy (חוק הגנת הצרכן התשמ״א-1981).
 *
 * A plan is bought at a distance, over WhatsApp, which gives the buyer fourteen days to
 * cancel. The policy here is wider than that minimum: no fee, and the money back even when
 * the plan was already in use. The prices and limits come from the plan catalogue, so this
 * page cannot promise a price the pricing page no longer shows.
 */

const CONTENT: Record<Locale, LegalContent> = {
  he: {
    meta: {
      title: 'תנאי שימוש וביטול עסקה',
      description: 'מה המסלולים כוללים, איך קונים, ואיך מבטלים ומקבלים את הכסף בחזרה.',
    },
    eyebrow: 'מסמך משפטי',
    title: 'תנאי שימוש וביטול עסקה',
    updated: 'עודכן ב־25 בדצמבר 2026',
    sections: [
      {
        title: 'ביטול והחזר כספי',
        blocks: [
          {
            kind: 'p',
            runs: [
              { b: 'אפשר לבטל רכישה בתוך 14 יום ולקבל את כל הכסף בחזרה, בלי דמי ביטול.' },
              ' הימים נספרים מיום הרכישה או מיום קבלת אישור הרכישה בכתב, לפי המאוחר. אפשר לבטל גם אם כבר התחלתם להשתמש במסלול, כל עוד מועד האירוע לא הגיע.',
            ],
          },
          {
            kind: 'p',
            runs: [
              'בני 65 ומעלה, אנשים עם מוגבלות ועולים חדשים (עד חמש שנים מקבלת תעודת העולה) יכולים לבטל בתוך ',
              { b: 'ארבעה חודשים' },
              ', אם הרכישה כללה שיחה איתנו. גם התכתבות בוואטסאפ נחשבת שיחה. נוכל לבקש מסמך שמראה את הזכאות.',
            ],
          },
          {
            kind: 'p',
            runs: [
              'אם השירות לא פעל, או היה שונה ממה שהובטח, אפשר לבטל ולקבל החזר מלא. במקרים אחרים אין החזר אחרי המועדים האלה. אירוע שנדחה ממשיך באותו מסלול: מעדכנים את התאריך, בלי תשלום נוסף.',
            ],
          },
        ],
      },
      {
        title: 'איך מבטלים',
        blocks: [
          {
            kind: 'p',
            runs: [
              'מודיעים לנו בטלפון, באימייל או בוואטסאפ, ומוסרים את השם, את האימייל של החשבון ואת שם האירוע.',
            ],
          },
          { kind: 'contact', emailLabel: 'דוא״ל', phoneLabel: 'טלפון ו-WhatsApp' },
          {
            kind: 'p',
            runs: [
              'נאשר בכתב שההודעה התקבלה, ונחזיר את הכסף בתוך 14 יום ממנה, באמצעי שבו שילמתם או בהעברה בנקאית. עם ההחזר המסלול מופסק וההזמנה מפסיקה לקבל תשובות. התשובות שכבר התקבלו נשמרות, ואפשר לייצא אותן.',
            ],
          },
        ],
      },
      {
        title: 'מי מפעיל את האתר',
        blocks: [
          {
            kind: 'p',
            runs: [
              'האתר מופעל על ידי ',
              { b: 'ניסן סיני' },
              '. לכל שאלה אפשר לפנות בטלפון, בוואטסאפ או באימייל שמופיעים למעלה.',
            ],
          },
        ],
      },
      {
        title: 'מה השירות כולל',
        blocks: [
          {
            kind: 'p',
            runs: [
              'האתר מאפשר לבעלי אירוע ליצור הזמנה דיגיטלית, לקבל אישורי הגעה ולנהל את רשימת המוזמנים. ההזמנות והתזכורות נשלחות מהוואטסאפ של בעלי האירוע. האתר אינו קשור לחברת WhatsApp או לחברת Meta.',
            ],
          },
        ],
      },
      {
        title: 'מסלולים ומחירים',
        blocks: [
          {
            kind: 'p',
            runs: [
              'כל תשלום הוא ',
              { b: 'חד-פעמי ולאירוע אחד' },
              '. אין מנוי ואין חיוב חודשי. המחיר המוצג הוא המחיר הסופי, ולא נוסף עליו מע״מ. המחיר שמחייב הוא זה שהופיע באתר ביום הרכישה.',
            ],
          },
          {
            kind: 'ul',
            items: [
              ['בדיקה חינמית: עד {trialLimit} אישורי הגעה'],
              ['Basic: {basicPrice}, עד {basicLimit} אישורי הגעה'],
              ['Premium: {premiumPrice}, עד {premiumLimit} אישורי הגעה'],
              ['Pro: {proPrice}, עד {proLimit} אישורי הגעה'],
            ],
          },
        ],
      },
      {
        title: 'איך קונים',
        blocks: [
          {
            kind: 'p',
            runs: [
              'יוצרים אירוע לבדיקה, בוחרים מסלול ושולחים לנו הודעה בוואטסאפ. אחרי התשלום אנחנו מפעילים את המסלול ושולחים אישור רכישה בכתב. השירות מיועד לבני 18 ומעלה.',
            ],
          },
        ],
      },
      {
        title: 'מה באחריות בעלי האירוע',
        blocks: [
          {
            kind: 'ul',
            items: [
              ['למסור פרטים נכונים ולשמור על הסיסמה'],
              ['להעלות רק פרטי מוזמנים שמותר להם להשתמש בהם, ורק לצורך האירוע'],
              ['לשלוח הודעות רק למי שמוזמן לאירוע, ולא לצורכי פרסום'],
              ['לא להעלות תוכן פוגעני או תוכן שאין להם זכות להשתמש בו'],
            ],
          },
          {
            kind: 'p',
            runs: [
              'נוכל לחסום אירוע שיש בו תוכן אסור, הונאה או שליחת הודעות למי שלא הוזמן. נודיע על כך לבעלי האירוע ונאפשר להם להגיב.',
            ],
          },
        ],
      },
      {
        title: 'פרטי המוזמנים',
        blocks: [
          {
            kind: 'p',
            runs: [
              'פרטי המוזמנים נמחקים או הופכים לאנונימיים עד {retention} ימים אחרי מועד האירוע. כדאי לייצא את הרשימה לפני כן. הפירוט המלא נמצא במדיניות הפרטיות.',
            ],
          },
        ],
      },
      {
        title: 'זמינות ואחריות',
        blocks: [
          {
            kind: 'p',
            runs: [
              'אנחנו עושים מאמץ שהאתר יעבוד ברציפות, אבל ייתכנו תקלות ועבודות תחזוקה. האחריות שלנו מוגבלת לסכום ששולם על האירוע, חוץ ממקרים שבהם החוק לא מאפשר להגביל אחריות.',
            ],
          },
        ],
      },
      {
        title: 'שינויים והדין',
        blocks: [
          {
            kind: 'p',
            runs: [
              'תנאים חדשים יחולו על רכישות שנעשו אחרי הפרסום שלהם. על התנאים חל הדין הישראלי, ושום דבר בהם לא גורע מזכות שהחוק נותן לצרכן.',
            ],
          },
        ],
      },
    ],
  },
  en: {
    meta: {
      title: 'Terms of use and cancellation',
      description: 'What the plans include, how to buy, and how to cancel and get your money back.',
    },
    eyebrow: 'Legal document',
    title: 'Terms of use and cancellation',
    updated: 'Last updated 25 December 2026',
    sections: [
      {
        title: 'Cancellation and refunds',
        blocks: [
          {
            kind: 'p',
            runs: [
              {
                b: 'You can cancel a purchase within 14 days and get all your money back, with no cancellation fee.',
              },
              ' The days run from the purchase or from the day you received the written purchase confirmation, whichever is later. You can cancel even if you have started using the plan, as long as the event date has not arrived.',
            ],
          },
          {
            kind: 'p',
            runs: [
              'People aged 65 and over, people with disabilities and new immigrants (up to five years from receiving the immigrant certificate) can cancel within ',
              { b: 'four months' },
              ' if the purchase included a conversation with us. A WhatsApp chat counts as a conversation. We may ask for a document showing this applies to you.',
            ],
          },
          {
            kind: 'p',
            runs: [
              'If the service did not work, or was not what was promised, you can cancel for a full refund. Otherwise there is no refund after these periods. A postponed event keeps its plan: change the date, at no extra charge.',
            ],
          },
        ],
      },
      {
        title: 'How to cancel',
        blocks: [
          {
            kind: 'p',
            runs: [
              'Tell us by phone, email or WhatsApp. Include your name, the account email and the name of the event.',
            ],
          },
          { kind: 'contact', emailLabel: 'Email', phoneLabel: 'Phone and WhatsApp' },
          {
            kind: 'p',
            runs: [
              'We confirm in writing that your notice arrived and return the money within 14 days of it, the way you paid or by bank transfer. With the refund the plan ends and the invitation stops taking replies. Replies already received are kept, and you can export them.',
            ],
          },
        ],
      },
      {
        title: 'Who runs the site',
        blocks: [
          {
            kind: 'p',
            runs: [
              'The site is run by ',
              { b: 'Nisan Sinai' },
              '. For any question, use the phone, WhatsApp or email shown above.',
            ],
          },
        ],
      },
      {
        title: 'What the service includes',
        blocks: [
          {
            kind: 'p',
            runs: [
              'The site lets hosts create a digital invitation, collect replies and manage their guest list. Invitations and reminders are sent from the host’s own WhatsApp. The site is not affiliated with WhatsApp or Meta.',
            ],
          },
        ],
      },
      {
        title: 'Plans and prices',
        blocks: [
          {
            kind: 'p',
            runs: [
              'Every payment is ',
              { b: 'one-time and for one event' },
              '. There is no subscription and no monthly charge. The price shown is the final price, with no VAT added. The price that applies is the one shown on the site on the day of purchase.',
            ],
          },
          {
            kind: 'ul',
            items: [
              ['Free trial: up to {trialLimit} replies'],
              ['Basic: {basicPrice}, up to {basicLimit} replies'],
              ['Premium: {premiumPrice}, up to {premiumLimit} replies'],
              ['Pro: {proPrice}, up to {proLimit} replies'],
            ],
          },
        ],
      },
      {
        title: 'How to buy',
        blocks: [
          {
            kind: 'p',
            runs: [
              'Create a trial event, choose a plan and send us a WhatsApp message. After payment we activate the plan and send a written purchase confirmation. The service is for people aged 18 and over.',
            ],
          },
        ],
      },
      {
        title: 'What hosts are responsible for',
        blocks: [
          {
            kind: 'ul',
            items: [
              ['Giving correct details and keeping the password safe'],
              ['Uploading only guest details they may use, and only for the event'],
              ['Messaging only people invited to the event, never for advertising'],
              ['Not uploading offensive content or content they have no right to use'],
            ],
          },
          {
            kind: 'p',
            runs: [
              'We may block an event that contains unlawful content, fraud or messages to people who were not invited. We will tell the host and give them a chance to respond.',
            ],
          },
        ],
      },
      {
        title: 'Guest details',
        blocks: [
          {
            kind: 'p',
            runs: [
              'Guest details are deleted or anonymised up to {retention} days after the event. Export the list before then if you need it. The privacy policy has the full details.',
            ],
          },
        ],
      },
      {
        title: 'Availability and liability',
        blocks: [
          {
            kind: 'p',
            runs: [
              'We work to keep the site running without interruption, but faults and maintenance happen. Our liability is limited to the amount paid for the event, except where the law does not allow liability to be limited.',
            ],
          },
        ],
      },
      {
        title: 'Changes and governing law',
        blocks: [
          {
            kind: 'p',
            runs: [
              'New terms apply to purchases made after they are published. Israeli law governs these terms, and nothing in them takes away a right the law gives a consumer.',
            ],
          },
        ],
      },
    ],
  },
};

const PATH = '/terms';

export function buildTermsMetadata(locale: Locale): Metadata {
  return buildLegalMetadata(locale, PATH, CONTENT);
}

export function TermsPageBody({ locale }: { locale: Locale }) {
  const tokens: Record<string, string> = {
    retention: String(appConfig.defaultRetentionDaysAfterEvent),
  };
  for (const code of ['trial', 'basic', 'premium', 'pro'] as const) {
    const plan = getPlanDefinition(code)!;
    tokens[`${code}Price`] = formatPlanPrice(plan.priceAgorot);
    tokens[`${code}Limit`] = plan.attendeeLimit.toLocaleString('en-US');
  }
  return <LegalPageBody locale={locale} content={CONTENT} tokens={tokens} />;
}
