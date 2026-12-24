import { createElement } from 'react';
import { render } from '@react-email/render';
import { template } from '../email-templates/year-end-offer';

export async function renderYearEnd(props: { locale: 'fr' | 'en'; name: string; unsubscribeUrl?: string }) {
  const element = createElement(template.component, props);
  return { subject: typeof template.subject === 'function' ? template.subject(props) : template.subject, html: await render(element), text: await render(element, { plainText: true }) };
}