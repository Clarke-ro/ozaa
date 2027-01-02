import { create } from 'zustand';

type SaveBarTrackState = {
  /** Number of visible SaveBars currently mounted; SetupPill lifts above them when > 0. */
  openCount: number;
  enter: () => void;
  leave: () => void;
};

export const useSaveBarTrack = create<SaveBarTrackState>((set) => ({
  openCount: 0,
  enter: () => set((state) => ({ openCount: state.openCount + 1 })),
  leave: () => set((state) => ({ openCount: Math.max(0, state.openCount - 1) })),
}));
