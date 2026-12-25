import type { Locale } from '@/lib/i18n';

type TopicCopy = {
  title: string;
  description: string;
  intro: string;
  sections: readonly { title: string; body: string }[];
};

export const topics = {
  '/wedding-rsvp': {
    he: {
      title: 'אישורי הגעה לחתונה',
      description:
        'איך לאסוף אישורי הגעה לחתונה, לספור משתתפים בכל הזמנה ולהכין רשימה מסודרת לאולם.',
      intro:
        'כדי לקבל ספירת אורחים שימושית לחתונה, בקשו מכל משק בית לאשר גם את מספר המשתתפים. במערכת אישורי הגעה אפשר לשתף הזמנה דיגיטלית, לאסוף תשובות ולעבור על הרשימה לפני שמעבירים ספירה לאולם.',
      sections: [
        {
          title: 'איך מתכננים את רשימת המוזמנים?',
          body: 'סמנו מי מקבל הזמנה אישית ומי עונה בשם זוג או משפחה. אם שני הצדדים מזינים רשימות בנפרד, השוו ביניהן לפני השליחה כדי שמשק בית משותף לא ייספר פעמיים.',
        },
        {
          title: 'מתי כדאי לבקש תשובה?',
          body: 'שאלו את האולם מתי עליו לקבל ספירה סופית וקבעו מועד תשובה מוקדם יותר. כך יישאר זמן לברר עם מי שטרם ענה ולפתור פערים בין מספר המוזמנים לבין מספר המשתתפים שאושר.',
        },
        {
          title: 'מה מעבירים לאולם או לקייטרינג?',
          body: 'עברו על מספר המבוגרים והילדים שאישרו ועל ההערות הרלוונטיות, למשל בקשות תזונה. שמרו רשימה נפרדת למי שעדיין לא ענה ושתפו עם הספקים רק מידע שנחוץ להם.',
        },
        {
          title: 'דוגמה ללוח זמנים של אישורי הגעה לחתונה',
          body: 'נניח שהאולם מבקש ספירה סופית שבוע לפני החתונה. אפשר לשלוח את ההזמנה כחמישה שבועות לפני, לבקש תשובה עד שבועיים לפני, לשלוח תזכורת אחת למי שלא ענה כשנשארו שלושה שבועות, ולהתקשר למי שנשאר בעשרת הימים האחרונים. את המועדים עצמם קובעים לפי מה שסיכמתם עם האולם.',
        },
        {
          title: 'מה עושים עם מי שלא ענה או מתלבט?',
          body: 'ספרו אותם בנפרד ואל תוסיפו אותם למספר שאושר. אחרי תזכורת אחת, חלקו את השמות שנשארו בין שני הצדדים, כדי שמי שמכיר את האורחים יתקשר אליהם. עדכנו את התשובה במערכת מיד אחרי השיחה, כדי שאף אחד לא יקבל שיחה שנייה.',
        },
        {
          title: 'איך יודעים כמה מנות להזמין?',
          body: 'התחילו ממספר האנשים שאישרו, כולל ילדים, והוסיפו להם רק את מי שאתם יודעים בוודאות שיגיע. שאלו את האולם מהו המינימום בחוזה, כמה מנות אפשר להוסיף ברגע האחרון ואיך הוא סופר ילדים ותינוקות. את ההחלטה על תוספת ביטחון כדאי לקבל יחד איתו.',
        },
        {
          title: 'מתי מסדרים את השולחנות?',
          body: 'כדאי להתחיל כשרוב התשובות כבר הגיעו, כי כל משפחה תופסת את מספר המקומות שאישרה ולא את המספר שהוזמן. אפשר לסדר קודם קבוצות גדולות, כמו משפחה קרובה וחברים מהעבודה, ולהשאיר כמה מקומות פנויים לשינויים. במסלול Premium רושמים שולחן ומושב לכל מוזמן, ובמסלול Pro יש סטודיו הושבה עם שולחנות, קיבולת ושיבוץ אוטומטי.',
        },
      ],
    },
    en: {
      title: 'Wedding RSVPs and guest confirmations',
      description:
        'Collect wedding RSVPs, count guests on each invitation and prepare a clear headcount for the venue.',
      intro:
        'For a reliable wedding headcount, ask each household how many people are attending. With Arrival Confirmations, you can share a digital invitation, collect replies and review the list before giving your venue a count.',
      sections: [
        {
          title: 'How do you organise the guest list?',
          body: 'Mark who needs their own invitation and who will answer for a couple or family. If both sides build separate lists, compare them before sending so shared households are counted once.',
        },
        {
          title: 'When should guests reply?',
          body: 'Ask when the venue needs its final count and set an earlier RSVP deadline. Leave time to follow up with anyone who has not answered and resolve differences between invited and confirmed guests.',
        },
        {
          title: 'What do you share with the venue or caterer?',
          body: 'Review confirmed adult and child counts and relevant notes such as dietary requests. Keep pending replies separate and share only the information suppliers need.',
        },
        {
          title: 'What does a wedding RSVP timeline look like?',
          body: 'Say the venue wants a final count one week before the wedding. You could send the invitation about five weeks ahead, ask for replies two weeks ahead, send one reminder to anyone who has not answered at the three-week mark, and call whoever is left during the last ten days. Set the actual dates around what you agreed with the venue.',
        },
        {
          title: 'What about guests who are undecided or have not replied?',
          body: 'Count them separately and leave them out of the confirmed number. After one reminder, split the remaining names between the two sides so that someone who knows each guest makes the call. Record the answer straight away so nobody is called twice.',
        },
        {
          title: 'How do you know how many meals to order?',
          body: 'Start from the number of people who confirmed, children included, and add only those you know for certain are coming. Ask the venue for the minimum in your contract, how many meals can be added at the last minute and how it counts children and babies. Decide on any safety margin together with them.',
        },
        {
          title: 'When should you plan the tables?',
          body: 'Start once most replies are in, because a family takes the seats it confirmed rather than the number you invited. Place large groups first, such as close family and colleagues, and leave a few seats open for changes. Premium lets you record a table and seat for each guest, and Pro adds a seating studio with tables, capacity and automatic seating.',
        },
      ],
    },
  },
  '/whatsapp-rsvp': {
    he: {
      title: 'אישורי הגעה בוואטסאפ',
      description:
        'איך לשלוח בקשת אישור הגעה בוואטסאפ, מתי להשתמש בקישור אישי ואיך לפנות למי שעדיין לא השיב.',
      intro:
        'שולחים למוזמנים הודעת WhatsApp עם קישור לאישור הגעה. האורח פותח אותו בדפדפן ושולח תשובה בלי להירשם. מארגני האירוע יכולים לעקוב אחר התשובות במערכת.',
      sections: [
        {
          title: 'מה לכתוב בהודעת אישור הגעה?',
          body: 'כתבו מי מזמין, מה האירוע, מה התאריך ועד מתי כדאי לענות. לדוגמה: ״נשמח לראות אתכם בחתונה שלנו ב־[תאריך]. אנא אשרו עד [מועד] וציינו כמה מגיעים: [קישור]. תודה!״ פתחו את הקישור בטלפון לפני שאתם שולחים אותו.',
        },
        {
          title: 'מתי להשתמש בקישור אישי?',
          body: 'במסלולי Premium ו־Pro מרכז השליחה מכין הודעה וקישור אישי לכל מוזמן. כשמשתמשים בקישור אישי, שלחו אותו רק לנמען שלו. בשליחה ידנית פותחים את WhatsApp ושולחים את ההודעות בעצמכם. שליחה מהמספר המרכזי תלויה בהפעלת WhatsApp Business במערכת.',
        },
        {
          title: 'איך שולחים תזכורת ממוקדת?',
          body: 'בדקו קודם מי עדיין לא השיב. פנו לאותם אנשים בלבד, חזרו על מועד התשובה ושלחו שוב את הקישור המתאים. אם קיבלתם תשובה בשיחה או בהודעה נפרדת, עדכנו את הרשימה לפני סבב התזכורות.',
        },
        {
          title: 'נוסח מוכן לתזכורת בוואטסאפ',
          body: '״היי [שם], עוד לא קיבלנו מכם תשובה לחתונה שלנו ב־[תאריך]. נשמח לדעת עד [מועד] אם תגיעו וכמה תהיו: [קישור]. תודה!״ תזכורת טובה היא קצרה, פונה בשם, מזכירה את התאריך ומסתיימת בקישור. תזכורת אחת או שתיים מספיקות, ואחריהן עדיף להתקשר.',
        },
        {
          title: 'קישור אחד לקבוצה או הודעה לכל מוזמן?',
          body: 'קישור אחד לכולם מתאים לקבוצה משפחתית או לקבוצת חברים: שולחים פעם אחת, וכל אחד ממלא את שמו ואת הטלפון שלו. הודעה אישית מתאימה כשחשוב לדעת בדיוק מי ענה ומי לא, כי התשובה נרשמת על שם המוזמן מהרשימה. אפשר גם לשלב: קישור כללי לקבוצות, ופנייה אישית למי שלא השיב.',
        },
        {
          title: 'מה האורח רואה כשהוא פותח את הקישור?',
          body: 'נפתחת הזמנה עם שמות החוגגים, התאריך, השעה, המקום וכפתורי ניווט, ומתחתיה טופס קצר: מגיע, לא מגיע או אולי, מספר מבוגרים, ילדים ותינוקות, והערות. אין צורך באפליקציה או בהרשמה. מי שרוצה לשנות תשובה פותח שוב את הקישור מאותו מכשיר.',
        },
        {
          title: 'מה שולחים לפני האירוע ואחריו?',
          body: 'יום או יומיים לפני אפשר לשלוח עדכון קצר עם השעה, הכתובת והחניה: ״נתראה מחר ב־[שעה] ב־[מקום]. קישור לניווט: [קישור]״. אחרי האירוע שולחים תודה למי שהגיע. במסלולי Premium ו־Pro מרכז השליחה מכין גם הודעת עדכון והודעת תודה.',
        },
      ],
    },
    en: {
      title: 'WhatsApp RSVPs for events',
      description:
        'Send an RSVP request on WhatsApp, choose when to use personal links and follow up with guests who have not replied.',
      intro:
        'Send guests a WhatsApp message with an RSVP link. Guests open it in their browser and reply without creating an account. Hosts can track the replies in Arrival Confirmations.',
      sections: [
        {
          title: 'What should a WhatsApp RSVP message include?',
          body: 'Name the hosts, event, date and reply deadline. For example: “We would love to see you at our wedding on [date]. Please RSVP by [deadline] and tell us how many are coming: [link]. Thank you!” Test the link on your phone before sending it.',
        },
        {
          title: 'When should you use a personal RSVP link?',
          body: 'The Premium and Pro send centre prepares a message and personal link for each guest. Send each personal link only to its intended recipient. In manual mode you open WhatsApp and send the messages yourself. Sending from the central number depends on WhatsApp Business being enabled on the platform.',
        },
        {
          title: 'How do you send a targeted reminder?',
          body: 'Check who has not replied yet. Contact those guests, repeat the deadline and share the correct link again. If anyone replied by phone or in a separate message, update your list before sending reminders.',
        },
        {
          title: 'A WhatsApp reminder you can copy',
          body: '“Hi [name], we have not heard from you yet about our wedding on [date]. Please let us know by [deadline] if you are coming and how many of you there will be: [link]. Thank you!” A good reminder is short, uses the guest’s name, repeats the date and ends with the link. One or two are enough. After that, call.',
        },
        {
          title: 'One link for a group or a message to each guest?',
          body: 'One link for everyone suits a family group or a group of friends: you send it once and each person fills in their own name and phone number. A personal message suits lists where you need to know exactly who has answered, because the reply is recorded against the guest on your list. You can also combine them: a general link for groups and a personal message to anyone who has not replied.',
        },
        {
          title: 'What does a guest see when they open the link?',
          body: 'An invitation with the names, date, time, venue and navigation buttons, followed by a short form: attending, not attending or maybe, the number of adults, children and babies, and notes. There is no app to install and no account to create. To change a reply, a guest opens the link again on the same device.',
        },
        {
          title: 'What do you send before and after the event?',
          body: 'A day or two ahead, send a short update with the time, address and parking: “See you tomorrow at [time] at [venue]. Directions: [link]”. After the event, thank everyone who came. The Premium and Pro send centre also prepares update and thank-you messages.',
        },
      ],
    },
  },
  '/bar-bat-mitzvah-rsvp': {
    he: {
      title: 'אישורי הגעה לבר מצווה ובת מצווה',
      description:
        'איך להכין הזמנה לבר או לבת מצווה, להפריד בין ספירת ילדים ומבוגרים ולרכז תשובות במקום אחד.',
      intro:
        'באירוע עם חברים מהכיתה, קרובי משפחה ואורחים מבוגרים, כדאי לדעת מראש מי מגיע ועם מי. במערכת אישורי הגעה אפשר לרכז תשובות ולבדוק את ספירת המבוגרים והילדים.',
      sections: [
        {
          title: 'מה כותבים אם יש טקס וקבלת פנים במקומות שונים?',
          body: 'ציינו בהזמנה את השעה והכתובת של כל חלק, והבהירו לאיזה חלק מיועדת בקשת האישור. בדקו בטלפון שקישור הניווט מתאים למקום שאליו רוב האורחים אמורים להגיע.',
        },
        {
          title: 'איך נמנעים מספירה כפולה של ילדים והורים?',
          body: 'החליטו אם הורה עונה בשם כל המשפחה או שההזמנה מתייחסת לילד אחד. בקשו לציין כמה ילדים וכמה מבוגרים מגיעים. לפני מסירת הספירה לספקים, בדקו משפחות שקיבלו הזמנה ביותר מערוץ אחד.',
        },
        {
          title: 'מה כדאי לבדוק לפני שמעבירים רשימה?',
          body: 'הפרידו בין תשובות חיוביות לבין מי שעוד לא ענה. אשרו מול הספקים איך הם מחלקים מנות ילדים ומבוגרים. תעדו רק מידע שדרוש לאירוע ושמרו הערות ופרטי קשר מחוץ לקבוצות ציבוריות.',
        },
        {
          title: 'איך מזמינים את כל הכיתה?',
          body: 'שלחו קישור אחד לקבוצת ההורים, ובקשו מכל הורה לרשום את שם הילד ולהשאיר את מספר הטלפון שלו. כתבו בהודעה אם מוזמנים רק הילדים או גם ההורים, ומתי מסתיימת המסיבה כדי שיידעו מתי לאסוף. את מי שלא ענה משווים מול דף הקשר של הכיתה.',
        },
        {
          title: 'נוסח מוכן להזמנה לבר מצווה או לבת מצווה',
          body: '״אנחנו חוגגים ל[שם] בר מצווה ונשמח לראות אתכם! [תאריך] בשעה [שעה], [מקום]. אשרו הגעה עד [מועד] וציינו כמה ילדים וכמה מבוגרים מגיעים: [קישור]״. בהודעה לקבוצת הכיתה אפשר להוסיף: ״ההזמנה היא לילדי הכיתה. נא לציין רגישויות למזון בהערות״.',
        },
        {
          title: 'מה חשוב לדעת על הילדים שמגיעים?',
          body: 'בקשו לכתוב בהערות רגישויות למזון, ואם הילד מגיע בלי מבוגר גם טלפון של הורה שזמין בזמן האירוע. עם המספר הסופי של הילדים אפשר לסכם את מספר מנות הילדים, את גודל אזור הפעילות ואת ההסעה, אם יש. מידע רפואי מעבירים רק למי שצריך אותו.',
        },
        {
          title: 'מתי סוגרים את הרשימה?',
          body: 'שאלו את האולם, את הקייטרינג ואת מי שמפעיל את הילדים מתי כל אחד מהם צריך מספר, וקבעו את מועד התשובה כמה ימים לפני המוקדם שבהם. בקבוצת כיתה כדאי לשלוח תזכורת אחת לכולם, ואחריה לפנות בפרטי רק להורים שעוד לא ענו.',
        },
      ],
    },
    en: {
      title: 'Bar and bat mitzvah RSVPs',
      description:
        'Prepare a bar or bat mitzvah invitation, track adult and child counts and collect replies in one place.',
      intro:
        'When classmates, relatives and other guests are invited, decide who is attending and who will answer for them. Arrival Confirmations brings replies together so you can review adult and child counts.',
      sections: [
        {
          title: 'What if the ceremony and reception are at different venues?',
          body: 'Put the time and address of each part in the invitation and make clear which part guests are responding to. Test the navigation link on a phone and make sure it points to the venue guests are expected to visit.',
        },
        {
          title: 'How do you avoid counting parents and children twice?',
          body: 'Decide whether a parent should reply for the household or an invitation covers one child. Ask for separate adult and child counts. Before sharing totals with suppliers, check households invited through more than one channel.',
        },
        {
          title: 'What should you check before sharing the list?',
          body: 'Separate confirmed guests from pending replies. Check how your caterer counts adult and child meals. Record only the details you need for the event and keep contact information and notes out of public groups.',
        },
        {
          title: 'How do you invite a whole class?',
          body: 'Send one link to the parents’ group and ask each parent to enter the child’s name and leave their own phone number. Say whether only the children are invited or the parents too, and when the party ends so they know when to collect them. Compare the replies with the class contact list to see who has not answered.',
        },
        {
          title: 'A bar or bat mitzvah invitation text you can copy',
          body: '“We are celebrating [name]’s bar mitzvah and would love to see you! [Date] at [time], [venue]. Please RSVP by [deadline] and tell us how many children and adults are coming: [link]”. For the class group you can add: “This invitation is for the children in the class. Please mention any food allergies in the notes.”',
        },
        {
          title: 'What should you know about the children who are coming?',
          body: 'Ask parents to mention food allergies in the notes and, if a child is coming without an adult, a phone number that will be answered during the event. The final number of children helps you settle children’s meals, the size of the activity area and transport, if there is any. Share medical details only with the people who need them.',
        },
        {
          title: 'When do you close the list?',
          body: 'Ask the venue, the caterer and the children’s entertainer when each of them needs a number, and set your deadline a few days before the earliest one. For a class group, send one reminder to everyone and then write privately only to the parents who have not replied.',
        },
      ],
    },
  },
} satisfies Record<string, Record<Locale, TopicCopy>>;

export type TopicPath = keyof typeof topics;
export const topicPaths = Object.keys(topics) as TopicPath[];
