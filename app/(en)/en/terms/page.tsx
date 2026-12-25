import { buildTermsMetadata, TermsPageBody } from '@/features/legal/TermsPageBody';

export const metadata = buildTermsMetadata('en');

export default function EnglishTermsPage() {
  return <TermsPageBody locale="en" />;
}
