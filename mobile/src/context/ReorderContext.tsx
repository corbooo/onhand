import { createContext, useContext, useRef, useState, type ReactNode } from "react";

type ReorderState = { dragging: boolean; setDragging: (active: boolean) => void; dragged: { current: boolean } };
const ReorderContext = createContext<ReorderState | null>(null);

export function ReorderProvider({ children }: { children: ReactNode }) {
  const [dragging, setDragging] = useState(false);
  // Keep tap suppression through release, even when the drop ended at the original index.
  const dragged = useRef(false);
  return <ReorderContext.Provider value={{ dragging, setDragging, dragged }}>{children}</ReorderContext.Provider>;
}

export function useReorder() {
  return useContext(ReorderContext);
}
