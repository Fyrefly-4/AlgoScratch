import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import App from './App';
test('application renders', () =>
  expect(renderToStaticMarkup(createElement(App))).toContain('AlgoScratch'));
