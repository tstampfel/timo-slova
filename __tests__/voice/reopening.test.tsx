import { reloadAppAsync } from 'expo';
import { act } from 'react';
import { createRoot } from 'test-renderer'; // comes with jest-expo

import { useSpeechAfterReopening } from '../../src/voice/useSpeechAfterReopening';

jest.mock('expo', () => ({ reloadAppAsync: jest.fn(async () => {}) }));

function App() {
  useSpeechAfterReopening();
  return null;
}

test('starts fresh only when the app is opened again in the same run', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const first = createRoot();
  await act(async () => first.render(<App />));
  await act(async () => first.render(<App />)); // rendering again is not opening again
  expect(reloadAppAsync).not.toHaveBeenCalled();

  await act(async () => first.unmount());
  await act(async () => createRoot().render(<App />));
  expect(reloadAppAsync).toHaveBeenCalledTimes(1);
});
