import { useSaveBarTrack } from './saveBarTrack';

beforeEach(() => {
  useSaveBarTrack.setState({ openCount: 0 });
});

test('tracks visible SaveBars without going negative', () => {
  expect(useSaveBarTrack.getState().openCount).toBe(0);
  useSaveBarTrack.getState().enter();
  useSaveBarTrack.getState().enter();
  expect(useSaveBarTrack.getState().openCount).toBe(2);
  useSaveBarTrack.getState().leave();
  expect(useSaveBarTrack.getState().openCount).toBe(1);
  useSaveBarTrack.getState().leave();
  useSaveBarTrack.getState().leave();
  expect(useSaveBarTrack.getState().openCount).toBe(0);
});
