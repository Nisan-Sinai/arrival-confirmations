import { buildTermsMetadata, TermsPageBody } from '@/features/legal/TermsPageBody';

export const metadata = buildTermsMetadata('he');

export default function TermsPage() {
  return <TermsPageBody locale="he" />;
}
