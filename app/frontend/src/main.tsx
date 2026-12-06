import React from 'react';
import ReactDOM from 'react-dom/client';
import { isWidgetWindow } from './services/ipc';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

// The same page is loaded into two windows. In the widget's it is the
// widget, on a transparent page, so that only its card shows.
const widget = isWidgetWindow();
if (widget) document.documentElement.classList.add('widget');

// Each window loads only its own code: the widget is a small window kept
// open for a long time, and need not hold the whole application in memory.
const Root = React.lazy(() =>
  widget
    ? import('./components/widget/WidgetApp').then((m) => ({ default: m.WidgetApp }))
    : import('./App'),
);

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <React.Suspense fallback={null}>
      <Root />
    </React.Suspense>
  </React.StrictMode>,
);
