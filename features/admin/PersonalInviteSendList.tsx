'use client';

import { useState } from 'react';

import { Button, buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icons';
import { UI_MESSAGES } from '@/config/messages';
import {
  InviteSendRow,
  SEND_LIST_PAGE,
  type InviteSendGuest,
} from '@/features/admin/InviteSendRow';

export function PersonalInviteSendList({ guests }: { guests: readonly InviteSendGuest[] }) {
  const [visibleCount, setVisibleCount] = useState(SEND_LIST_PAGE);

  return (
    <Card
      id="whatsapp-send-center"
      tabIndex={-1}
      padding="none"
      className="scroll-mt-32 p-4 sm:p-7"
    >
      <p className="text-eyebrow text-accent-strong font-semibold">קישורים אישיים · אחד-אחד</p>
      <h2 className="text-primary mt-1 text-xl font-medium sm:text-2xl">שליחה אישית ב־WhatsApp</h2>
      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
        לכל מוזמן קישור משלו, וליד כל שם רואים אם הקישור נוצר, אם נפתח ומה הייתה התשובה. יצירת קישור
        חדש מבטלת את הקודם.
      </p>

      {guests.length === 0 ? (
        <p className="text-muted-foreground mt-6">הוסיפו מוזמנים כדי לשלוח קישורים אישיים.</p>
      ) : (
        <ul className="mt-5 grid gap-2 lg:grid-cols-2">
          {guests.slice(0, visibleCount).map((guest) => (
            <InviteSendRow
              key={guest.id}
              guest={guest}
              action={
                <a
                  href={`/share/guest/${guest.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass({ variant: 'secondary', size: 'sm' })}
                >
                  <Icon name="whatsapp" />
                  {guest.inviteLinkIssuedAt === null ? 'שליחה' : 'שליחה מחדש'}
                  <span className="sr-only">
                    {' '}
                    עבור {guest.fullName} ({UI_MESSAGES.a11y.externalLink})
                  </span>
                </a>
              }
            />
          ))}
        </ul>
      )}

      {guests.length > visibleCount && (
        <Button
          variant="outline"
          className="mt-3 w-full sm:w-auto"
          onClick={() => setVisibleCount((count) => count + SEND_LIST_PAGE)}
        >
          הצגת עוד מוזמנים ({guests.length - visibleCount} נוספים)
        </Button>
      )}
    </Card>
  );
}
