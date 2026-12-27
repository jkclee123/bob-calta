import { Fragment } from 'react';

export default function InlineText({ text }) {
  return text.split(/`([^`\r\n]+)`/).map((part, index) =>
    index % 2 === 0
      ? <Fragment key={index}>{part}</Fragment>
      : <code key={index}>{part}</code>
  );
}
