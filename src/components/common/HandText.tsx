import { Fragment } from 'react';
import styles from './HandText.module.css';

const NUMBER = /(\d+(?:[.,]\d+)?[¼½¾]?|[¼½¾])/;

/**
 * Handwritten text whose numbers are written in the readable number font: in the handwriting
 * font a 4 looks like ע and a 14 like ע1. Numbers are isolated so RTL never reorders them.
 */
export function HandText({ text }: { text: string }) {
  return (
    <>
      {text.split(NUMBER).map((part, index) =>
        index % 2 === 1 ? (
          <bdi key={index} dir="ltr" className={styles.number}>
            {part}
          </bdi>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}
