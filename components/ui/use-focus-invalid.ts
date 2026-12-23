import { useEffect, useRef } from 'react';

/**
 * After a rejected submission, go to the first field that needs fixing.
 *
 * The submit button is at the foot of a form and the mistake is often near its top, so on
 * a phone the red message appeared a full screen above the reader: they pressed the
 * button, nothing visible happened, and they pressed it again.
 *
 * `state` is the whole object the server action returned, a new one every time, so a
 * second rejection of the same field moves the focus again.
 */
export function useFocusInvalid(state: { readonly status: string }) {
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status !== 'error') return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  return form;
}
